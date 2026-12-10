import { and, asc, eq, inArray, isNull, lt, ne, or, sql, desc } from "drizzle-orm";
import {
  agendaAcoesProgresso,
  agendaArquivos,
  agendaAdiamentos,
  agendaAvaliacoes,
  agendaAvaliacoesTerceiros,
  agendaColunas,
  agendaCompromissos,
  agendaEstado,
  agendaGrupoMembros,
  agendaGrupos,
  agendaParticipantes,
  agendaRelacoes,
  colaboradorPostos,
  colaboradoresAcesso,
  locais,
  perfisUsuarios,
  postos
} from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Agenda nas tabelas da 0007: só SQL. A regra (quem pode o quê, validação, repetição) fica no service.

export type LinhaCompromisso = typeof agendaCompromissos.$inferSelect;
export type NovoCompromisso = typeof agendaCompromissos.$inferInsert;
export type LinhaParticipante = typeof agendaParticipantes.$inferSelect;
export type LinhaAvaliacao = typeof agendaAvaliacoes.$inferSelect;
export type LinhaGrupo = typeof agendaGrupos.$inferSelect;
type Executor = typeof banco | TransacaoBanco;

/* ---------- Estado da empresa (existe = a Agenda já está nas tabelas) ---------- */

export async function estado(ex: Executor, empresaId: string) {
  const [linha] = await ex.select({ versao: agendaEstado.versao }).from(agendaEstado).where(eq(agendaEstado.empresaId, empresaId)).limit(1);
  return linha ?? null;
}
/** Sobe o contador da empresa. Trava a linha até o fim da transação: as gravações da Agenda de uma empresa vão uma por vez. */
export async function subirVersao(tx: TransacaoBanco, empresaId: string) {
  const [linha] = await tx
    .update(agendaEstado)
    .set({ versao: sql`${agendaEstado.versao} + 1` })
    .where(eq(agendaEstado.empresaId, empresaId))
    .returning({ versao: agendaEstado.versao });
  return linha?.versao ?? null;
}

/* ---------- Compromissos ---------- */

/** Quem vê: o gestor, ou quem está nas pessoas com "ver". Excluído não aparece. */
const visivelPara = (usuarioId: string) =>
  or(
    eq(agendaCompromissos.gestorId, usuarioId),
    sql`exists (select 1 from ${agendaParticipantes} p where p.empresa_id = ${agendaCompromissos.empresaId}
                and p.compromisso_id = ${agendaCompromissos.id} and p.usuario_id = ${usuarioId} and p.ver)`
  )!;

export async function compromissosVisiveis(empresaId: string, usuarioId: string) {
  return banco
    .select()
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), isNull(agendaCompromissos.excluidoEm), visivelPara(usuarioId)));
}

/** Um compromisso (inclusive excluído). Com `travar`, segura a linha até o fim da transação. */
export async function compromisso(ex: Executor, empresaId: string, id: string, travar = false) {
  const q = ex.select().from(agendaCompromissos).where(and(eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.id, id))).limit(1);
  const [linha] = travar ? await q.for("update") : await q;
  return linha ?? null;
}

/** O arquivo é deste compromisso? (prova de atividade concluída, P-58) */
export async function arquivoDoCompromisso(ex: Executor, empresaId: string, compromissoId: string, arquivoId: string) {
  const [a] = await ex
    .select({ id: agendaArquivos.id })
    .from(agendaArquivos)
    .where(and(eq(agendaArquivos.empresaId, empresaId), eq(agendaArquivos.compromissoId, compromissoId), eq(agendaArquivos.id, arquivoId)))
    .limit(1);
  return Boolean(a);
}

/* ---------- Ação programada (0012, P-53) ---------- */

/** Progresso das ações programadas dos compromissos (todas as ocorrências guardadas). */
export async function progressoDe(ex: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return [];
  return ex
    .select({
      compromissoId: agendaAcoesProgresso.compromissoId, ocorrencia: agendaAcoesProgresso.ocorrencia,
      atividadeId: agendaAcoesProgresso.atividadeId, acaoId: agendaAcoesProgresso.acaoId, feitas: agendaAcoesProgresso.feitas
    })
    .from(agendaAcoesProgresso)
    .where(and(eq(agendaAcoesProgresso.empresaId, empresaId), inArray(agendaAcoesProgresso.compromissoId, ids)));
}

