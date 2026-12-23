import { and, asc, eq, isNull, notInArray } from "drizzle-orm";
import { empresaResponsaveis } from "@cicluz/db/schema";
import type { banco, TransacaoBanco } from "../banco/conexao.ts";

// Dados da Empresa: os assinantes com os dados pessoais cifrados (migration 0100). Sempre filtrado pela empresa (tenant) de quem pergunta.
export type LinhaAssinante = typeof empresaResponsaveis.$inferSelect;
export type NovoAssinante = typeof empresaResponsaveis.$inferInsert;
type Executor = typeof banco | TransacaoBanco;

export async function listarAssinantes(executor: Executor, empresaId: string) {
  return executor
    .select()
    .from(empresaResponsaveis)
    .where(and(eq(empresaResponsaveis.empresaId, empresaId), isNull(empresaResponsaveis.removidoEm)))
    .orderBy(asc(empresaResponsaveis.unidadeId), asc(empresaResponsaveis.ordem));
}

/** Insere; devolve false se o assinante já está na tabela (a cópia roda de novo sem trocar o que já foi copiado). */
export async function inserirSeNaoExiste(tx: TransacaoBanco, linha: NovoAssinante) {
  const feitas = await tx.insert(empresaResponsaveis).values(linha).onConflictDoNothing().returning({ id: empresaResponsaveis.id });
  return feitas.length > 0;
}

/** Grava o assinante (novo ou alterado); quem criou, quando e o original da cópia não mudam. */
export async function gravarAssinante(tx: TransacaoBanco, linha: NovoAssinante) {
  await tx
    .insert(empresaResponsaveis)
    .values(linha)
    .onConflictDoUpdate({
      target: [empresaResponsaveis.empresaId, empresaResponsaveis.unidadeId, empresaResponsaveis.id],
      set: {
        ordem: linha.ordem ?? 0,
        cargo: linha.cargo ?? "",
        nome: linha.nome ?? "",
        cpfCifrado: linha.cpfCifrado ?? null,
        cpfHash: linha.cpfHash ?? null,
        whatsappCifrado: linha.whatsappCifrado ?? null,
        emailCifrado: linha.emailCifrado ?? null,
        pessoaisCifrado: linha.pessoaisCifrado ?? null,
        removidoEm: null,
        atualizadoPor: linha.atualizadoPor,
        atualizadoEm: new Date()
      }
    });
}

/** Tira da empresa cadastrada os assinantes que saíram da ficha (ficam só os ids de `manter`). Nada é apagado: a linha fica marcada. */
export async function tirarOutros(tx: TransacaoBanco, empresaId: string, unidadeId: string, manter: string[], usuarioId: string) {
  const onde = and(eq(empresaResponsaveis.empresaId, empresaId), eq(empresaResponsaveis.unidadeId, unidadeId), isNull(empresaResponsaveis.removidoEm));
  await tx.update(empresaResponsaveis).set({ removidoEm: new Date(), atualizadoPor: usuarioId, atualizadoEm: new Date() }).where(manter.length ? and(onde, notInArray(empresaResponsaveis.id, manter)) : onde);
}
