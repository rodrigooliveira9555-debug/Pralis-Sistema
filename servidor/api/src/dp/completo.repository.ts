import { and, eq, sql } from "drizzle-orm";
import { colaboradorCompleto } from "@cicluz/db/schema";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";

// DES - Completo Colaborador C/Dependente (DP bloco 04b): um Cadastro Completo por colaborador, cifrado.
type Executor = TransacaoBanco | typeof banco;

export async function completo(executor: Executor, empresaId: string, colaboradorId: string) {
  const [linha] = await executor
    .select()
    .from(colaboradorCompleto)
    .where(and(eq(colaboradorCompleto.empresaId, empresaId), eq(colaboradorCompleto.colaboradorId, colaboradorId)))
    .limit(1);
  return linha ?? null;
}

// Primeiro Completo da pessoa; false se outro aparelho gravou antes (a chave primária decide).
export async function inserir(tx: TransacaoBanco, linha: typeof colaboradorCompleto.$inferInsert) {
  const gravadas = await tx.insert(colaboradorCompleto).values(linha).onConflictDoNothing().returning({ versao: colaboradorCompleto.versao });
  return gravadas.length > 0;
}

// Grava só se a versão for a que a tela leu; devolve a linha nova ou null.
export async function atualizar(
  tx: TransacaoBanco,
  empresaId: string,
  colaboradorId: string,
  versaoBase: number,
  campos: { dadosCifrados: string; dependentes: number }
) {
  const [linha] = await tx
    .update(colaboradorCompleto)
    .set({ ...campos, versao: sql`${colaboradorCompleto.versao} + 1`, atualizadoEm: sql`now()` })
    .where(
      and(
        eq(colaboradorCompleto.empresaId, empresaId),
        eq(colaboradorCompleto.colaboradorId, colaboradorId),
        eq(colaboradorCompleto.versao, versaoBase)
      )
    )
    .returning();
  return linha ?? null;
}
