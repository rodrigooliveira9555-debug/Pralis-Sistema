import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { colaboradorChecklist, perfisUsuarios } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Checklist de admissão/demissão (DP bloco 05b, 0038). Sempre filtrado pela empresa de quem pergunta.
export type LinhaChecklist = typeof colaboradorChecklist.$inferSelect;
type Chave = { empresaId: string; colaboradorId: string; processo: string; item: string };
type Campos = Pick<LinhaChecklist, "situacao" | "concluidoEm" | "responsavelId" | "prazo" | "observacao">;

const daChave = (c: Chave) =>
  and(
    eq(colaboradorChecklist.empresaId, c.empresaId),
    eq(colaboradorChecklist.colaboradorId, c.colaboradorId),
    eq(colaboradorChecklist.processo, c.processo),
    eq(colaboradorChecklist.item, c.item)
  );

export async function itensDaEmpresa(empresaId: string, processo: string) {
  return banco
    .select()
    .from(colaboradorChecklist)
    .where(and(eq(colaboradorChecklist.empresaId, empresaId), eq(colaboradorChecklist.processo, processo)));
}

export async function item(tx: TransacaoBanco, chave: Chave) {
  const [linha] = await tx.select().from(colaboradorChecklist).where(daChave(chave)).limit(1).for("update");
  return linha ?? null;
}

// false se outra gravação criou a linha no mesmo instante (a tela relê e tenta de novo).
export async function inserir(tx: TransacaoBanco, chave: Chave, campos: Campos, autor: string) {
  const gravadas = await tx
    .insert(colaboradorChecklist)
    .values({ ...chave, ...campos, criadoPor: autor, atualizadoPor: autor })
    .onConflictDoNothing()
    .returning({ versao: colaboradorChecklist.versao });
  return gravadas.length > 0;
}

export async function atualizar(tx: TransacaoBanco, chave: Chave, versaoBase: number, campos: Campos, autor: string) {
  const [linha] = await tx
    .update(colaboradorChecklist)
    .set({ ...campos, atualizadoPor: autor, versao: sql`${colaboradorChecklist.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(daChave(chave), eq(colaboradorChecklist.versao, versaoBase)))
    .returning({ versao: colaboradorChecklist.versao });
  return !!linha;
}

// Quem pode responder por uma pendência: contas ativas de pessoas da empresa (contas de posto do caixa ficam de fora).
export async function responsaveis(executor: TransacaoBanco | typeof banco, empresaId: string) {
  return executor
    .select({ id: perfisUsuarios.usuarioId, nome: perfisUsuarios.nome })
    .from(perfisUsuarios)
    .where(and(eq(perfisUsuarios.empresaId, empresaId), eq(perfisUsuarios.ativo, true), isNull(perfisUsuarios.postoPdv)))
    .orderBy(asc(perfisUsuarios.nome));
}
