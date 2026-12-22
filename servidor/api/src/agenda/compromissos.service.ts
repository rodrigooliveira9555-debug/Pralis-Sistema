import { randomUUID } from "node:crypto";
import {
  AgendaRegras as R,
  type AgendaResposta,
  type AreaLista,
  type CompromissoCriacao,
  type CompromissoEdicao,
  type CompromissoMudanca,
  type CompromissoResposta,
  type Conclusao,
  type JsonValue,
  type PerfilSessao,
  type SubtarefaResposta,
  enderecoAtualDaTela
} from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import * as repo from "./compromissos.repository.ts";
import { exigirExpediente, expedienteAgora, registrarHoraFora } from "./rotina.regras.ts";
import { tem } from "../auth/permissoes.ts";
import type { LinhaAvaliacao, LinhaCompromisso, LinhaParticipante, NovoCompromisso } from "./compromissos.repository.ts";

// Compromissos da Agenda nas tabelas (plano docs/AGENDA_NO_SERVIDOR_PLANO.md, seção 3).
// Toda gravação: trava o contador da empresa (uma gravação por vez), confere permissão no servidor e a versão
// do compromisso (409 só no que mudou). Formulário (PUT) e mudança parcial (PATCH) passam por `montar`: uma
// validação e UMA regra de âncora da repetição (M5).

type Formulario = Omit<CompromissoCriacao, "id">;
type Pessoa = R.Pessoa;

/* ---------- Erros ---------- */

export const naoEncontrado = () =>
  new ErroDominio("Compromisso não encontrado.", 404, "AGENDA_COMPROMISSO_NAO_ENCONTRADO");
const SEM = {
  editar: "Você não tem permissão para editar este compromisso.",
  concluir: "Você não tem permissão para concluir este compromisso.",
  excluir: "Você não tem permissão para excluir este compromisso."
} as const;
const semAcesso = (acao: keyof typeof SEM) => proibido(SEM[acao], "AGENDA_SEM_ACESSO");
export const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "AGENDA_INVALIDO");
export const naoTransferida = () =>
  conflito("A Agenda ainda está sendo levada para o servidor. Volte em alguns minutos.", "AGENDA_NAO_TRANSFERIDA");

/* ---------- Linha do banco → forma da regra e da resposta ---------- */

const pessoasDe = (linhas: LinhaParticipante[]): Pessoa[] =>
  linhas.map((p) => ({ id: p.usuarioId, responsavel: p.responsavel, ver: p.ver, editar: p.editar, concluir: p.concluir, excluir: p.excluir }));

export const notaDe = (n: LinhaAvaliacao): R.Nota => ({
  avaliadoId: n.avaliadoId, porId: n.porId, papel: n.papel as R.PapelNota, valor: n.valor, comentario: n.comentario, em: n.em.toISOString(),
  ...(n.atividadeId ? { atividadeId: n.atividadeId } : {})
});

function repeticaoDe(c: LinhaCompromisso) {
  if (!c.repeticaoTipo) return null;
  return {
    tipo: c.repeticaoTipo, intervalo: c.repeticaoIntervalo, unidade: c.repeticaoUnidade, diasSemana: c.repeticaoDiasSemana,
    fim: { tipo: c.repeticaoFimTipo, data: c.repeticaoFimData ?? "", vezes: c.repeticaoFimVezes ?? 0 },
    feitas: c.repeticaoFeitas, ancora: c.repeticaoAncora ?? ""
  };
}

function localizacaoDe(c: LinhaCompromisso) {
  if (c.localLat === null && c.localLng === null && !c.localAviso) return null;
  return {
    ...(c.localLat !== null ? { lat: Number(c.localLat) } : {}),
    ...(c.localLng !== null ? { lng: Number(c.localLng) } : {}),
    aviso: c.localAviso, raio: c.localRaio ?? 200
  };
}

/** Atividade gravada no jsonb `subtarefas` (P-58). Os campos novos podem faltar nas atividades antigas. */
export type AcaoAtividade = { id: string; acao: string; quantidade: number; grupo: string };
/** Subatividade (P-58, 30/11/2026): dentro da atividade; executor '' = o da atividade. */
export type Subatividade = {
  id: string; titulo: string; concluida: boolean; concluidaEm: string;
  executorId?: string; prazoDias?: number | null; prazoHora?: string; concluidaPor?: string; provaArquivoId?: string;
  horaForaTipo?: string; interacaoFora?: string; interacaoForaMinutos?: number | null;
};
export type Subtarefa = {
  id: string; titulo: string; concluida: boolean; concluidaEm: string;
  executorId?: string; supervisorIds?: string[]; prazoDias?: number | null; prazoHora?: string; concluidaPor?: string; provaArquivoId?: string;
  acoes?: AcaoAtividade[];
  subatividades?: Subatividade[];
  horaForaTipo?: string;
  /** Fornecedor ou prestador ligado (P-58 (d)), pelo id do cadastro. */
  terceiroTipo?: string; terceiroId?: string;
  /** Perfil que a atividade pede (0019, P-67): traços e características, pelo id. */
  perfilTracos?: string[]; perfilCaracteristicas?: string[];
  /** Regra de interação (0020): '' = a do compromisso. */
  interacaoFora?: string; interacaoForaMinutos?: number | null;
};
/** Regra de interação de um campo do formulário (0020): sem o campo, fica a de antes; minutos só com "também fora". */
function interacaoDe(f: { interacaoFora?: string | undefined; interacaoForaMinutos?: number | null | undefined }, antes?: { interacaoFora?: string | null; interacaoForaMinutos?: number | null }) {
  const tipo = (f.interacaoFora !== undefined ? f.interacaoFora : antes?.interacaoFora) ?? "";
  const minutos = f.interacaoForaMinutos !== undefined ? f.interacaoForaMinutos : antes?.interacaoForaMinutos ?? null;
  return { interacaoFora: tipo, interacaoForaMinutos: tipo === "tambem-fora" ? minutos ?? null : null };
}
/** Fornecedor/prestador da atividade (P-58 (d)): sem o campo, fica o que estava; tipo sem id (ou id sem tipo) = nenhum. */
function terceiroDe(s: { terceiroTipo?: string | undefined; terceiroId?: string | undefined }, antes?: Subtarefa) {
  const tipo = (s.terceiroTipo !== undefined ? s.terceiroTipo : antes?.terceiroTipo) ?? "";
  const id = (s.terceiroId !== undefined ? s.terceiroId : antes?.terceiroId) ?? "";
  return tipo && id ? { terceiroTipo: tipo, terceiroId: id } : { terceiroTipo: "", terceiroId: "" };
}
/**
 * Regra de interação (0020, P-58 item 6): "só no expediente" ou "também fora, até N min". A regra única (regras.ts) decide
 * com a situação da pessoa agora (expediente da Agenda ou dos Horários/Escalas do colaborador).
 */
export const regraInteracao = (...niveis: Array<{ interacaoFora?: string | null; interacaoForaMinutos?: number | null } | undefined>) =>
  R.regraInteracao(...niveis.map((n) => (n ? { interacaoFora: n.interacaoFora ?? "", interacaoForaMinutos: n.interacaoForaMinutos ?? null } : n)));
