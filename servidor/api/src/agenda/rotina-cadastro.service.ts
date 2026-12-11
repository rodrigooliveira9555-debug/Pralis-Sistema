import { randomUUID } from "node:crypto";
import { compromissoCriacaoSchema, diaNegocio, RotinaSetor as RS, type PerfilSessao } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, proibido } from "../erros.ts";
import * as repo from "./compromissos.repository.ts";
import { gravar, montar, podeMarcarRotina, subtarefasDe } from "./compromissos.service.ts";
import { garantirListaDoSistema, ROTINA_DO_SETOR } from "./listas-do-sistema.ts";
import * as rr from "./rotina.repository.ts";

/*
 * Rotina que nasce de um cadastro (hoje: a ficha do cargo, DP 14.5, D5 de 10/12/2026). É o modelo "rotina por área e cargo" de
 * sempre (0016/0021; rotina-area.service.ts faz as cópias), gravado aqui porque quem manda nele é o cadastro, não a Agenda:
 * - fica na lista do sistema "Rotina do setor", todo dia, sem hora; gestor = dono da lista (o administrador), como as tarefas das
 *   telas: o gerente que levou a rotina não vira gestor, e outro gerente pode atualizá-la depois;
 * - o cadastro manda no modelo inteiro (título, notas, atividades, área, cargos e repetição); o que for mudado à mão na Agenda volta
 *   ao que o cadastro diz na próxima gravação. As pessoas (só veem o modelo) e o tipo de avaliação ficam como estão;
 * - a atividade com o mesmo id guarda o que cada pessoa já marcou na cópia (atividadesDaCopia casa pelo id);
 * - um vínculo por modelo (vinculoRef, índice único): pedir duas vezes, ou de dois aparelhos, atualiza o mesmo modelo;
 * - o modelo que o cadastro não quer mais é escondido; as cópias somem na sincronização.
 * Quem chama confere a regra do cadastro e chama sincronizarRotinas depois (fora da transação, como o controller da Agenda).
 */

export type RotinaDeCadastro = {
  vinculoRef: string;
  titulo: string;
  notas: string;
  areaId: string;
  cargoIds: string[];
  /** Rotina da vaga (0071): só quem está no posto recebe. Nulo = área + cargos. */
  postoId?: string | null;
  atividades: { id: string; titulo: string }[];
};

const DIARIA = { tipo: "dia", intervalo: 1, unidade: "dia", diasSemana: [], fim: { tipo: "nunca", data: "", vezes: 0 } } as const;

async function gravarUma(tx: TransacaoBanco, perfil: PerfilSessao, r: RotinaDeCadastro, listaId: string, donoId: string) {
  const empresaId = perfil.empresa.id;
  const c = await rr.porVinculo(tx, empresaId, r.vinculoRef);
  const pessoas = c
    ? (await repo.participantesDe(tx, empresaId, [c.id])).map((p) => ({ id: p.usuarioId, responsavel: p.responsavel, ver: p.ver, editar: p.editar, concluir: p.concluir, excluir: p.excluir }))
    : [];
  // O formulário inteiro, com os padrões do contrato da Agenda (o id vai à parte, na linha).
  const form = compromissoCriacaoSchema.omit({ id: true }).parse({
    grupoId: listaId, titulo: r.titulo, notas: r.notas,
    // Rotina escondida que volta começa hoje (as cópias também: rotina-area.service.ts, "reativar").
    data: c && !c.excluidoEm && c.data ? c.data : diaNegocio(new Date()), hora: "", horaFim: "", repeticao: DIARIA, alerta: null,
    etiquetas: c?.etiquetas ?? [],
    // A ficha manda também no que a Agenda guardaria por id (executor, supervisores, ações, subatividades): volta ao padrão.
    subtarefas: r.atividades.map((a) => ({ id: a.id, titulo: a.titulo, executorId: "", supervisorIds: [], acoes: [], subatividades: [] })), pessoas,
    avaliacaoTipo: c?.avaliacaoTipo ?? "", areaId: r.areaId, rotinaArea: true, rotinaCargoIds: r.cargoIds
  });
  if (!c) {
    // Id do servidor, que ninguém adivinha (quem repete o pedido é achado pelo vínculo, que tem índice único).
    const id = "rotsetor-" + randomUUID();
    const m = montar(form, null, donoId);
    const ordem = (await repo.maiorOrdem(tx, empresaId, listaId)) + 1;
    const criou = await repo.inserirCompromisso(tx, {
      ...m.linha, empresaId, id, vinculoRef: r.vinculoRef, rotinaPostoId: r.postoId ?? null, gestorId: donoId, ordem: String(ordem), criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId
    });
    if (!criou) throw conflito("Este identificador já foi usado. Recarregue e tente de novo.", "AGENDA_ID_EM_USO");
    await repo.trocarParticipantes(tx, empresaId, id, perfil.usuarioId, m.pessoas);
    return { id, criado: true };
  }
  const notas = (await repo.avaliacoesDe(tx, empresaId, [c.id])).length;
  const acesso = { ver: true, editar: true, concluir: false, excluir: true, gestor: true, responsavel: false };
  const m = montar(form, { c, pessoas, acesso, notas }, c.gestorId);
  await repo.atualizarCompromisso(tx, empresaId, c.id, {
    ...m.linha, rotinaPostoId: r.postoId ?? null, atualizadoPor: perfil.usuarioId,
    ...(c.grupoId !== listaId ? { ordem: String((await repo.maiorOrdem(tx, empresaId, listaId)) + 1) } : {}),
    ...(c.excluidoEm ? { excluidoEm: null, excluidoPor: null } : {})
  });
  if (m.pessoasMudaram) await repo.trocarParticipantes(tx, empresaId, c.id, perfil.usuarioId, m.pessoas);
  if (m.limparSoneca) await repo.limparAdiamentos(tx, empresaId, c.id);
  return { id: c.id, criado: false };
}

