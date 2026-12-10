import { and, eq, inArray, sql } from "drizzle-orm";
import { estoquesHorarioFechamentos, estoquesHorarioMovimentos, patrimonioBens } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Estoque de horário no dia a dia (0045): os movimentos e o fechamento da janela.
type Executor = typeof banco | TransacaoBanco;
export type LinhaMovimento = typeof estoquesHorarioMovimentos.$inferSelect;
export type NovoMovimento = typeof estoquesHorarioMovimentos.$inferInsert;

export async function movimentosDoDia(empresaId: string, data: string, executor: Executor = banco) {
  return executor.select().from(estoquesHorarioMovimentos).where(and(eq(estoquesHorarioMovimentos.empresaId, empresaId), eq(estoquesHorarioMovimentos.data, data)));
}
export async function fechamentosDoDia(empresaId: string, data: string, executor: Executor = banco) {
  return executor.select().from(estoquesHorarioFechamentos).where(and(eq(estoquesHorarioFechamentos.empresaId, empresaId), eq(estoquesHorarioFechamentos.data, data)));
}
/** Uma gravação por estoque e dia ao mesmo tempo (puxar e fechar não se atropelam). */
export async function travarEstoqueDoDia(tx: TransacaoBanco, empresaId: string, data: string, estoqueId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"estoque-horario-dia:" + empresaId + ":" + data + ":" + estoqueId}))`);
}
/** Grava os movimentos; o que tem a mesma origem (ex.: a mesma ordem) não entra de novo. Devolve quantos entraram. */
export async function inserirMovimentos(tx: TransacaoBanco, linhas: NovoMovimento[]) {
  if (!linhas.length) return 0;
  const r = await tx.insert(estoquesHorarioMovimentos).values(linhas).onConflictDoNothing().returning({ id: estoquesHorarioMovimentos.id });
  return r.length;
}
export async function inserirFechamento(tx: TransacaoBanco, linha: typeof estoquesHorarioFechamentos.$inferInsert) {
  const r = await tx.insert(estoquesHorarioFechamentos).values(linha).onConflictDoNothing().returning({ id: estoquesHorarioFechamentos.id });
  return r.length > 0;
}
/** Nome dos utensílios padrão (Patrimônio), para a loja puxar por eles. */
export async function nomesDosBens(empresaId: string, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const linhas = await banco.select({ id: patrimonioBens.id, nome: patrimonioBens.nome }).from(patrimonioBens).where(and(eq(patrimonioBens.empresaId, empresaId), inArray(patrimonioBens.id, ids)));
  return new Map(linhas.map((l) => [l.id, l.nome]));
}
