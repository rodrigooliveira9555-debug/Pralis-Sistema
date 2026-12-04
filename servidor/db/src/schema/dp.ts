import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, jsonb, pgTable, primaryKey, smallint, text, time, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";
import { locais } from "./estrutura.ts";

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

// Postos (bloco 03b, 0033): o cargo com UM horário dentro de um setor, local ou sublocal (P-62), com as vagas previstas (decisão do
// Marco, 03/12/2026: a quantidade prevista é por posto). Vêm do documento cicluz-location-tree-v1, na mesma projeção de "locais".
// cargo_id é o id do cargo na tela ("ref:N" no de referência, o id próprio no cadastrado); horario_id aponta para horarios sem FK
// (o modelo pode chegar depois, de outro aparelho).
export const postos = pgTable(
  "postos",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    localId: text("local_id").notNull(),
    cargoId: text("cargo_id").notNull(),
    horarioId: text("horario_id"),
    contratacao: text("contratacao").notNull(),
    pagamento: text("pagamento").notNull(),
    vagasPrevistas: smallint("vagas_previstas").notNull().default(1)
  },
  (tabela) => [
    primaryKey({ columns: [tabela.empresaId, tabela.id] }),
    foreignKey({ columns: [tabela.empresaId, tabela.localId], foreignColumns: [locais.empresaId, locais.id], name: "postos_local_fk" }),
    check("postos_vagas_previstas_check", sql`${tabela.vagasPrevistas} between 0 and 99`),
    index("postos_empresa_local_idx").on(tabela.empresaId, tabela.localId)
  ]
);
