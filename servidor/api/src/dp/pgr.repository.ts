import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { dpCargoRiscos, dpComponentesQuimicos, produtos, produtosComponentes } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// PGR (DP bloco 13, 0060): componentes químicos e riscos por cargo. Sempre filtrado pela empresa de quem pergunta.
type Executor = TransacaoBanco | typeof banco;
export type LinhaComponente = typeof dpComponentesQuimicos.$inferSelect;
export type LinhaRisco = typeof dpCargoRiscos.$inferSelect;

export async function componentesDaEmpresa(executor: Executor, empresaId: string) {
  return executor.select().from(dpComponentesQuimicos).where(eq(dpComponentesQuimicos.empresaId, empresaId)).orderBy(asc(dpComponentesQuimicos.nome));
}

/** Um lote de riscos por vez na empresa: dois aparelhos não criam o mesmo risco juntos nem travam um ao outro. */
export async function travarRiscos(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"pgr-riscos:" + empresaId}))`);
}

export async function riscosDaEmpresa(executor: Executor, empresaId: string) {
  return executor.select().from(dpCargoRiscos).where(eq(dpCargoRiscos.empresaId, empresaId)).orderBy(asc(dpCargoRiscos.criadoEm));
}

// Em que produtos de limpeza cada componente aparece (composição do saneante, MER - Produtos), com o nome do produto.
export async function usosDosComponentes(empresaId: string) {
  return banco
    .select({ componenteId: produtosComponentes.componenteId, produtoId: produtos.id, produto: produtos.nome })
    .from(produtosComponentes)
    .innerJoin(produtos, and(eq(produtos.empresaId, produtosComponentes.empresaId), eq(produtos.id, produtosComponentes.produtoId)))
    .where(eq(produtosComponentes.empresaId, empresaId))
    .orderBy(asc(produtos.nome));
}

export async function componente(executor: Executor, empresaId: string, id: string, travar = false) {
  const consulta = executor
    .select()
    .from(dpComponentesQuimicos)
    .where(and(eq(dpComponentesQuimicos.empresaId, empresaId), eq(dpComponentesQuimicos.id, id)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

export async function componentesPorId(executor: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return [];
  return executor
    .select()
    .from(dpComponentesQuimicos)
    .where(and(eq(dpComponentesQuimicos.empresaId, empresaId), inArray(dpComponentesQuimicos.id, ids)));
}

// Outro componente com o mesmo nome comparável (o banco também recusa: dp_componentes_quimicos_nome_uq).
export async function mesmoNome(executor: Executor, empresaId: string, nomeChave: string) {
  const [linha] = await executor
    .select({ id: dpComponentesQuimicos.id })
    .from(dpComponentesQuimicos)
    .where(and(eq(dpComponentesQuimicos.empresaId, empresaId), eq(dpComponentesQuimicos.nomeChave, nomeChave)))
    .limit(1);
  return linha?.id ?? null;
}

type CamposComponente = Pick<LinhaComponente, "nome" | "nomeChave" | "cas" | "restrito" | "motivo" | "ativo" | "atualizadoPor">;

export async function inserirComponente(tx: TransacaoBanco, empresaId: string, campos: CamposComponente) {
  const [linha] = await tx.insert(dpComponentesQuimicos).values({ empresaId, ...campos }).returning();
  return linha!;
}

// null se outro aparelho gravou antes (a versão do banco já não é a da tela).
export async function atualizarComponente(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposComponente) {
  const [linha] = await tx
    .update(dpComponentesQuimicos)
    .set({ ...campos, versao: sql`${dpComponentesQuimicos.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(dpComponentesQuimicos.empresaId, empresaId), eq(dpComponentesQuimicos.id, id), eq(dpComponentesQuimicos.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

export async function risco(executor: Executor, empresaId: string, id: string, travar = false) {
  const consulta = executor
    .select()
    .from(dpCargoRiscos)
    .where(and(eq(dpCargoRiscos.empresaId, empresaId), eq(dpCargoRiscos.id, id)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

type CamposRisco = Pick<LinhaRisco, "cargoChave" | "tipo" | "perigo" | "nivel" | "componenteId" | "medidas" | "epiPecas" | "atualizadoPor">;

export async function inserirRisco(tx: TransacaoBanco, empresaId: string, campos: CamposRisco) {
  const [linha] = await tx.insert(dpCargoRiscos).values({ empresaId, ...campos }).returning();
  return linha!;
}

export async function atualizarRisco(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposRisco) {
  const [linha] = await tx
    .update(dpCargoRiscos)
    .set({ ...campos, versao: sql`${dpCargoRiscos.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(dpCargoRiscos.empresaId, empresaId), eq(dpCargoRiscos.id, id), eq(dpCargoRiscos.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

export async function apagarRisco(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number) {
  const apagadas = await tx
    .delete(dpCargoRiscos)
    .where(and(eq(dpCargoRiscos.empresaId, empresaId), eq(dpCargoRiscos.id, id), eq(dpCargoRiscos.versao, versaoBase)))
    .returning({ id: dpCargoRiscos.id });
  return apagadas.length > 0;
}