export async function exigirInteracao(ex: Parameters<typeof expedienteAgora>[0], perfil: PerfilSessao, regra: { tipo: string; minutos: number | null }) {
  if (!regra.tipo) return;
  const { situacao } = await expedienteAgora(ex, perfil.empresa.id, perfil.usuarioId);
  const motivo = R.recusaInteracao(regra, situacao);
  if (motivo) throw new ErroDominio(motivo, 403, "AGENDA_FORA_DA_REGRA");
}
/** A remuneração da hora fora que vale (0018): a da subatividade, senão a da atividade, senão a do compromisso. */
export const remuneracaoFora = (c: Pick<LinhaCompromisso, "horaForaTipo">, s?: Pick<Subtarefa, "horaForaTipo">, sa?: Pick<Subatividade, "horaForaTipo">) =>
  sa?.horaForaTipo || s?.horaForaTipo || c.horaForaTipo || "";
/** O executor de verdade: o gravado; sem ele, o da atividade (subatividade) ou o gestor (atividade). */
export const executorDaAtividade = (c: Pick<LinhaCompromisso, "gestorId">, s: Pick<Subtarefa, "executorId">) => s.executorId || c.gestorId;
export const executorDaSub = (c: Pick<LinhaCompromisso, "gestorId">, s: Pick<Subtarefa, "executorId">, sa: Pick<Subatividade, "executorId">) => sa.executorId || executorDaAtividade(c, s);
/** As ações da atividade chegaram na quantidade nesta ocorrência e as subatividades estão todas feitas? */
export const atividadeCompleta = (s: Subtarefa, progresso: Array<{ atividadeId: string; acaoId: string; feitas: number }>) =>
  (s.subatividades ?? []).every((x) => x.concluida) &&
  (s.acoes ?? []).every((a) => (progresso.find((p) => p.atividadeId === s.id && p.acaoId === a.id)?.feitas ?? 0) >= a.quantidade);
export const subtarefasDe = (c: Pick<NovoCompromisso, "subtarefas">) => (Array.isArray(c.subtarefas) ? (c.subtarefas as Subtarefa[]) : []);
/** A ocorrência em que as ações contam: a data da repetição pendente (sem data, o dia em que foi criado). */
export const ocorrenciaDe = (c: Pick<LinhaCompromisso, "data" | "criadoEm">) => c.data ?? c.criadoEm.toISOString().slice(0, 10);
type Progresso = { compromissoId: string; ocorrencia: string; atividadeId: string; acaoId: string; feitas: number };
const temAcoes = (c: Pick<NovoCompromisso, "subtarefas">) => subtarefasDe(c).some((s) => (s.acoes ?? []).length);
/**
 * As atividades na forma da resposta: sem executor gravado, o executor é o gestor (toda atividade tem executor, P-58);
 * cada ação traz quantas já foram feitas na ocorrência pendente (0014).
 */
type NotaTerceiro = { compromissoId: string; atividadeId: string; terceiroTipo: string; terceiroId: string; porId: string; tipo: string; valor: number; comentario: string; em: Date };
const atividadesDe = (c: Pick<LinhaCompromisso, "id" | "subtarefas" | "gestorId" | "data" | "criadoEm">, progresso: Progresso[] = [], terceiros: NotaTerceiro[] = []): SubtarefaResposta[] => {
  const oc = ocorrenciaDe(c);
  const notaDoTerceiro = (sid: string) => {
    const n = terceiros.find((x) => x.compromissoId === c.id && x.atividadeId === sid);
    return n ? { terceiroTipo: n.terceiroTipo, terceiroId: n.terceiroId, porId: n.porId, tipo: n.tipo, valor: n.valor, comentario: n.comentario, em: n.em.toISOString() } : null;
  };
  return subtarefasDe(c).map((s) => ({
    avaliacaoTerceiro: notaDoTerceiro(s.id),
    id: s.id, titulo: s.titulo, concluida: s.concluida, concluidaEm: s.concluidaEm || "",
    executorId: s.executorId || c.gestorId, supervisorIds: s.supervisorIds ?? [], prazoDias: s.prazoDias ?? null, prazoHora: s.prazoHora ?? "",
    concluidaPor: s.concluidaPor ?? "", provaArquivoId: s.provaArquivoId ?? "", horaForaTipo: s.horaForaTipo ?? "",
    terceiroTipo: s.terceiroTipo ?? "", terceiroId: s.terceiroId ?? "",
    perfilTracos: s.perfilTracos ?? [], perfilCaracteristicas: s.perfilCaracteristicas ?? [],
    interacaoFora: s.interacaoFora ?? "", interacaoForaMinutos: s.interacaoForaMinutos ?? null,
    acoes: (s.acoes ?? []).map((a) => ({
      ...a,
      feitas: progresso.find((p) => p.compromissoId === c.id && p.ocorrencia === oc && p.atividadeId === s.id && p.acaoId === a.id)?.feitas ?? 0
    })),
    subatividades: (s.subatividades ?? []).map((x) => ({
      id: x.id, titulo: x.titulo, concluida: x.concluida, concluidaEm: x.concluidaEm || "", executorId: executorDaSub(c, s, x),
      prazoDias: x.prazoDias ?? null, prazoHora: x.prazoHora ?? "", concluidaPor: x.concluidaPor ?? "", provaArquivoId: x.provaArquivoId ?? "",
      horaForaTipo: x.horaForaTipo ?? "", interacaoFora: x.interacaoFora ?? "", interacaoForaMinutos: x.interacaoForaMinutos ?? null
    }))
  }));
};

/** O compromisso na forma que regras.ts entende (criadoPor = gestor). */
export function paraRegra(c: LinhaCompromisso, pessoas: Pessoa[], notas: R.Nota[]): R.Compromisso {
  const loc = localizacaoDe(c);
  return {
    titulo: c.titulo, url: c.url, data: c.data ?? "", hora: c.hora ?? "", horaFim: c.horaFim ?? "",
    repeticao: repeticaoDe(c), alerta: c.alertaMinutos, prioridade: c.prioridade, subtarefas: subtarefasDe(c),
    ...(loc ? { localizacao: loc } : {}),
    avaliacao: { tipo: c.avaliacaoTipo, notas }, concluida: c.concluida, criadoPor: c.gestorId, pessoas
  };
}

export const acessoDe = (c: LinhaCompromisso, pessoas: Pessoa[], usuarioId: string) =>
  R.acesso({ criadoPor: c.gestorId, pessoas }, usuarioId);

function resposta(c: LinhaCompromisso, participantes: LinhaParticipante[], notas: LinhaAvaliacao[], adiadoAte: Date | null, usuarioId: string, progresso: Progresso[] = [], rotinaPessoas = 0, terceiros: NotaTerceiro[] = []): CompromissoResposta {
  const pessoas = pessoasDe(participantes);
  // O modelo da rotina da área não se conclui (0016): quem conclui são as cópias. A tela lê daqui.
  const acesso = c.rotinaArea ? { ...acessoDe(c, pessoas, usuarioId), concluir: false } : acessoDe(c, pessoas, usuarioId);
  // Gestor vê todas as notas; responsável, só a própria autoavaliação (comparativo da tela); quem só vê, nenhuma.
  // A nota do supervisor (0017): o gestor e quem a deu.
  const visiveis = notas.filter((n) => acesso.gestor || (n.avaliadoId === usuarioId && n.papel === "auto") || (n.papel === "supervisor" && n.porId === usuarioId)).map(notaDe);
  return {
    id: c.id, grupoId: c.grupoId, gestorId: c.gestorId,
    titulo: c.titulo, notas: c.notas, url: c.url, local: c.local, localizacao: localizacaoDe(c),
    data: c.data ?? "", hora: c.hora ?? "", horaFim: c.horaFim ?? "",
    repeticao: repeticaoDe(c), alerta: c.alertaMinutos,
    adiadoPara: adiadoAte ? adiadoAte.toISOString() : "",
    prioridade: c.prioridade, sinalizado: c.sinalizado, etiquetas: c.etiquetas,
    subtarefas: atividadesDe(c, progresso, terceiros), pessoas,
    avaliacao: { tipo: c.avaliacaoTipo, notas: visiveis },
    colunaId: c.colunaId ?? "", ordem: Number(c.ordem),
    concluida: c.concluida, concluidaEm: c.concluidaEm ? c.concluidaEm.toISOString() : "",
    origemId: c.origemId ?? "", ocorrencia: c.ocorrencia ?? "",
    vinculoTela: enderecoAtualDaTela(c.vinculoTela ?? ""), vinculoTitulo: c.vinculoTitulo ?? "", vinculoRef: c.vinculoRef ?? "",
    areaId: c.areaId ?? "", rotinaArea: c.rotinaArea, rotinaModeloId: c.rotinaModeloId ?? "", rotinaPessoas, rotinaCargoIds: c.rotinaCargoIds ?? [], horaForaTipo: c.horaForaTipo,
    interacaoFora: c.interacaoFora, interacaoForaMinutos: c.interacaoForaMinutos,
    criadoEm: c.criadoEm.toISOString(), atualizadoEm: c.atualizadoEm.toISOString(),
    versao: c.versao, acesso
  };
}

