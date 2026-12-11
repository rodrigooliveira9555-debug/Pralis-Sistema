import { and, eq, sql } from "drizzle-orm";
import type { Experiencia as E } from "@cicluz/shared";
import { colaboradorContratoExperiencia } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Contrato de experiência (0073, P-85): um por colaborador, filtrado pela empresa de quem pergunta.
type Executor = TransacaoBanco | typeof banco;
export type LinhaExperiencia = typeof colaboradorContratoExperiencia.$inferSelect;
const t = colaboradorContratoExperiencia;

export async function daEmpresa(empresaId: string) {
  return banco.select().from(t).where(eq(t.empresaId, empresaId));
}

export async function daPessoa(executor: Executor, empresaId: string, colaboradorId: string, travar = false) {
  const consulta = executor
    .select()
    .from(t)
    .where(and(eq(t.empresaId, empresaId), eq(t.colaboradorId, colaboradorId)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

export async function inserir(tx: TransacaoBanco, linha: typeof t.$inferInsert) {
  const gravadas = await tx.insert(t).values(linha).onConflictDoNothing().returning({ versao: t.versao });
  return gravadas.length > 0;
}

export async function atualizar(
  tx: TransacaoBanco,
  empresaId: string,
  colaboradorId: string,
  versaoBase: number,
  campos: Pick<LinhaExperiencia, "inicio" | "primeiraEtapaDias" | "prorrogacaoDias" | "observacoes" | "atualizadoPor">
) {
  const [linha] = await tx
    .update(t)
    .set({ ...campos, versao: sql`${t.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(t.empresaId, empresaId), eq(t.colaboradorId, colaboradorId), eq(t.versao, versaoBase)))
    .returning({ versao: t.versao });
  return !!linha;
}

export function daLinha(l: LinhaExperiencia): E.ContratoExperiencia {
  return {
    inicio: l.inicio,
    primeiraEtapaDias: l.primeiraEtapaDias,
    prorrogacaoDias: l.prorrogacaoDias,
    observacoes: l.observacoes ?? "",
    versao: l.versao,
    atualizadoEm: l.atualizadoEm.toISOString()
  };
}
