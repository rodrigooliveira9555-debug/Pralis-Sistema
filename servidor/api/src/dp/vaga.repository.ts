import { and, eq, isNull } from "drizzle-orm";
import { colaboradorPostos, postos } from "@cicluz/db/schema";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";

// A vaga (posto de DES - Área / Setor / Local) para a ficha da vaga (0071, P-81): os exames, os uniformes e a rotina próprios dela
// valem para quem está no posto, enquanto o posto for do cargo para o qual foram gravados. Sempre filtrado pela empresa.
type Executor = TransacaoBanco | typeof banco;

export async function postoPorId(ex: Executor, empresaId: string, postoId: string) {
  const [linha] = await ex
    .select({ id: postos.id, cargoId: postos.cargoId, localId: postos.localId })
    .from(postos)
    .where(and(eq(postos.empresaId, empresaId), eq(postos.id, postoId)))
    .limit(1);
  return linha ?? null;
}

/** O posto em que a pessoa está hoje (um por vez) e o cargo dele; null se está sem posto. */
export async function postoDaPessoa(ex: Executor, empresaId: string, colaboradorId: string) {
  const [linha] = await ex
    .select({ postoId: postos.id, cargoId: postos.cargoId })
    .from(colaboradorPostos)
    .innerJoin(postos, and(eq(postos.empresaId, colaboradorPostos.empresaId), eq(postos.id, colaboradorPostos.postoId)))
    .where(and(eq(colaboradorPostos.empresaId, empresaId), eq(colaboradorPostos.colaboradorId, colaboradorId), isNull(colaboradorPostos.fim)))
    .limit(1);
  return linha ?? null;
}
