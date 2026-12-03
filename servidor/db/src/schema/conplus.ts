import { sql } from "drizzle-orm";
import { check, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// Área ConPlus (0033): troca por arquivo com o DP da ConPlus (Questor), sem a API paga (decisão do Marco, 27/11/2026).
// "cnpj" é a empresa do grupo na ConPlus (TNP, Lisboa, Burpiz, Instituto Cicluz), 14 dígitos; empresa_id é a empresa do S2.

// Tabelas de códigos da ConPlus (Cargos, Escalas, Municípios, Períodos de cálculo, Eventos…). Reimportar uma tabela troca
// a tabela inteira. cnpj = '' nas tabelas que valem para todas as empresas (Municípios, Bancos…).
export const conplusCodigos = pgTable(
  "conplus_codigos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    tabela: text("tabela").notNull(),
    cnpj: text("cnpj").notNull().default(""),
    codigo: text("codigo").notNull(),
    descricao: text("descricao").notNull(),
    dados: jsonb("dados").$type<Record<string, string>>().notNull().default({}),
    importadoEm: timestamp("importado_em", { withTimezone: true }).notNull().defaultNow(),
    importadoPor: text("importado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id)
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.tabela, tabela.cnpj, tabela.codigo] }),
    check("conplus_codigos_tabela_check", sql`${tabela.tabela} ~ '^[a-z][a-z_]*$'`),
    check("conplus_codigos_cnpj_check", sql`${tabela.cnpj} = '' OR ${tabela.cnpj} ~ '^[0-9]{14}$'`)
  ]
);

// Contratos na ConPlus: liga o código do contrato (CODIGOFUNCCONTR, o "Func:" da folha) à pessoa. Vem da planilha
// "Colaboradores ativos" ou do vínculo feito à mão. Nome e CPF vão cifrados (cifra do DP); cpf_busca é o hash de busca.
export const conplusContratos = pgTable(
  "conplus_contratos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    cnpj: text("cnpj").notNull(),
    contrato: integer("contrato").notNull(),
    nomeCifrado: text("nome_cifrado").notNull(),
    cpfCifrado: text("cpf_cifrado").notNull(),
    cpfBusca: text("cpf_busca").notNull(),
    dataAdmissao: date("data_admissao", { mode: "string" }),
    dataDemissao: date("data_demissao", { mode: "string" }),
    codigoEstab: text("codigo_estab").notNull().default(""),
    codigoTipoContrato: text("codigo_tipo_contrato").notNull().default(""),
    descrTipoContrato: text("descr_tipo_contrato").notNull().default(""),
    origem: text("origem").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id)
  },
  (tabela) => [
    unique("conplus_contratos_empresa_cnpj_contrato_uq").on(tabela.empresaId, tabela.cnpj, tabela.contrato),
    index("conplus_contratos_cpf_busca_idx").on(tabela.empresaId, tabela.cpfBusca),
    check("conplus_contratos_cnpj_check", sql`${tabela.cnpj} ~ '^[0-9]{14}$'`),
    check("conplus_contratos_contrato_check", sql`${tabela.contrato} > 0`),
    check("conplus_contratos_origem_check", sql`${tabela.origem} IN ('conplus', 'manual')`)
  ]
);

// Eventos variáveis do mês (registro E). Referência e valor em centésimos. O SEQ é dado pelo servidor e nunca volta.
export const conplusEventos = pgTable(
  "conplus_eventos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    cnpj: text("cnpj").notNull(),
    periodo: integer("periodo").notNull(),
    contrato: integer("contrato").notNull(),
    seq: integer("seq").notNull(),
    evento: integer("evento").notNull(),
    referenciaCentesimos: integer("referencia_centesimos").notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    unique("conplus_eventos_chave_uq").on(tabela.empresaId, tabela.cnpj, tabela.periodo, tabela.contrato, tabela.seq),
    check("conplus_eventos_cnpj_check", sql`${tabela.cnpj} ~ '^[0-9]{14}$'`),
    check("conplus_eventos_positivos_check", sql`${tabela.periodo} > 0 AND ${tabela.contrato} > 0 AND ${tabela.seq} > 0 AND ${tabela.evento} > 0`),
    check("conplus_eventos_valores_check", sql`${tabela.referenciaCentesimos} >= 0 AND ${tabela.valorCentavos} >= 0`)
  ]
);

// Último SEQ dado por (empresa, período, contrato): só cresce, mesmo quando um lançamento é apagado.
export const conplusEventosSeq = pgTable(
  "conplus_eventos_seq",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    cnpj: text("cnpj").notNull(),
    periodo: integer("periodo").notNull(),
    contrato: integer("contrato").notNull(),
    ultimo: integer("ultimo").notNull()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.cnpj, tabela.periodo, tabela.contrato] }),
    check("conplus_eventos_seq_ultimo_check", sql`${tabela.ultimo} > 0`)
  ]
);
