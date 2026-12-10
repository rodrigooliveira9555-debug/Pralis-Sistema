import { createHash } from "node:crypto";
import { AgendaRegras as R, RotinaSetor as RS } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import * as repo from "./compromissos.repository.ts";
import type { LinhaCompromisso, LinhaParticipante, NovoCompromisso } from "./compromissos.repository.ts";
import { paraRegra, subtarefasDe, type Subtarefa } from "./compromissos.service.ts";
import { horaLocal } from "./rotina.regras.ts";

// Rotina por área (0016, P-58; Zé 30/11/2026, a partir do áudio do Rodrigo de 27/11): o compromisso marcado como rotina de
// uma área é o MODELO; cada pessoa da área e das subáreas (conta ativa ligada a um colaborador ativo cujo area_ids cai
// nela) recebe a SUA CÓPIA e conclui a sua (Desempenho por pessoa). Defesas do pré-mortem de 30/11/2026:
// - id e referência fixos por (modelo, pessoa): quem sai tem a cópia aberta escondida; quem volta a tem REATIVADA (nunca
//   inserida de novo), começando na primeira ocorrência a partir de hoje;
// - propaga só o que é DEFINIÇÃO do modelo, quando a cópia está numa versão anterior; nunca o estado (feito, prova,
//   progresso, data que já avançou); cópia concluída sem repetição é histórico e não se toca;
// - área que não existe mais no cadastro: congela (não esconde nada); esconder muita cópia de uma vez é barrado e registrado;
// - compara fora e grava dentro da trava da Agenda (linha de agenda_estado), recalculando o plano lá dentro;
// - os retratos das repetições (origem_id) ficam de fora (histórico e Desempenho).

const LIMITE_REMOCAO = (abertas: number) => Math.max(5, Math.floor(abertas / 2));
export const idDaCopia = (modeloId: string, usuarioId: string) => "rot-" + createHash("sha256").update(modeloId + "|" + usuarioId).digest("hex").slice(0, 32);
const refDaCopia = (modeloId: string, usuarioId: string) => `rotina:${modeloId}:${usuarioId}`;
const usuarioDaCopia = (c: Pick<LinhaCompromisso, "vinculoRef">) => (c.vinculoRef ?? "").split(":").slice(2).join(":");

type Conta = { usuarioId: string; areaIds: string[]; cargoId?: string | null; postoId?: string | null };
type Local = { id: string; paiId: string | null };

/**
 * Quem é da área (e das subáreas) e, com cargos escolhidos, tem um deles (0021). null: a área não existe no cadastro — a
 * rotina congela.
 */
export function membrosDaArea(areaId: string, locais: Local[], contas: Conta[], cargoIds: string[] = []): Set<string> | null {
  if (!locais.some((l) => l.id === areaId)) return null;
  const sub = new Set([areaId]);
  for (let mudou = true; mudou; ) {
    mudou = false;
    for (const l of locais) if (l.paiId && sub.has(l.paiId) && !sub.has(l.id)) { sub.add(l.id); mudou = true; }
  }
  const cargos = new Set(cargoIds);
  return new Set(contas.filter((c) => (c.areaIds ?? []).some((a) => sub.has(a)) && (!cargos.size || (c.cargoId != null && cargos.has(c.cargoId)))).map((c) => c.usuarioId));
}

/**
 * Quem recebe o modelo (rotina por vaga, 0071; P-81 D3/D4, Marco 10/12/2026): o modelo da vaga (rotinaPostoId) vai só para quem
 * está no posto; a rotina do cargo da ficha (DP 14.5) deixa de fora quem está numa vaga com rotina própria (a da vaga substitui a do
 * cargo). As outras rotinas por área seguem membrosDaArea. null: a área não existe no cadastro — a rotina congela.
 */
