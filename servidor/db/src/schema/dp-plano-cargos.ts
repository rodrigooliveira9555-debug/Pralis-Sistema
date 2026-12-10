import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// Plano de cargos com faixas e progressão (DP item 3.8; conversa de 03/12, L275). Opção A aprovada pelo Marco em 10/12/2026: cada
// degrau é um cargo do cadastro de sempre ("Padeiro I", "Padeiro II"…), com o salário na Atualização Salários de sempre. O plano só
// guarda a carreira, a ordem dos degraus, a faixa de referência (aviso) e a regra para chegar a cada degrau. NÃO guarda salário:
// ele continua só em cicluz-salarios-vigencias-v1. A estrutura nasce vazia (Marco e Rodrigo preenchem na tela).
export const dpCarreiras = pgTable(
  "dp_carreiras",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    nome: text("nome").notNull(),
    observacao: text("observacao"),
    // Excluir é desativar (como nos outros cadastros): o histórico fica.
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "dp_carreiras_pk", columns: [t.empresaId, t.id] }),
    check("dp_carreiras_nome_check", sql`length(trim(${t.nome})) BETWEEN 2 AND 80`),
    check("dp_carreiras_observacao_check", sql`${t.observacao} IS NULL OR length(${t.observacao}) <= 500`),
    uniqueIndex("dp_carreiras_nome_uq").on(t.empresaId, sql`lower(trim(${t.nome}))`).where(sql`${t.ativo}`)
  ]
);

export const dpCarreiraDegraus = pgTable(
  "dp_carreira_degraus",
  {
    empresaId: uuid("empresa_id").notNull(),
    carreiraId: text("carreira_id").notNull(),
    ordem: smallint("ordem").notNull(),
    // Id fixo do cargo (UUID do cadastrado ou "ref:N"), o mesmo que o posto guarda; nunca a posição "local:N".
    cargoId: text("cargo_id").notNull(),
    // Faixa de referência, em centavos inteiros: só aviso, nunca muda salário.
    faixaMinimaCentavos: integer("faixa_minima_centavos"),
    faixaMaximaCentavos: integer("faixa_maxima_centavos"),
    // Regra para CHEGAR a este degrau (vale do 2º em diante); nula = sem exigência daquele tipo.
    mesesMinimos: smallint("meses_minimos"),
    treinamentosExigidos: text("treinamentos_exigidos").array().notNull().default(sql`'{}'::text[]`),
    notaMinima: smallint("nota_minima")
  },
  (t) => [
    primaryKey({ name: "dp_carreira_degraus_pk", columns: [t.empresaId, t.carreiraId, t.ordem] }),
    foreignKey({
      name: "dp_carreira_degraus_carreira_fk",
      columns: [t.empresaId, t.carreiraId],
      foreignColumns: [dpCarreiras.empresaId, dpCarreiras.id]
    }),
    check("dp_carreira_degraus_ordem_check", sql`${t.ordem} BETWEEN 1 AND 10`),
    check(
      "dp_carreira_degraus_faixa_check",
      sql`(${t.faixaMinimaCentavos} IS NULL OR ${t.faixaMinimaCentavos} > 0) AND (${t.faixaMaximaCentavos} IS NULL OR ${t.faixaMaximaCentavos} > 0) AND (${t.faixaMinimaCentavos} IS NULL OR ${t.faixaMaximaCentavos} IS NULL OR ${t.faixaMaximaCentavos} >= ${t.faixaMinimaCentavos})`
    ),
    check("dp_carreira_degraus_meses_check", sql`${t.mesesMinimos} IS NULL OR ${t.mesesMinimos} BETWEEN 0 AND 600`),
    check("dp_carreira_degraus_nota_check", sql`${t.notaMinima} IS NULL OR ${t.notaMinima} BETWEEN 0 AND 100`),
    // Um cargo fica numa carreira ATIVA só (pergunta 12): quem confere é o servidor, com trava por empresa. Não é índice único
    // porque a carreira desativada guarda os degraus como histórico e travaria o cargo para sempre.
    index("dp_carreira_degraus_cargo_idx").on(t.empresaId, t.cargoId)
  ]
);