/** Resposta de um compromisso lendo pessoas, notas e a soneca desta pessoa. */
export async function respostaDe(ex: typeof banco | TransacaoBanco, perfil: PerfilSessao, c: LinhaCompromisso) {
  const empresaId = perfil.empresa.id;
  // Uma consulta por vez: dentro da transação é a mesma conexão.
  const ps = await repo.participantesDe(ex, empresaId, [c.id]);
  const ns = await repo.avaliacoesDe(ex, empresaId, [c.id]);
  const ad = await repo.adiamentosDe(ex, empresaId, perfil.usuarioId, [c.id]);
  const rp = c.rotinaArea ? (await repo.copiasPorModelo(ex, empresaId, [c.id]))[0]?.total ?? 0 : 0;
  const pr = temAcoes(c) ? await repo.progressoDe(ex, empresaId, [c.id]) : [];
  const tc = await repo.avaliacoesTerceirosDe(ex, empresaId, [c.id]);
  return resposta(c, ps, ns, ad[0]?.ate ?? null, perfil.usuarioId, pr, rp, tc);
}

/* ---------- Leitura ---------- */

export async function agenda(perfil: PerfilSessao): Promise<AgendaResposta> {
  const empresaId = perfil.empresa.id;
  const u = perfil.usuarioId;
  const est = await repo.estado(banco, empresaId);
  if (!est) return { estado: { noServidor: false, versao: 0 }, usuarioId: u, podeMarcarRotina: false, grupos: [], colunas: [], compromissos: [], relacoes: [] };
  await exigirExpediente(perfil);

  const itens = await repo.compromissosVisiveis(empresaId, u);
  const ids = itens.map((c) => c.id);
  const [ps, ns, ads, grupos, membroDe, cols, rels, rotinas] = await Promise.all([
    repo.participantesDe(banco, empresaId, ids), repo.avaliacoesDe(banco, empresaId, ids), repo.adiamentosDe(banco, empresaId, u, ids),
    repo.gruposAtivos(empresaId), repo.gruposDoMembro(empresaId, u), repo.colunas(banco, empresaId), repo.relacoes(empresaId),
    repo.copiasPorModelo(banco, empresaId, itens.filter((c) => c.rotinaArea).map((c) => c.id))
  ]);
  const porItem = <T extends { compromissoId: string }>(l: T[]) => {
    const m = new Map<string, T[]>();
    l.forEach((x) => m.set(x.compromissoId, [...(m.get(x.compromissoId) ?? []), x]));
    return m;
  };
  const psPor = porItem(ps);
  const nsPor = porItem(ns);
  const adPor = new Map(ads.map((a) => [a.compromissoId, a.ate]));
  const comAcao = itens.filter(temAcoes);
  const progresso = comAcao.length ? await repo.progressoDe(banco, empresaId, comAcao.map((c) => c.id)) : [];
  const comTerceiro = itens.filter((c) => subtarefasDe(c).some((s) => s.terceiroTipo)).map((c) => c.id);
  const terceiros = comTerceiro.length ? await repo.avaliacoesTerceirosDe(banco, empresaId, comTerceiro) : [];
  const compromissos = itens.map((c) => resposta(c, psPor.get(c.id) ?? [], nsPor.get(c.id) ?? [], adPor.get(c.id) ?? null, u, progresso, rotinas.find((r) => r.modeloId === c.id)?.total ?? 0, terceiros));

  // Grupo visível: membro, dono, administrador, ou onde há compromisso que a pessoa vê.
  const admin = perfil.papel === "administrador";
  const comItem = new Set(compromissos.map((c) => c.grupoId));
  const visiveis = new Set(ids);
  return {
    estado: { noServidor: true, versao: est.versao },
    usuarioId: u,
    podeMarcarRotina: podeMarcarRotina(perfil),
    grupos: grupos
      .filter((g) => admin || g.donoId === u || membroDe.has(g.id) || comItem.has(g.id))
      .map((g) => ({
        id: g.id, nome: g.nome, cor: g.cor, icone: g.icone, ordenacao: g.ordenacao, ordem: g.ordem, donoId: g.donoId,
        membro: membroDe.has(g.id), podeGerir: admin || g.donoId === u, versao: g.versao, area: (g.area ?? "") as AreaLista
      })),
    colunas: cols.map((c) => ({ id: c.id, nome: c.nome, ordem: c.ordem })),
    compromissos,
    // Ligação só aparece com as duas pontas visíveis.
    relacoes: rels.filter((r) => visiveis.has(r.deId) && visiveis.has(r.paraId)).map((r) => ({ id: r.id, de: r.deId, para: r.paraId, rotulo: r.rotulo }))
  };
}

/** Um compromisso; quem não vê recebe 404 (não revela que existe). */
export async function obter(perfil: PerfilSessao, id: string) {
  await exigirTransferida(perfil);
  await exigirExpediente(perfil);
  const c = await repo.compromisso(banco, perfil.empresa.id, id);
  if (!c || c.excluidoEm) throw naoEncontrado();
  const r = await respostaDe(banco, perfil, c);
  if (!r.acesso.ver) throw naoEncontrado();
  return r;
}

async function exigirTransferida(perfil: PerfilSessao) {
  if (!(await repo.estado(banco, perfil.empresa.id))) throw naoTransferida();
}

/* ---------- Gravação: um caminho só ---------- */

/** Abre a transação com o contador travado; sem Agenda nas tabelas, recusa. */
/** Grava numa transação, subindo a versão da Agenda. semExpediente: tarefa criada/cancelada por uma tela (não é usar a Agenda). */
export async function gravar<T>(perfil: PerfilSessao, ...args: [(tx: TransacaoBanco) => Promise<T>] | [{ semExpediente?: boolean }, (tx: TransacaoBanco) => Promise<T>]) {
  const [opcoes, fazer] = args.length === 1 ? [{}, args[0]] : args;
  if (!opcoes.semExpediente) await exigirExpediente(perfil);
  return banco.transaction(async (tx) => {
    if ((await repo.subirVersao(tx, perfil.empresa.id)) === null) throw naoTransferida();
    return fazer(tx);
  });
}