export type ModeloDeCadastro = Awaited<ReturnType<typeof rotinasDeCadastro>>[number];

/**
 * Grava (cria ou atualiza) os modelos do cadastro e tira os que ele não quer mais, numa transação só, com a Agenda travada: o que
 * existe (`antes`) é lido já dentro da trava, então dois aparelhos ao mesmo tempo não deixam sobra. Os modelos são os do prefixo
 * do vínculo; sai o que não está em `gravar`. `depois` roda na mesma transação, com o retrato de antes (a auditoria do cadastro).
 */
export async function gravarRotinasDeCadastro(
  perfil: PerfilSessao,
  e: { prefixo: string; gravar: RotinaDeCadastro[] },
  depois?: (tx: TransacaoBanco, antes: ModeloDeCadastro[]) => Promise<void>
) {
  if (!podeMarcarRotina(perfil)) throw proibido("Marcar rotina da área é do administrador ou de quem gerencia pessoas.", "AGENDA_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  // A ficha agiu: a rotina vai mesmo fora do expediente de quem clicou (o bloqueio é para usar a Agenda, como as tarefas das telas).
  return gravar(perfil, { semExpediente: true }, async (tx) => {
    const antes = await rotinasDeCadastro(empresaId, e.prefixo, tx);
    const gravados: { id: string; criado: boolean }[] = [];
    if (e.gravar.length) {
      const lista = await garantirListaDoSistema(tx, perfil, ROTINA_DO_SETOR);
      for (const r of e.gravar) gravados.push(await gravarUma(tx, perfil, r, lista.id, lista.donoId));
    }
    const ficam = new Set(e.gravar.map((r) => r.vinculoRef));
    const sair = antes.filter((m) => !ficam.has(m.vinculoRef));
    for (const m of sair) {
      await repo.atualizarCompromisso(tx, empresaId, m.id, { excluidoEm: new Date(), excluidoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
      await repo.excluirRelacoesDe(tx, empresaId, [m.id]);
    }
    if (depois) await depois(tx, antes);
    return { gravados, tirados: sair.length };
  });
}

/**
 * O progresso de hoje de cada pessoa em cada modelo (RS.progressoDaCopia): lê as cópias abertas e os retratos de hoje. A pessoa é a
 * conta da cópia (rotina:<modelo>:<usuário>), com o nome do Acesso.
 */
export async function progressoDosModelos(empresaId: string, modeloIds: string[], hoje = diaNegocio(new Date())) {
  const copias = await rr.copiasDosModelos(banco, empresaId, modeloIds);
  const [conclusoes, contas] = await Promise.all([rr.conclusoesDoDia(banco, empresaId, copias.map((c) => c.id), hoje), rr.contas(empresaId)]);
  const nomes = new Map(contas.map((c) => [c.id, c.nome]));
  const porModelo = new Map<string, RS.ProgressoDaPessoa[]>();
  for (const c of copias) {
    const usuarioId = (c.vinculoRef ?? "").split(":").slice(2).join(":");
    const atividades = Array.isArray(c.subtarefas) ? (c.subtarefas as { concluida?: boolean }[]) : [];
    const p = RS.progressoDaCopia({ data: c.data, atividades }, hoje, conclusoes.get(c.id)?.toISOString() ?? null);
    const lista = porModelo.get(c.modeloId ?? "") ?? [];
    lista.push({ usuarioId, nome: nomes.get(usuarioId) ?? "Conta fora do Acesso", ...p });
    porModelo.set(c.modeloId ?? "", lista);
  }
  return { hoje, porModelo: new Map([...porModelo].map(([k, l]) => [k, RS.ordenarProgresso(l)])) };
}

/** Os modelos abertos de um cadastro (pelo prefixo do vínculo), com quantas pessoas recebem cada um agora. */
export async function rotinasDeCadastro(empresaId: string, prefixo: string, ex: typeof banco | TransacaoBanco = banco) {
  const modelos = await rr.modelosPorPrefixo(ex, empresaId, prefixo);
  const copias = await rr.copiasAbertasPorModelo(ex, empresaId, modelos.map((m) => m.id));
  return modelos.map((m) => ({
    id: m.id,
    vinculoRef: m.vinculoRef ?? "",
    areaId: m.areaId ?? "",
    atividades: subtarefasDe(m).map((s) => s.titulo),
    pessoas: copias.get(m.id) ?? 0,
    atualizadoEm: m.atualizadoEm.toISOString()
  }));
}
