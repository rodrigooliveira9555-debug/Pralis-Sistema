import { and, asc, eq, max, sql } from "drizzle-orm";
import {
  cargos,
  colaboradorPostos,
  colaboradores,
  dpCarreiraDegraus,
  dpCarreiras,
  dpTreinamentoRegistros,
  dpTreinamentos,
  postos
} from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

type Executor = TransacaoBanco | typeof banco;

// Plano de cargos (DP 3.8, 0068). Aqui só as carreiras e os degraus; o salário vem de salarios_* (consultas.repository), os cargos da
// projeção "cargos" + documento do cadastro (postos.repository) e a capacitação de dp_treinamento_* (0061). Nada daqui grava salário.

export type LinhaCarreira = typeof dpCarreiras.$inferSelect;
export type LinhaDegrau = typeof dpCarreiraDegraus.$inferSelect;
export type NovoDegrau = Omit<LinhaDegrau, "empresaId" | "carreiraId">;

/** Só uma gravação de carreira por vez na empresa: a regra "cargo em uma carreira ativa só" é conferida dentro dela. */
export async function travarPlano(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"dp-plano-cargos:" + empresaId}))`);
}

export async function carreiras(executor: Executor, empresaId: string) {
  const [lista, degraus] = await Promise.all([
    executor
      .select()
      .from(dpCarreiras)
      .where(eq(dpCarreiras.empresaId, empresaId))
      .orderBy(sql`${dpCarreiras.ativo} desc`, sql`lower(${dpCarreiras.nome})`),
    executor
      .select()
      .from(dpCarreiraDegraus)
      .where(eq(dpCarreiraDegraus.empresaId, empresaId))
      .orderBy(asc(dpCarreiraDegraus.carreiraId), asc(dpCarreiraDegraus.ordem))
  ]);
  return lista.map((c) => ({ c, degraus: degraus.filter((d) => d.carreiraId === c.id) }));
}

export async function carreira(tx: TransacaoBanco, empresaId: string, id: string) {
  const [l] = await tx
    .select()
    .from(dpCarreiras)
    .where(and(eq(dpCarreiras.empresaId, empresaId), eq(dpCarreiras.id, id)))
    .for("update")
    .limit(1);
  if (!l) return null;
  const degraus = await tx
    .select()
    .from(dpCarreiraDegraus)
    .where(and(eq(dpCarreiraDegraus.empresaId, empresaId), eq(dpCarreiraDegraus.carreiraId, id)))
    .orderBy(asc(dpCarreiraDegraus.ordem));
  return { c: l, degraus };
}

type CamposCarreira = Pick<LinhaCarreira, "nome" | "observacao" | "ativo" | "atualizadoPor">;

export async function inserir(tx: TransacaoBanco, empresaId: string, id: string, campos: CamposCarreira, degraus: NovoDegrau[]) {
  await tx.insert(dpCarreiras).values({ empresaId, id, ...campos, criadoPor: campos.atualizadoPor });
  await tx.insert(dpCarreiraDegraus).values(degraus.map((d) => ({ ...d, empresaId, carreiraId: id })));
}

/** Troca a carreira inteira (dados e degraus) se a versão ainda é a lida. Devolve false se outro aparelho gravou antes. */
export async function atualizar(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposCarreira, degraus: NovoDegrau[]) {
  const [l] = await tx
    .update(dpCarreiras)
    .set({ ...campos, versao: sql`${dpCarreiras.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(dpCarreiras.empresaId, empresaId), eq(dpCarreiras.id, id), eq(dpCarreiras.versao, versaoBase)))
    .returning({ id: dpCarreiras.id });
  if (!l) return false;
  await tx.delete(dpCarreiraDegraus).where(and(eq(dpCarreiraDegraus.empresaId, empresaId), eq(dpCarreiraDegraus.carreiraId, id)));
  await tx.insert(dpCarreiraDegraus).values(degraus.map((d) => ({ ...d, empresaId, carreiraId: id })));
  return true;
}

/** Cargos ativos da projeção (chave "ref:N" ou "local:N", nome cru). O desativado não entra na tabela. */
export async function cargosAtivos(executor: Executor, empresaId: string) {
  return executor.select({ chave: cargos.chave, nome: cargos.nome }).from(cargos).where(eq(cargos.empresaId, empresaId)).orderBy(asc(cargos.ordem));
}

export async function treinamentosAtivos(executor: Executor, empresaId: string) {
  return executor
    .select({ id: dpTreinamentos.id, titulo: dpTreinamentos.titulo })
    .from(dpTreinamentos)
    .where(and(eq(dpTreinamentos.empresaId, empresaId), eq(dpTreinamentos.ativo, true)))
    .orderBy(sql`lower(${dpTreinamentos.titulo})`);
}

/** A maior nota de cada pessoa em cada treinamento (todas as tentativas contam). */
export async function melhoresNotas(empresaId: string) {
  return banco
    .select({
      colaboradorId: dpTreinamentoRegistros.colaboradorId,
      treinamentoId: dpTreinamentoRegistros.treinamentoId,
      nota: max(dpTreinamentoRegistros.nota)
    })
    .from(dpTreinamentoRegistros)
    .where(eq(dpTreinamentoRegistros.empresaId, empresaId))
    .groupBy(dpTreinamentoRegistros.colaboradorId, dpTreinamentoRegistros.treinamentoId);
}

/** Os postos (abertos e encerrados) dos colaboradores ativos, com o cargo e o lugar do posto. */
export async function postosDosAtivos(empresaId: string) {
  return banco
    .select({
      colaboradorId: colaboradorPostos.colaboradorId,
      nome: colaboradores.nome,
      postoId: colaboradorPostos.postoId,
      cargoId: postos.cargoId,
      localId: postos.localId,
      inicio: colaboradorPostos.inicio,
      fim: colaboradorPostos.fim
    })
    .from(colaboradorPostos)
    .innerJoin(
      colaboradores,
      and(eq(colaboradores.empresaId, colaboradorPostos.empresaId), eq(colaboradores.id, colaboradorPostos.colaboradorId))
    )
    .leftJoin(postos, and(eq(postos.empresaId, colaboradorPostos.empresaId), eq(postos.id, colaboradorPostos.postoId)))
    .where(and(eq(colaboradorPostos.empresaId, empresaId), eq(colaboradores.situacao, "ativo")))
    .orderBy(asc(colaboradores.nome), asc(colaboradorPostos.inicio));
}
