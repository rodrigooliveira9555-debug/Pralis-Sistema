import { sql } from "drizzle-orm";
import { check, date, foreignKey, index, pgTable, smallint, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";
import { colaboradores } from "./dp.ts";

// WhatsApp pela Evolution API, só em TESTE (decisão do Marco, 10/12/2026: "vamos usar o evolution API pra testar"; D-05 passa a
// "Evolution em teste"). SQL aprovado pelo Marco em 10/12/2026. Cada mensagem enviada ou recebida pelo chip de teste fica aqui:
// o número não é guardado (só o hash de busca e os 4 últimos dígitos) e o texto fica cifrado com a chave dos dados pessoais
// (quem responde pode escrever dado de saúde). O id da Evolution (key.id) é a idempotência do webhook.
export const whatsappMensagens = pgTable(
  "whatsapp_mensagens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    direcao: text("direcao").notNull(),
    provedorId: text("provedor_id"),
    numeroHash: text("numero_hash").notNull(),
    numeroFinal: text("numero_final").notNull(),
    colaboradorId: text("colaborador_id"),
    finalidade: text("finalidade"),
    referenciaId: text("referencia_id"),
    situacao: text("situacao").notNull(),
    textoCifrado: text("texto_cifrado"),
    erro: text("erro"),
    enviadoPor: text("enviado_por").references(() => usuarioAutenticacao.id),
    // Recebida: a hora em que a mensagem chegou ao WhatsApp da empresa (messageTimestamp). criado_em = chegada ao servidor / envio.
    whatsappEm: timestamp("whatsapp_em", { withTimezone: true }),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "whatsapp_mensagens_colaborador_fk"
    }),
    check("whatsapp_mensagens_direcao_check", sql`${tabela.direcao} IN ('enviada','recebida')`),
    check("whatsapp_mensagens_situacao_check", sql`${tabela.situacao} IN ('enviada','bloqueada_teste','falhou','recebida')`),
    check("whatsapp_mensagens_coerencia_check", sql`(${tabela.direcao} = 'recebida') = (${tabela.situacao} = 'recebida')`),
    check(
      "whatsapp_mensagens_finalidade_check",
      sql`${tabela.finalidade} IS NULL OR ${tabela.finalidade} IN ('aviso_confirmacao','atestado_lembrete','convite_reserva','resposta_convite')`
    ),
    check("whatsapp_mensagens_final_check", sql`${tabela.numeroFinal} ~ '^[0-9]{4}$'`),
    check("whatsapp_mensagens_erro_check", sql`${tabela.erro} IS NULL OR length(${tabela.erro}) <= 500`),
    uniqueIndex("whatsapp_mensagens_provedor_uq")
      .on(tabela.empresaId, tabela.direcao, tabela.provedorId)
      .where(sql`${tabela.provedorId} IS NOT NULL`),
    index("whatsapp_mensagens_pessoa_idx").on(tabela.empresaId, tabela.colaboradorId, tabela.criadoEm),
    index("whatsapp_mensagens_numero_idx").on(tabela.empresaId, tabela.numeroHash, tabela.criadoEm)
  ]
);

// Mapa da Loja (DP bloco 11.3/11.5): o chamado de cobertura de um posto vago num dia e os convites às reservas. O primeiro que
// responder SIM fica com a vaga (até completar as vagas do chamado); os outros convites em aberto viram "vaga_preenchida".
export const dpCoberturaChamados = pgTable(
  "dp_cobertura_chamados",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    dia: date("dia", { mode: "string" }).notNull(),
    postoId: text("posto_id").notNull(),
    vagas: smallint("vagas").notNull(),
    situacao: text("situacao").notNull().default("aberto"),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (tabela) => [
    check("dp_cobertura_chamados_vagas_check", sql`${tabela.vagas} BETWEEN 1 AND 50`),
    check("dp_cobertura_chamados_situacao_check", sql`${tabela.situacao} IN ('aberto','preenchido')`),
    unique("dp_cobertura_chamados_uq").on(tabela.empresaId, tabela.dia, tabela.postoId)
  ]
);

export const dpCoberturaConvites = pgTable(
  "dp_cobertura_convites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").notNull(),
    chamadoId: uuid("chamado_id")
      .notNull()
      .references(() => dpCoberturaChamados.id),
    colaboradorId: text("colaborador_id").notNull(),
    mensagemId: uuid("mensagem_id").references(() => whatsappMensagens.id),
    respostaMensagemId: uuid("resposta_mensagem_id").references(() => whatsappMensagens.id),
    situacao: text("situacao").notNull().default("enviado"),
    enviadoPor: text("enviado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    enviadoEm: timestamp("enviado_em", { withTimezone: true }).notNull().defaultNow(),
    respondidoEm: timestamp("respondido_em", { withTimezone: true })
  },
  (tabela) => [
    foreignKey({
      columns: [tabela.empresaId, tabela.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "dp_cobertura_convites_colaborador_fk"
    }),
    check("dp_cobertura_convites_situacao_check", sql`${tabela.situacao} IN ('enviado','aceito','recusado','vaga_preenchida')`),
    check(
      "dp_cobertura_convites_resposta_check",
      sql`(${tabela.situacao} IN ('aceito','recusado')) = (${tabela.respondidoEm} IS NOT NULL)`
    ),
    unique("dp_cobertura_convites_uq").on(tabela.chamadoId, tabela.colaboradorId)
  ]
);