/** Lê o compromisso travado e confere que a pessoa o vê (senão 404) e pode a ação (senão 403). */
export async function carregar(tx: TransacaoBanco, perfil: PerfilSessao, id: string, acao: keyof typeof SEM | "ver") {
  const c = await repo.compromisso(tx, perfil.empresa.id, id, true);
  if (!c || c.excluidoEm) throw naoEncontrado();
  const participantes = await repo.participantesDe(tx, perfil.empresa.id, [id]);
  const pessoas = pessoasDe(participantes);
  const acesso = acessoDe(c, pessoas, perfil.usuarioId);
  if (!acesso.ver) throw naoEncontrado();
  if (acao !== "ver" && !acesso[acao]) throw semAcesso(acao);
  return { c, pessoas, acesso };
}

async function conferirVersao(tx: TransacaoBanco, perfil: PerfilSessao, c: LinhaCompromisso, versao: number) {
  if (c.versao === versao) return;
  const atual = await respostaDe(tx, perfil, c);
  throw conflito("Outra pessoa alterou este compromisso antes. Veja a versão atual e faça a mudança de novo.", "AGENDA_VERSAO",
    { compromisso: atual as unknown as JsonValue });
}

const nuloSeVazio = (s: string) => (s ? s : null);

/** O formulário de um compromisso que já existe (base para a mudança parcial). */
function formularioDe(c: LinhaCompromisso, pessoas: Pessoa[]): Formulario {
  const r = repeticaoDe(c);
  const loc = localizacaoDe(c);
  return {
    grupoId: c.grupoId, titulo: c.titulo, notas: c.notas, url: c.url, local: c.local,
    localizacao: loc ? { ...loc, aviso: loc.aviso as "" | "entrar" | "sair" } : null,
    data: c.data ?? "", hora: c.hora ?? "", horaFim: c.horaFim ?? "",
    repeticao: r ? { tipo: r.tipo as never, intervalo: r.intervalo, unidade: r.unidade as never, diasSemana: r.diasSemana, fim: { tipo: r.fim.tipo as never, data: r.fim.data, vezes: r.fim.vezes } } : null,
    alerta: c.alertaMinutos, prioridade: c.prioridade as Formulario["prioridade"], sinalizado: c.sinalizado, etiquetas: c.etiquetas,
    subtarefas: atividadesDe(c).map((s) => ({ id: s.id, titulo: s.titulo, concluida: s.concluida, executorId: s.executorId, supervisorIds: s.supervisorIds, prazoDias: s.prazoDias, prazoHora: s.prazoHora, horaForaTipo: s.horaForaTipo as never, terceiroTipo: s.terceiroTipo as never, terceiroId: s.terceiroId, perfilTracos: s.perfilTracos as never, perfilCaracteristicas: s.perfilCaracteristicas, interacaoFora: s.interacaoFora as never, interacaoForaMinutos: s.interacaoForaMinutos, acoes: s.acoes.map(({ id, acao, quantidade, grupo }) => ({ id, acao, quantidade, grupo })), subatividades: subtarefasDe(c).find((y) => y.id === s.id)!.subatividades?.map(({ id, titulo, concluida, executorId, prazoDias, prazoHora, horaForaTipo, interacaoFora, interacaoForaMinutos }) => ({ id, titulo, concluida, executorId: executorId ?? "", prazoDias: prazoDias ?? null, prazoHora: prazoHora ?? "", horaForaTipo: (horaForaTipo ?? "") as never, interacaoFora: (interacaoFora ?? "") as never, interacaoForaMinutos: interacaoForaMinutos ?? null })) ?? [] })),
    pessoas, avaliacaoTipo: c.avaliacaoTipo as Formulario["avaliacaoTipo"], colunaId: c.colunaId ?? "",
    vinculoTela: enderecoAtualDaTela(c.vinculoTela ?? ""), vinculoTitulo: c.vinculoTitulo ?? "", areaId: c.areaId ?? "", rotinaArea: c.rotinaArea, rotinaCargoIds: c.rotinaCargoIds ?? [],
    horaForaTipo: c.horaForaTipo as never, interacaoFora: c.interacaoFora as never, interacaoForaMinutos: c.interacaoForaMinutos
  };
}

/**
 * O que gravar a partir do formulário. `atual` nulo = criando. Regras (as da tela, agora no servidor):
 * - só o gestor muda pessoas e o tipo de avaliação; o tipo não muda depois da primeira nota;
 * - âncora da repetição: nasce com a data; se a data muda e a âncora era a data antiga, vai junto (M5);
 *   `feitas` é do servidor (a tela não escolhe);
 * - mudou data, hora ou alerta: a soneca de todos deixa de valer.
 */
