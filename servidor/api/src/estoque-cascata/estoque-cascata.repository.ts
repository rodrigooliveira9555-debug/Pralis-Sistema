import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { patrimonioBens, produtos, produtosEstoqueNiveis, produtosEstoqueNiveisMovimentos, produtosRegraPedido } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Estoque em cascata (0073): os níveis de cada produto e os movimentos por nível.
type Executor = typeof banco | TransacaoBanco;
export type LinhaNivel = typeof produtosEstoqueNiveis.$inferSelect;
export type NovoNivel = typeof produtosEstoqueNiveis.$inferInsert;
export type NovoMovimentoNivel = typeof produtosEstoqueNiveisMovimentos.$inferInsert;

export async function niveisDe(empresaId: string, produtoId: string, executor: Executor = banco): Promise<LinhaNivel[]> {
  return executor
    .select()
    .from(produtosEstoqueNiveis)
    .where(and(eq(produtosEstoqueNiveis.empresaId, empresaId), eq(produtosEstoqueNiveis.produtoId, produtoId)))
    .orderBy(asc(produtosEstoqueNiveis.ordem));
}

export async function niveisDaEmpresa(empresaId: string, executor: Executor = banco): Promise<LinhaNivel[]> {
  return executor.select().from(produtosEstoqueNiveis).where(eq(produtosEstoqueNiveis.empresaId, empresaId)).orderBy(asc(produtosEstoqueNiveis.produtoId), asc(produtosEstoqueNiveis.ordem));
}

/** Troca os níveis do produto (apaga e grava de novo, com os mesmos ids: a ordem única não deixa trocar a ordem linha a linha). */
export async function trocarNiveis(tx: TransacaoBanco, empresaId: string, produtoId: string, linhas: NovoNivel[]) {
  await tx.delete(produtosEstoqueNiveis).where(and(eq(produtosEstoqueNiveis.empresaId, empresaId), eq(produtosEstoqueNiveis.produtoId, produtoId)));
  if (linhas.length) await tx.insert(produtosEstoqueNiveis).values(linhas);
}

/** Uma gravação por produto ao mesmo tempo (transferir, contar, entrar e editar os níveis não se atropelam). */
export async function travarProduto(tx: TransacaoBanco, empresaId: string, produtoId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"estoque-cascata:" + empresaId + ":" + produtoId}))`);
}

/** A soma dos movimentos de cada nível e as entradas de transferência ainda em alimentação. */
export async function brutosDe(empresaId: string, produtoIds: string[], agora: Date, executor: Executor = banco) {
  if (!produtoIds.length) return { somas: [], chegando: [] };
  const m = produtosEstoqueNiveisMovimentos;
  const [somas, chegando] = await Promise.all([
    executor
      .select({ produtoId: m.produtoId, nivelId: m.nivelId, soma: sql<string>`sum(${m.quantidade})` })
      .from(m)
      .where(and(eq(m.empresaId, empresaId), inArray(m.produtoId, produtoIds)))
      .groupBy(m.produtoId, m.nivelId),
    executor
      .select({ produtoId: m.produtoId, nivelId: m.nivelId, quantidade: m.quantidade, disponivelEm: m.disponivelEm })
      .from(m)
      .where(and(eq(m.empresaId, empresaId), inArray(m.produtoId, produtoIds), eq(m.tipo, "transferencia_entrada"), gt(m.disponivelEm, agora)))
  ]);
  return { somas, chegando };
}

/** Grava os movimentos; o que tem a mesma origem (a mesma ordem, a mesma transferência) não entra de novo. Devolve quantos entraram. */
export async function inserirMovimentosNivel(tx: TransacaoBanco, linhas: NovoMovimentoNivel[]) {
  if (!linhas.length) return 0;
  const r = await tx.insert(produtosEstoqueNiveisMovimentos).values(linhas).onConflictDoNothing().returning({ id: produtosEstoqueNiveisMovimentos.id });
  return r.length;
}

/** Os produtos (nome, papel, dados: estoque mínimo e máximo e a unidade de estoque) e a unidade do Como se pede, quando há. */
export async function produtosDaCascata(empresaId: string, ids: string[], executor: Executor = banco) {
  if (!ids.length) return [];
  return executor
    .select({
      id: produtos.id,
      nome: produtos.nome,
      origem: produtos.origem,
      papel: produtos.papelProducao,
      dados: produtos.dados,
      unidadeRegra: produtosRegraPedido.unidade
    })
    .from(produtos)
    .leftJoin(produtosRegraPedido, and(eq(produtosRegraPedido.empresaId, produtos.empresaId), eq(produtosRegraPedido.produtoId, produtos.id)))
    .where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)));
}

/** Os produtos que têm um nível da cascata guardado neste bem (o Patrimônio não exclui o bem em uso). */
export async function produtosComNivelNoBem(empresaId: string, bemId: string, executor: Executor = banco) {
  return executor
    .selectDistinct({ id: produtos.id, nome: produtos.nome })
    .from(produtosEstoqueNiveis)
    .innerJoin(produtos, and(eq(produtos.empresaId, produtosEstoqueNiveis.empresaId), eq(produtos.id, produtosEstoqueNiveis.produtoId)))
    .where(and(eq(produtosEstoqueNiveis.empresaId, empresaId), eq(produtosEstoqueNiveis.bemId, bemId)));
}

export async function bensExistentes(empresaId: string, ids: string[], executor: Executor = banco): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const linhas = await executor.select({ id: patrimonioBens.id }).from(patrimonioBens).where(and(eq(patrimonioBens.empresaId, empresaId), inArray(patrimonioBens.id, ids)));
  return new Set(linhas.map((l) => l.id));
}