/** Compromissos abertos com alguma atividade que espera esta ação (0014; as cópias concluídas de repetições ficam de fora). */
export async function abertosComAcao(ex: Executor, empresaId: string, acao: string) {
  return ex
    .select()
    .from(agendaCompromissos)
    .where(and(
      eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.concluida, false), isNull(agendaCompromissos.excluidoEm), isNull(agendaCompromissos.origemId),
      // O modelo de uma rotina não conta ação (quem faz são as cópias, 0016).
      eq(agendaCompromissos.rotinaArea, false),
      sql`${agendaCompromissos.subtarefas} @> ${JSON.stringify([{ acoes: [{ acao }] }])}::jsonb`
    ));
}

/** Soma n ao progresso de uma ação de uma atividade na ocorrência e devolve o total. */
export async function somarProgresso(tx: TransacaoBanco, empresaId: string, compromissoId: string, ocorrencia: string, atividadeId: string, acaoId: string, n: number) {
  const [l] = await tx
    .insert(agendaAcoesProgresso)
    .values({ empresaId, compromissoId, ocorrencia, atividadeId, acaoId, feitas: n })
    .onConflictDoUpdate({
      target: [agendaAcoesProgresso.empresaId, agendaAcoesProgresso.compromissoId, agendaAcoesProgresso.ocorrencia, agendaAcoesProgresso.atividadeId, agendaAcoesProgresso.acaoId],
      set: { feitas: sql`${agendaAcoesProgresso.feitas} + ${n}`, atualizadoEm: new Date() }
    })
    .returning({ feitas: agendaAcoesProgresso.feitas });
  return l?.feitas ?? n;
}

/* ---------- Rotina por área (0016, P-58) ---------- */

/** Modelos de rotina ativos (o retrato de uma repetição nunca é modelo). */
export async function modelosDeRotina(ex: Executor, empresaId: string) {
  return ex.select().from(agendaCompromissos).where(and(
    eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.rotinaArea, true), isNull(agendaCompromissos.excluidoEm), isNull(agendaCompromissos.origemId)
  ));
}

/** Cópias de rotina (inclusive escondidas), sem os retratos das repetições. */
export async function copiasDeRotina(ex: Executor, empresaId: string) {
  return ex.select().from(agendaCompromissos).where(and(
    eq(agendaCompromissos.empresaId, empresaId), sql`${agendaCompromissos.rotinaModeloId} is not null`, isNull(agendaCompromissos.origemId)
  ));
}

/** A árvore do DES - Área / Setor / Local (id e pai). */
export async function locaisDaEmpresa(ex: Executor, empresaId: string) {
  return ex.select({ id: locais.id, paiId: locais.paiId }).from(locais).where(eq(locais.empresaId, empresaId));
}

/** Contas ativas ligadas a colaboradores ativos da MESMA empresa, com as áreas do colaborador. */
export async function contasComAreas(ex: Executor, empresaId: string) {
  // postoId e postoCargoId: o posto aberto da pessoa e o cargo dele hoje (rotina por vaga, 0071); null se está sem posto.
  return ex
    .select({
      usuarioId: perfisUsuarios.usuarioId,
      areaIds: colaboradoresAcesso.areaIds,
      cargoId: colaboradoresAcesso.cargoId,
      postoId: colaboradorPostos.postoId,
      postoCargoId: postos.cargoId
    })
    .from(perfisUsuarios)
    .innerJoin(colaboradoresAcesso, and(eq(colaboradoresAcesso.id, perfisUsuarios.colaboradorId), eq(colaboradoresAcesso.empresaId, perfisUsuarios.empresaId)))
    .leftJoin(
      colaboradorPostos,
      and(eq(colaboradorPostos.empresaId, perfisUsuarios.empresaId), eq(colaboradorPostos.colaboradorId, perfisUsuarios.colaboradorId), isNull(colaboradorPostos.fim))
    )
    .leftJoin(postos, and(eq(postos.empresaId, colaboradorPostos.empresaId), eq(postos.id, colaboradorPostos.postoId)))
    .where(and(eq(perfisUsuarios.empresaId, empresaId), eq(perfisUsuarios.ativo, true), eq(colaboradoresAcesso.ativo, true)));
}

/** Quantas cópias abertas (não escondidas) cada modelo tem. */
export async function copiasPorModelo(ex: Executor, empresaId: string, modelos: string[]) {
  if (!modelos.length) return [];
  return ex
    .select({ modeloId: agendaCompromissos.rotinaModeloId, total: sql<number>`count(*)::int` })
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), inArray(agendaCompromissos.rotinaModeloId, modelos), isNull(agendaCompromissos.excluidoEm), isNull(agendaCompromissos.origemId)))
    .groupBy(agendaCompromissos.rotinaModeloId);
}

