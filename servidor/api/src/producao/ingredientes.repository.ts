import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { producaoFichaEstrutura, producaoIngredienteProdutos, producaoIngredientes, producaoTacoImportada, producaoTbcaImportada, produtos } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// MER - Ingredientes / Tabela TACO (0065): o acesso ao banco dos ingredientes, dos produtos ligados a eles e da TACO importada.
type Executor = typeof banco | TransacaoBanco;
export type LinhaIngrediente = typeof producaoIngredientes.$inferSelect & { produtoIds: string[] };
export type DadosIngrediente = {
  nome: string;
  nomeChave: string;
  tacoCodigo: number | null;
  /** P-97, entrega 2 (0084). */
  tbcaCodigo: string | null;
  produtoPrincipalId: string | null;
  ativo: boolean;
  atualizadoPor: string;
};

export async function listarIngredientes(empresaId: string, executor: Executor = banco): Promise<LinhaIngrediente[]> {
  const [ings, links] = await Promise.all([
    executor.select().from(producaoIngredientes).where(eq(producaoIngredientes.empresaId, empresaId)).orderBy(asc(producaoIngredientes.nome)),
    executor
      .select()
      .from(producaoIngredienteProdutos)
      .where(eq(producaoIngredienteProdutos.empresaId, empresaId))
      .orderBy(asc(producaoIngredienteProdutos.ingredienteId), asc(producaoIngredienteProdutos.ordem))
  ]);
  const porIngrediente = new Map<string, string[]>();
  for (const l of links) porIngrediente.set(l.ingredienteId, [...(porIngrediente.get(l.ingredienteId) ?? []), l.produtoId]);
  return ings.map((i) => ({ ...i, produtoIds: porIngrediente.get(i.id) ?? [] }));
}

export async function obterIngrediente(empresaId: string, id: string): Promise<LinhaIngrediente | null> {
  const [i] = await banco.select().from(producaoIngredientes).where(and(eq(producaoIngredientes.empresaId, empresaId), eq(producaoIngredientes.id, id))).limit(1);
  if (!i) return null;
  const links = await banco
    .select({ produtoId: producaoIngredienteProdutos.produtoId })
    .from(producaoIngredienteProdutos)
    .where(and(eq(producaoIngredienteProdutos.empresaId, empresaId), eq(producaoIngredienteProdutos.ingredienteId, id)))
    .orderBy(asc(producaoIngredienteProdutos.ordem));
  return { ...i, produtoIds: links.map((l) => l.produtoId) };
}

async function trocarProdutos(executor: Executor, empresaId: string, ingredienteId: string, produtoIds: string[]) {
  await executor.delete(producaoIngredienteProdutos).where(and(eq(producaoIngredienteProdutos.empresaId, empresaId), eq(producaoIngredienteProdutos.ingredienteId, ingredienteId)));
  if (produtoIds.length)
    await executor.insert(producaoIngredienteProdutos).values(produtoIds.map((produtoId, ordem) => ({ empresaId, ingredienteId, produtoId, ordem })));
}

/** Cria com os produtos ligados (na mesma transação). false = o nome já existe na empresa. */
export async function inserirIngrediente(executor: Executor, empresaId: string, id: string, dados: DadosIngrediente, produtoIds: string[]): Promise<boolean> {
  const r = await executor.insert(producaoIngredientes).values({ empresaId, id, ...dados }).onConflictDoNothing().returning({ id: producaoIngredientes.id });
  if (!r.length) return false;
  await trocarProdutos(executor, empresaId, id, produtoIds);
  return true;
}

/** Gravação com a versão lida pela tela: se outra pessoa salvou antes, não grava (false). */
export async function atualizarIngrediente(empresaId: string, id: string, versao: number, dados: DadosIngrediente, produtoIds: string[]): Promise<boolean> {
  return banco.transaction(async (tx) => {
    const [l] = await tx
      .update(producaoIngredientes)
      .set({ ...dados, versao: sql`${producaoIngredientes.versao} + 1`, atualizadoEm: new Date() })
      .where(and(eq(producaoIngredientes.empresaId, empresaId), eq(producaoIngredientes.id, id), eq(producaoIngredientes.versao, versao)))
      .returning({ id: producaoIngredientes.id });
    if (!l) return false;
    await trocarProdutos(tx, empresaId, id, produtoIds);
    return true;
  });
}

/** P-97, entrega 1: o nome comum passa a ser o da TACO (acerto único; não mexe na versão: é o mesmo ingrediente). */
export async function renomearIngrediente(executor: Executor, empresaId: string, id: string, nome: string, nomeChave: string): Promise<void> {
  await executor
    .update(producaoIngredientes)
    .set({ nome, nomeChave, atualizadoEm: new Date() })
    .where(and(eq(producaoIngredientes.empresaId, empresaId), eq(producaoIngredientes.id, id)));
}

/**
 * P-97, entrega 1: a marca ligada ao nome comum leva junto as linhas de ficha que estavam só com ela (a mesma regra da 0083: insumo
 * comprado, não o produto feito por nós). A linha já ligada a outro nome comum fica como está.
 */
