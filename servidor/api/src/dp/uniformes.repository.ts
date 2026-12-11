import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  colaboradores,
  documentos,
  uniformeCargoPecas,
  uniformeCargos,
  uniformePostoPecas,
  uniformePostos,
  uniformeCompraItens,
  uniformeCompras,
  uniformeMovimentoItens,
  uniformeMovimentos,
  uniformePecas
} from "@cicluz/db/schema";
import type { banco} from "../banco/conexao.ts";
import { type TransacaoBanco } from "../banco/conexao.ts";

// Uniformes no servidor (DP bloco 07a, 0041). Sempre filtrado pela empresa de quem pergunta. Toda gravação que mexe no saldo roda
// dentro de travar(): duas pessoas ao mesmo tempo não conseguem, juntas, deixar o saldo negativo.
type Executor = TransacaoBanco | typeof banco;
export type LinhaPeca = typeof uniformePecas.$inferSelect;
export type LinhaMovimento = typeof uniformeMovimentos.$inferSelect;
export type LinhaCompra = typeof uniformeCompras.$inferSelect;
export type ItemMovimento = {
  pecaId: string;
  quantidade: number;
  valorUnitarioCentavos: number | null;
  // Devolução (07c, 0047); ausentes = vazio (as outras e as devoluções antigas).
  estado?: string | null;
  destino?: string | null;
  motivo?: string | null;
  percentualSugerido?: number | null;
  valorSugeridoCentavos?: number | null;
  contestacao?: string | null;
};
export type ItemCompra = { pecaId: string; quantidade: number; valorUnitarioCentavos: number };
export type ItemCargo = { pecaId: string; quantidade: number };

