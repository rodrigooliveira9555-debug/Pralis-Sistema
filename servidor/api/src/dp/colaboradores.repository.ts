import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { colaboradorPostos, colaboradores, colaboradoresAcesso, postos } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;
type LinhaColaborador = typeof colaboradores.$inferSelect;

export async function colaboradoresDaEmpresa(empresaId: string) {
  return banco.select().from(colaboradores).where(eq(colaboradores.empresaId, empresaId)).orderBy(asc(colaboradores.nome));
}

export async function postosAbertosDaEmpresa(empresaId: string) {
  return banco
    .select({ colaboradorId: colaboradorPostos.colaboradorId, postoId: colaboradorPostos.postoId, inicio: colaboradorPostos.inicio })
    .from(colaboradorPostos)
    .where(and(eq(colaboradorPostos.empresaId, empresaId), isNull(colaboradorPostos.fim)));
}

export async function colaborador(executor: Executor, empresaId: string, id: string, travar = false): Promise<LinhaColaborador | null> {
  const consulta = executor
    .select()
    .from(colaboradores)
    .where(and(eq(colaboradores.empresaId, empresaId), eq(colaboradores.id, id)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

export async function porCpf(executor: Executor, empresaId: string, cpfHash: string) {
  const [linha] = await executor
    .select({ id: colaboradores.id, nome: colaboradores.nome, situacao: colaboradores.situacao })
    .from(colaboradores)
    .where(and(eq(colaboradores.empresaId, empresaId), eq(colaboradores.cpfHash, cpfHash)))
    .limit(1);
  return linha ?? null;
}

// Devolve false quando o CPF já existe (o índice único decide, mesmo com dois envios ao mesmo tempo).
export async function inserir(tx: TransacaoBanco, linha: typeof colaboradores.$inferInsert) {
  const gravadas = await tx
    .insert(colaboradores)
    .values(linha)
    .onConflictDoNothing({ target: [colaboradores.empresaId, colaboradores.cpfHash] })
    .returning({ id: colaboradores.id });
  return gravadas.length > 0;
}

// Grava só se a versão for a que a tela leu; devolve a linha nova ou null (alguém mudou antes).
export async function atualizar(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  versaoBase: number,
  campos: Partial<Omit<typeof colaboradores.$inferInsert, "empresaId" | "id" | "versao" | "criadoEm">>
) {
  const [linha] = await tx
    .update(colaboradores)
    .set({ ...campos, versao: sql`${colaboradores.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(colaboradores.empresaId, empresaId), eq(colaboradores.id, id), eq(colaboradores.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

export async function postoAberto(executor: Executor, empresaId: string, colaboradorId: string) {
  const [linha] = await executor
    .select()
    .from(colaboradorPostos)
    .where(
      and(eq(colaboradorPostos.empresaId, empresaId), eq(colaboradorPostos.colaboradorId, colaboradorId), isNull(colaboradorPostos.fim))
    )
    .limit(1);
  return linha ?? null;
}

export async function encerrarPosto(tx: TransacaoBanco, id: string, fim: string) {
  await tx.update(colaboradorPostos).set({ fim }).where(eq(colaboradorPostos.id, id));
}

// Troca no mesmo dia em que o posto começou: é correção do vínculo aberto, não um posto novo de um dia.
export async function corrigirPosto(tx: TransacaoBanco, id: string, postoId: string) {
  await tx.update(colaboradorPostos).set({ postoId }).where(eq(colaboradorPostos.id, id));
}

export async function abrirPosto(tx: TransacaoBanco, linha: typeof colaboradorPostos.$inferInsert) {
  await tx.insert(colaboradorPostos).values(linha);
}

export async function historicoDePostos(empresaId: string, colaboradorId: string) {
  return banco
    .select({ postoId: colaboradorPostos.postoId, inicio: colaboradorPostos.inicio, fim: colaboradorPostos.fim })
    .from(colaboradorPostos)
    .where(and(eq(colaboradorPostos.empresaId, empresaId), eq(colaboradorPostos.colaboradorId, colaboradorId)))
    .orderBy(desc(colaboradorPostos.inicio), desc(colaboradorPostos.criadoEm));
}

export async function posto(executor: Executor, empresaId: string, postoId: string) {
  const [linha] = await executor
    .select({ id: postos.id, localId: postos.localId, cargoId: postos.cargoId })
    .from(postos)
    .where(and(eq(postos.empresaId, empresaId), eq(postos.id, postoId)))
    .limit(1);
  return linha ?? null;
}

// O mínimo do colaborador para o acesso (cargo e lugar vêm do posto). Mesma regra de gravação da sincronização do aparelho
// (acessos-por-tela.repository.ts): o id é global na tabela e nunca se sobrescreve o de outra empresa.
export async function gravarAcesso(
  tx: TransacaoBanco,
  empresaId: string,
  dados: { id: string; nome: string; cargoId: string | null; areaIds: string[]; ativo: boolean }
) {
  await tx
    .insert(colaboradoresAcesso)
    .values({ ...dados, empresaId })
    .onConflictDoUpdate({
      target: colaboradoresAcesso.id,
      set: { nome: dados.nome, cargoId: dados.cargoId, areaIds: dados.areaIds, ativo: dados.ativo, atualizadoEm: sql`now()` },
      setWhere: eq(colaboradoresAcesso.empresaId, empresaId)
    });
}
