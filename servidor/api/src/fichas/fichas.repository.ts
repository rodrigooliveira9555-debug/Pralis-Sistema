import { and, asc, eq, sql } from "drizzle-orm";
import { produtos, produtosRegraPedido, produtosUtensilios, tiposProcesso } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

export type LinhaRegra = typeof produtosRegraPedido.$inferSelect;
export type NovaRegra = typeof produtosRegraPedido.$inferInsert;
type Executor = typeof banco | TransacaoBanco;

export async function obterRegra(empresaId: string, produtoId: string, executor: Executor = banco) {
  const [regra] = await executor
    .select()
    .from(produtosRegraPedido)
    .where(and(eq(produtosRegraPedido.empresaId, empresaId), eq(produtosRegraPedido.produtoId, produtoId)))
    .limit(1);
  if (!regra) return null;
  const utensilios = await executor
    .select({ utensilioId: produtosUtensilios.utensilioId, quantidade: produtosUtensilios.quantidade })
    .from(produtosUtensilios)
    .where(and(eq(produtosUtensilios.empresaId, empresaId), eq(produtosUtensilios.produtoId, produtoId)))
    .orderBy(asc(produtosUtensilios.utensilioId));
  return { regra, utensilios };
}

export async function inserirRegra(tx: TransacaoBanco, linha: NovaRegra) {
  await tx.insert(produtosRegraPedido).values(linha);
}

// Grava só se a versão ainda é a que a tela tinha; devolve true ou false (alguém salvou antes).
export async function atualizarRegra(tx: TransacaoBanco, empresaId: string, produtoId: string, versao: number, dados: Partial<NovaRegra>) {
  const r = await tx
    .update(produtosRegraPedido)
    .set({ ...dados, versao: sql`${produtosRegraPedido.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(produtosRegraPedido.empresaId, empresaId), eq(produtosRegraPedido.produtoId, produtoId), eq(produtosRegraPedido.versao, versao)))
    .returning({ produtoId: produtosRegraPedido.produtoId });
  return r.length > 0;
}

export async function trocarUtensilios(tx: TransacaoBanco, empresaId: string, produtoId: string, utensilios: { utensilioId: string; quantidade: number }[]) {
  await tx.delete(produtosUtensilios).where(and(eq(produtosUtensilios.empresaId, empresaId), eq(produtosUtensilios.produtoId, produtoId)));
  if (utensilios.length) {
    await tx.insert(produtosUtensilios).values(utensilios.map((u) => ({ empresaId, produtoId, utensilioId: u.utensilioId, quantidade: String(u.quantidade) })));
  }
}

/** Produtos fabricados da empresa, com a marca de quem já tem a Etapa 1. */
export async function listarFabricados(empresaId: string) {
  return banco
    .select({
      id: produtos.id,
      codigoInterno: produtos.codigoInterno,
      nome: produtos.nome,
      papel: produtos.papelProducao,
      situacaoFicha: produtos.situacaoFicha,
      status: produtos.status,
      temEtapa1: sql<boolean>`exists (select 1 from ${produtosRegraPedido} r where r.empresa_id = "produtos"."empresa_id" and r.produto_id = "produtos"."id")`
    })
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.origem, "fabricado")))
    .orderBy(asc(produtos.nome));
}

/** Bases (produto base com Etapa 1): o montado feito na hora herda o mínimo e os múltiplos delas (P-72, resposta 2). */
export async function basesComRegra(empresaId: string, executor: Executor = banco) {
  return executor
    .select({ id: produtos.id, nome: produtos.nome, minimo: produtosRegraPedido.minimo, multiplo: produtosRegraPedido.multiplo, unidade: produtosRegraPedido.unidade })
    .from(produtos)
    .innerJoin(produtosRegraPedido, and(eq(produtosRegraPedido.empresaId, produtos.empresaId), eq(produtosRegraPedido.produtoId, produtos.id)))
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.papelProducao, "base"), eq(produtos.status, "ativo")))
    .orderBy(asc(produtos.nome));
}

export async function tiposProcessoAtivos(empresaId: string) {
  return banco
    .select({ id: tiposProcesso.id, nome: tiposProcesso.nome })
    .from(tiposProcesso)
    .where(and(eq(tiposProcesso.empresaId, empresaId), eq(tiposProcesso.ativo, true)))
    .orderBy(asc(tiposProcesso.nome));
}