export async function travar(tx: TransacaoBanco, empresaId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"uniformes:" + empresaId}))`);
}

function agrupar<T extends Record<K, string>, K extends keyof T>(linhas: T[], chave: K) {
  const mapa = new Map<string, T[]>();
  for (const l of linhas) mapa.set(l[chave], [...(mapa.get(l[chave]) ?? []), l]);
  return mapa;
}

// Tudo de uniforme da empresa: é pouco (centenas de lançamentos) e a tela recalcula os saldos com o conjunto inteiro.
export async function tudo(executor: Executor, empresaId: string) {
  const [pecas, cargos, cargoItens, movimentos, movimentoItens, compras, compraItens, vagas, vagaItens] = await Promise.all([
    executor.select().from(uniformePecas).where(eq(uniformePecas.empresaId, empresaId)).orderBy(asc(uniformePecas.pecaId)),
    executor.select().from(uniformeCargos).where(eq(uniformeCargos.empresaId, empresaId)).orderBy(asc(uniformeCargos.cargoChave)),
    executor
      .select()
      .from(uniformeCargoPecas)
      .where(eq(uniformeCargoPecas.empresaId, empresaId))
      .orderBy(asc(uniformeCargoPecas.pecaId)),
    executor
      .select()
      .from(uniformeMovimentos)
      .where(eq(uniformeMovimentos.empresaId, empresaId))
      .orderBy(asc(uniformeMovimentos.data), asc(uniformeMovimentos.criadoEm)),
    executor
      .select()
      .from(uniformeMovimentoItens)
      .where(eq(uniformeMovimentoItens.empresaId, empresaId))
      .orderBy(asc(uniformeMovimentoItens.pecaId)),
    executor
      .select()
      .from(uniformeCompras)
      .where(eq(uniformeCompras.empresaId, empresaId))
      .orderBy(asc(uniformeCompras.data), asc(uniformeCompras.criadoEm)),
    executor
      .select()
      .from(uniformeCompraItens)
      .where(eq(uniformeCompraItens.empresaId, empresaId))
      .orderBy(asc(uniformeCompraItens.pecaId)),
    executor.select().from(uniformePostos).where(eq(uniformePostos.empresaId, empresaId)).orderBy(asc(uniformePostos.postoId)),
    executor.select().from(uniformePostoPecas).where(eq(uniformePostoPecas.empresaId, empresaId)).orderBy(asc(uniformePostoPecas.pecaId))
  ]);
  const porCargo = agrupar(cargoItens, "cargoChave");
  const porVaga = agrupar(vagaItens, "postoId");
  const porMovimento = agrupar(movimentoItens, "movimentoId");
  const porCompra = agrupar(compraItens, "compraId");
  return {
    pecas,
    cargos: cargos.map((c) => ({ ...c, itens: (porCargo.get(c.cargoChave) ?? []).map(({ pecaId, quantidade }) => ({ pecaId, quantidade })) })),
    postos: vagas.map((v) => ({ ...v, itens: (porVaga.get(v.postoId) ?? []).map(({ pecaId, quantidade }) => ({ pecaId, quantidade })) })),
    movimentos: movimentos.map((m) => ({
      ...m,
      itens: (porMovimento.get(m.id) ?? []).map((i) => ({
        pecaId: i.pecaId,
        quantidade: i.quantidade,
        valorUnitarioCentavos: i.valorUnitarioCentavos,
        estado: i.estado,
        destino: i.destino,
        motivo: i.motivo,
        percentualSugerido: i.percentualSugerido,
        valorSugeridoCentavos: i.valorSugeridoCentavos,
        contestacao: i.contestacao
      }))
    })),
    compras: compras.map((c) => ({
      ...c,
      itens: (porCompra.get(c.id) ?? []).map(({ pecaId, quantidade, valorUnitarioCentavos }) => ({ pecaId, quantidade, valorUnitarioCentavos }))
    }))
  };
}
export type Tudo = Awaited<ReturnType<typeof tudo>>;

// Nomes das peças do cadastro DES - Tipos de Uniforme (documento sincronizado), só para as mensagens do servidor.
export async function documentoDeTipos(executor: Executor, empresaId: string) {
  const [linha] = await executor
    .select({ valor: documentos.valor })
    .from(documentos)
    .where(and(eq(documentos.empresaId, empresaId), eq(documentos.chave, "cicluz-uniformes-tipos-v1")));
  return linha?.valor ?? null;
}

export async function nomeDoColaborador(executor: Executor, empresaId: string, id: string) {
  const [linha] = await executor
    .select({ nome: colaboradores.nome })
    .from(colaboradores)
    .where(and(eq(colaboradores.empresaId, empresaId), eq(colaboradores.id, id)))
    .limit(1);
  return linha?.nome ?? null;
}

export async function colaboradoresExistentes(executor: Executor, empresaId: string, ids: string[]) {
  if (!ids.length) return new Set<string>();
  const linhas = await executor
    .select({ id: colaboradores.id })
    .from(colaboradores)
    .where(and(eq(colaboradores.empresaId, empresaId), inArray(colaboradores.id, ids)));
  return new Set(linhas.map((l) => l.id));
}

// ---------- Lançamentos ----------
type CamposMovimento = Pick<LinhaMovimento, "tipo" | "data" | "colaboradorId" | "colaboradorNome" | "cargoNome" | "devolucaoDe"> &
  Partial<Pick<LinhaMovimento, "excecaoMotivo" | "excecaoPor" | "termoAssinadoEm">>;

export async function inserirMovimento(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  campos: CamposMovimento & { situacao?: string },
  criadoPor: string,
  itens: ItemMovimento[]
) {
  await tx.insert(uniformeMovimentos).values({ empresaId, id, ...campos, criadoPor });
  await tx.insert(uniformeMovimentoItens).values(itens.map((i) => ({ empresaId, movimentoId: id, ...i })));
}

// Corrige o lançamento (versão confere) e troca os itens; null se outro aparelho mudou antes.
export async function corrigirMovimento(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposMovimento, itens: ItemMovimento[]) {
  const [linha] = await tx
    .update(uniformeMovimentos)
    .set({ ...campos, situacao: "corrigido", versao: sql`${uniformeMovimentos.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(uniformeMovimentos.empresaId, empresaId), eq(uniformeMovimentos.id, id), eq(uniformeMovimentos.versao, versaoBase)))
    .returning({ id: uniformeMovimentos.id });
  if (!linha) return null;
  await tx.delete(uniformeMovimentoItens).where(and(eq(uniformeMovimentoItens.empresaId, empresaId), eq(uniformeMovimentoItens.movimentoId, id)));
  await tx.insert(uniformeMovimentoItens).values(itens.map((i) => ({ empresaId, movimentoId: id, ...i })));
  return linha;
}

