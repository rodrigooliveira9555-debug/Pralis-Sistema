import { and, eq, isNull, sql } from "drizzle-orm";
import { agendaAvaliacoesTerceiros, agendaCompromissos, fornecedoresPessoais, patrimonioBens, uniformeCompras } from "@cicluz/db/schema";
import { Fornecedores as F } from "@cicluz/shared";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";

// Fornecedores: os dados pessoais cifrados (migration 0102). Sempre filtrado pela empresa (tenant) de quem pergunta.
export type LinhaPessoal = typeof fornecedoresPessoais.$inferSelect;
export type NovaLinhaPessoal = typeof fornecedoresPessoais.$inferInsert;
type Executor = typeof banco | TransacaoBanco;

export async function listarPessoais(executor: Executor, empresaId: string) {
  return executor
    .select()
    .from(fornecedoresPessoais)
    .where(and(eq(fornecedoresPessoais.empresaId, empresaId), isNull(fornecedoresPessoais.removidoEm)));
}
export async function lerPessoais(executor: Executor, empresaId: string, id: string) {
  const [l] = await executor
    .select()
    .from(fornecedoresPessoais)
    .where(and(eq(fornecedoresPessoais.empresaId, empresaId), eq(fornecedoresPessoais.id, id), isNull(fornecedoresPessoais.removidoEm)));
  return l ?? null;
}

/** Grava a linha (nova ou alterada) e sobe a versão; quem criou, quando e o original da cópia não mudam. */
export async function gravarPessoais(tx: TransacaoBanco, linha: NovaLinhaPessoal) {
  const { empresaId: _e, id: _i, criadoPor: _c, originalCifrado: _o, ...campos } = linha;
  void _e, void _i, void _c, void _o;
  await tx
    .insert(fornecedoresPessoais)
    .values(linha)
    .onConflictDoUpdate({
      target: [fornecedoresPessoais.empresaId, fornecedoresPessoais.id],
      set: { ...campos, versao: sql`${fornecedoresPessoais.versao} + 1`, removidoEm: null, atualizadoEm: new Date() }
    });
}
/** A situação também conta como mudança: quem está com a ficha aberta noutro aparelho não grava por cima. */
export async function subirVersao(tx: TransacaoBanco, empresaId: string, id: string, usuarioId: string) {
  await tx
    .update(fornecedoresPessoais)
    .set({ versao: sql`${fornecedoresPessoais.versao} + 1`, atualizadoPor: usuarioId, atualizadoEm: new Date() })
    .where(and(eq(fornecedoresPessoais.empresaId, empresaId), eq(fornecedoresPessoais.id, id)));
}
/** Fornecedor excluído: a linha fica guardada, marcada como removida. */
export async function marcarRemovido(tx: TransacaoBanco, empresaId: string, id: string, usuarioId: string) {
  await tx
    .update(fornecedoresPessoais)
    .set({ removidoEm: new Date(), atualizadoPor: usuarioId, atualizadoEm: new Date() })
    .where(and(eq(fornecedoresPessoais.empresaId, empresaId), eq(fornecedoresPessoais.id, id)));
}

/** Onde o fornecedor é usado fora do documento do Compras: patrimônio, uniformes e Agenda. */
export async function usosForaDoCompras(tx: Executor, empresaId: string, id: string): Promise<string[]> {
  const conta = sql<number>`count(*)::int`;
  const bens = await tx.select({ dados: patrimonioBens.dados }).from(patrimonioBens).where(and(eq(patrimonioBens.empresaId, empresaId), sql`${patrimonioBens.dados}::text like ${"%" + id.replace(/[\\%_]/g, "\\$&") + "%"}`));
  const pecas = F.contarVinculos(bens, "fornecedorId", id);
  const [uniformes] = await tx.select({ n: conta }).from(uniformeCompras).where(and(eq(uniformeCompras.empresaId, empresaId), eq(uniformeCompras.fornecedorId, id)));
  const [notas] = await tx.select({ n: conta }).from(agendaAvaliacoesTerceiros).where(and(eq(agendaAvaliacoesTerceiros.empresaId, empresaId), eq(agendaAvaliacoesTerceiros.terceiroId, id)));
  const [tarefas] = await tx
    .select({ n: conta })
    .from(agendaCompromissos)
    .where(and(eq(agendaCompromissos.empresaId, empresaId), sql`${agendaCompromissos.subtarefas} @> ${JSON.stringify([{ terceiroId: id }])}::jsonb`));
  return [
    pecas ? pecas + " peça(s) do patrimônio" : "",
    uniformes?.n ? uniformes.n + " compra(s) de uniformes" : "",
    (notas?.n ?? 0) + (tarefas?.n ?? 0) ? (notas?.n ?? 0) + (tarefas?.n ?? 0) + " registro(s) da Agenda" : ""
  ].filter(Boolean);
}
