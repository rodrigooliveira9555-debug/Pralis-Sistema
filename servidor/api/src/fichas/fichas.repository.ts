import { and, asc, eq, sql } from "drizzle-orm";
import { documentos, produtos, produtosProcessos, produtosRegraPedido, produtosUtensilios, tiposProcesso } from "@cicluz/db/schema";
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
    .select({ utensilioId: produtosUtensilios.utensilioId, quantidade: produtosUtensilios.quantidade, unidade: produtosUtensilios.unidade })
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

export async function trocarUtensilios(tx: TransacaoBanco, empresaId: string, produtoId: string, utensilios: { utensilioId: string; quantidade: number; unidade: "un" | "kg" }[]) {
  await tx.delete(produtosUtensilios).where(and(eq(produtosUtensilios.empresaId, empresaId), eq(produtosUtensilios.produtoId, produtoId)));
  if (utensilios.length) {
    await tx.insert(produtosUtensilios).values(utensilios.map((u) => ({ empresaId, produtoId, utensilioId: u.utensilioId, quantidade: String(u.quantidade), unidade: u.unidade })));
  }
}

/** Os processos do produto, na ordem da produção (Como se pede com vários processos, 0077). */
export async function processosDoProduto(empresaId: string, produtoId: string, executor: Executor = banco): Promise<string[]> {
  const linhas = await executor
    .select({ processoId: produtosProcessos.processoId })
    .from(produtosProcessos)
    .where(and(eq(produtosProcessos.empresaId, empresaId), eq(produtosProcessos.produtoId, produtoId)))
    .orderBy(asc(produtosProcessos.ordem));
  return linhas.map((l) => l.processoId);
}
export async function trocarProcessos(tx: TransacaoBanco, empresaId: string, produtoId: string, processoIds: string[]) {
  await tx.delete(produtosProcessos).where(and(eq(produtosProcessos.empresaId, empresaId), eq(produtosProcessos.produtoId, produtoId)));
  if (processoIds.length) await tx.insert(produtosProcessos).values(processoIds.map((processoId, ordem) => ({ empresaId, produtoId, processoId, ordem })));
}
/** Produtos fabricados da empresa, com a marca de quem já tem o Como se pede (a regra de pedido). */
export async function listarFabricados(empresaId: string) {
  return banco
    .select({
      id: produtos.id,
      codigoInterno: produtos.codigoInterno,
      nome: produtos.nome,
      papel: produtos.papelProducao,
      situacaoFicha: produtos.situacaoFicha,
      prazoFicha: produtos.prazoFicha,
      status: produtos.status,
      temComoSePede: sql<boolean>`exists (select 1 from ${produtosRegraPedido} r where r.empresa_id = "produtos"."empresa_id" and r.produto_id = "produtos"."id")`
    })
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), eq(produtos.origem, "fabricado")))
    .orderBy(asc(produtos.nome));
}

/** Bases (produto base com o Como se pede): o montado feito na hora herda o mínimo e os múltiplos delas (P-72, resposta 2). */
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

/* ---------- Ficha completa (RN02; Zé, 02/12/2026: Etapa 1 + ficha técnica padrão ativa, até existir a Etapa 5) ---------- */
export async function documentoDaProducao(empresaId: string, executor: Executor = banco): Promise<unknown> {
  const [linha] = await executor
    .select({ valor: documentos.valor })
    .from(documentos)
    .where(and(eq(documentos.empresaId, empresaId), eq(documentos.chave, "cicluz-producao-v1")))
    .limit(1);
  if (!linha) return null;
  try {
    return JSON.parse(linha.valor) as unknown;
  } catch {
    return null;
  }
}
/**
 * Acerta a situação da ficha de todo fabricado: completa = tem o Como se pede E uma ficha técnica ativa; senão, pendente. A "básica" (B5)
 * espera a pergunta 5 do Rodrigo: até lá nenhum produto fica básica. É o sistema que muda (não a pessoa): não sobe a versão do produto,
 * para não atrapalhar quem está editando o cadastro.
 */
export async function recalcularSituacaoFicha(tx: TransacaoBanco, empresaId: string, comFichaTecnica: Set<string>) {
  const ids = [...comFichaTecnica];
  const naLista = ids.length ? sql`p.id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})` : sql`false`;
  const nova = sql`(case when exists (select 1 from ${produtosRegraPedido} r where r.empresa_id = p.empresa_id and r.produto_id = p.id)
    and ${naLista} then 'completa' else 'pendente' end)`;
  await tx.execute(sql`update ${produtos} p set situacao_ficha = ${nova}
    where p.empresa_id = ${empresaId} and p.origem = 'fabricado' and p.situacao_ficha is distinct from ${nova}`);
}
/**
 * Montado com a base feita na hora: mínimo, múltiplos e unidade são os da base AGORA (antes ficava a cópia do dia em que a ficha do montado
 * foi salva, e a base podia ter mudado). regraDe = a regra de cada produto.
 */
export function regraComABase(propria: LinhaRegra, regraDe: ReadonlyMap<string, LinhaRegra>): LinhaRegra {
  const base = !propria.equipamentoId && propria.baseDoEstoque === false && propria.baseProdutoId ? regraDe.get(propria.baseProdutoId) : undefined;
  return base ? { ...propria, minimo: base.minimo, multiplo: base.multiplo, unidade: base.unidade } : propria;
}
/** Todas as regras de pedido da empresa, com o produto e quanto cabe em cada utensílio (para o resumo da Produção). */
export async function regrasDaEmpresa(empresaId: string) {
  const [regras, utensilios] = await Promise.all([
    banco
      .select({ produto: { id: produtos.id, nome: produtos.nome, papel: produtos.papelProducao, situacao: produtos.situacaoFicha, status: produtos.status, setorResponsavelId: produtos.setorResponsavelId }, regra: produtosRegraPedido })
      .from(produtosRegraPedido)
      .innerJoin(produtos, and(eq(produtos.empresaId, produtosRegraPedido.empresaId), eq(produtos.id, produtosRegraPedido.produtoId)))
      .where(and(eq(produtosRegraPedido.empresaId, empresaId), eq(produtos.origem, "fabricado"))),
    banco
      .select({ produtoId: produtosUtensilios.produtoId, utensilioId: produtosUtensilios.utensilioId, quantidade: produtosUtensilios.quantidade, unidade: produtosUtensilios.unidade })
      .from(produtosUtensilios)
      .where(eq(produtosUtensilios.empresaId, empresaId))
  ]);
  return { regras, utensilios };
}
