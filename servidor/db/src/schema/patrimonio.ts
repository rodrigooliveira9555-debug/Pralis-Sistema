import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";

// Patrimônio no servidor (passo 2 do plano da Ficha do Produto, docs/ficha-produto/PLANO_PASSOS_1_A_3.md;
// SQL aprovado em 02/12/2026). Mesmo padrão de Produtos: em coluna fica o que busca, filtra, ordena ou garante
// unicidade; o resto do cadastro da tela (ciclos, técnicas, energia, medidas, peças, manutenções...) vai em
// `dados`, no mesmo formato que a tela já usa. local_id SEM chave estrangeira: locais é tabela derivada.
export const patrimonioBens = pgTable(
  "patrimonio_bens",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    numero: text("numero"),
    nome: text("nome").notNull(),
    categoria: text("categoria"),
    situacao: text("situacao").notNull().default("ativo"),
    localId: text("local_id"),
    dados: jsonb("dados").notNull().default(sql`'{}'::jsonb`),
    versao: integer("versao").notNull().default(1),
    criadoPor: text("criado_por"),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.id] }),
    check("patrimonio_bens_situacao_check", sql`${t.situacao} in ('ativo', 'inativo', 'manutencao', 'estoque', 'emprestado', 'baixado')`),
    uniqueIndex("patrimonio_bens_numero_uq").on(t.empresaId, t.numero).where(sql`${t.numero} is not null`),
    index("patrimonio_bens_categoria_idx").on(t.empresaId, t.categoria, t.situacao)
  ]
);

// "Como fica pronto" (assa, frita, cozinha, refoga, modela...): lista mantida pela empresa (P-72, resposta 7).
// Não confundir com as 9 ETAPAS fixas da ficha técnica (receber, pré-pesar, misturar...).
export const tiposProcesso = pgTable(
  "tipos_processo",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    nome: text("nome").notNull(),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [primaryKey({ columns: [t.empresaId, t.id] }), uniqueIndex("tipos_processo_nome_uq").on(t.empresaId, sql`lower(${t.nome})`)]
);

// PT.01: quais processos o equipamento faz (N:N). A chave estrangeira impede apagar processo ou bem em uso.
export const patrimonioBemProcessos = pgTable(
  "patrimonio_bem_processos",
  {
    empresaId: uuid("empresa_id").notNull(),
    bemId: text("bem_id").notNull(),
    tipoProcessoId: text("tipo_processo_id").notNull()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.bemId, t.tipoProcessoId] }),
    foreignKey({ columns: [t.empresaId, t.bemId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "patrimonio_bem_processos_bem_fk" }),
    foreignKey({ columns: [t.empresaId, t.tipoProcessoId], foreignColumns: [tiposProcesso.empresaId, tiposProcesso.id], name: "patrimonio_bem_processos_tipo_fk" })
  ]
);

// UT.03 / PT.04: em quais equipamentos o utensílio entra (N:N). Quanto cabe por ciclo continua em dados.ciclos.
export const patrimonioBemUtensilios = pgTable(
  "patrimonio_bem_utensilios",
  {
    empresaId: uuid("empresa_id").notNull(),
    bemId: text("bem_id").notNull(),
    utensilioId: text("utensilio_id").notNull()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.bemId, t.utensilioId] }),
    foreignKey({ columns: [t.empresaId, t.bemId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "patrimonio_bem_utensilios_bem_fk" }),
    foreignKey({ columns: [t.empresaId, t.utensilioId], foreignColumns: [patrimonioBens.empresaId, patrimonioBens.id], name: "patrimonio_bem_utensilios_utensilio_fk" }),
    check("patrimonio_bem_utensilios_diferentes", sql`${t.bemId} <> ${t.utensilioId}`)
  ]
);
