import { sql } from "drizzle-orm";
import { bigserial, check, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// Trilha de auditoria genérica dos módulos novos (DP em diante, bloco 01c): quem, quando, o quê, antes, depois e motivo.
// Só recebe INSERT: um gatilho no banco (migration 0025) recusa UPDATE e DELETE, inclusive vindos da própria API.
// "antes" e "depois" guardam só os campos que mudaram; dado pessoal cifrado entra como "[protegido]", nunca aberto.
// "visualizou" registra a abertura de dado sensível (ex.: atestado e CID, bloco 02).
export const auditoria = pgTable(
  "auditoria",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    atorId: text("ator_id")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    entidade: text("entidade").notNull(),
    entidadeId: text("entidade_id").notNull(),
    acao: text("acao").notNull(),
    antes: jsonb("antes"),
    depois: jsonb("depois"),
    motivo: text("motivo"),
    em: timestamp("em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    check("auditoria_acao_check", sql`${tabela.acao} in ('criou', 'alterou', 'desativou', 'reativou', 'visualizou')`),
    check("auditoria_entidade_check", sql`${tabela.entidade} ~ '^[a-z][a-z0-9_]*$'`),
    index("auditoria_registro_idx").on(tabela.empresaId, tabela.entidade, tabela.entidadeId, tabela.em),
    index("auditoria_empresa_idx").on(tabela.empresaId, tabela.em)
  ]
);