export async function ligarLinhasAoIngrediente(empresaId: string, ingredienteId: string, produtoIds: string[], executor: Executor = banco): Promise<void> {
  if (!produtoIds.length) return;
  await executor.execute(sql`
    UPDATE ${producaoFichaEstrutura} e SET ingrediente_id = ${ingredienteId}
    FROM ${produtos} p
    WHERE e.empresa_id = ${empresaId} AND e.ingrediente_id IS NULL AND e.produto_id IN (${sql.join(produtoIds.map((id) => sql`${id}`), sql`, `)})
      AND p.empresa_id = e.empresa_id AND p.id = e.produto_id AND p.origem <> 'fabricado'`);
}

/** A mesma ligação para a empresa inteira (depois das cópias do documento antigo, que chegam sem o nome comum na linha). */
export async function ligarTodasAsLinhas(empresaId: string, executor: Executor = banco): Promise<void> {
  await executor.execute(sql`
    UPDATE ${producaoFichaEstrutura} e SET ingrediente_id = ip.ingrediente_id
    FROM ${producaoIngredienteProdutos} ip, ${produtos} p
    WHERE e.empresa_id = ${empresaId} AND e.ingrediente_id IS NULL
      AND ip.empresa_id = e.empresa_id AND ip.produto_id = e.produto_id
      AND p.empresa_id = e.empresa_id AND p.id = e.produto_id AND p.origem <> 'fabricado'`);
}

/** Quantas linhas de ficha técnica usam o ingrediente (P-97: a ficha aponta para o nome comum). */
export async function usosNasFichas(empresaId: string, id: string): Promise<number> {
  const [r] = await banco
    .select({ n: sql<number>`count(*)::int` })
    .from(producaoFichaEstrutura)
    .where(and(eq(producaoFichaEstrutura.empresaId, empresaId), eq(producaoFichaEstrutura.ingredienteId, id)));
  return r?.n ?? 0;
}

export async function excluirIngrediente(empresaId: string, id: string): Promise<boolean> {
  const r = await banco
    .delete(producaoIngredientes)
    .where(and(eq(producaoIngredientes.empresaId, empresaId), eq(producaoIngredientes.id, id)))
    .returning({ id: producaoIngredientes.id });
  return r.length > 0;
}

/** Dos ids pedidos, os que existem em MER - Produtos nesta empresa (com a situação de cada um). */
export async function produtosDaEmpresa(empresaId: string, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const linhas = await banco
    .select({ id: produtos.id, status: produtos.status })
    .from(produtos)
    .where(and(eq(produtos.empresaId, empresaId), inArray(produtos.id, ids)));
  return new Map(linhas.map((l) => [l.id, l.status]));
}

/* ---------- Tabela TACO importada ---------- */
export type LinhaTacoImportada = typeof producaoTacoImportada.$inferSelect;
export async function obterTacoImportada(empresaId: string): Promise<LinhaTacoImportada | null> {
  const [t] = await banco.select().from(producaoTacoImportada).where(eq(producaoTacoImportada.empresaId, empresaId)).limit(1);
  return t ?? null;
}
export async function gravarTacoImportada(
  executor: Executor,
  empresaId: string,
  dados: { nome: string; colunas: unknown; linhas: unknown; importadaPor: string; importadaEm?: Date }
): Promise<void> {
  const valores = { ...dados, importadaEm: dados.importadaEm ?? new Date() };
  await executor
    .insert(producaoTacoImportada)
    .values({ empresaId, ...valores })
    .onConflictDoUpdate({ target: producaoTacoImportada.empresaId, set: valores });
}
export async function apagarTacoImportada(empresaId: string): Promise<void> {
  await banco.delete(producaoTacoImportada).where(eq(producaoTacoImportada.empresaId, empresaId));
}

/* ---------- TBCA importada (P-97, entrega 2; 0084) ---------- */
export type LinhaTbcaImportada = typeof producaoTbcaImportada.$inferSelect;
export async function obterTbcaImportada(empresaId: string, executor: Executor = banco): Promise<LinhaTbcaImportada | null> {
  const [t] = await executor.select().from(producaoTbcaImportada).where(eq(producaoTbcaImportada.empresaId, empresaId)).limit(1);
  return t ?? null;
}
/** Só o resumo (nome, data e quantos alimentos), sem trazer a tabela inteira. */
export async function resumoTbcaImportada(empresaId: string): Promise<{ nome: string; importadaEm: Date; alimentos: number } | null> {
  const [t] = await banco
    .select({ nome: producaoTbcaImportada.nome, importadaEm: producaoTbcaImportada.importadaEm, alimentos: sql<number>`jsonb_array_length(${producaoTbcaImportada.linhas})::int` })
    .from(producaoTbcaImportada)
    .where(eq(producaoTbcaImportada.empresaId, empresaId))
    .limit(1);
  return t ?? null;
}
export async function gravarTbcaImportada(executor: Executor, empresaId: string, dados: { nome: string; colunas: unknown; linhas: unknown; importadaPor: string }): Promise<void> {
  const valores = { ...dados, importadaEm: new Date() };
  await executor.insert(producaoTbcaImportada).values({ empresaId, ...valores }).onConflictDoUpdate({ target: producaoTbcaImportada.empresaId, set: valores });
}
export async function apagarTbcaImportada(executor: Executor, empresaId: string): Promise<void> {
  await executor.delete(producaoTbcaImportada).where(eq(producaoTbcaImportada.empresaId, empresaId));
}
