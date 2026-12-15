import { and, eq, sql } from "drizzle-orm";
import { producaoParametrosCusto } from "@cicluz/db/schema";
import { banco } from "../banco/conexao.ts";

// MER - Parâmetros de Custo (0052): o acesso ao banco da tabela producao_parametros_custo (uma linha por empresa).
export type LinhaParametrosCusto = typeof producaoParametrosCusto.$inferSelect;
type Valores = { horasMes: string | null; encargosPct: string | null; precoKwh: string | null; precoGasKg: string | null; janelaCompraDias?: number | null };

export async function lerParametros(empresaId: string): Promise<LinhaParametrosCusto | null> {
  const [l] = await banco.select().from(producaoParametrosCusto).where(eq(producaoParametrosCusto.empresaId, empresaId)).limit(1);
  return l ?? null;
}

/** Primeira gravação da empresa. Devolve false se a linha já existia (outra pessoa ou a cópia do documento chegou antes). */
export async function inserirParametros(empresaId: string, valores: Valores, por: string): Promise<boolean> {
  const r = await banco
    .insert(producaoParametrosCusto)
    .values({ empresaId, ...valores, atualizadoPor: por })
    .onConflictDoNothing()
    .returning({ empresaId: producaoParametrosCusto.empresaId });
  return r.length > 0;
}

/** Gravação com a versão lida pela tela: se outra pessoa salvou antes, não grava (devolve false). */
export async function atualizarParametros(empresaId: string, versao: number, valores: Valores, por: string): Promise<boolean> {
  const [l] = await banco
    .update(producaoParametrosCusto)
    .set({ ...valores, atualizadoPor: por, versao: sql`${producaoParametrosCusto.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(producaoParametrosCusto.empresaId, empresaId), eq(producaoParametrosCusto.versao, versao)))
    .returning({ empresaId: producaoParametrosCusto.empresaId });
  return Boolean(l);
}
