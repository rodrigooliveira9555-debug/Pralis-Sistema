import { and, asc, desc, eq, sql } from "drizzle-orm";
import { colaboradores, dpTreinamentoRegistros, dpTreinamentos, usuarioAutenticacao } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;

export type LinhaTreinamento = typeof dpTreinamentos.$inferSelect;
export type CamposTreinamento = Pick<
  LinhaTreinamento,
  "titulo" | "descricao" | "videoUrl" | "cargos" | "perguntas" | "ativo" | "atualizadoPor"
>;

// Quantas pessoas diferentes fizeram cada treinamento: subconsulta agrupada + left join (num subselect correlacionado o Drizzle
// escreve a coluna de fora sem o nome da tabela, e ela passaria a ser lida como coluna do registro).
export async function treinamentos(executor: Executor, empresaId: string) {
  const fizeram = executor
    .select({
      treinamentoId: dpTreinamentoRegistros.treinamentoId,
      pessoas: sql<number>`count(distinct ${dpTreinamentoRegistros.colaboradorId})::int`.as("pessoas")
    })
    .from(dpTreinamentoRegistros)
    .where(eq(dpTreinamentoRegistros.empresaId, empresaId))
    .groupBy(dpTreinamentoRegistros.treinamentoId)
    .as("fizeram");
  return executor
    .select({ t: dpTreinamentos, pessoas: sql<number>`coalesce(${fizeram.pessoas}, 0)` })
    .from(dpTreinamentos)
    .leftJoin(fizeram, eq(fizeram.treinamentoId, dpTreinamentos.id))
    .where(eq(dpTreinamentos.empresaId, empresaId))
    .orderBy(desc(dpTreinamentos.ativo), sql`lower(${dpTreinamentos.titulo})`);
}

export async function treinamento(executor: Executor, empresaId: string, id: string, travar = false) {
  const consulta = executor
    .select()
    .from(dpTreinamentos)
    .where(and(eq(dpTreinamentos.empresaId, empresaId), eq(dpTreinamentos.id, id)));
  const [l] = travar ? await consulta.for("update").limit(1) : await consulta.limit(1);
  return l ?? null;
}

export async function inserir(tx: TransacaoBanco, empresaId: string, id: string, campos: CamposTreinamento, criadoPor: string) {
  await tx.insert(dpTreinamentos).values({ empresaId, id, ...campos, criadoPor });
}

export async function atualizar(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposTreinamento) {
  const [l] = await tx
    .update(dpTreinamentos)
    .set({ ...campos, versao: sql`${dpTreinamentos.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(dpTreinamentos.empresaId, empresaId), eq(dpTreinamentos.id, id), eq(dpTreinamentos.versao, versaoBase)))
    .returning({ id: dpTreinamentos.id });
  return l ?? null;
}

export async function colaborador(executor: Executor, empresaId: string, id: string) {
  const [l] = await executor
    .select({ id: colaboradores.id, situacao: colaboradores.situacao })
    .from(colaboradores)
    .where(and(eq(colaboradores.empresaId, empresaId), eq(colaboradores.id, id)))
    .limit(1);
  return l ?? null;
}

export type NovoRegistro = Omit<typeof dpTreinamentoRegistros.$inferInsert, "id" | "empresaId" | "registradoEm">;
export async function registrar(tx: TransacaoBanco, empresaId: string, r: NovoRegistro) {
  const [l] = await tx
    .insert(dpTreinamentoRegistros)
    .values({ empresaId, ...r })
    .returning({ id: dpTreinamentoRegistros.id });
  return l!.id;
}

// Quem fez, com o nome da pessoa, o título do treinamento e quem lançou. Mais recentes primeiro.
export async function registros(empresaId: string, colaboradorId?: string, limite = 1000) {
  return banco
    .select({
      r: dpTreinamentoRegistros,
      colaboradorNome: colaboradores.nome,
      treinamentoTitulo: dpTreinamentos.titulo,
      registradoPorNome: usuarioAutenticacao.name
    })
    .from(dpTreinamentoRegistros)
    .innerJoin(
      colaboradores,
      and(eq(colaboradores.empresaId, dpTreinamentoRegistros.empresaId), eq(colaboradores.id, dpTreinamentoRegistros.colaboradorId))
    )
    .innerJoin(
      dpTreinamentos,
      and(eq(dpTreinamentos.empresaId, dpTreinamentoRegistros.empresaId), eq(dpTreinamentos.id, dpTreinamentoRegistros.treinamentoId))
    )
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, dpTreinamentoRegistros.registradoPor))
    .where(
      and(
        eq(dpTreinamentoRegistros.empresaId, empresaId),
        colaboradorId ? eq(dpTreinamentoRegistros.colaboradorId, colaboradorId) : undefined
      )
    )
    .orderBy(desc(dpTreinamentoRegistros.data), desc(dpTreinamentoRegistros.registradoEm))
    .limit(limite);
}

/**
 * O resumo da Capacitação calculado no servidor (11/12/2026): a última nota de cada pessoa em cada treinamento, de todos os
 * lançamentos (a lista de quem fez traz só os mais recentes). DISTINCT ON pega o mais recente de cada par, na mesma ordem da lista
 * (data, depois a hora do lançamento). Sem índice novo: o volume é de poucos milhares de lançamentos por empresa.
 */
export async function ultimasNotas(empresaId: string) {
  const r = dpTreinamentoRegistros;
  return banco
    .selectDistinctOn([r.treinamentoId, r.colaboradorId], { treinamentoId: r.treinamentoId, colaboradorId: r.colaboradorId, nota: r.nota, data: r.data })
    .from(r)
    .where(eq(r.empresaId, empresaId))
    .orderBy(asc(r.treinamentoId), asc(r.colaboradorId), desc(r.data), desc(r.registradoEm));
}

/** Quantos lançamentos a empresa tem ao todo. */
export async function totalRegistros(empresaId: string) {
  const [l] = await banco
    .select({ n: sql<number>`count(*)::int` })
    .from(dpTreinamentoRegistros)
    .where(eq(dpTreinamentoRegistros.empresaId, empresaId));
  return Number(l?.n ?? 0);
}
