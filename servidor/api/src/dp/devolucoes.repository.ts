import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Devolucoes as D } from "@cicluz/shared";
import { colaboradorDevolucoes } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Devolução no desligamento (0076, P-91): crachá, chave e EPI fora do Uniformes. Sempre filtrado pela empresa de quem pergunta; o
// retirado (removido_em) não volta nas leituras.
export type LinhaDevolucao = typeof colaboradorDevolucoes.$inferSelect;
const t = colaboradorDevolucoes;

export async function daEmpresa(empresaId: string) {
  return banco
    .select()
    .from(t)
    .where(and(eq(t.empresaId, empresaId), isNull(t.removidoEm)))
    .orderBy(asc(t.criadoEm));
}

export async function item(tx: TransacaoBanco, empresaId: string, colaboradorId: string, id: string) {
  const [linha] = await tx
    .select()
    .from(t)
    .where(and(eq(t.empresaId, empresaId), eq(t.colaboradorId, colaboradorId), eq(t.id, id), isNull(t.removidoEm)))
    .limit(1)
    .for("update");
  return linha ?? null;
}

export async function inserir(tx: TransacaoBanco, linha: typeof t.$inferInsert) {
  const [nova] = await tx.insert(t).values(linha).returning({ id: t.id });
  return nova!.id;
}

export async function atualizar(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  versaoBase: number,
  campos: Partial<
    Pick<
      LinhaDevolucao,
      "tipo" | "descricao" | "identificacao" | "situacao" | "devolvidoEm" | "observacao" | "removidoPor" | "removidoEm"
    >
  > & { atualizadoPor: string }
) {
  const [linha] = await tx
    .update(t)
    .set({ ...campos, versao: sql`${t.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(t.empresaId, empresaId), eq(t.id, id), eq(t.versao, versaoBase), isNull(t.removidoEm)))
    .returning({ versao: t.versao });
  return !!linha;
}

export function daLinha(l: LinhaDevolucao): D.ItemDevolucao {
  return {
    id: l.id,
    colaboradorId: l.colaboradorId,
    tipo: l.tipo as D.TipoDevolucao,
    descricao: l.descricao,
    identificacao: l.identificacao ?? "",
    situacao: l.situacao as D.SituacaoDevolucao,
    devolvidoEm: l.devolvidoEm,
    observacao: l.observacao ?? "",
    versao: l.versao,
    atualizadoEm: l.atualizadoEm.toISOString()
  };
}
