import { and, eq, sql } from "drizzle-orm";
import { patrimonioBens, patrimonioTipos } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// RET - Tipos de Patrimônio (0056): o acesso ao banco dos tipos e a contagem dos bens que usam cada um.
type Executor = typeof banco | TransacaoBanco;
export type LinhaTipo = typeof patrimonioTipos.$inferSelect;
type DadosTipo = { nome: string; nomeChave: string; grupoId: string | null; ativo: boolean };

export const listarTipos = (empresaId: string) => banco.select().from(patrimonioTipos).where(eq(patrimonioTipos.empresaId, empresaId)).orderBy(patrimonioTipos.nome);

export async function obterTipo(empresaId: string, id: string): Promise<LinhaTipo | null> {
  const [t] = await banco.select().from(patrimonioTipos).where(and(eq(patrimonioTipos.empresaId, empresaId), eq(patrimonioTipos.id, id))).limit(1);
  return t ?? null;
}

/** Insere sem sobrescrever: mesmo id ou mesmo nome (pela chave) já gravado devolve false. */
export async function inserirTipo(executor: Executor, empresaId: string, id: string, dados: DadosTipo, por: string): Promise<boolean> {
  const r = await executor
    .insert(patrimonioTipos)
    .values({ empresaId, id, ...dados, criadoPor: por, atualizadoPor: por })
    .onConflictDoNothing()
    .returning({ id: patrimonioTipos.id });
  return r.length > 0;
}

export async function atualizarTipo(empresaId: string, id: string, dados: DadosTipo, por: string): Promise<boolean> {
  const r = await banco
    .update(patrimonioTipos)
    .set({ ...dados, atualizadoPor: por, atualizadoEm: new Date() })
    .where(and(eq(patrimonioTipos.empresaId, empresaId), eq(patrimonioTipos.id, id)))
    .returning({ id: patrimonioTipos.id });
  return r.length > 0;
}

export async function excluirTipo(empresaId: string, id: string): Promise<boolean> {
  const r = await banco.delete(patrimonioTipos).where(and(eq(patrimonioTipos.empresaId, empresaId), eq(patrimonioTipos.id, id))).returning({ id: patrimonioTipos.id });
  return r.length > 0;
}

/** Bens da tabela com tipo: { id do bem, id do tipo } (o tipo fica em dados.tipoId, no formato da tela). */
export async function bensComTipo(empresaId: string): Promise<{ bemId: string; tipoId: string }[]> {
  const tipo = sql<string>`${patrimonioBens.dados}->>'tipoId'`;
  const linhas = await banco
    .select({ bemId: patrimonioBens.id, tipoId: tipo })
    .from(patrimonioBens)
    .where(and(eq(patrimonioBens.empresaId, empresaId), sql`coalesce(${tipo}, '') <> ''`));
  return linhas.map((l) => ({ bemId: l.bemId, tipoId: String(l.tipoId) }));
}