export function membrosDoModelo(
  m: Pick<LinhaCompromisso, "areaId" | "rotinaCargoIds" | "rotinaPostoId" | "vinculoRef">,
  locais: Local[],
  contas: Conta[],
  postosComRotina: ReadonlySet<string>
): Set<string> | null {
  const daArea = membrosDaArea(m.areaId!, locais, contas, m.rotinaCargoIds ?? []);
  if (!daArea) return null;
  if (m.rotinaPostoId) return new Set(contas.filter((c) => c.postoId === m.rotinaPostoId).map((c) => c.usuarioId));
  if (!RS.ehRotinaDoCargo(m.vinculoRef)) return daArea;
  const naVaga = new Set(contas.filter((c) => c.postoId && postosComRotina.has(c.postoId)).map((c) => c.usuarioId));
  return new Set([...daArea].filter((u) => !naVaga.has(u)));
}

/** A primeira ocorrência a partir de hoje (quem entra depois não começa com dias atrasados). */
function primeiraData(m: LinhaCompromisso, hoje: string): string | null {
  if (!m.data || !m.repeticaoTipo || m.data >= hoje) return m.data;
  let atual: LinhaCompromisso = { ...m };
  for (let i = 0; i < 3000 && atual.data! < hoje; i++) {
    const p = R.proxima(paraRegra(atual, [], []));
    if (!p) break;
    atual = { ...atual, data: p.data, hora: p.hora || atual.hora, repeticaoFeitas: atual.repeticaoFeitas + 1 };
  }
  return atual.data;
}

/** O que é definição do modelo (vai para as cópias); o estado de cada cópia não está aqui (nem a bandeira: é da pessoa). */
const definicao = (m: LinhaCompromisso) => ({
  grupoId: m.grupoId, titulo: m.titulo, notas: m.notas, url: m.url, local: m.local, localLat: m.localLat, localLng: m.localLng,
  localAviso: m.localAviso, localRaio: m.localRaio, hora: m.hora, horaFim: m.horaFim, alertaMinutos: m.alertaMinutos,
  prioridade: m.prioridade, etiquetas: m.etiquetas, avaliacaoTipo: m.avaliacaoTipo, horaForaTipo: m.horaForaTipo,
  interacaoFora: m.interacaoFora, interacaoForaMinutos: m.interacaoForaMinutos,
  vinculoTela: m.vinculoTela, vinculoTitulo: m.vinculoTitulo, areaId: m.areaId,
  repeticaoTipo: m.repeticaoTipo, repeticaoIntervalo: m.repeticaoIntervalo, repeticaoUnidade: m.repeticaoUnidade,
  repeticaoDiasSemana: m.repeticaoDiasSemana, repeticaoFimTipo: m.repeticaoFimTipo, repeticaoFimData: m.repeticaoFimData,
  repeticaoFimVezes: m.repeticaoFimVezes
}) satisfies Partial<NovoCompromisso>;

/** As atividades do modelo na cópia: executor = a pessoa; o que ela já fez (pelo id) fica. */
function atividadesDaCopia(m: LinhaCompromisso, usuarioId: string, antes: Subtarefa[]): Subtarefa[] {
  return subtarefasDe(m).map((s) => {
    const a = antes.find((x) => x.id === s.id);
    return {
      id: s.id, titulo: s.titulo, executorId: usuarioId, supervisorIds: s.supervisorIds ?? [], prazoDias: s.prazoDias ?? null, prazoHora: s.prazoHora ?? "",
      acoes: s.acoes ?? [], horaForaTipo: s.horaForaTipo ?? "", terceiroTipo: s.terceiroTipo ?? "", terceiroId: s.terceiroId ?? "", perfilTracos: s.perfilTracos ?? [], perfilCaracteristicas: s.perfilCaracteristicas ?? [], interacaoFora: s.interacaoFora ?? "", interacaoForaMinutos: s.interacaoForaMinutos ?? null,
      concluida: a?.concluida ?? false, concluidaEm: a?.concluidaEm ?? "", concluidaPor: a?.concluidaPor ?? "", provaArquivoId: a?.provaArquivoId ?? "",
      subatividades: (s.subatividades ?? []).map((x) => {
        const b = (a?.subatividades ?? []).find((y) => y.id === x.id);
        return {
          id: x.id, titulo: x.titulo, executorId: "", prazoDias: x.prazoDias ?? null, prazoHora: x.prazoHora ?? "", horaForaTipo: x.horaForaTipo ?? "", interacaoFora: x.interacaoFora ?? "", interacaoForaMinutos: x.interacaoForaMinutos ?? null,
          concluida: b?.concluida ?? false, concluidaEm: b?.concluidaEm ?? "", concluidaPor: b?.concluidaPor ?? "", provaArquivoId: b?.provaArquivoId ?? ""
        };
      })
    };
  });
}

