import { and, desc, eq } from "drizzle-orm";
import { auditoria } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { diferencas } from "./auditoria.regras.ts";

type Executor = TransacaoBanco | typeof banco;

export type AcaoAuditoria = "criou" | "alterou" | "desativou" | "reativou" | "visualizou";

export type RegistroAuditoria = {
  empresaId: string;
  atorId: string;
  entidade: string;
  entidadeId: string;
  acao: AcaoAuditoria;
  antes?: Record<string, unknown> | null;
  depois?: Record<string, unknown> | null;
  protegidos?: readonly string[];
  motivo?: string | null;
};

// Grava na mesma transação da alteração: se a alteração voltar atrás, o registro volta junto (e vice-versa).
// "alterou" sem nenhuma diferença não grava nada; as outras ações gravam sempre.
export async function registrarAuditoria(executor: Executor, registro: RegistroAuditoria) {
  const mudancas = diferencas(registro.antes ?? null, registro.depois ?? null, registro.protegidos);
  if (registro.acao === "alterou" && !mudancas) return;
  await executor.insert(auditoria).values({
    empresaId: registro.empresaId,
    atorId: registro.atorId,
    entidade: registro.entidade,
    entidadeId: registro.entidadeId,
    acao: registro.acao,
    antes: mudancas && Object.keys(mudancas.antes).length ? mudancas.antes : null,
    depois: mudancas && Object.keys(mudancas.depois).length ? mudancas.depois : null,
    motivo: registro.motivo?.trim() || null
  });
}

// Histórico de um registro, do mais novo para o mais antigo. Sempre filtrado pela empresa de quem pergunta.
export async function historicoDoRegistro(empresaId: string, entidade: string, entidadeId: string, limite = 200) {
  return banco
    .select()
    .from(auditoria)
    .where(and(eq(auditoria.empresaId, empresaId), eq(auditoria.entidade, entidade), eq(auditoria.entidadeId, entidadeId)))
    .orderBy(desc(auditoria.em), desc(auditoria.id))
    .limit(limite);
}
