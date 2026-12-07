import { and, desc, eq, sql } from "drizzle-orm";
import { colaboradorDesligamentos, colaboradorExames } from "@cicluz/db/schema";
import type { Desligamento as D } from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Desligamento (DP bloco 05c, 0039). Sempre filtrado pela empresa de quem pergunta.
type Executor = TransacaoBanco | typeof banco;
export type LinhaDesligamento = typeof colaboradorDesligamentos.$inferSelect;

export async function desligamentosDaEmpresa(empresaId: string) {
  return banco
    .select()
    .from(colaboradorDesligamentos)
    .where(eq(colaboradorDesligamentos.empresaId, empresaId))
    .orderBy(desc(colaboradorDesligamentos.iniciadoEm));
}

// O mais recente da pessoa; travar = for update (concluir e cancelar).
export async function ultimo(executor: Executor, empresaId: string, colaboradorId: string, travar = false) {
  const consulta = executor
    .select()
    .from(colaboradorDesligamentos)
    .where(and(eq(colaboradorDesligamentos.empresaId, empresaId), eq(colaboradorDesligamentos.colaboradorId, colaboradorId)))
    .orderBy(desc(colaboradorDesligamentos.iniciadoEm))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

// false se o índice único barrou (já há um em andamento).
export async function iniciar(tx: TransacaoBanco, empresaId: string, colaboradorId: string, autor: string) {
  const gravadas = await tx
    .insert(colaboradorDesligamentos)
    .values({ empresaId, colaboradorId, iniciadoPor: autor })
    .onConflictDoNothing()
    .returning({ id: colaboradorDesligamentos.id });
  return gravadas.length > 0;
}

export async function atualizar(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  versaoBase: number,
  campos: Partial<Pick<LinhaDesligamento, "situacao" | "dataDesligamento" | "observacoes" | "exameId" | "concluidoPor" | "concluidoEm" | "canceladoPor" | "canceladoEm">>
) {
  const [linha] = await tx
    .update(colaboradorDesligamentos)
    .set({ ...campos, versao: sql`${colaboradorDesligamentos.versao} + 1` })
    .where(
      and(
        eq(colaboradorDesligamentos.empresaId, empresaId),
        eq(colaboradorDesligamentos.id, id),
        eq(colaboradorDesligamentos.versao, versaoBase)
      )
    )
    .returning({ id: colaboradorDesligamentos.id });
  return !!linha;
}

// O exame demissional deste desligamento: o mais recente lançado depois do início, sem contar os cancelados.
export async function exameDemissional(tx: TransacaoBanco, empresaId: string, colaboradorId: string, desde: Date) {
  const [linha] = await tx
    .select({ id: colaboradorExames.id, resultado: colaboradorExames.resultado })
    .from(colaboradorExames)
    .where(
      and(
        eq(colaboradorExames.empresaId, empresaId),
        eq(colaboradorExames.colaboradorId, colaboradorId),
        eq(colaboradorExames.tipo, "demissional"),
        sql`${colaboradorExames.agenda} <> 'cancelado'`,
        sql`${colaboradorExames.criadoEm} >= ${desde}`
      )
    )
    .orderBy(desc(colaboradorExames.criadoEm))
    .limit(1);
  return linha ?? null;
}

// A linha no formato da lista de pessoas.
export function resumo(l: LinhaDesligamento): D.DesligamentoResumo {
  return {
    id: l.id,
    situacao: l.situacao as D.SituacaoDesligamento,
    iniciadoEm: l.iniciadoEm.toISOString(),
    dataDesligamento: l.dataDesligamento,
    observacoes: l.observacoes ?? "",
    exameId: l.exameId,
    concluidoEm: l.concluidoEm?.toISOString() ?? null,
    canceladoEm: l.canceladoEm?.toISOString() ?? null,
    versao: l.versao
  };
}
