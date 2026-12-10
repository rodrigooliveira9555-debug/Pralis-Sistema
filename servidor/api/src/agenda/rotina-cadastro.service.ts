import { compromissoCriacaoSchema, diaNegocio, type PerfilSessao } from "@cicluz/shared";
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
 * - `tirar`: o modelo é escondido; as cópias somem na sincronização.
 * Quem chama confere a regra do cadastro e chama sincronizarRotinas depois (fora da transação, como o controller da Agenda).
 */

export type RotinaDeCadastro = {
  id: string;
  vinculoRef: string;
  titulo: string;
  notas: string;
  areaId: string;
  cargoIds: string[];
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
    etiquetas: c?.etiquetas ?? [], subtarefas: r.atividades.map((a) => ({ id: a.id, titulo: a.titulo })), pessoas,
    avaliacaoTipo: c?.avaliacaoTipo ?? "", areaId: r.areaId, rotinaArea: true, rotinaCargoIds: r.cargoIds
  });
  if (!c) {
    const m = montar(form, null, donoId);
    const ordem = (await repo.maiorOrdem(tx, empresaId, listaId)) + 1;
    const criou = await repo.inserirCompromisso(tx, {
      ...m.linha, empresaId, id: r.id, vinculoRef: r.vinculoRef, gestorId: donoId, ordem: String(ordem), criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId
    });
    if (!criou) throw conflito("Este identificador já foi usado. Recarregue e tente de novo.", "AGENDA_ID_EM_USO");
    await repo.trocarParticipantes(tx, empresaId, r.id, perfil.usuarioId, m.pessoas);
    return { id: r.id, criado: true };
  }
  const notas = (await repo.avaliacoesDe(tx, empresaId, [c.id])).length;
  const acesso = { ver: true, editar: true, concluir: false, excluir: true, gestor: true, responsavel: false };
  const m = montar(form, { c, pessoas, acesso, notas }, c.gestorId);
  await repo.atualizarCompromisso(tx, empresaId, c.id, {
    ...m.linha, atualizadoPor: perfil.usuarioId,
    ...(c.grupoId !== listaId ? { ordem: String((await repo.maiorOrdem(tx, empresaId, listaId)) + 1) } : {}),
    ...(c.excluidoEm ? { excluidoEm: null, excluidoPor: null } : {})
  });
  if (m.pessoasMudaram) await repo.trocarParticipantes(tx, empresaId, c.id, perfil.usuarioId, m.pessoas);
  if (m.limparSoneca) await repo.limparAdiamentos(tx, empresaId, c.id);
  return { id: c.id, criado: false };
}

/** Grava (cria ou atualiza) e tira os modelos do cadastro numa transação só. `depois` roda na mesma transação (a auditoria do cadastro). */
export async function gravarRotinasDeCadastro(
  perfil: PerfilSessao,
  e: { gravar: RotinaDeCadastro[]; tirar: string[] },
  depois?: (tx: TransacaoBanco) => Promise<void>
) {
  if (!podeMarcarRotina(perfil)) throw proibido("Marcar rotina da área é do administrador ou de quem gerencia pessoas.", "AGENDA_SEM_ACESSO");
  const empresaId = perfil.empresa.id;
  // A ficha agiu: a rotina vai mesmo fora do expediente de quem clicou (o bloqueio é para usar a Agenda, como as tarefas das telas).
  return gravar(perfil, { semExpediente: true }, async (tx) => {
    const gravados: { id: string; criado: boolean }[] = [];
    if (e.gravar.length) {
      const lista = await garantirListaDoSistema(tx, perfil, ROTINA_DO_SETOR);
      for (const r of e.gravar) gravados.push(await gravarUma(tx, perfil, r, lista.id, lista.donoId));
    }
    let tirados = 0;
    for (const ref of e.tirar) {
      const c = await rr.porVinculo(tx, empresaId, ref);
      if (!c || c.excluidoEm || !c.rotinaArea) continue;
      await repo.atualizarCompromisso(tx, empresaId, c.id, { excluidoEm: new Date(), excluidoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
      await repo.excluirRelacoesDe(tx, empresaId, [c.id]);
      tirados++;
    }
    if (depois) await depois(tx);
    return { gravados, tirados };
  });
}

/** Os modelos abertos de um cadastro (pelo prefixo do vínculo), com quantas pessoas recebem cada um agora. */
export async function rotinasDeCadastro(empresaId: string, prefixo: string) {
  const modelos = await rr.modelosPorPrefixo(banco, empresaId, prefixo);
  const copias = await rr.copiasAbertasPorModelo(banco, empresaId, modelos.map((m) => m.id));
  return modelos.map((m) => ({
    id: m.id,
    vinculoRef: m.vinculoRef ?? "",
    areaId: m.areaId ?? "",
    atividades: subtarefasDe(m).map((s) => s.titulo),
    pessoas: copias.get(m.id) ?? 0,
    atualizadoEm: m.atualizadoEm.toISOString()
  }));
}
