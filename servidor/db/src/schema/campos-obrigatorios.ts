import { sql } from "drizzle-orm";
import { boolean, check, index, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// Campo obrigatório configurável em cada cadastro (P-108, Rodrigo, 25/12/2026; migration 0111, SQL aprovado pelo Rodrigo em 25/12/2026).
// Uma linha por campo CONFIGURADO de um formulário, igual para a empresa inteira (P-108 n.º 5). Campo sem linha = vale o comportamento de
// hoje (o padrão do catálogo em shared/src/campos-obrigatorios.ts). Os ids do formulário e do campo são os do catálogo (kebab-case).
// anexo_obrigatorio é nulo quando o campo não é de documento, foto ou arquivo.
export const camposObrigatorios = pgTable(
  "campos_obrigatorios",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    formulario: text("formulario").notNull(),
    campo: text("campo").notNull(),
    obrigatorio: boolean("obrigatorio").notNull(),
    anexoObrigatorio: boolean("anexo_obrigatorio"),
    atualizadoPor: text("atualizado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.formulario, t.campo] }),
    check("campos_obrigatorios_formulario_check", sql`${t.formulario} ~ '^[a-z0-9-]{1,60}$'`),
    check("campos_obrigatorios_campo_check", sql`${t.campo} ~ '^[a-z0-9-]{1,60}$'`)
  ]
);

// Quem mudou o quê (CLAUDE.md 7.5): uma linha por campo que MUDOU numa gravação. obrigatorio_antes nulo = o campo ainda não estava configurado.
export const camposObrigatoriosHistorico = pgTable(
  "campos_obrigatorios_historico",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    formulario: text("formulario").notNull(),
    campo: text("campo").notNull(),
    obrigatorioAntes: boolean("obrigatorio_antes"),
    obrigatorioDepois: boolean("obrigatorio_depois").notNull(),
    anexoAntes: boolean("anexo_antes"),
    anexoDepois: boolean("anexo_depois"),
    alteradoPor: text("alterado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    alteradoEm: timestamp("alterado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("campos_obrigatorios_historico_empresa_idx").on(t.empresaId, t.formulario, t.alteradoEm)]
);
