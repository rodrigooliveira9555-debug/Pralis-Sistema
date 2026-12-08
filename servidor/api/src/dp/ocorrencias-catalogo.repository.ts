import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { ocorrenciaCatalogo, ocorrenciaEscala } from "@cicluz/db/schema";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";

// Catálogo DES - Tipos de Ocorrência e escada por reincidência (DP bloco 08c, 0053). Sempre filtrado pela empresa de quem pergunta.
// Sem apagar: a linha do catálogo se desativa (fica para as ocorrências que já a usam).
type Executor = TransacaoBanco | typeof banco;
export type LinhaCatalogo = typeof ocorrenciaCatalogo.$inferSelect;
export type LinhaEscala = typeof ocorrenciaEscala.$inferSelect;
export type CamposCatalogo = Omit<LinhaCatalogo, "empresaId" | "id" | "versao" | "criadoPor" | "criadoEm" | "atualizadoEm">;

export async function catalogo(executor: Executor, empresaId: string) {
  return executor
    .select()
    .from(ocorrenciaCatalogo)
    .where(eq(ocorrenciaCatalogo.empresaId, empresaId))
    .orderBy(asc(ocorrenciaCatalogo.tipo), asc(ocorrenciaCatalogo.categoriaNome), asc(ocorrenciaCatalogo.subcategoriaNome));
}

export async function linha(executor: Executor, empresaId: string, id: string, travar = false) {
  const consulta = executor
    .select()
    .from(ocorrenciaCatalogo)
    .where(and(eq(ocorrenciaCatalogo.empresaId, empresaId), eq(ocorrenciaCatalogo.id, id)));
  const [l] = travar ? await consulta.for("update").limit(1) : await consulta.limit(1);
  return l ?? null;
}

export async function temCatalogo(executor: Executor, empresaId: string) {
  const [l] = await executor
    .select({ id: ocorrenciaCatalogo.id })
    .from(ocorrenciaCatalogo)
    .where(eq(ocorrenciaCatalogo.empresaId, empresaId))
    .limit(1);
  return !!l;
}

export async function idsExistentes(executor: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const linhas = await executor
    .select({ id: ocorrenciaCatalogo.id })
    .from(ocorrenciaCatalogo)
    .where(and(eq(ocorrenciaCatalogo.empresaId, empresaId), inArray(ocorrenciaCatalogo.id, ids)));
  return new Set(linhas.map((l) => l.id));
}

// false quando o banco recusou (mesmo id, ou outra linha ativa com o mesmo tipo + categoria + subcategoria).
export async function inserir(tx: TransacaoBanco, empresaId: string, id: string, campos: CamposCatalogo, criadoPor: string) {
  const gravadas = await tx
    .insert(ocorrenciaCatalogo)
    .values({ empresaId, id, ...campos, criadoPor })
    .onConflictDoNothing()
    .returning({ id: ocorrenciaCatalogo.id });
  return gravadas.length > 0;
}

export async function atualizar(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposCatalogo) {
  const [l] = await tx
    .update(ocorrenciaCatalogo)
    .set({ ...campos, versao: sql`${ocorrenciaCatalogo.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(ocorrenciaCatalogo.empresaId, empresaId), eq(ocorrenciaCatalogo.id, id), eq(ocorrenciaCatalogo.versao, versaoBase)))
    .returning({ id: ocorrenciaCatalogo.id });
  return l ?? null;
}

export async function escala(executor: Executor, empresaId: string) {
  return executor
    .select()
    .from(ocorrenciaEscala)
    .where(eq(ocorrenciaEscala.empresaId, empresaId))
    .orderBy(asc(ocorrenciaEscala.nivel), asc(ocorrenciaEscala.passo));
}

export async function travarEscala(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"ocorrencias-escala:" + empresaId}))`);
}

// Troca a escada inteira de um nível (os passos são poucos e mudam juntos); todos ficam com a versão nova.
export async function trocarEscala(
  tx: TransacaoBanco,
  empresaId: string,
  nivel: string,
  versao: number,
  passos: { passo: number; medida: string; diasMin: number | null; diasMax: number | null }[],
  por: string
) {
  await tx.delete(ocorrenciaEscala).where(and(eq(ocorrenciaEscala.empresaId, empresaId), eq(ocorrenciaEscala.nivel, nivel)));
  await tx.insert(ocorrenciaEscala).values(passos.map((x) => ({ empresaId, nivel, ...x, versao, atualizadoPor: por })));
}