/** Pessoas da cópia: a pessoa (responsável, conclui) e quem participa do modelo (só vê: supervisores, acompanhantes). */
const pessoasDaCopia = (doModelo: LinhaParticipante[], usuarioId: string) => [
  { id: usuarioId, responsavel: true, ver: true, editar: false, concluir: true, excluir: false },
  ...doModelo.filter((p) => p.usuarioId !== usuarioId).map((p) => ({ id: p.usuarioId, responsavel: false, ver: true, editar: false, concluir: false, excluir: false }))
];

type Passo =
  | { tipo: "criar"; modelo: LinhaCompromisso; usuarioId: string }
  | { tipo: "reativar"; modelo: LinhaCompromisso; copia: LinhaCompromisso }
  | { tipo: "atualizar"; modelo: LinhaCompromisso; copia: LinhaCompromisso }
  | { tipo: "esconder"; copia: LinhaCompromisso };

async function planejar(ex: typeof banco | TransacaoBanco, empresaId: string): Promise<Passo[]> {
  const modelos = await repo.modelosDeRotina(ex, empresaId);
  const copias = await repo.copiasDeRotina(ex, empresaId);
  if (!modelos.length && !copias.some((c) => !c.excluidoEm && !c.concluida)) return [];
  const locaisE = modelos.length ? await repo.locaisDaEmpresa(ex, empresaId) : [];
  const contas = modelos.length ? await repo.contasComAreas(ex, empresaId) : [];
  const passos: Passo[] = [];
  const modeloPorId = new Map(modelos.map((m) => [m.id, m]));
  // Cópia de modelo que não é mais rotina (excluído ou desmarcado): a aberta sai; a concluída fica (histórico).
  for (const c of copias) if (!c.excluidoEm && !c.concluida && !modeloPorId.has(c.rotinaModeloId!)) passos.push({ tipo: "esconder", copia: c });
  const postosComRotina = new Set(modelos.flatMap((m) => (m.rotinaPostoId ? [m.rotinaPostoId] : [])));
  for (const m of modelos) {
    const alvo = membrosDoModelo(m, locaisE, contas, postosComRotina);
    if (!alvo) continue; // área fora do cadastro: congela
    const minhas = copias.filter((c) => c.rotinaModeloId === m.id);
    const porUsuario = new Map(minhas.map((c) => [usuarioDaCopia(c), c]));
    const esconder = minhas.filter((c) => !c.excluidoEm && !c.concluida && !alvo.has(usuarioDaCopia(c)));
    const abertas = minhas.filter((c) => !c.excluidoEm && !c.concluida).length;
    // A trava só vale quando o modelo não mudou (a mudança veio de fora: Acesso por Tela). Mudar a área ou os cargos do
    // modelo é de propósito: as cópias de quem saiu saem.
    const modeloMudou = minhas.some((c) => !c.excluidoEm && !c.concluida && (c.rotinaModeloVersao ?? 0) < m.versao);
    if (!modeloMudou && esconder.length > LIMITE_REMOCAO(abertas)) {
      console.warn(`[agenda] rotina ${m.id}: ${esconder.length} de ${abertas} cópias sairiam de uma vez; nada foi escondido (confira o Acesso por Tela).`);
    } else {
      esconder.forEach((c) => passos.push({ tipo: "esconder", copia: c }));
    }
    for (const u of alvo) {
      const c = porUsuario.get(u);
      if (!c) passos.push({ tipo: "criar", modelo: m, usuarioId: u });
      else if (c.excluidoEm) { if (!c.concluida) passos.push({ tipo: "reativar", modelo: m, copia: c }); }
      else if ((c.rotinaModeloVersao ?? 0) < m.versao && !(c.concluida && !c.repeticaoTipo)) passos.push({ tipo: "atualizar", modelo: m, copia: c });
    }
  }
  return passos;
}

