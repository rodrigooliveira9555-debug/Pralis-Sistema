import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";
import { produtos } from "./produtos.ts";

// PGR, riscos e saneantes (DP bloco 13, 0060; SQL aprovado pelo Marco em 09/12/2026). Fontes: conversa de 03/12 (L110, L173–176,
// L187–193, L1141) e planejamento técnico §4.9. Só a estrutura: a compra de produto com componente restrito só AVISA (o bloqueio é
// decisão aberta). Anexar o PGR e o arquivo da FDS esperam o R2; as APIs da Anvisa e das NRs e a insalubridade ficam para depois.

// Componentes químicos do PGR: o cadastro de onde a composição dos produtos de limpeza sai, pelo id. "restrito" = a lista restrita
// do PGR (agentes que a empresa decidiu não usar, PLT §4.9.4), sempre com o motivo. Excluir = desativar (o histórico fica).
export const dpComponentesQuimicos = pgTable(
  "dp_componentes_quimicos",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: uuid("id").notNull().defaultRandom(),
    nome: text("nome").notNull(),
    nomeChave: text("nome_chave").notNull(), // sem acento e em minúsculas: o nome não se repete na empresa
    cas: text("cas"), // nº CAS (ex.: 7681-52-9), opcional
    restrito: boolean("restrito").notNull().default(false),
    motivo: text("motivo"),
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "dp_componentes_quimicos_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "dp_componentes_quimicos_empresa_fk" }),
    unique("dp_componentes_quimicos_nome_uq").on(t.empresaId, t.nomeChave),
    check("dp_componentes_quimicos_nome_check", sql`length(trim(${t.nome})) BETWEEN 2 AND 120`),
    check("dp_componentes_quimicos_cas_check", sql`${t.cas} IS NULL OR ${t.cas} ~ '^[0-9]{2,7}-[0-9]{2}-[0-9]$'`),
    check("dp_componentes_quimicos_motivo_check", sql`${t.motivo} IS NULL OR length(${t.motivo}) <= 500`),
    check("dp_componentes_quimicos_restrito_check", sql`NOT ${t.restrito} OR length(trim(coalesce(${t.motivo}, ''))) >= 3`)
  ]
);

// Riscos do cargo (PGR, PLT §4.9.1): tipo (inclui psicossocial, NR-1), perigo, nível, medidas e EPI (peças de categoria EPI de
// DES - Tipos de Uniforme, pelo id). cargo_chave = a mesma chave de cargo_exames ("ref:3" ou o id do cargo cadastrado), sem FK: os
// cargos ainda são documento. Nível pela escala aprovada pelo Marco (09/12/2026): baixo, médio, alto, muito alto.
export const dpCargoRiscos = pgTable(
  "dp_cargo_riscos",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: uuid("id").notNull().defaultRandom(),
    cargoChave: text("cargo_chave").notNull(),
    tipo: text("tipo").notNull(),
    perigo: text("perigo").notNull(),
    nivel: text("nivel").notNull(),
    componenteId: uuid("componente_id"),
    medidas: text("medidas"),
    epiPecas: text("epi_pecas").array().notNull().default(sql`'{}'`),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "dp_cargo_riscos_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "dp_cargo_riscos_empresa_fk" }),
    foreignKey({
      columns: [t.empresaId, t.componenteId],
      foreignColumns: [dpComponentesQuimicos.empresaId, dpComponentesQuimicos.id],
      name: "dp_cargo_riscos_componente_fk"
    }),
    index("dp_cargo_riscos_cargo_idx").on(t.empresaId, t.cargoChave),
    check("dp_cargo_riscos_tipo_check", sql`${t.tipo} IN ('fisico','quimico','biologico','ergonomico','acidente','psicossocial')`),
    check("dp_cargo_riscos_nivel_check", sql`${t.nivel} IN ('baixo','medio','alto','muito_alto')`),
    check("dp_cargo_riscos_perigo_check", sql`length(trim(${t.perigo})) BETWEEN 2 AND 200`),
    check("dp_cargo_riscos_medidas_check", sql`${t.medidas} IS NULL OR length(${t.medidas}) <= 1000`),
    check("dp_cargo_riscos_componente_check", sql`${t.componenteId} IS NULL OR ${t.tipo} = 'quimico'`)
  ]
);

// Produto de limpeza (saneante, CONV L187–193 e PLT §4.9.5): existir a linha = o produto é saneante. Nº de regularização na Anvisa e
// a FDS como referência em texto (até existir o R2). Faltando um dos dois, a tela só avisa "pendente".
export const produtosSaneante = pgTable(
  "produtos_saneante",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    registroAnvisa: text("registro_anvisa"),
    fdsReferencia: text("fds_referencia"),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "produtos_saneante_pk", columns: [t.empresaId, t.produtoId] }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "produtos_saneante_produto_fk" }),
    check("produtos_saneante_anvisa_check", sql`${t.registroAnvisa} IS NULL OR length(${t.registroAnvisa}) <= 40`),
    check("produtos_saneante_fds_check", sql`${t.fdsReferencia} IS NULL OR length(${t.fdsReferencia}) <= 500`)
  ]
);

// Composição do saneante: os componentes do cadastro do PGR, pelo id. Sai junto quando o produto deixa de ser saneante.
export const produtosComponentes = pgTable(
  "produtos_componentes",
  {
    empresaId: uuid("empresa_id").notNull(),
    produtoId: text("produto_id").notNull(),
    componenteId: uuid("componente_id").notNull()
  },
  (t) => [
    primaryKey({ name: "produtos_componentes_pk", columns: [t.empresaId, t.produtoId, t.componenteId] }),
    foreignKey({
      columns: [t.empresaId, t.produtoId],
      foreignColumns: [produtosSaneante.empresaId, produtosSaneante.produtoId],
      name: "produtos_componentes_saneante_fk"
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.empresaId, t.componenteId],
      foreignColumns: [dpComponentesQuimicos.empresaId, dpComponentesQuimicos.id],
      name: "produtos_componentes_componente_fk"
    })
  ]
);
