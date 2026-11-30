import { sql } from "drizzle-orm";
import { check, foreignKey, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { empresas, perfisUsuarios } from "./cadastro.ts";

// Link de cadastro externo (0023, P-29; Zé 30/11/2026: "sim, só fornecedor agora"). Quem compra gera um convite de USO
// ÚNICO com prazo; o link vai por WhatsApp, e-mail ou SMS (o aparelho abre o aplicativo; o servidor não manda mensagem).
// O fornecedor preenche uma página pública sem login; o cadastro recebido fica PENDENTE até alguém aprovar no Compras, e
// só então vira fornecedor (no documento do Compras, pelo aparelho de quem aprovou). O token não fica guardado: só o
// resumo (sha-256). Depois da decisão, os dados recebidos saem daqui (já estão no cadastro, ou foram recusados).

export const convitesCadastro = pgTable(
  "convites_cadastro",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    tipo: text("tipo").notNull(),
    tokenHash: text("token_hash").notNull(),
    canal: text("canal").notNull(),
    criadoPor: text("criado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
    // aberto → recebido (o fornecedor enviou) → aprovado | recusado; cancelado (quem convidou desistiu).
    situacao: text("situacao").notNull().default("aberto"),
    dados: jsonb("dados").notNull().default(sql`'{}'::jsonb`),
    recebidoEm: timestamp("recebido_em", { withTimezone: true }),
    decididoPor: text("decidido_por"),
    decididoEm: timestamp("decidido_em", { withTimezone: true })
  },
  (t) => [
    foreignKey({ name: "convites_cadastro_criado_por_fk", columns: [t.empresaId, t.criadoPor], foreignColumns: [perfisUsuarios.empresaId, perfisUsuarios.usuarioId] }),
    check("convites_cadastro_tipo_check", sql`${t.tipo} in ('fornecedor')`),
    check("convites_cadastro_canal_check", sql`${t.canal} in ('whatsapp', 'email', 'sms', 'link')`),
    check("convites_cadastro_situacao_check", sql`${t.situacao} in ('aberto', 'recebido', 'aprovado', 'recusado', 'cancelado')`),
    check("convites_cadastro_hash_check", sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`),
    check("convites_cadastro_dados_check", sql`jsonb_typeof(${t.dados}) = 'object' and pg_column_size(${t.dados}) < 32768`),
    uniqueIndex("convites_cadastro_token_uq").on(t.tokenHash),
    index("convites_cadastro_empresa_idx").on(t.empresaId, t.situacao)
  ]
);