export function montar(f: Formulario, atual: { c: LinhaCompromisso; pessoas: Pessoa[]; acesso: R.Acesso; notas: number } | null, gestorId: string) {
  const c = atual?.c;
  const gestor = !atual || atual.acesso.gestor;
  const rotinaArea = f.rotinaArea !== undefined ? f.rotinaArea : c?.rotinaArea ?? false;
  // Modelo de rotina (0016): ninguém é responsável nem conclui o modelo (quem faz são as cópias); as pessoas dele só veem.
  const pessoas = (gestor ? R.normalizarPessoas(f.pessoas) : atual.pessoas).map((p) => (rotinaArea ? { ...p, responsavel: false, concluir: false } : p));
  const avaliacaoTipo = !c ? f.avaliacaoTipo : !gestor || atual.notas > 0 ? c.avaliacaoTipo : f.avaliacaoTipo;

  const data = nuloSeVazio(f.data);
  const r = f.repeticao && f.repeticao.tipo !== "nunca" ? f.repeticao : null;
  let ancora: string | null = null;
  if (r) {
    const antiga = c?.repeticaoTipo ? c.repeticaoAncora : null;
    ancora = antiga && !(c && c.data !== data && antiga === c.data) ? antiga : data;
  }
  /*
   * Atividades (P-58). Campo que não veio (tela antiga, mapa mental) fica como estava. Sem executor escolhido, o executor é
   * o gestor. Executor e supervisores são o gestor ou pessoas do compromisso: tirar das Pessoas quem é executor é recusado
   * ("troque o executor antes"); supervisor que saiu das Pessoas deixa de ser supervisor. Concluir não é pelo formulário
   * (é pelo PUT da atividade, com a prova quando não há tela): aqui a situação de cada atividade fica como estava.
   */
  const anteriores = new Map(c ? subtarefasDe(c).map((s) => [s.id, s]) : []);
  const membros = new Set([gestorId, ...pessoas.map((p) => p.id)]);
  const subtarefas: Subtarefa[] = f.subtarefas.map((s) => {
    const antes = s.id ? anteriores.get(s.id) : undefined;
    const executorId = (s.executorId !== undefined ? s.executorId : antes?.executorId) || gestorId;
    const supervisorIds = [...new Set(s.supervisorIds ?? antes?.supervisorIds ?? [])].filter((id) => id !== executorId && membros.has(id));
    const prazoHora = (s.prazoHora !== undefined ? s.prazoHora : antes?.prazoHora) ?? "";
    let prazoDias = s.prazoDias !== undefined ? s.prazoDias : antes?.prazoDias ?? null;
    if (prazoHora && prazoDias === null) prazoDias = 0;
    const concluida = antes?.concluida ?? false;
    // Ações (0014): sem o campo, ficam as que estavam; ação nova ganha id (o progresso é por id).
    const acoes: AcaoAtividade[] = (s.acoes !== undefined ? s.acoes : antes?.acoes ?? []).map((a) => ({
      id: a.id || "acao-" + randomUUID().slice(0, 8), acao: a.acao, quantidade: a.quantidade, grupo: a.grupo ?? ""
    }));
    // Subatividades (P-58): sem o campo, ficam as que estavam; a situação (feita) só muda pelo PUT dela. Executor '' = o da atividade.
    const antesSub = new Map((antes?.subatividades ?? []).map((x) => [x.id, x]));
    const subatividades: Subatividade[] = (s.subatividades !== undefined ? s.subatividades : antes?.subatividades ?? []).map((x) => {
      const a0 = x.id ? antesSub.get(x.id) : undefined;
      const hora = (x.prazoHora !== undefined ? x.prazoHora : a0?.prazoHora) ?? "";
      let dias = x.prazoDias !== undefined ? x.prazoDias : a0?.prazoDias ?? null;
      if (hora && dias === null) dias = 0;
      const feita = a0?.concluida ?? false;
      return {
        id: x.id || "sa-" + randomUUID(), titulo: x.titulo.trim(), concluida: feita, concluidaEm: feita ? a0?.concluidaEm ?? "" : "",
        executorId: (x.executorId !== undefined ? x.executorId : a0?.executorId) || "", prazoDias: dias, prazoHora: hora,
        concluidaPor: feita ? a0?.concluidaPor ?? "" : "", provaArquivoId: a0?.provaArquivoId ?? "",
        horaForaTipo: (x.horaForaTipo !== undefined ? x.horaForaTipo : a0?.horaForaTipo) ?? "",
        ...interacaoDe(x, a0)
      };
    });
    return {
      id: s.id || "sub-" + randomUUID(), titulo: s.titulo.trim(), concluida, concluidaEm: concluida ? antes?.concluidaEm ?? "" : "",
      executorId, supervisorIds, prazoDias, prazoHora, concluidaPor: concluida ? antes?.concluidaPor ?? "" : "", provaArquivoId: antes?.provaArquivoId ?? "",
      acoes, subatividades, horaForaTipo: (s.horaForaTipo !== undefined ? s.horaForaTipo : antes?.horaForaTipo) ?? "",
      ...terceiroDe(s, antes),
      perfilTracos: [...new Set(s.perfilTracos ?? antes?.perfilTracos ?? [])],
      perfilCaracteristicas: [...new Set(s.perfilCaracteristicas ?? antes?.perfilCaracteristicas ?? [])],
      ...interacaoDe(s, antes)
    };
  });
  if (!f.vinculoTela && subtarefas.some((s) => s.acoes!.length)) throw invalido("Ações que contam precisam de uma tela ligada ao compromisso. Escolha a tela ou tire as ações das atividades.");
  const foraDasPessoas = subtarefas.find((s) => !membros.has(s.executorId!));
  if (foraDasPessoas) throw invalido(`Quem é executor de "${foraDasPessoas.titulo}" não está nas Pessoas do compromisso; troque o executor antes.`);
  const subFora = subtarefas.flatMap((s) => s.subatividades ?? []).find((x) => x.executorId && !membros.has(x.executorId));
  if (subFora) throw invalido(`Quem é executor de "${subFora.titulo}" não está nas Pessoas do compromisso; troque o executor antes.`);
  const semNome = subtarefas.flatMap((s) => s.subatividades ?? []).find((x) => !x.titulo);
  if (semNome) throw invalido("Há subatividade sem nome.");
  const loc = f.localizacao && (Number.isFinite(f.localizacao.lat) || f.localizacao.aviso) ? f.localizacao : null;

  const linha = {
    grupoId: f.grupoId, titulo: f.titulo.trim(), notas: f.notas.trim(), url: f.url.trim(), local: f.local.trim(),
    localLat: loc && loc.lat !== undefined ? loc.lat.toFixed(6) : null,
    localLng: loc && loc.lng !== undefined ? loc.lng.toFixed(6) : null,
    localAviso: loc?.aviso ?? "", localRaio: loc ? loc.raio : null,
    data, hora: nuloSeVazio(f.hora), horaFim: nuloSeVazio(f.horaFim),
    repeticaoTipo: r?.tipo ?? null, repeticaoIntervalo: r?.intervalo ?? 1, repeticaoUnidade: r?.unidade ?? "semana",
    repeticaoDiasSemana: r ? [...new Set(r.diasSemana)].sort() : [],
    repeticaoFimTipo: r?.fim.tipo ?? "nunca",
    repeticaoFimData: r && r.fim.tipo === "data" ? nuloSeVazio(r.fim.data) : null,
    repeticaoFimVezes: r && r.fim.tipo === "vezes" ? r.fim.vezes : null,
    repeticaoFeitas: r && c?.repeticaoTipo ? c.repeticaoFeitas : 0,
    repeticaoAncora: ancora,
    alertaMinutos: f.alerta, prioridade: f.prioridade, sinalizado: f.sinalizado,
    etiquetas: R.normalizarEtiquetas(f.etiquetas), subtarefas, avaliacaoTipo, colunaId: nuloSeVazio(f.colunaId),
    // Tela ligada: o nome só vale com o endereço; sem nome, mostra "Abrir a tela".
    vinculoTela: nuloSeVazio(f.vinculoTela), vinculoTitulo: f.vinculoTela ? nuloSeVazio(f.vinculoTitulo.trim()) : null,
    // Área (P-58): só muda quando a tela manda o campo; a tela antiga, que não conhece a área, não a apaga.
    areaId: f.areaId === undefined ? c?.areaId ?? null : nuloSeVazio(f.areaId),
    rotinaArea,
    // Cargos da rotina (0021): só com rotina da área; sem o campo, ficam os de antes.
    rotinaCargoIds: rotinaArea ? [...new Set(f.rotinaCargoIds ?? c?.rotinaCargoIds ?? [])] : [],
    // Hora fora do expediente (0018): só muda quando a tela manda o campo.
    horaForaTipo: f.horaForaTipo === undefined ? c?.horaForaTipo ?? "" : f.horaForaTipo,
    ...interacaoDe(f, c)
  } satisfies Partial<NovoCompromisso>;

  if (linha.rotinaArea && !linha.areaId) throw invalido("A rotina da área precisa de uma área: escolha a área do compromisso.");
  if (linha.rotinaArea && c?.origemId) throw invalido("Uma ocorrência já concluída não vira rotina.");
  const erro = R.validar({
    titulo: linha.titulo, url: linha.url, data: f.data, hora: f.hora, horaFim: f.horaFim,
    repeticao: r ? { tipo: r.tipo, intervalo: r.intervalo, fim: r.fim } : null,
    alerta: f.alerta, prioridade: f.prioridade, subtarefas,
    localizacao: loc ? { ...(loc.lat !== undefined ? { lat: loc.lat } : {}), ...(loc.lng !== undefined ? { lng: loc.lng } : {}), aviso: loc.aviso, raio: loc.raio } : null,
    avaliacao: { tipo: avaliacaoTipo }
  });
  if (erro) throw invalido(erro);
  const limparSoneca = Boolean(c && (c.data !== linha.data || c.hora !== linha.hora || c.alertaMinutos !== linha.alertaMinutos));
  const pessoasMudaram = !atual || JSON.stringify(pessoas) !== JSON.stringify(atual.pessoas);
  return { linha, pessoas, limparSoneca, pessoasMudaram };
}

