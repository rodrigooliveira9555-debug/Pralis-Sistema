import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import { producaoCopiasDocumento, producaoEquipe, producaoLocais, producaoRegrasVinculo, produtosProducao } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// MER - Locais de Produção (0055): o acesso ao banco das cozinhas, da regra por vínculo, da equipe e da marca das cópias do documento.
type Executor = typeof banco | TransacaoBanco;
export type LinhaLocal = typeof producaoLocais.$inferSelect;
type DadosLocal = Omit<typeof producaoLocais.$inferInsert, "empresaId" | "id" | "versao" | "criadoEm" | "atualizadoEm">;

export const listarLocais = (empresaId: string, executor: Executor = banco) =>
  executor.select().from(producaoLocais).where(eq(producaoLocais.empresaId, empresaId)).orderBy(producaoLocais.nome);

export async function obterLocal(empresaId: string, id: string, executor: Executor = banco): Promise<LinhaLocal | null> {
  const [l] = await executor.select().from(producaoLocais).where(and(eq(producaoLocais.empresaId, empresaId), eq(producaoLocais.id, id))).limit(1);
  return l ?? null;
}

export async function inserirLocal(executor: Executor, empresaId: string, id: string, dados: DadosLocal): Promise<boolean> {
  const r = await executor.insert(producaoLocais).values({ empresaId, id, ...dados }).onConflictDoNothing().returning({ id: producaoLocais.id });
  return r.length > 0;
}

/** Gravação com a versão lida pela tela: se outra pessoa salvou antes, não grava (false). */
export async function atualizarLocal(empresaId: string, id: string, versao: number, dados: DadosLocal): Promise<boolean> {
  const [l] = await banco
    .update(producaoLocais)
    .set({ ...dados, versao: sql`${producaoLocais.versao} + 1`, atualizadoEm: new Date() })
    .where(and(eq(producaoLocais.empresaId, empresaId), eq(producaoLocais.id, id), eq(producaoLocais.versao, versao)))
    .returning({ id: producaoLocais.id });
  return Boolean(l);
}

export async function excluirLocal(empresaId: string, id: string): Promise<boolean> {
  const r = await banco.delete(producaoLocais).where(and(eq(producaoLocais.empresaId, empresaId), eq(producaoLocais.id, id))).returning({ id: producaoLocais.id });
  return r.length > 0;
}

/** Quantos produtos (MER - Produção do Produto) usam cada cozinha. */
export async function usosDosLocais(empresaId: string): Promise<Map<string, number>> {
  const linhas = await banco
    .select({ id: produtosProducao.localProducaoId, n: count() })
    .from(produtosProducao)
    .where(and(eq(produtosProducao.empresaId, empresaId), isNotNull(produtosProducao.localProducaoId)))
    .groupBy(produtosProducao.localProducaoId);
  return new Map(linhas.map((l) => [String(l.id), Number(l.n)]));
}

export const listarRegras = (empresaId: string) => banco.select().from(producaoRegrasVinculo).where(eq(producaoRegrasVinculo.empresaId, empresaId));
export async function trocarRegras(executor: Executor, empresaId: string, regras: { vinculo: string; tratamento: string | null }[], por: string) {
  await executor.delete(producaoRegrasVinculo).where(eq(producaoRegrasVinculo.empresaId, empresaId));
  if (regras.length) await executor.insert(producaoRegrasVinculo).values(regras.map((r) => ({ empresaId, ...r, atualizadoPor: por })));
}

export const listarEquipe = (empresaId: string) => banco.select().from(producaoEquipe).where(eq(producaoEquipe.empresaId, empresaId)).orderBy(producaoEquipe.cargoNome);
export async function trocarEquipe(executor: Executor, empresaId: string, equipe: { cargoNome: string; pessoas: number }[], por: string) {
  await executor.delete(producaoEquipe).where(eq(producaoEquipe.empresaId, empresaId));
  if (equipe.length) await executor.insert(producaoEquipe).values(equipe.map((e) => ({ empresaId, ...e, atualizadoPor: por })));
}

/** A parte do documento já foi trazida para a tabela nesta empresa? */
export async function copiaFeita(empresaId: string, parte: string, executor: Executor = banco): Promise<boolean> {
  const [l] = await executor
    .select({ parte: producaoCopiasDocumento.parte })
    .from(producaoCopiasDocumento)
    .where(and(eq(producaoCopiasDocumento.empresaId, empresaId), eq(producaoCopiasDocumento.parte, parte)))
    .limit(1);
  return Boolean(l);
}
/** Marca a cópia (na mesma transação dela). Devolve false se outra requisição marcou antes: essa não copia de novo. */
export async function marcarCopia(tx: TransacaoBanco, empresaId: string, parte: string, itens: number): Promise<boolean> {
  const r = await tx.insert(producaoCopiasDocumento).values({ empresaId, parte, itens }).onConflictDoNothing().returning({ parte: producaoCopiasDocumento.parte });
  return r.length > 0;
}
