import { and, asc, count, eq, inArray, max, sql } from "drizzle-orm";
import { conplusCodigos, conplusContratos, conplusEventos, conplusEventosSeq, usuarioAutenticacao } from "@cicluz/db/schema";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";

// Área ConPlus no banco. Sempre filtrado pela empresa (S2) de quem pergunta.

// ============================== Tabelas de códigos ==============================

export async function resumoCodigos(empresaId: string) {
  return banco
    .select({
      tabela: conplusCodigos.tabela,
      cnpj: conplusCodigos.cnpj,
      total: count(),
      importadoEm: max(conplusCodigos.importadoEm),
      importadoPor: max(usuarioAutenticacao.name)
    })
    .from(conplusCodigos)
    .innerJoin(usuarioAutenticacao, eq(usuarioAutenticacao.id, conplusCodigos.importadoPor))
    .where(eq(conplusCodigos.empresaId, empresaId))
    .groupBy(conplusCodigos.tabela, conplusCodigos.cnpj)
    .orderBy(conplusCodigos.tabela, conplusCodigos.cnpj);
}

export async function itensDaTabela(empresaId: string, tabela: string) {
  return banco
    .select({ cnpj: conplusCodigos.cnpj, codigo: conplusCodigos.codigo, descricao: conplusCodigos.descricao, dados: conplusCodigos.dados })
    .from(conplusCodigos)
    .where(and(eq(conplusCodigos.empresaId, empresaId), eq(conplusCodigos.tabela, tabela)))
    .orderBy(conplusCodigos.cnpj, conplusCodigos.descricao);
}

/** Troca a tabela inteira das empresas que vieram no arquivo (as outras empresas ficam como estão). */
export async function trocarTabela(
  tx: TransacaoBanco,
  empresaId: string,
  tabela: string,
  itens: readonly { cnpj: string; codigo: string; descricao: string; dados: Record<string, string> }[],
  usuarioId: string
) {
  const cnpjs = [...new Set(itens.map((x) => x.cnpj))];
  const apagadas = await tx
    .delete(conplusCodigos)
    .where(and(eq(conplusCodigos.empresaId, empresaId), eq(conplusCodigos.tabela, tabela), inArray(conplusCodigos.cnpj, cnpjs)))
    .returning({ codigo: conplusCodigos.codigo });
  // Em blocos, para não passar do limite de parâmetros do Postgres com Municípios (~5.600 linhas).
  for (let i = 0; i < itens.length; i += 1000) {
    await tx.insert(conplusCodigos).values(itens.slice(i, i + 1000).map((x) => ({ ...x, empresaId, tabela, importadoPor: usuarioId })));
  }
  return { antes: apagadas.length, depois: itens.length, cnpjs };
}

// ============================== Contratos ==============================

export async function contratos(empresaId: string) {
  return banco
    .select()
    .from(conplusContratos)
    .where(eq(conplusContratos.empresaId, empresaId))
    .orderBy(conplusContratos.cnpj, conplusContratos.contrato);
}

export async function contratosPorChave(tx: TransacaoBanco, empresaId: string) {
  return tx.select().from(conplusContratos).where(eq(conplusContratos.empresaId, empresaId)).for("update");
}

export type ContratoGravar = {
  cnpj: string;
  contrato: number;
  nomeCifrado: string;
  cpfCifrado: string;
  cpfBusca: string;
  dataAdmissao: string | null;
  dataDemissao: string | null;
  codigoEstab: string;
  codigoTipoContrato: string;
  descrTipoContrato: string;
  origem: "conplus" | "manual";
};

export async function inserirContrato(tx: TransacaoBanco, empresaId: string, dados: ContratoGravar, usuarioId: string) {
  await tx.insert(conplusContratos).values({ ...dados, empresaId, atualizadoPor: usuarioId });
}

export async function atualizarContrato(tx: TransacaoBanco, id: string, dados: ContratoGravar, usuarioId: string) {
  await tx
    .update(conplusContratos)
    .set({ ...dados, atualizadoPor: usuarioId, atualizadoEm: sql`now()` })
    .where(eq(conplusContratos.id, id));
}

// ============================== Eventos do mês ==============================

export async function eventos(empresaId: string, cnpj: string, periodo: number) {
  return banco
    .select()
    .from(conplusEventos)
    .where(and(eq(conplusEventos.empresaId, empresaId), eq(conplusEventos.cnpj, cnpj), eq(conplusEventos.periodo, periodo)))
    .orderBy(asc(conplusEventos.contrato), asc(conplusEventos.seq));
}

/** Próximo SEQ do contrato no período. A linha do contador fica travada até o fim da transação: dois lançamentos ao mesmo tempo não pegam o mesmo número. */
export async function proximoSeq(tx: TransacaoBanco, empresaId: string, cnpj: string, periodo: number, contrato: number) {
  const [linha] = await tx
    .insert(conplusEventosSeq)
    .values({ empresaId, cnpj, periodo, contrato, ultimo: 1 })
    .onConflictDoUpdate({
      target: [conplusEventosSeq.empresaId, conplusEventosSeq.cnpj, conplusEventosSeq.periodo, conplusEventosSeq.contrato],
      set: { ultimo: sql`${conplusEventosSeq.ultimo} + 1` }
    })
    .returning({ ultimo: conplusEventosSeq.ultimo });
  if (!linha) throw new Error("conplus_eventos_seq não devolveu o SEQ");
  return linha.ultimo;
}

export async function inserirEvento(
  tx: TransacaoBanco,
  dados: {
    empresaId: string;
    cnpj: string;
    periodo: number;
    contrato: number;
    seq: number;
    evento: number;
    referenciaCentesimos: number;
    valorCentavos: number;
    criadoPor: string;
  }
) {
  const [linha] = await tx.insert(conplusEventos).values(dados).returning();
  if (!linha) throw new Error("conplus_eventos não devolveu a linha");
  return linha;
}

export async function evento(tx: TransacaoBanco, empresaId: string, id: string) {
  const [linha] = await tx
    .select()
    .from(conplusEventos)
    .where(and(eq(conplusEventos.empresaId, empresaId), eq(conplusEventos.id, id)))
    .for("update");
  return linha ?? null;
}

export async function apagarEvento(tx: TransacaoBanco, empresaId: string, id: string) {
  await tx.delete(conplusEventos).where(and(eq(conplusEventos.empresaId, empresaId), eq(conplusEventos.id, id)));
}