/** Lista existe, não foi excluída e (criando ou levando para ela) a pessoa é membro ou dona. */
async function conferirGrupo(tx: TransacaoBanco, perfil: PerfilSessao, grupoId: string, exigirMembro: boolean) {
  const g = await repo.grupo(tx, perfil.empresa.id, grupoId);
  if (!g || g.excluidoEm) throw invalido("Escolha a lista do compromisso.");
  if (exigirMembro && g.donoId !== perfil.usuarioId && !(await repo.ehMembro(tx, perfil.empresa.id, grupoId, perfil.usuarioId))) {
    throw proibido("Você não participa desta lista.", "AGENDA_SEM_ACESSO");
  }
}

async function conferirReferencias(tx: TransacaoBanco, perfil: PerfilSessao, colunaId: string | null, pessoas: Pessoa[]) {
  if (colunaId && !(await repo.coluna(tx, perfil.empresa.id, colunaId))) throw invalido("Coluna do quadro não encontrada.");
  const ids = pessoas.map((p) => p.id);
  const contas = await repo.contasDaEmpresa(tx, perfil.empresa.id, ids);
  if (ids.some((id) => !contas.has(id))) throw invalido("Uma das pessoas escolhidas não é conta desta empresa.");
}

/* ---------- Criar, editar, mudar ---------- */

/** Quem marca "rotina da área" (0016; adotado em 30/11/2026, confirmar com o Rodrigo): o administrador e quem gerencia pessoas. */
export const podeMarcarRotina = (perfil: PerfilSessao) => perfil.papel === "administrador" || tem(perfil, "pessoas_editar");
const semRotina = () => proibido("Marcar rotina da área é do administrador ou de quem gerencia pessoas.", "AGENDA_SEM_ACESSO");
/** A cópia de uma rotina não se muda à mão: quem muda é o modelo (0016). Só a coluna do Kanban, a ordem e a bandeira (são da pessoa). */
const copiaNaoSeEdita = () => invalido("Esta é a sua cópia de uma rotina da área: quem muda é o modelo (o gestor edita a rotina).");
/** O modelo da rotina não se conclui: quem faz são as pessoas da área, cada uma na sua cópia (0016). */
const modeloNaoConclui = () => invalido("Este é o modelo de uma rotina da área: quem conclui são as pessoas da área, cada uma na sua cópia.");

/** Cria com o id do aparelho. Repetir o mesmo pedido devolve o já criado. Gestor = quem está logado, sempre. */
export async function criar(perfil: PerfilSessao, entrada: CompromissoCriacao) {
  const empresaId = perfil.empresa.id;
  return gravar(perfil, async (tx) => {
    const existente = await repo.compromisso(tx, empresaId, entrada.id);
    if (existente) {
      if (existente.gestorId === perfil.usuarioId && !existente.excluidoEm) return { criado: false, compromisso: await respostaDe(tx, perfil, existente) };
      throw conflito("Este identificador já foi usado. Recarregue a Agenda e tente de novo.", "AGENDA_ID_EM_USO");
    }
    const { id, ...form } = entrada;
    const m = montar(form, null, perfil.usuarioId);
    if (m.linha.rotinaArea && !podeMarcarRotina(perfil)) throw semRotina();
    await conferirGrupo(tx, perfil, m.linha.grupoId, true);
    await conferirReferencias(tx, perfil, m.linha.colunaId, m.pessoas);
    const ordem = (await repo.maiorOrdem(tx, empresaId, m.linha.grupoId)) + 1;
    await repo.inserirCompromisso(tx, {
      ...m.linha, empresaId, id, gestorId: perfil.usuarioId, ordem: String(ordem), criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId
    });
    await repo.trocarParticipantes(tx, empresaId, id, perfil.usuarioId, m.pessoas);
    return { criado: true, compromisso: await respostaDe(tx, perfil, (await repo.compromisso(tx, empresaId, id))!) };
  });
}

/** Formulário inteiro. */
export async function editar(perfil: PerfilSessao, id: string, entrada: CompromissoEdicao) {
  const { versao, ...form } = entrada;
  return aplicar(perfil, id, versao, () => form);
}

/** Mudança parcial: o formulário atual com os campos pedidos, pelo MESMO caminho do formulário. */
export async function mudar(perfil: PerfilSessao, id: string, entrada: CompromissoMudanca) {
  const { versao, antesDe, ...campos } = entrada;
  return aplicar(perfil, id, versao, (atual, pessoas) => {
    const f = formularioDe(atual, pessoas);
    const definidos = Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== undefined)) as Partial<Formulario>;
    const novo: Formulario = { ...f, ...definidos };
    // Tirar a data (arrastar para "sem data" no mapa): sai também o que depende dela.
    if (campos.data === "" && campos.hora === undefined) Object.assign(novo, { hora: "", horaFim: "", repeticao: null, alerta: null });
    return novo;
  }, { antesDe, reabrirSeMudarColuna: campos.colunaId !== undefined, soOrdem: Object.entries(campos).every(([k, v]) => v === undefined || k === "colunaId" || k === "sinalizado") });
}

/*
 * Compromisso que nasce de outro cadastro (hoje: a promoção agendada do produto, produtos/promocoes-agenda.ts). O cadastro manda
 * só no que é dele — título, notas, data, hora e repetição —; o resto (pessoas, etiquetas, atividades…) fica como está na Agenda.
 * Sem o compromisso (excluído na Agenda), devolve null e quem chama cria outro.
 */
export async function atualizarPeloCadastro(perfil: PerfilSessao, id: string, campos: Pick<Formulario, "titulo" | "notas" | "data" | "hora" | "horaFim" | "repeticao">) {
  const c = await repo.compromisso(banco, perfil.empresa.id, id);
  if (!c || c.excluidoEm) return null;
  return aplicar(perfil, id, c.versao, (atual, pessoas) => ({ ...formularioDe(atual, pessoas), ...campos }));
}
/** Tira o compromisso que o cadastro tinha criado (a promoção saiu, encerrou ou o produto foi inativado). Já excluído: nada a fazer. */
export async function excluirPeloCadastro(perfil: PerfilSessao, id: string) {
  const c = await repo.compromisso(banco, perfil.empresa.id, id);
  if (!c || c.excluidoEm) return;
  await excluir(perfil, id, c.versao);
}

async function aplicar(
  perfil: PerfilSessao, id: string, versao: number,
  formulario: (atual: LinhaCompromisso, pessoas: Pessoa[]) => Formulario,
  extra: { antesDe?: string | null | undefined; reabrirSeMudarColuna?: boolean; soOrdem?: boolean } = {}
) {
  const empresaId = perfil.empresa.id;
  return gravar(perfil, async (tx) => {
    const atual = await carregar(tx, perfil, id, "editar");
    await conferirVersao(tx, perfil, atual.c, versao);
    if (atual.c.rotinaModeloId && !extra.soOrdem) throw copiaNaoSeEdita();
    const notas = (await repo.avaliacoesDe(tx, empresaId, [id])).length;
    const m = montar(formulario(atual.c, atual.pessoas), { ...atual, notas }, atual.c.gestorId);
    if (m.linha.rotinaArea !== atual.c.rotinaArea && !podeMarcarRotina(perfil)) throw semRotina();
    if (m.linha.grupoId !== atual.c.grupoId) await conferirGrupo(tx, perfil, m.linha.grupoId, true);
    await conferirReferencias(tx, perfil, m.linha.colunaId, m.pessoasMudaram ? m.pessoas : []);

    const dados: Partial<NovoCompromisso> = { ...m.linha, atualizadoPor: perfil.usuarioId };
    // Kanban: levar um cartão concluído para outra coluna reabre (precisa de "Concluir").
    if (extra.reabrirSeMudarColuna && atual.c.concluida) {
      if (!atual.acesso.concluir) throw semAcesso("concluir");
      Object.assign(dados, { concluida: false, concluidaEm: null, concluidaPor: null });
    }
    if (m.linha.grupoId !== atual.c.grupoId) dados.ordem = String((await repo.maiorOrdem(tx, empresaId, m.linha.grupoId)) + 1);
    if (extra.antesDe !== undefined) dados.ordem = String(await novaOrdem(tx, empresaId, m.linha.grupoId, id, extra.antesDe));

    const linha = await repo.atualizarCompromisso(tx, empresaId, id, dados);
    if (m.pessoasMudaram) await repo.trocarParticipantes(tx, empresaId, id, perfil.usuarioId, m.pessoas);
    if (m.limparSoneca) await repo.limparAdiamentos(tx, empresaId, id);
    return respostaDe(tx, perfil, linha);
  });
}

