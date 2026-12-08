import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { colaboradores, ocorrenciaSituacoes, ocorrencias } from "@cicluz/db/schema";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";

// Ocorrências no servidor (DP bloco 08a, 0050). Sempre filtrado pela empresa de quem pergunta. Não há apagar: só cancelar.
type Executor = TransacaoBanco | typeof banco;
export type LinhaOcorrencia = typeof ocorrencias.$inferSelect;
export type LinhaSituacao = typeof ocorrenciaSituacoes.$inferSelect;
export type CamposOcorrencia = Omit<LinhaOcorrencia, "empresaId" | "id" | "versao" | "criadoPor" | "criadoEm" | "atualizadoEm">;

// Tudo da empresa, com o histórico de situação de cada uma (centenas por ano: a tela confere reincidência com o conjunto).
export async function tudo(executor: Executor, empresaId: string) {
  const [linhas, situacoes] = await Promise.all([
    executor.select().from(ocorrencias).where(eq(ocorrencias.empresaId, empresaId)).orderBy(asc(ocorrencias.data), asc(ocorrencias.criadoEm)),
    executor
      .select()
      .from(ocorrenciaSituacoes)
      .where(eq(ocorrenciaSituacoes.empresaId, empresaId))
      .orderBy(asc(ocorrenciaSituacoes.ocorrenciaId), asc(ocorrenciaSituacoes.ordem))
  ]);
  const historico = new Map<string, LinhaSituacao[]>();
  for (const s of situacoes) historico.set(s.ocorrenciaId, [...(historico.get(s.ocorrenciaId) ?? []), s]);
  return { linhas, historico };
}

export async function ocorrencia(tx: TransacaoBanco, empresaId: string, id: string) {
  const [linha] = await tx
    .select()
    .from(ocorrencias)
    .where(and(eq(ocorrencias.empresaId, empresaId), eq(ocorrencias.id, id)))
    .for("update")
    .limit(1);
  return linha ?? null;
}

export async function situacoes(tx: TransacaoBanco, empresaId: string, id: string) {
  return tx
    .select()
    .from(ocorrenciaSituacoes)
    .where(and(eq(ocorrenciaSituacoes.empresaId, empresaId), eq(ocorrenciaSituacoes.ocorrenciaId, id)))
    .orderBy(asc(ocorrenciaSituacoes.ordem));
}

export async function idsExistentes(executor: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const linhas = await executor
    .select({ id: ocorrencias.id })
    .from(ocorrencias)
    .where(and(eq(ocorrencias.empresaId, empresaId), inArray(ocorrencias.id, ids)));
  return new Set(linhas.map((l) => l.id));
}

export async function colaboradoresExistentes(executor: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const linhas = await executor
    .select({ id: colaboradores.id })
    .from(colaboradores)
    .where(and(eq(colaboradores.empresaId, empresaId), inArray(colaboradores.id, ids)));
  return new Set(linhas.map((l) => l.id));
}

export async function travar(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"ocorrencias:" + empresaId}))`);
}

// false quando o banco recusou por repetição (mesmo id, ou a mesma medida para a mesma falta). criadoEm: só na transferência do aparelho.
export async function inserir(tx: TransacaoBanco, empresaId: string, id: string, campos: CamposOcorrencia, criadoPor: string, criadoEm?: Date) {
  const gravadas = await tx
    .insert(ocorrencias)
    .values({ empresaId, id, ...campos, criadoPor, ...(criadoEm ? { criadoEm, atualizadoEm: criadoEm } : {}) })
    .onConflictDoNothing()
    .returning({ id: ocorrencias.id });
  return gravadas.length > 0;
}

// Grava só se a versão for a que a tela leu; null se outro aparelho mudou antes.
export async function atualizar(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: Partial<CamposOcorrencia>) {
  const [linha] = await tx
    .update(ocorrencias)
    .set({ ...campos, versao: sql`${ocorrencias.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(ocorrencias.empresaId, empresaId), eq(ocorrencias.id, id), eq(ocorrencias.versao, versaoBase)))
    .returning({ id: ocorrencias.id });
  return linha ?? null;
}

export async function registrarSituacao(
  tx: TransacaoBanco,
  empresaId: string,
  ocorrenciaId: string,
  ordem: number,
  passagem: { de: string | null; para: string; por: string; porId: string | null; em?: Date }
) {
  await tx.insert(ocorrenciaSituacoes).values({ empresaId, ocorrenciaId, ordem, ...passagem });
}
