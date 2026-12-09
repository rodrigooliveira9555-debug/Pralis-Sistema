import { and, eq, inArray, sql } from "drizzle-orm";
import { dpSetorEtapas, locais, patrimonioBens, producaoLocais, produtos, produtosLocaisVenda, produtosProducao } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;

export async function locaisDaEmpresa(empresaId: string) {
  return banco.select({ id: locais.id, paiId: locais.paiId, nome: locais.nome }).from(locais).where(eq(locais.empresaId, empresaId));
}

export async function etapasDaEmpresa(empresaId: string) {
  return banco
    .select({ localId: dpSetorEtapas.localId, etapa: dpSetorEtapas.etapa })
    .from(dpSetorEtapas)
    .where(eq(dpSetorEtapas.empresaId, empresaId))
    .orderBy(dpSetorEtapas.localId, dpSetorEtapas.etapa);
}

export async function etapasDoSetor(executor: Executor, empresaId: string, localId: string) {
  const linhas = await executor
    .select({ etapa: dpSetorEtapas.etapa })
    .from(dpSetorEtapas)
    .where(and(eq(dpSetorEtapas.empresaId, empresaId), eq(dpSetorEtapas.localId, localId)))
    .orderBy(dpSetorEtapas.etapa);
  return linhas.map((l) => l.etapa);
}

export async function travarSetor(tx: TransacaoBanco, empresaId: string, localId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"dp-setor-etapas:" + empresaId + ":" + localId}))`);
}

export async function marcar(tx: TransacaoBanco, empresaId: string, localId: string, etapas: number[], criadoPor: string) {
  if (!etapas.length) return;
  await tx
    .insert(dpSetorEtapas)
    .values(etapas.map((etapa) => ({ empresaId, localId, etapa, criadoPor })))
    .onConflictDoNothing();
}

export async function desmarcar(tx: TransacaoBanco, empresaId: string, localId: string, etapas: number[]) {
  if (!etapas.length) return;
  await tx
    .delete(dpSetorEtapas)
    .where(and(eq(dpSetorEtapas.empresaId, empresaId), eq(dpSetorEtapas.localId, localId), inArray(dpSetorEtapas.etapa, etapas)));
}

// Produtos fabricados e ativos cuja cozinha (Locais de Produção, ativa) fica nos lugares dados.
export async function produtosParaTransformar(empresaId: string, localIds: string[]) {
  if (!localIds.length) return [];
  return banco
    .select({ produto: produtos.nome, cozinha: producaoLocais.nome })
    .from(produtos)
    .innerJoin(produtosProducao, and(eq(produtosProducao.empresaId, produtos.empresaId), eq(produtosProducao.produtoId, produtos.id)))
    .innerJoin(producaoLocais, and(eq(producaoLocais.empresaId, produtos.empresaId), eq(producaoLocais.id, produtosProducao.localProducaoId)))
    .where(
      and(
        eq(produtos.empresaId, empresaId),
        eq(produtos.status, "ativo"),
        eq(produtos.origem, "fabricado"),
        eq(producaoLocais.ativo, true),
        inArray(producaoLocais.localId, localIds)
      )
    );
}

// Produtos ativos ligados aos bens de venda (balcão, vitrine…) que ficam nos lugares dados. Só bem ativo conta (Marco, 09/12/2026: em estoque, manutenção, emprestado, inativo ou baixado, não).
export async function produtosDosBens(empresaId: string, localIds: string[]) {
  if (!localIds.length) return [];
  return banco
    .select({ bemId: patrimonioBens.id, bem: patrimonioBens.nome, produto: produtos.nome })
    .from(produtosLocaisVenda)
    .innerJoin(produtos, and(eq(produtos.empresaId, produtosLocaisVenda.empresaId), eq(produtos.id, produtosLocaisVenda.produtoId)))
    .innerJoin(patrimonioBens, and(eq(patrimonioBens.empresaId, produtosLocaisVenda.empresaId), eq(patrimonioBens.id, produtosLocaisVenda.bemId)))
    .where(
      and(
        eq(produtosLocaisVenda.empresaId, empresaId),
        eq(produtos.status, "ativo"),
        eq(patrimonioBens.situacao, "ativo"),
        inArray(patrimonioBens.localId, localIds)
      )
    );
}