/** Ordem manual fracionária: entre o anterior e `antesDe` (ou no fim). Muda só este compromisso. */
async function novaOrdem(tx: TransacaoBanco, empresaId: string, grupoId: string, id: string, antesDe: string | null) {
  if (!antesDe || antesDe === id) return (await repo.maiorOrdem(tx, empresaId, grupoId)) + 1;
  const alvo = await repo.compromisso(tx, empresaId, antesDe);
  if (!alvo || alvo.grupoId !== grupoId) return (await repo.maiorOrdem(tx, empresaId, grupoId)) + 1;
  const anterior = await repo.ordemAnterior(tx, empresaId, grupoId, alvo.ordem, id);
  const depois = Number(alvo.ordem);
  return anterior === null ? depois - 1 : (anterior + depois) / 2;
}

/* ---------- Concluir ---------- */

const duracao = (hora: string | null, horaFim: string | null) => {
  const min = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5);
  return hora && horaFim ? min(horaFim) - min(hora) : 0;
};
function horaFimCom(hora: string | null | undefined, dur: number) {
  if (!hora || !dur) return null;
  const fim = Math.min(1439, +hora.slice(0, 2) * 60 + +hora.slice(3, 5) + dur);
  const h = String(Math.floor(fim / 60)).padStart(2, "0") + ":" + String(fim % 60).padStart(2, "0");
  return h > hora ? h : null;
}

/**
 * Pelo ESTADO desejado (M2/M4). Concluir um que repete: fica uma cópia concluída (id fixo `<id>-c<n>`, com a
 * ocorrência) e ele passa para a próxima data, subtarefas desmarcadas. Na última vez, ele mesmo é concluído.
 * Pedido repetido ou cartão velho (ocorrência que já passou) não muda nada.
 */
/**
 * semExpediente: a conclusão veio de uma ação feita numa tela (P-53), não de usar a Agenda.
 * porAtividades: todas as atividades foram feitas (P-58) — conclui mesmo que quem fez a última só seja o executor dela.
 */
