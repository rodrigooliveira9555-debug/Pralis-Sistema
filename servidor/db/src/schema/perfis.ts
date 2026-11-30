import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { empresas, perfisUsuarios } from "./cadastro.ts";

// Perfis comportamentais (0019, P-67; áudios do Rodrigo de 25/11/2026, nota 49 do cofre). Seis traços FIXOS no código
// (Criatividade, Comunicação, Conexão, Influência, Planejamento, Execução — cor e forma em regras.ts); cada traço tem
// CARACTERÍSTICAS que a empresa cadastra na tela de configuração (fora da Agenda). Cada pessoa (conta) tem um nível de 0 a 5
// em cada traço e marca as características que tem. A atividade da Agenda pede traços e características (no jsonb dela) e a
// Agenda sugere quem combina. Vínculo sempre por id.

const TRACOS = sql`('criatividade', 'comunicacao', 'conexao', 'influencia', 'planejamento', 'execucao')`;

export const perfilCaracteristicas = pgTable(
  "perfil_caracteristicas",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: text("id").notNull(),
    traco: text("traco").notNull(),
    nome: text("nome").notNull(),
    descricao: text("descricao").notNull().default(""),
    // Nada se apaga (uma atividade pode pedir a característica): desativar tira das escolhas novas.
    ativa: boolean("ativa").notNull().default(true),
    ordem: integer("ordem").notNull().default(0),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por")
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.id] }),
    check("perfil_caracteristicas_id_check", sql`${t.id} ~ '^[A-Za-z0-9_.:-]{1,100}$'`),
    check("perfil_caracteristicas_traco_check", sql`${t.traco} in ${TRACOS}`),
    check("perfil_caracteristicas_nome_check", sql`char_length(${t.nome}) between 1 and 80 and char_length(${t.descricao}) <= 300`)
  ]
);

export const perfilPessoas = pgTable(
  "perfil_pessoas",
  {
    empresaId: uuid("empresa_id").notNull(),
    usuarioId: text("usuario_id").notNull(),
    // { "criatividade": 0..5, ... } — traço que falta = 0.
    niveis: jsonb("niveis").notNull().default(sql`'{}'::jsonb`),
    caracteristicaIds: text("caracteristica_ids")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    // Questionário (0022, Zé 30/11/2026: "a pessoa responde um questionário"): as respostas (pergunta → 1 a 5), de onde veio o
    // perfil ('questionario' = a própria pessoa; 'gestor' = quem gerencia pessoas mexeu depois) e quando a pessoa respondeu.
    respostas: jsonb("respostas").notNull().default(sql`'{}'::jsonb`),
    origem: text("origem").notNull().default(""),
    respondidoEm: timestamp("respondido_em", { withTimezone: true }),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoPor: text("atualizado_por")
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.usuarioId] }),
    check("perfil_pessoas_origem_check", sql`${t.origem} in ('', 'questionario', 'gestor') and jsonb_typeof(${t.respostas}) = 'object'`),
    foreignKey({ name: "perfil_pessoas_usuario_fk", columns: [t.empresaId, t.usuarioId], foreignColumns: [perfisUsuarios.empresaId, perfisUsuarios.usuarioId] }),
    check("perfil_pessoas_niveis_check", sql`jsonb_typeof(${t.niveis}) = 'object'`)
  ]
);
