import { and, asc, eq, sql } from "drizzle-orm";
import { Admissao as A } from "@cicluz/shared";
import { colaboradorCompleto, colaboradorExames, colaboradorPeriodoTeste } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Admissão no servidor (DP bloco 05a, 0037): exames ocupacionais e Período de Teste. Tudo filtrado pela empresa de quem pergunta.
type Executor = TransacaoBanco | typeof banco;
export type LinhaExame = typeof colaboradorExames.$inferSelect;
export type LinhaPeriodo = typeof colaboradorPeriodoTeste.$inferSelect;
type CamposExame = Pick<LinhaExame, "colaboradorId" | "tipo" | "agenda" | "data" | "hora" | "resultado" | "venceEm" | "dadosCifrados"> & {
  resultadoEm: Date | null;
};

export async function examesDaEmpresa(empresaId: string) {
  return banco
    .select()
    .from(colaboradorExames)
    .where(eq(colaboradorExames.empresaId, empresaId))
    .orderBy(asc(colaboradorExames.criadoEm));
}

export async function exame(executor: Executor, empresaId: string, id: string, travar = false) {
  const consulta = executor
    .select()
    .from(colaboradorExames)
    .where(and(eq(colaboradorExames.empresaId, empresaId), eq(colaboradorExames.id, id)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

// O APTO admissional da pessoa (no máximo um: índice único colaborador_exames_um_apto).
export async function aptoAdmissional(executor: Executor, empresaId: string, colaboradorId: string) {
  const [linha] = await executor
    .select({ id: colaboradorExames.id })
    .from(colaboradorExames)
    .where(
      and(
        eq(colaboradorExames.empresaId, empresaId),
        eq(colaboradorExames.colaboradorId, colaboradorId),
        eq(colaboradorExames.tipo, "admissional"),
        eq(colaboradorExames.resultado, "apto")
      )
    )
    .limit(1);
  return linha ?? null;
}

// false se o índice único barrou (outro APTO admissional da mesma pessoa).
export async function inserirExame(tx: TransacaoBanco, linha: typeof colaboradorExames.$inferInsert) {
  const gravadas = await tx.insert(colaboradorExames).values(linha).onConflictDoNothing().returning({ id: colaboradorExames.id });
  return gravadas.length > 0;
}

// Grava só se a versão for a que a tela leu; devolve a linha nova ou null.
export async function atualizarExame(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposExame) {
  const [linha] = await tx
    .update(colaboradorExames)
    .set({ ...campos, versao: sql`${colaboradorExames.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(colaboradorExames.empresaId, empresaId), eq(colaboradorExames.id, id), eq(colaboradorExames.versao, versaoBase)))
    .returning();
  return linha ?? null;
}

export async function apagarExame(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number) {
  const apagadas = await tx
    .delete(colaboradorExames)
    .where(and(eq(colaboradorExames.empresaId, empresaId), eq(colaboradorExames.id, id), eq(colaboradorExames.versao, versaoBase)))
    .returning({ id: colaboradorExames.id });
  return apagadas.length > 0;
}

export async function periodosDaEmpresa(empresaId: string) {
  return banco.select().from(colaboradorPeriodoTeste).where(eq(colaboradorPeriodoTeste.empresaId, empresaId));
}

export async function periodo(executor: Executor, empresaId: string, colaboradorId: string, travar = false) {
  const consulta = executor
    .select()
    .from(colaboradorPeriodoTeste)
    .where(and(eq(colaboradorPeriodoTeste.empresaId, empresaId), eq(colaboradorPeriodoTeste.colaboradorId, colaboradorId)))
    .limit(1);
  const [linha] = travar ? await consulta.for("update") : await consulta;
  return linha ?? null;
}

export async function inserirPeriodo(tx: TransacaoBanco, linha: typeof colaboradorPeriodoTeste.$inferInsert) {
  const gravadas = await tx
    .insert(colaboradorPeriodoTeste)
    .values(linha)
    .onConflictDoNothing()
    .returning({ versao: colaboradorPeriodoTeste.versao });
  return gravadas.length > 0;
}

export async function atualizarPeriodo(
  tx: TransacaoBanco,
  empresaId: string,
  colaboradorId: string,
  versaoBase: number,
  campos: Partial<Pick<LinhaPeriodo, "inicio" | "fim" | "cancelado" | "observacoes" | "decisao" | "decididoPor" | "decididoEm">>
) {
  const [linha] = await tx
    .update(colaboradorPeriodoTeste)
    .set({ ...campos, versao: sql`${colaboradorPeriodoTeste.versao} + 1`, atualizadoEm: sql`now()` })
    .where(
      and(
        eq(colaboradorPeriodoTeste.empresaId, empresaId),
        eq(colaboradorPeriodoTeste.colaboradorId, colaboradorId),
        eq(colaboradorPeriodoTeste.versao, versaoBase)
      )
    )
    .returning();
  return linha ?? null;
}

// Quando cada pessoa concluiu o Cadastro Completo (bloco 04b), sem abrir o documento cifrado.
export async function completosDaEmpresa(empresaId: string) {
  return banco
    .select({ colaboradorId: colaboradorCompleto.colaboradorId, concluidoEm: colaboradorCompleto.concluidoEm })
    .from(colaboradorCompleto)
    .where(eq(colaboradorCompleto.empresaId, empresaId));
}

export async function temCompleto(executor: Executor, empresaId: string, colaboradorId: string) {
  const [linha] = await executor
    .select({ id: colaboradorCompleto.colaboradorId })
    .from(colaboradorCompleto)
    .where(and(eq(colaboradorCompleto.empresaId, empresaId), eq(colaboradorCompleto.colaboradorId, colaboradorId)))
    .limit(1);
  return !!linha;
}

// A linha do banco no formato da resposta (lista de pessoas e telas do DP).
export function periodoDaLinha(l: LinhaPeriodo): A.PeriodoTeste {
  return {
    inicio: l.inicio,
    fim: l.fim,
    dias: A.diasDoPeriodo(l.inicio, l.fim),
    cancelado: l.cancelado,
    observacoes: l.observacoes ?? "",
    decisao: (l.decisao as A.DecisaoPeriodo | null) ?? null,
    decididoEm: l.decididoEm ? l.decididoEm.toISOString() : null,
    versao: l.versao,
    criadoEm: l.criadoEm.toISOString(),
    atualizadoEm: l.atualizadoEm.toISOString()
  };
}
