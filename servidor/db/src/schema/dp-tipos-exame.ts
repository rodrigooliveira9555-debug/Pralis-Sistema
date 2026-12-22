import { sql } from "drizzle-orm";
import { boolean, check, integer, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";

// Tipos de exame ocupacional (0093; SQL aprovado pelo Marco em 21/12/2026). Fonte: decisões de 15/12/2026 sobre a fala do Rodrigo,
// item 3 ("Entra o cadastro 'Tipos de exame', com clínica e preparatórios"). Substitui a lista de complementares que era um documento
// do site (cicluz-exames-complementares-v1), importada na primeira leitura. `prestador_id` é o id do documento de prestadores, por
// isso sem FK. Excluir = desativar. Os exames por cargo e por vaga ligam pelo nome: mudar o nome aqui muda lá, na mesma transação.
export const dpTiposExame = pgTable(
  "dp_tipos_exame",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    id: uuid("id").notNull().defaultRandom(),
    nome: text("nome").notNull(),
    nomeChave: text("nome_chave").notNull(), // sem acento e em minúsculas: o nome não se repete na empresa
    grupo: text("grupo").notNull(), // clinico (os 5 tipos da guia, fixos) | complementar
    codigoEsocial: text("codigo_esocial"), // Tabela 27 do eSocial, digitado pelo DP
    preparatorio: text("preparatorio"),
    prestadorId: text("prestador_id"),
    ativo: boolean("ativo").notNull().default(true),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "dp_tipos_exame_pk", columns: [t.empresaId, t.id] }),
    unique("dp_tipos_exame_nome_uq").on(t.empresaId, t.nomeChave),
    check("dp_tipos_exame_nome_check", sql`length(trim(${t.nome})) BETWEEN 2 AND 80`),
    check("dp_tipos_exame_grupo_check", sql`${t.grupo} IN ('clinico','complementar')`),
    check("dp_tipos_exame_esocial_check", sql`${t.codigoEsocial} IS NULL OR ${t.codigoEsocial} ~ '^[0-9]{4}$'`),
    check("dp_tipos_exame_preparatorio_check", sql`${t.preparatorio} IS NULL OR length(${t.preparatorio}) <= 1000`)
  ]
);