export async function concluir(perfil: PerfilSessao, id: string, pedido: Conclusao, opcoes: { semExpediente?: boolean; porAtividades?: boolean } = {}) {
  const empresaId = perfil.empresa.id;
  return gravar(perfil, { semExpediente: Boolean(opcoes.semExpediente) }, async (tx) => {
    const { c, pessoas } = await carregar(tx, perfil, id, opcoes.porAtividades ? "ver" : "concluir");
    if (c.rotinaArea && pedido.concluida) throw modeloNaoConclui();
    // Regra de interação (0020): concluir à mão fora do horário permitido é recusado (a última atividade que conclui sozinha já passou por ela).
    if (pedido.concluida && !c.concluida && !opcoes.porAtividades && !opcoes.semExpediente) await exigirInteracao(tx, perfil, regraInteracao(c));
    const sem = async () => ({ resultado: "sem-mudanca" as const, compromisso: await respostaDe(tx, perfil, c), copia: null });
    const agora = new Date();

    if (!pedido.concluida) {
      if (!c.concluida) return sem();
      const linha = await repo.atualizarCompromisso(tx, empresaId, id, { concluida: false, concluidaEm: null, concluidaPor: null, atualizadoPor: perfil.usuarioId });
      return { resultado: "reabriu" as const, compromisso: await respostaDe(tx, perfil, linha), copia: null };
    }
    if (c.concluida) return sem();

    if (c.repeticaoTipo && c.data) {
      if (!pedido.ocorrencia) throw invalido("Informe qual ocorrência foi concluída.");
      if (pedido.ocorrencia !== c.data) return sem(); // essa ocorrência já foi concluída (segundo toque ou cartão velho)
      const p = R.proxima(paraRegra(c, pessoas, []));
      if (p) {
        if (await repo.copiaDaOcorrencia(tx, empresaId, id, c.data)) return sem();
        const n = c.repeticaoFeitas + 1;
        const copiaId = (id + "-c" + n).length <= 100 ? id + "-c" + n : "ag-" + randomUUID();
        await repo.inserirCompromisso(tx, {
          ...c, versao: 1, criadoEm: agora, atualizadoEm: agora, id: copiaId, repeticaoTipo: null, repeticaoIntervalo: 1, repeticaoUnidade: "semana", repeticaoDiasSemana: [],
          repeticaoFimTipo: "nunca", repeticaoFimData: null, repeticaoFimVezes: null, repeticaoFeitas: 0, repeticaoAncora: null,
          alertaMinutos: null, concluida: true, concluidaEm: agora, concluidaPor: perfil.usuarioId, origemId: id, ocorrencia: c.data,
          legado: {}, criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId
        });
        await repo.trocarParticipantes(tx, empresaId, copiaId, perfil.usuarioId, pessoas);
        const linha = await repo.atualizarCompromisso(tx, empresaId, id, {
          repeticaoFeitas: n, data: p.data, hora: p.hora || null, horaFim: horaFimCom(p.hora || null, duracao(c.hora, c.horaFim)),
          subtarefas: subtarefasDe(c).map((s) => ({
            ...s, concluida: false, concluidaEm: "", concluidaPor: "", provaArquivoId: "",
            subatividades: (s.subatividades ?? []).map((x) => ({ ...x, concluida: false, concluidaEm: "", concluidaPor: "", provaArquivoId: "" }))
          })), atualizadoPor: perfil.usuarioId
        });
        await repo.limparAdiamentos(tx, empresaId, id);
        await registrarHoraFora(tx, perfil, copiaId, agora, { remuneracao: remuneracaoFora(c) });
        const copia = (await repo.compromisso(tx, empresaId, copiaId))!;
        return { resultado: "repetiu" as const, compromisso: await respostaDe(tx, perfil, linha), copia: await respostaDe(tx, perfil, copia) };
      }
    }
    const linha = await repo.atualizarCompromisso(tx, empresaId, id, { concluida: true, concluidaEm: agora, concluidaPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
    await repo.limparAdiamentos(tx, empresaId, id);
    await registrarHoraFora(tx, perfil, id, agora, { remuneracao: remuneracaoFora(c) });
    return { resultado: "concluiu" as const, compromisso: await respostaDe(tx, perfil, linha), copia: null };
  });
}

/**
 * Atividade concluída/reaberta pelo estado desejado (P-58). Conclui o executor dela (por ser o executor) ou quem pode
 * concluir o compromisso. Sem tela ligada, concluir pede a prova: um arquivo (foto…) enviado a este compromisso.
 * A última atividade feita conclui o compromisso, pelo mesmo caminho do "concluir" (a repetição avança e zera as atividades).
 */
/** completa: a atividade ficou completa (ações e subatividades) — conclui sem conferir quem é nem pedir prova. */
export async function marcarSubtarefa(perfil: PerfilSessao, id: string, subId: string, concluida: boolean, provaArquivoId?: string, opcoes: { semExpediente?: boolean; completa?: boolean } = {}) {
  const empresaId = perfil.empresa.id;
  const r = await gravar(perfil, { semExpediente: Boolean(opcoes.semExpediente) }, async (tx) => {
    const { c, acesso } = await carregar(tx, perfil, id, "ver");
    if (c.rotinaArea && concluida) throw modeloNaoConclui();
    const subs = subtarefasDe(c);
    const s = subs.find((x) => x.id === subId);
    if (!s) throw new ErroDominio("Atividade não encontrada.", 404, "AGENDA_SUBTAREFA_NAO_ENCONTRADA");
    if (!opcoes.completa && executorDaAtividade(c, s) !== perfil.usuarioId && !acesso.concluir) throw semAcesso("concluir");
    if (s.concluida === concluida) return { c, fechar: false };
    if (concluida && !opcoes.completa && !opcoes.semExpediente) await exigirInteracao(tx, perfil, regraInteracao(s, c));
    let prova = s.provaArquivoId ?? "";
    if (concluida && provaArquivoId) {
      if (!(await repo.arquivoDoCompromisso(tx, empresaId, id, provaArquivoId))) throw invalido("A prova precisa ser um arquivo enviado a este compromisso.");
      prova = provaArquivoId;
    }
    if (concluida && !opcoes.completa && !c.vinculoTela && !prova) throw invalido("Mande uma foto ou um arquivo que prove que a atividade foi feita.");
    const agora = new Date().toISOString();
    const novas = subs.map((x) => (x.id === subId ? { ...x, concluida, concluidaEm: concluida ? agora : "", concluidaPor: concluida ? perfil.usuarioId : "", provaArquivoId: prova } : x));
    const linha = await repo.atualizarCompromisso(tx, empresaId, id, { subtarefas: novas, atualizadoPor: perfil.usuarioId });
    // Atividade feita fora do expediente: a linha dela, com a remuneração que vale nela (0018). Só registro.
    if (concluida) await registrarHoraFora(tx, perfil, id, new Date(agora), { atividadeId: s.id, remuneracao: remuneracaoFora(c, s) });
    return { c: linha, fechar: concluida && !linha.concluida && novas.every((x) => x.concluida) };
  });
  if (r.fechar) {
    const fim = await concluir(perfil, id, r.c.repeticaoTipo && r.c.data ? { concluida: true, ocorrencia: r.c.data } : { concluida: true }, { porAtividades: true, semExpediente: Boolean(opcoes.semExpediente) });
    return fim.compromisso;
  }
  return respostaDe(banco, perfil, r.c);
}

/**
 * Subatividade concluída/reaberta (P-58, Zé 30/11/2026). Conclui o executor dela, o executor da atividade ou quem pode
 * concluir o compromisso; sem tela ligada, com a prova. Feita a última subatividade (e com as ações da atividade na
 * quantidade), a atividade conclui sozinha — e a última atividade conclui o compromisso.
 */
export async function marcarSubatividade(perfil: PerfilSessao, id: string, subId: string, saId: string, concluida: boolean, provaArquivoId?: string) {
  const empresaId = perfil.empresa.id;
  const r = await gravar(perfil, async (tx) => {
    const { c, acesso } = await carregar(tx, perfil, id, "ver");
    if (c.rotinaArea && concluida) throw modeloNaoConclui();
    const subs = subtarefasDe(c);
    const s = subs.find((x) => x.id === subId);
    const sa = s && (s.subatividades ?? []).find((x) => x.id === saId);
    if (!s || !sa) throw new ErroDominio("Subatividade não encontrada.", 404, "AGENDA_SUBTAREFA_NAO_ENCONTRADA");
    const eu = perfil.usuarioId;
    if (executorDaSub(c, s, sa) !== eu && executorDaAtividade(c, s) !== eu && !acesso.concluir) throw semAcesso("concluir");
    if (sa.concluida === concluida) return { c, completa: false };
    if (concluida) await exigirInteracao(tx, perfil, regraInteracao(sa, s, c));
    let prova = sa.provaArquivoId ?? "";
    if (concluida && provaArquivoId) {
      if (!(await repo.arquivoDoCompromisso(tx, empresaId, id, provaArquivoId))) throw invalido("A prova precisa ser um arquivo enviado a este compromisso.");
      prova = provaArquivoId;
    }
    if (concluida && !c.vinculoTela && !prova) throw invalido("Mande uma foto ou um arquivo que prove que a subatividade foi feita.");
    const agora = new Date().toISOString();
    const novaS: Subtarefa = { ...s, subatividades: (s.subatividades ?? []).map((x) => (x.id === saId ? { ...x, concluida, concluidaEm: concluida ? agora : "", concluidaPor: concluida ? eu : "", provaArquivoId: prova } : x)) };
    const linha = await repo.atualizarCompromisso(tx, empresaId, id, { subtarefas: subs.map((x) => (x.id === subId ? novaS : x)), atualizadoPor: eu });
    if (concluida) await registrarHoraFora(tx, perfil, id, new Date(agora), { atividadeId: sa.id, remuneracao: remuneracaoFora(c, s, sa) });
    const oc = ocorrenciaDe(linha);
    const progresso = (s.acoes ?? []).length ? (await repo.progressoDe(tx, empresaId, [id])).filter((p) => p.ocorrencia === oc) : [];
    return { c: linha, completa: concluida && !s.concluida && atividadeCompleta(novaS, progresso) };
  });
  if (r.completa) return marcarSubtarefa(perfil, id, subId, true, undefined, { completa: true });
  return respostaDe(banco, perfil, r.c);
}

/* ---------- Excluir (esconder) ---------- */

export async function excluir(perfil: PerfilSessao, id: string, versao: number) {
  const empresaId = perfil.empresa.id;
  await gravar(perfil, async (tx) => {
    const { c } = await carregar(tx, perfil, id, "excluir");
    if (c.rotinaModeloId && !c.concluida) throw invalido("Esta é a cópia de uma rotina da área: ela sai quando a pessoa sai da área ou quando o modelo é excluído.");
    await conferirVersao(tx, perfil, c, versao);
    await repo.atualizarCompromisso(tx, empresaId, id, { excluidoEm: new Date(), excluidoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
    await repo.excluirRelacoesDe(tx, empresaId, [id]);
  });
}

/** "Limpar" do Lembretes: esconde os concluídos (de uma lista ou de todas) que a pessoa pode excluir. */
export async function limparConcluidos(perfil: PerfilSessao, grupoId?: string) {
  const empresaId = perfil.empresa.id;
  return gravar(perfil, async (tx) => {
    // As cópias de rotina (e os retratos delas) ficam: são o histórico de cada pessoa (0016).
    const itens = (await repo.concluidosVisiveis(tx, empresaId, perfil.usuarioId, grupoId)).filter((c) => !c.rotinaModeloId);
    const ps = await repo.participantesDe(tx, empresaId, itens.map((c) => c.id));
    const ids = itens
      .filter((c) => acessoDe(c, pessoasDe(ps.filter((p) => p.compromissoId === c.id)), perfil.usuarioId).excluir)
      .map((c) => c.id);
    const agora = new Date();
    for (const id of ids) await repo.atualizarCompromisso(tx, empresaId, id, { excluidoEm: agora, excluidoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
    await repo.excluirRelacoesDe(tx, empresaId, ids);
    return { excluidos: ids.length };
  });
}