export async function cancelarMovimento(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number) {
  const [linha] = await tx
    .update(uniformeMovimentos)
    .set({ situacao: "cancelado", versao: sql`${uniformeMovimentos.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(uniformeMovimentos.empresaId, empresaId), eq(uniformeMovimentos.id, id), eq(uniformeMovimentos.versao, versaoBase)))
    .returning({ id: uniformeMovimentos.id });
  return linha ?? null;
}

// Data do termo de responsabilidade assinado (bloco 07b); null desfaz. Versão confere; null se outro aparelho mudou antes.
export async function marcarTermo(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, data: string | null) {
  const [linha] = await tx
    .update(uniformeMovimentos)
    .set({ termoAssinadoEm: data, versao: sql`${uniformeMovimentos.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(uniformeMovimentos.empresaId, empresaId), eq(uniformeMovimentos.id, id), eq(uniformeMovimentos.versao, versaoBase)))
    .returning({ id: uniformeMovimentos.id });
  return linha ?? null;
}

// ---------- Compras ----------
type CamposCompra = Pick<LinhaCompra, "data" | "fornecedorId" | "fornecedorNome" | "whatsapp">;

export async function inserirCompra(
  tx: TransacaoBanco,
  empresaId: string,
  id: string,
  campos: CamposCompra & { situacao?: string },
  criadoPor: string,
  itens: ItemCompra[]
) {
  await tx.insert(uniformeCompras).values({ empresaId, id, ...campos, criadoPor });
  await tx.insert(uniformeCompraItens).values(itens.map((i) => ({ empresaId, compraId: id, ...i })));
}

export async function corrigirCompra(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number, campos: CamposCompra, itens: ItemCompra[]) {
  const [linha] = await tx
    .update(uniformeCompras)
    .set({ ...campos, situacao: "corrigido", versao: sql`${uniformeCompras.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(uniformeCompras.empresaId, empresaId), eq(uniformeCompras.id, id), eq(uniformeCompras.versao, versaoBase)))
    .returning({ id: uniformeCompras.id });
  if (!linha) return null;
  await tx.delete(uniformeCompraItens).where(and(eq(uniformeCompraItens.empresaId, empresaId), eq(uniformeCompraItens.compraId, id)));
  await tx.insert(uniformeCompraItens).values(itens.map((i) => ({ empresaId, compraId: id, ...i })));
  return linha;
}

export async function cancelarCompra(tx: TransacaoBanco, empresaId: string, id: string, versaoBase: number) {
  const [linha] = await tx
    .update(uniformeCompras)
    .set({ situacao: "cancelado", versao: sql`${uniformeCompras.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(uniformeCompras.empresaId, empresaId), eq(uniformeCompras.id, id), eq(uniformeCompras.versao, versaoBase)))
    .returning({ id: uniformeCompras.id });
  return linha ?? null;
}

// ---------- Peça ----------
// O CA (07d) é opcional aqui: a transferência do aparelho não traz CA (fica vazio).
type CamposPeca = Pick<LinhaPeca, "estoqueInicial" | "custoCentavos" | "vendaCentavos" | "atualizadoPor"> &
  Partial<Pick<LinhaPeca, "caNumero" | "caValidade" | "estoqueMinimo">>;

export async function inserirPeca(tx: TransacaoBanco, empresaId: string, pecaId: string, campos: CamposPeca) {
  const gravadas = await tx
    .insert(uniformePecas)
    .values({ empresaId, pecaId, ...campos })
    .onConflictDoNothing()
    .returning({ id: uniformePecas.pecaId });
  return gravadas.length > 0;
}

export async function atualizarPeca(tx: TransacaoBanco, empresaId: string, pecaId: string, versaoBase: number, campos: CamposPeca) {
  const [linha] = await tx
    .update(uniformePecas)
    .set({ ...campos, versao: sql`${uniformePecas.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(uniformePecas.empresaId, empresaId), eq(uniformePecas.pecaId, pecaId), eq(uniformePecas.versao, versaoBase)))
    .returning({ id: uniformePecas.pecaId });
  return linha ?? null;
}

// ---------- Vínculo cargo × peça ----------
export async function inserirCargo(tx: TransacaoBanco, empresaId: string, cargoChave: string, cargoNome: string, atualizadoPor: string, itens: ItemCargo[]) {
  const gravadas = await tx
    .insert(uniformeCargos)
    .values({ empresaId, cargoChave, cargoNome, atualizadoPor })
    .onConflictDoNothing()
    .returning({ chave: uniformeCargos.cargoChave });
  if (!gravadas.length) return false;
  if (itens.length) await tx.insert(uniformeCargoPecas).values(itens.map((i) => ({ empresaId, cargoChave, ...i })));
  return true;
}

export async function atualizarCargo(
  tx: TransacaoBanco,
  empresaId: string,
  cargoChave: string,
  versaoBase: number,
  cargoNome: string,
  atualizadoPor: string,
  itens: ItemCargo[]
) {
  const [linha] = await tx
    .update(uniformeCargos)
    .set({ cargoNome, atualizadoPor, versao: sql`${uniformeCargos.versao} + 1`, atualizadoEm: sql`now()` })
    .where(and(eq(uniformeCargos.empresaId, empresaId), eq(uniformeCargos.cargoChave, cargoChave), eq(uniformeCargos.versao, versaoBase)))
    .returning({ chave: uniformeCargos.cargoChave });
  if (!linha) return false;
  await tx.delete(uniformeCargoPecas).where(and(eq(uniformeCargoPecas.empresaId, empresaId), eq(uniformeCargoPecas.cargoChave, cargoChave)));
  if (itens.length) await tx.insert(uniformeCargoPecas).values(itens.map((i) => ({ empresaId, cargoChave, ...i })));
  return true;
}

// ---------- Kit da vaga (ficha da vaga, 0071) ----------
export async function gravarVaga(
  tx: TransacaoBanco,
  empresaId: string,
  postoId: string,
  antes: { versao: number } | null,
  cargoChave: string,
  atualizadoPor: string,
  itens: ItemCargo[]
) {
  if (antes) {
    const [linha] = await tx
      .update(uniformePostos)
      .set({ cargoChave, atualizadoPor, versao: sql`${uniformePostos.versao} + 1`, atualizadoEm: sql`now()` })
      .where(and(eq(uniformePostos.empresaId, empresaId), eq(uniformePostos.postoId, postoId), eq(uniformePostos.versao, antes.versao)))
      .returning({ id: uniformePostos.postoId });
    if (!linha) return false;
    await tx.delete(uniformePostoPecas).where(and(eq(uniformePostoPecas.empresaId, empresaId), eq(uniformePostoPecas.postoId, postoId)));
  } else {
    const gravadas = await tx
      .insert(uniformePostos)
      .values({ empresaId, postoId, cargoChave, atualizadoPor })
      .onConflictDoNothing()
      .returning({ id: uniformePostos.postoId });
    if (!gravadas.length) return false;
  }
  await tx.insert(uniformePostoPecas).values(itens.map((i) => ({ empresaId, postoId, ...i })));
  return true;
}

/** Apaga o kit da vaga (as peças saem em cascata). */
export async function apagarVaga(tx: TransacaoBanco, empresaId: string, postoId: string, versaoBase: number) {
  const apagadas = await tx
    .delete(uniformePostos)
    .where(and(eq(uniformePostos.empresaId, empresaId), eq(uniformePostos.postoId, postoId), eq(uniformePostos.versao, versaoBase)))
    .returning({ id: uniformePostos.postoId });
  return apagadas.length > 0;
}
