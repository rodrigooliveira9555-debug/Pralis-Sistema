import { sql } from "drizzle-orm";
import { check, date, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// Parâmetros do DP com vigência (bloco 02, 0026). Cada linha diz "a partir desta data, vale este valor"; o que vale num dia
// é a linha mais recente já começada (sem linha, o padrão de shared/src/dp/parametros.ts). O banco recusa alterar qualquer
// linha e só deixa apagar a que ainda não começou (agendada por engano): o passado nunca muda.
export const dpParametros = pgTable(
  "dp_parametros",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    chave: text("chave").notNull(),
    valor: integer("valor").notNull(),
    vigenteDesde: date("vigente_desde", { mode: "string" }).notNull(),
    motivo: text("motivo").notNull(),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.chave, tabela.vigenteDesde] }),
    check("dp_parametros_chave_check", sql`${tabela.chave} ~ '^[a-z][a-z0-9_]*$'`),
    check("dp_parametros_valor_check", sql`${tabela.valor} >= 0`),
    check("dp_parametros_motivo_check", sql`length(trim(${tabela.motivo})) >= 3`)
  ]
);
