import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, pgTable, primaryKey, smallint, text, time, timestamp, uuid } from "drizzle-orm/pg-core";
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

// DES - Horários e Escalas de trabalho (bloco 03a, 0032): cópia relacional dos modelos do documento cicluz-horarios-v1, refeita a
// cada gravação (api/src/projecoes/horarios.leitura.ts). O id é o mesmo da tela: o posto (locais) e o cargo apontam para ele.
// Só o modelo; quem trabalha em qual horário fica no aparelho (cicluz-jornadas-v1). Dias da semana: 0 = domingo … 6 = sábado.
export const horarios = pgTable(
  "horarios",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    nome: text("nome").notNull(),
    sigla: text("sigla"),
    escala: text("escala"),
    diasSemana: smallint("dias_semana").array().notNull(),
    entrada: time("entrada"),
    saida: time("saida"),
    intervaloInicio: time("intervalo_inicio"),
    intervaloMin: smallint("intervalo_min"),
    cargaSemanalMin: integer("carga_semanal_min"),
    porDia: jsonb("por_dia").notNull().default({}),
    ativo: boolean("ativo").notNull(),
    // O registro inteiro como a tela gravou (sem o histórico), para nada se perder na cópia.
    modelo: jsonb("modelo").notNull()
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    index("horarios_empresa_ativo_idx").on(tabela.empresaId, tabela.ativo)
  ]
);