export async function inserirCompromisso(tx: TransacaoBanco, linha: NovoCompromisso) {
  const r = await tx.insert(agendaCompromissos).values(linha).onConflictDoNothing().returning({ id: agendaCompromissos.id });
  return r.length > 0;
}

export async function atualizarCompromisso(tx: TransacaoBanco, empresaId: string, id: string, dados: Partial<NovoCompromisso>) {
  const [linha] = await tx
    .update(agendaCompromissos)
    .set({ ...dados, versao: sql`${agendaCompromissos.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.id, id)))
    .returning();
  return linha!;
}

export async function maiorOrdem(tx: TransacaoBanco, empresaId: string, grupoId: string) {
  const [linha] = await tx
    .select({ maior: sql<string | null>`max(${agendaCompromissos.ordem})` })
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.grupoId, grupoId)));
  return Number(linha?.maior ?? 0);
}

/** Ordem de quem vem antes de `antesDe` na mesma lista (para pôr o compromisso entre os dois). */
export async function ordemAnterior(tx: TransacaoBanco, empresaId: string, grupoId: string, ordemDoAlvo: string, ignorarId: string) {
  const [linha] = await tx
    .select({ ordem: agendaCompromissos.ordem })
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.grupoId, grupoId), lt(agendaCompromissos.ordem, ordemDoAlvo),
      ne(agendaCompromissos.id, ignorarId), isNull(agendaCompromissos.excluidoEm)))
    .orderBy(desc(agendaCompromissos.ordem))
    .limit(1);
  return linha ? Number(linha.ordem) : null;
}

export async function copiaDaOcorrencia(tx: TransacaoBanco, empresaId: string, origemId: string, ocorrencia: string) {
  const [linha] = await tx
    .select({ id: agendaCompromissos.id })
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), eq(agendaCompromissos.origemId, origemId), eq(agendaCompromissos.ocorrencia, ocorrencia)))
    .limit(1);
  return linha?.id ?? null;
}

export async function concluidosVisiveis(tx: TransacaoBanco, empresaId: string, usuarioId: string, grupoId?: string) {
  return tx
    .select()
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), isNull(agendaCompromissos.excluidoEm), eq(agendaCompromissos.concluida, true),
      grupoId ? eq(agendaCompromissos.grupoId, grupoId) : undefined, visivelPara(usuarioId)));
}

/* ---------- Pessoas, notas e soneca ---------- */

export async function participantesDe(ex: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return [] as LinhaParticipante[];
  return ex
    .select()
    .from(agendaParticipantes)
    .where(and(eq(agendaParticipantes.empresaId, empresaId), inArray(agendaParticipantes.compromissoId, ids)))
    .orderBy(asc(agendaParticipantes.ordem));
}

export async function trocarParticipantes(
  tx: TransacaoBanco, empresaId: string, compromissoId: string, criadoPor: string,
  pessoas: Array<{ id: string; responsavel: boolean; ver: boolean; editar: boolean; concluir: boolean; excluir: boolean }>
) {
  await tx.delete(agendaParticipantes).where(and(eq(agendaParticipantes.empresaId, empresaId), eq(agendaParticipantes.compromissoId, compromissoId)));
  if (!pessoas.length) return;
  await tx.insert(agendaParticipantes).values(pessoas.map((p, ordem) => ({
    empresaId, compromissoId, usuarioId: p.id, responsavel: p.responsavel, ver: p.ver, editar: p.editar, concluir: p.concluir, excluir: p.excluir, ordem, criadoPor
  })));
}

/** Notas dos fornecedores/prestadores (0021) dos compromissos. */
export async function avaliacoesTerceirosDe(ex: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return [] as Array<typeof agendaAvaliacoesTerceiros.$inferSelect>;
  return ex.select().from(agendaAvaliacoesTerceiros).where(and(eq(agendaAvaliacoesTerceiros.empresaId, empresaId), inArray(agendaAvaliacoesTerceiros.compromissoId, ids)));
}
export async function inserirAvaliacaoTerceiro(tx: TransacaoBanco, linha: typeof agendaAvaliacoesTerceiros.$inferInsert) {
  await tx.insert(agendaAvaliacoesTerceiros).values(linha);
}

export async function avaliacoesDe(ex: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return [] as LinhaAvaliacao[];
  return ex
    .select()
    .from(agendaAvaliacoes)
    .where(and(eq(agendaAvaliacoes.empresaId, empresaId), inArray(agendaAvaliacoes.compromissoId, ids)))
    .orderBy(asc(agendaAvaliacoes.em));
}

export async function adiamentosDe(ex: Executor, empresaId: string, usuarioId: string, ids: string[]) {
  if (!ids.length) return [] as Array<{ compromissoId: string; ate: Date }>;
  return ex
    .select({ compromissoId: agendaAdiamentos.compromissoId, ate: agendaAdiamentos.ate })
    .from(agendaAdiamentos)
    .where(and(eq(agendaAdiamentos.empresaId, empresaId), eq(agendaAdiamentos.usuarioId, usuarioId), inArray(agendaAdiamentos.compromissoId, ids)));
}

/** Mudou quando ou o alerta: a soneca de todos deixa de valer. */
export async function limparAdiamentos(tx: TransacaoBanco, empresaId: string, compromissoId: string) {
  await tx.delete(agendaAdiamentos).where(and(eq(agendaAdiamentos.empresaId, empresaId), eq(agendaAdiamentos.compromissoId, compromissoId)));
}

/** Dos ids pedidos, quais são contas da empresa (pessoa da agenda = conta da mesma empresa). */
export async function contasDaEmpresa(ex: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const r = await ex
    .select({ id: perfisUsuarios.usuarioId })
    .from(perfisUsuarios)
    .where(and(eq(perfisUsuarios.empresaId, empresaId), inArray(perfisUsuarios.usuarioId, ids)));
  return new Set(r.map((x) => x.id));
}

/* ---------- Grupos, colunas e ligações (leitura) ---------- */

export async function grupo(ex: Executor, empresaId: string, id: string) {
  const [linha] = await ex.select().from(agendaGrupos).where(and(eq(agendaGrupos.empresaId, empresaId), eq(agendaGrupos.id, id))).limit(1);
  return linha ?? null;
}

export async function ehMembro(ex: Executor, empresaId: string, grupoId: string, usuarioId: string) {
  const [linha] = await ex
    .select({ u: agendaGrupoMembros.usuarioId })
    .from(agendaGrupoMembros)
    .where(and(eq(agendaGrupoMembros.empresaId, empresaId), eq(agendaGrupoMembros.grupoId, grupoId), eq(agendaGrupoMembros.usuarioId, usuarioId)))
    .limit(1);
  return Boolean(linha);
}

export async function gruposAtivos(empresaId: string) {
  return banco
    .select()
    .from(agendaGrupos)
    .where(and(eq(agendaGrupos.empresaId, empresaId), isNull(agendaGrupos.excluidoEm)))
    .orderBy(asc(agendaGrupos.ordem), asc(agendaGrupos.criadoEm));
}

export async function gruposDoMembro(empresaId: string, usuarioId: string) {
  const r = await banco
    .select({ grupoId: agendaGrupoMembros.grupoId })
    .from(agendaGrupoMembros)
    .where(and(eq(agendaGrupoMembros.empresaId, empresaId), eq(agendaGrupoMembros.usuarioId, usuarioId)));
  return new Set(r.map((x) => x.grupoId));
}

export async function colunas(ex: Executor, empresaId: string) {
  return ex.select().from(agendaColunas).where(eq(agendaColunas.empresaId, empresaId)).orderBy(asc(agendaColunas.ordem), asc(agendaColunas.criadoEm));
}

export async function coluna(ex: Executor, empresaId: string, id: string) {
  const [linha] = await ex.select().from(agendaColunas).where(and(eq(agendaColunas.empresaId, empresaId), eq(agendaColunas.id, id))).limit(1);
  return linha ?? null;
}

export async function relacoes(empresaId: string) {
  return banco.select().from(agendaRelacoes).where(eq(agendaRelacoes.empresaId, empresaId));
}

/** O compromisso saiu: as ligações do mapa que tocam nele saem junto. */
export async function excluirRelacoesDe(tx: TransacaoBanco, empresaId: string, ids: string[]) {
  if (!ids.length) return;
  await tx.delete(agendaRelacoes).where(and(eq(agendaRelacoes.empresaId, empresaId), or(inArray(agendaRelacoes.deId, ids), inArray(agendaRelacoes.paraId, ids))));
}