async function aplicar(tx: TransacaoBanco, empresaId: string, passos: Passo[], hoje: string) {
  const participantes = new Map<string, LinhaParticipante[]>();
  const doModelo = async (id: string) => {
    if (!participantes.has(id)) participantes.set(id, await repo.participantesDe(tx, empresaId, [id]));
    return participantes.get(id)!;
  };
  for (const p of passos) {
    if (p.tipo === "esconder") {
      await repo.atualizarCompromisso(tx, empresaId, p.copia.id, { excluidoEm: new Date(), excluidoPor: p.copia.gestorId, atualizadoPor: p.copia.gestorId });
      continue;
    }
    const m = p.modelo;
    if (p.tipo === "criar") {
      const id = idDaCopia(m.id, p.usuarioId);
      const ordem = (await repo.maiorOrdem(tx, empresaId, m.grupoId)) + 1;
      const criou = await repo.inserirCompromisso(tx, {
        ...definicao(m), sinalizado: m.sinalizado, empresaId, id, gestorId: m.gestorId, data: primeiraData(m, hoje), repeticaoAncora: m.repeticaoAncora, colunaId: m.colunaId,
        subtarefas: atividadesDaCopia(m, p.usuarioId, []), ordem: String(ordem), rotinaModeloId: m.id, rotinaModeloVersao: m.versao,
        vinculoRef: refDaCopia(m.id, p.usuarioId), criadoPor: m.gestorId, atualizadoPor: m.gestorId
      });
      if (criou) await repo.trocarParticipantes(tx, empresaId, id, m.gestorId, pessoasDaCopia(await doModelo(m.id), p.usuarioId));
      continue;
    }
    const usuarioId = usuarioDaCopia(p.copia);
    if (p.tipo === "reativar") {
      // Quem volta retoma a cópia (chat e provas antigos ficam), começando de hoje e com as atividades zeradas.
      await repo.atualizarCompromisso(tx, empresaId, p.copia.id, {
        ...definicao(m), excluidoEm: null, excluidoPor: null, concluida: false, concluidaEm: null, concluidaPor: null,
        data: primeiraData(m, hoje), repeticaoFeitas: 0, repeticaoAncora: m.repeticaoAncora, subtarefas: atividadesDaCopia(m, usuarioId, []),
        rotinaModeloVersao: m.versao, atualizadoPor: m.gestorId
      });
    } else {
      const c = p.copia;
      const dados: Partial<NovoCompromisso> = { ...definicao(m), subtarefas: atividadesDaCopia(m, usuarioId, subtarefasDe(c)), rotinaModeloVersao: m.versao, atualizadoPor: m.gestorId };
      // A data só acompanha o modelo enquanto a cópia não andou (nenhuma repetição feita).
      if (c.repeticaoFeitas === 0 && !c.concluida) Object.assign(dados, { data: primeiraData(m, hoje), repeticaoAncora: m.repeticaoAncora });
      await repo.atualizarCompromisso(tx, empresaId, c.id, dados);
      if (c.hora !== m.hora || c.alertaMinutos !== m.alertaMinutos) await repo.limparAdiamentos(tx, empresaId, c.id);
    }
    await repo.trocarParticipantes(tx, empresaId, p.copia.id, m.gestorId, pessoasDaCopia(await doModelo(m.id), usuarioId));
  }
}

/**
 * Sincroniza as rotinas da empresa. Barato quando não há nada a fazer (só lê). Quando há, trava a Agenda (sobe a versão),
 * refaz o plano lá dentro e grava. Chamada depois de mudar um compromisso e no começo da leitura da Agenda (rede de
 * segurança para quem entrou ou saiu da área pelo Acesso por Tela).
 */
export async function sincronizarRotinas(empresaId: string, momento = new Date()) {
  if (!(await planejar(banco, empresaId)).length) return false;
  const hoje = horaLocal(momento).data;
  return banco.transaction(async (tx) => {
    if ((await repo.subirVersao(tx, empresaId)) === null) return false;
    const passos = await planejar(tx, empresaId);
    await aplicar(tx, empresaId, passos, hoje);
    return passos.length > 0;
  });
}
