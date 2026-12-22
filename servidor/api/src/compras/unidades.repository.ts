import { and, eq } from "drizzle-orm";
import { comprasUnidadesMedida, produtos } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Unidades de Medida (0094): o acesso ao banco das unidades e os dados dos produtos (onde as siglas são usadas).
type Executor = typeof banco | TransacaoBanco;
export type LinhaUnidade = typeof comprasUnidadesMedida.$inferSelect;
type DadosUnidade = { sigla: string; nome: string; ativa: boolean };

export const listarUnidades = (empresaId: string) =>
  banco.select().from(comprasUnidadesMedida).where(eq(comprasUnidadesMedida.empresaId, empresaId)).orderBy(comprasUnidadesMedida.sigla);

export async function obterUnidade(empresaId: string, id: string): Promise<LinhaUnidade | null> {
  const [u] = await banco
    .select()
    .from(comprasUnidadesMedida)
    .where(and(eq(comprasUnidadesMedida.empresaId, empresaId), eq(comprasUnidadesMedida.id, id)))
    .limit(1);
  return u ?? null;
}

/** Insere sem sobrescrever: mesmo id ou mesma sigla já gravados devolvem false. */
export async function inserirUnidade(executor: Executor, empresaId: string, id: string, dados: DadosUnidade, por: string): Promise<boolean> {
  const r = await executor
    .insert(comprasUnidadesMedida)
    .values({ empresaId, id, ...dados, criadoPor: por, atualizadoPor: por })
    .onConflictDoNothing()
    .returning({ id: comprasUnidadesMedida.id });
  return r.length > 0;
}

export async function atualizarUnidade(empresaId: string, id: string, dados: DadosUnidade, por: string): Promise<boolean> {
  const r = await banco
    .update(comprasUnidadesMedida)
    .set({ ...dados, atualizadoPor: por, atualizadoEm: new Date() })
    .where(and(eq(comprasUnidadesMedida.empresaId, empresaId), eq(comprasUnidadesMedida.id, id)))
    .returning({ id: comprasUnidadesMedida.id });
  return r.length > 0;
}

export async function excluirUnidade(empresaId: string, id: string): Promise<boolean> {
  const r = await banco
    .delete(comprasUnidadesMedida)
    .where(and(eq(comprasUnidadesMedida.empresaId, empresaId), eq(comprasUnidadesMedida.id, id)))
    .returning({ id: comprasUnidadesMedida.id });
  return r.length > 0;
}

/** Os dados do cadastro de cada produto da tabela (embalagem, medidas, conversões, níveis da compra...), pelo id. */
export async function dadosDosProdutos(empresaId: string): Promise<{ id: string; dados: unknown }[]> {
  return banco.select({ id: produtos.id, dados: produtos.dados }).from(produtos).where(eq(produtos.empresaId, empresaId));
}
