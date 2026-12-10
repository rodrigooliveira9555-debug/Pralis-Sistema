import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { documentos, estoquesHorario, locais, produtos, produtosEstoquesHorario, produtosProducao } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { documentoDaProducao } from "./fichas.repository.ts";

// MER - Produção do Produto (0028) e estoques de horário (0029): o acesso ao banco dessas tabelas.
type Executor = typeof banco | TransacaoBanco;
export type LinhaProducao = typeof produtosProducao.$inferSelect;
export type LinhaEstoqueHorario = typeof estoquesHorario.$inferSelect;

/* ---------- Produção do Produto ---------- */
export async function producaoDaEmpresa(empresaId: string, executor: Executor = banco) {
  return executor.select().from(produtosProducao).where(eq(produtosProducao.empresaId, empresaId));
}
export async function producaoDoProduto(empresaId: string, produtoId: string, executor: Executor = banco) {
  const [l] = await executor.select().from(produtosProducao).where(and(eq(produtosProducao.empresaId, empresaId), eq(produtosProducao.produtoId, produtoId))).limit(1);
  return l ?? null;
}
export async function inserirProducao(tx: TransacaoBanco, linha: typeof produtosProducao.$inferInsert) {
  const r = await tx.insert(produtosProducao).values(linha).onConflictDoNothing().returning({ produtoId: produtosProducao.produtoId });
  return r.length > 0;
}
export async function atualizarProducao(tx: TransacaoBanco, empresaId: string, produtoId: string, versao: number, dados: Partial<typeof produtosProducao.$inferInsert>) {
  const [l] = await tx
    .update(produtosProducao)
    .set({ ...dados, versao: sql`${produtosProducao.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(produtosProducao.empresaId, empresaId), eq(produtosProducao.produtoId, produtoId), eq(produtosProducao.versao, versao)))
    .returning({ produtoId: produtosProducao.produtoId });
  return Boolean(l);
}
type ConfigDoDocumento = { produtoId?: unknown; localProducaoId?: unknown; localEstoqueId?: unknown; conferencia?: unknown; porUnidade?: unknown };
/**
 * Cópia única do que a tela antiga guardava em cicluz-producao-v1 › produtos[] para a tabela: só o produto que ainda não tem a linha
 * (idempotente; rodar de novo não muda nada) e que existe no cadastro. O documento fica como estava (nada é apagado).
 */
export async function trazerDoDocumento(empresaId: string): Promise<number> {
  const doc = (await documentoDaProducao(empresaId)) as { produtos?: unknown } | null;
  const lista = (Array.isArray(doc?.produtos) ? doc.produtos : []) as ConfigDoDocumento[];
  const comId = lista.filter((c) => typeof c.produtoId === "string" && c.produtoId);
  if (!comId.length) return 0;
  return banco.transaction(async (tx) => {
    const ja = new Set((await producaoDaEmpresa(empresaId, tx)).map((l) => l.produtoId));
    const faltam = comId.filter((c) => !ja.has(c.produtoId as string));
    if (!faltam.length) return 0;
    const existem = new Set(
      (await tx.select({ id: produtos.id }).from(produtos).where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, faltam.map((c) => c.produtoId as string))))).map((p) => p.id)
    );
    let n = 0;
    for (const c of faltam) {
      if (!existem.has(c.produtoId as string)) continue;
      const conferencia = c.conferencia === "1" || c.conferencia === "2" ? c.conferencia : "nenhuma";
      const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
      if (await inserirProducao(tx, {
        empresaId, produtoId: c.produtoId as string, localProducaoId: texto(c.localProducaoId), localEstoqueId: texto(c.localEstoqueId), conferencia,
        porUnidade: c.porUnidade && typeof c.porUnidade === "object" ? c.porUnidade : {}, atualizadoPor: "copia-do-documento"
      })) n++;
    }
    return n;
  });
}
/** Locais de produção (cozinhas) e empresas: ficam nos documentos da Produção e do Compras (só leitura aqui). */
export async function documento(empresaId: string, chave: string, executor: Executor = banco): Promise<unknown> {
  const [l] = await executor.select({ valor: documentos.valor }).from(documentos).where(and(eq(documentos.empresaId, empresaId), eq(documentos.chave, chave))).limit(1);
  if (!l) return null;
  try { return JSON.parse(l.valor) as unknown; } catch { return null; }
}
/** Nome de cada local da árvore de áreas e setores (para dizer de qual setor é o aval). */
export async function nomesDeLocais(empresaId: string): Promise<Map<string, string>> {
  const linhas = await banco.select({ id: locais.id, nome: locais.nome }).from(locais).where(eq(locais.empresaId, empresaId));
  return new Map(linhas.map((l) => [l.id, l.nome]));
}
export async function localExiste(empresaId: string, id: string) {
  const [l] = await banco.select({ id: locais.id }).from(locais).where(and(eq(locais.empresaId, empresaId), eq(locais.id, id))).limit(1);
  return Boolean(l);
}

/* ---------- Estoques de horário ---------- */
export async function listarEstoquesHorario(empresaId: string, executor: Executor = banco) {
  return executor
    .select({ estoque: estoquesHorario, produtos: count(produtosEstoquesHorario.produtoId) })
    .from(estoquesHorario)
    .leftJoin(produtosEstoquesHorario, and(eq(produtosEstoquesHorario.empresaId, estoquesHorario.empresaId), eq(produtosEstoquesHorario.estoqueId, estoquesHorario.id)))
    .where(eq(estoquesHorario.empresaId, empresaId))
    .groupBy(estoquesHorario.empresaId, estoquesHorario.id)
    .orderBy(asc(estoquesHorario.janelaInicio), asc(estoquesHorario.nome));
}
export async function obterEstoqueHorario(empresaId: string, id: string, executor: Executor = banco) {
  const [l] = await executor.select().from(estoquesHorario).where(and(eq(estoquesHorario.empresaId, empresaId), eq(estoquesHorario.id, id))).limit(1);
  return l ?? null;
}
export async function inserirEstoqueHorario(tx: TransacaoBanco, linha: typeof estoquesHorario.$inferInsert) {
  await tx.insert(estoquesHorario).values(linha);
}
export async function atualizarEstoqueHorario(tx: TransacaoBanco, empresaId: string, id: string, versao: number, dados: Partial<typeof estoquesHorario.$inferInsert>) {
  const [l] = await tx
    .update(estoquesHorario)
    .set({ ...dados, versao: sql`${estoquesHorario.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(estoquesHorario.empresaId, empresaId), eq(estoquesHorario.id, id), eq(estoquesHorario.versao, versao)))
    .returning({ id: estoquesHorario.id });
  return Boolean(l);
}
/** Os estoques de horário de cada produto (E1.32), com o cadastro do estoque. */
export async function estoquesDosProdutos(empresaId: string, executor: Executor = banco) {
  return executor
    .select({ ligacao: produtosEstoquesHorario, estoque: estoquesHorario })
    .from(produtosEstoquesHorario)
    .innerJoin(estoquesHorario, and(eq(estoquesHorario.empresaId, produtosEstoquesHorario.empresaId), eq(estoquesHorario.id, produtosEstoquesHorario.estoqueId)))
    .where(eq(produtosEstoquesHorario.empresaId, empresaId))
    .orderBy(asc(estoquesHorario.janelaInicio));
}
/** Uma gravação por vez nas janelas da empresa (estoque e Ficha): duas ao mesmo tempo não deixam janelas cruzadas (EH.02). */
export async function travarJanelas(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"estoques-horario:" + empresaId}))`);
}
/** Nomes dos produtos ligados a um estoque sem a quantidade fixa diária (EH.04). */
export async function produtosSemQuantidade(tx: TransacaoBanco, empresaId: string, estoqueId: string) {
  const linhas = await tx
    .select({ nome: produtos.nome })
    .from(produtosEstoquesHorario)
    .innerJoin(produtos, and(eq(produtos.empresaId, produtosEstoquesHorario.empresaId), eq(produtos.id, produtosEstoquesHorario.produtoId)))
    .where(and(eq(produtosEstoquesHorario.empresaId, empresaId), eq(produtosEstoquesHorario.estoqueId, estoqueId), sql`${produtosEstoquesHorario.quantidadePadrao} is null`));
  return linhas.map((x) => x.nome);
}
/** Os produtos de um estoque (para conferir a sobreposição de janelas ao mudar o horário do estoque). */
export async function produtosDoEstoque(tx: TransacaoBanco, empresaId: string, estoqueId: string) {
  return (await tx.select({ produtoId: produtosEstoquesHorario.produtoId }).from(produtosEstoquesHorario).where(and(eq(produtosEstoquesHorario.empresaId, empresaId), eq(produtosEstoquesHorario.estoqueId, estoqueId)))).map((x) => x.produtoId);
}
export async function trocarEstoquesDoProduto(tx: TransacaoBanco, empresaId: string, produtoId: string, itens: { estoqueId: string; quantidadePadrao: number | null; horarioLimite: string | null }[]) {
  await tx.delete(produtosEstoquesHorario).where(and(eq(produtosEstoquesHorario.empresaId, empresaId), eq(produtosEstoquesHorario.produtoId, produtoId)));
  if (itens.length) {
    await tx.insert(produtosEstoquesHorario).values(itens.map((i) => ({ empresaId, produtoId, estoqueId: i.estoqueId, quantidadePadrao: i.quantidadePadrao == null ? null : String(i.quantidadePadrao), horarioLimite: i.horarioLimite })));
  }
}
