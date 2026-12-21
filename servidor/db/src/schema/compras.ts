import { sql } from "drizzle-orm";
import { boolean, check, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";

// Unidades de Medida (Saídas · Mercadorias › Cadastros Geral; migração para React, entrega 11, 21/12/2026; migration 0092). Saem do documento
// cicluz-compras-v1 › unidades (que fica como estava), com o mesmo id. O produto guarda a SIGLA da unidade (embalagem, medida de compra,
// medida base, conversões), então a sigla é única na empresa e tem o formato da tela antiga (maiúsculas, A–Z, 0–9 e "/", até 6).
export const comprasUnidadesMedida = pgTable(
  "compras_unidades_medida",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    sigla: text("sigla").notNull(),
    nome: text("nome").notNull(),
    ativa: boolean("ativa").notNull().default(true),
    criadoPor: text("criado_por"),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.id] }),
    uniqueIndex("compras_unidades_medida_sigla_uq").on(t.empresaId, t.sigla),
    check("compras_unidades_medida_sigla_check", sql`${t.sigla} ~ '^[A-Z0-9/]{1,6}$'`),
    check("compras_unidades_medida_nome_check", sql`char_length(btrim(${t.nome})) between 1 and 40`)
  ]
);
