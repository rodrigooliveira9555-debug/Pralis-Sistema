import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";

// Configurações › Empresa › Dados da Empresa (migração para React, 22/12/2026; migration 0100). As empresas cadastradas (Matriz, filiais,
// mesmo grupo…) continuam no documento do Compras (cicluz-compras-v1 › empresas): os contratos, a Produção e os locais leem o id, o nome e o
// CNPJ dali. Os DADOS PESSOAIS de quem assina pela empresa saem do documento e vêm para esta tabela, cifrados campo a campo (CLAUDE.md 7.5;
// api/src/cripto/dados-pessoais.ts, AES-256-GCM com o contexto "empresa_responsaveis.<coluna>"):
//   cpf_cifrado (+ cpf_hash para busca exata), whatsapp_cifrado, email_cifrado e pessoais_cifrado (bloco JSON: nascimento, RG, órgão,
//   gênero, nacionalidade, estado civil, profissão, endereço e a representação legal, com os dados de quem representa).
// Abertos, como nos Clientes (P-71, 14): o cargo e o nome. O documento guarda só { id, cargo, nome } de cada assinante.
// original_cifrado: o assinante como estava no documento na cópia (nada se perde); só na primeira cópia.
export const empresaResponsaveis = pgTable(
  "empresa_responsaveis",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    /** O id da empresa cadastrada no documento (ex.: "emp-matriz"). */
    unidadeId: text("unidade_id").notNull(),
    id: text("id").notNull(),
    ordem: integer("ordem").notNull().default(0),
    cargo: text("cargo").notNull().default(""),
    nome: text("nome").notNull().default(""),
    cpfCifrado: text("cpf_cifrado"),
    cpfHash: text("cpf_hash"),
    whatsappCifrado: text("whatsapp_cifrado"),
    emailCifrado: text("email_cifrado"),
    pessoaisCifrado: text("pessoais_cifrado"),
    originalCifrado: text("original_cifrado"),
    /** Saiu da ficha (ou a empresa foi excluída): a linha fica guardada, cifrada, e não aparece mais (CLAUDE.md 7.7: nada se apaga). */
    removidoEm: timestamp("removido_em", { withTimezone: true }),
    criadoPor: text("criado_por").notNull(),
    atualizadoPor: text("atualizado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.unidadeId, t.id] }),
    index("empresa_responsaveis_cpf_hash_idx").on(t.empresaId, t.cpfHash),
    check("empresa_responsaveis_unidade_check", sql`length(${t.unidadeId}) between 1 and 80`),
    check("empresa_responsaveis_id_check", sql`length(${t.id}) between 1 and 80`),
    check("empresa_responsaveis_ordem_check", sql`${t.ordem} between 0 and 999`),
    check("empresa_responsaveis_cargo_check", sql`${t.cargo} in ('', 'proprietario', 'socio-proprietario', 'diretor-nao-socio', 'procurador')`),
    check("empresa_responsaveis_nome_check", sql`char_length(${t.nome}) <= 160`),
    check("empresa_responsaveis_cpf_hash_check", sql`(${t.cpfCifrado} is null) = (${t.cpfHash} is null)`)
  ]
);

// O link do fornecedor na cotação (migração para React, 22/12/2026; migration 0101; P-104). A página pública abre pelo token, sem login: aqui
// fica só o resumo (sha-256) dele, para achar de qual empresa e de qual convite é sem varrer os documentos. A cotação em si continua no
// documento do Compras. criado_por: quem enviou a cotação (é em nome dessa conta que o documento é gravado quando o fornecedor responde; quem
// respondeu fica no próprio pedido).
export const cotacaoLinks = pgTable(
  "cotacao_links",
  {
    tokenHash: text("token_hash").primaryKey(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    conviteId: text("convite_id").notNull(),
    rodadaId: text("rodada_id").notNull(),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    expiraEm: timestamp("expira_em", { withTimezone: true }).notNull()
  },
  (t) => [index("cotacao_links_convite_idx").on(t.empresaId, t.conviteId), check("cotacao_links_hash_check", sql`${t.tokenHash} ~ '^[0-9a-f]{64}$'`)]
);

// MER e DES - Fornecedores (migração para React, 22/12/2026; migration 0102; P-107). O fornecedor continua no documento do Compras
// (cicluz-compras-v1 › fornecedores) com o que as outras telas leem: nome, categoria, situação, CNPJ, vínculos e contrato. Os DADOS PESSOAIS
// ficam aqui, cifrados campo a campo (contexto "fornecedores_pessoais.<coluna>"): o CPF (+ cpf_hash para busca exata), a razão social (no MEI
// ela traz o CPF), o WhatsApp, o e-mail e o bloco JSON com os contatos, quem assina e o endereço da pessoa física.
// original_cifrado: o registro como estava no documento na cópia (nada se perde). versao: a trava de edição ao mesmo tempo.
export const fornecedoresPessoais = pgTable(
  "fornecedores_pessoais",
  {
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    /** O id do fornecedor no documento. */
    id: text("id").notNull(),
    cpfCifrado: text("cpf_cifrado"),
    cpfHash: text("cpf_hash"),
    razaoSocialCifrada: text("razao_social_cifrada"),
    whatsappCifrado: text("whatsapp_cifrado"),
    emailCifrado: text("email_cifrado"),
    pessoaisCifrado: text("pessoais_cifrado").notNull(),
    originalCifrado: text("original_cifrado"),
    versao: integer("versao").notNull().default(1),
    /** Fornecedor excluído: a linha fica guardada, cifrada, e não aparece mais (CLAUDE.md 7.7: nada se apaga). */
    removidoEm: timestamp("removido_em", { withTimezone: true }),
    criadoPor: text("criado_por").notNull(),
    atualizadoPor: text("atualizado_por").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ columns: [t.empresaId, t.id] }),
    index("fornecedores_pessoais_cpf_hash_idx").on(t.empresaId, t.cpfHash),
    check("fornecedores_pessoais_id_check", sql`length(${t.id}) between 1 and 120`),
    check("fornecedores_pessoais_versao_check", sql`${t.versao} >= 1`),
    check("fornecedores_pessoais_cpf_hash_check", sql`(${t.cpfCifrado} is null) = (${t.cpfHash} is null)`)
  ]
);
