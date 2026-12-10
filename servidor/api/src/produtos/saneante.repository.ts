import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { dpComponentesQuimicos, produtos, produtosComponentes, produtosSaneante } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Produto de limpeza (saneante, DP bloco 13, 0060). Sempre filtrado pela empresa de quem pergunta.
type Executor = TransacaoBanco | typeof banco;
export type LinhaSaneante = typeof produtosSaneante.$inferSelect;

export async function produtoExiste(executor: Executor, empresaId: string, produtoId: string) {
  const [linha] = await executor
    .select({ id: produtos.id })
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.id, produtoId)))
    .limit(1);
  return !!linha;
}

export async function saneante(executor: Executor, empresaId: string, produtoId: string, travar = false) {
  const consulta = executor
    .select()
    .from(produtosSaneante)
    .where(and(eq(produtosSaneante.empresaId, empresaId), eq(produtosSaneante.produtoId, produtoId)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

export async function composicao(executor: Executor, empresaId: string, produtoId: string) {
  const linhas = await executor
    .select({ componenteId: produtosComponentes.componenteId })
    .from(produtosComponentes)
    .where(and(eq(produtosComponentes.empresaId, empresaId), eq(produtosComponentes.produtoId, produtoId)));
  return linhas.map((l) => l.componenteId);
}

// Componentes ativos e os dados (usados no produto, mesmo se desativados depois).
export async function componentesParaEscolher(executor: Executor, empresaId: string, usados: string[]) {
  const filtro = usados.length ? or(eq(dpComponentesQuimicos.ativo, true), inArray(dpComponentesQuimicos.id, usados)) : eq(dpComponentesQuimicos.ativo, true);
  return executor
    .select()
    .from(dpComponentesQuimicos)
    .where(and(eq(dpComponentesQuimicos.empresaId, empresaId), filtro))
    .orderBy(asc(dpComponentesQuimicos.nome));
}

type Campos = Pick<LinhaSaneante, "registroAnvisa" | "fdsReferencia" | "atualizadoPor">;

// false se outro aparelho marcou o produto como saneante antes (a tela mandou versão nula, mas a linha já existe).
export async function inserir(tx: TransacaoBanco, empresaId: string, produtoId: string, campos: Campos) {
  const gravadas = await tx.insert(produtosSaneante).values({ empresaId, produtoId, ...campos }).onConflictDoNothing().returning({ id: produtosSaneante.produtoId });
  return gravadas.length > 0;
}

export async function atualizar(tx: TransacaoBanco, empresaId: string, produtoId: string, versaoBase: number, campos: Campos) {
  const [linha] = await tx
    .update(produtosSaneante)
    .set({ ...campos, versao: sql`${produtosSaneante.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(produtosSaneante.empresaId, empresaId), eq(produtosSaneante.produtoId, produtoId), eq(produtosSaneante.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

// Deixa de ser saneante: a composição sai junto (ON DELETE CASCADE). A auditoria guarda o que era.
export async function apagar(tx: TransacaoBanco, empresaId: string, produtoId: string, versaoBase: number) {
  const apagadas = await tx
    .delete(produtosSaneante)
    .where(and(eq(produtosSaneante.empresaId, empresaId), eq(produtosSaneante.produtoId, produtoId), eq(produtosSaneante.versao, versaoBase)))
    .returning({ id: produtosSaneante.produtoId });
  return apagadas.length > 0;
}

export async function trocarComposicao(tx: TransacaoBanco, empresaId: string, produtoId: string, antes: string[], depois: string[]) {
  const sair = antes.filter((c) => !depois.includes(c));
  const entrar = depois.filter((c) => !antes.includes(c));
  if (sair.length) {
    await tx
      .delete(produtosComponentes)
      .where(and(eq(produtosComponentes.empresaId, empresaId), eq(produtosComponentes.produtoId, produtoId), inArray(produtosComponentes.componenteId, sair)));
  }
  if (entrar.length) {
    await tx
      .insert(produtosComponentes)
      .values(entrar.map((componenteId) => ({ empresaId, produtoId, componenteId })))
      .onConflictDoNothing();
  }
}

// Produtos com componente restrito ATIVO na composição (alerta da compra).
export async function restritosPorProduto(empresaId: string) {
  return banco
    .select({ produtoId: produtosComponentes.produtoId, nome: dpComponentesQuimicos.nome, motivo: dpComponentesQuimicos.motivo })
    .from(produtosComponentes)
    .innerJoin(
      dpComponentesQuimicos,
      and(eq(dpComponentesQuimicos.empresaId, produtosComponentes.empresaId), eq(dpComponentesQuimicos.id, produtosComponentes.componenteId))
    )
    .where(and(eq(produtosComponentes.empresaId, empresaId), eq(dpComponentesQuimicos.restrito, true), eq(dpComponentesQuimicos.ativo, true)))
    .orderBy(asc(produtosComponentes.produtoId), asc(dpComponentesQuimicos.nome));
}
