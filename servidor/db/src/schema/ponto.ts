import { sql } from "drizzle-orm";
import { check, date, foreignKey, index, integer, pgTable, smallint, text, time, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { usuarioAutenticacao } from "./autenticacao.ts";
import { empresas } from "./cadastro.ts";
import { colaboradores } from "./dp.ts";

// Ponto (DP bloco 10, 0063; SQL e decisões D1–D4 aprovados pelo Marco em 10/12/2026). Fontes: especificação §5, planejamento
// técnico §4.6, conversa de 03/12 L780–788 e o leiaute oficial do AFD (Portaria 671, gov.br, 31/07/2026).
// As três tabelas só recebem linhas novas: o trigger dp_ponto_imutavel (na migration) recusa UPDATE, TRUNCATE e DELETE, menos o
// DELETE do que é de origem "exemplo" (dado simulado, D1), para o exemplo sair quando o relógio de verdade chegar.

// Cada arquivo importado (ou exemplo gerado), com o que aconteceu com ele. O mesmo arquivo de novo é outra linha, com 0 novas.
export const dpPontoImportacoes = pgTable(
  "dp_ponto_importacoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    origem: text("origem").notNull(),
    fonte: text("fonte").notNull(),
    arquivoNome: text("arquivo_nome").notNull(),
    arquivoHash: text("arquivo_hash").notNull(),
    leiaute: text("leiaute").notNull(),
    repNumero: text("rep_numero").notNull(),
    periodoDe: date("periodo_de", { mode: "string" }),
    periodoAte: date("periodo_ate", { mode: "string" }),
    linhas: integer("linhas").notNull(),
    batidasLidas: integer("batidas_lidas").notNull(),
    batidasNovas: integer("batidas_novas").notNull(),
    batidasRepetidas: integer("batidas_repetidas").notNull(),
    batidasDivergentes: integer("batidas_divergentes").notNull(),
    linhasIgnoradas: integer("linhas_ignoradas").notNull(),
    linhasComErro: integer("linhas_com_erro").notNull(),
    avisosCrc: integer("avisos_crc").notNull(),
    avisosHash: integer("avisos_hash").notNull(),
    importadoPor: text("importado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    importadoEm: timestamp("importado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    check("dp_ponto_importacoes_origem_check", sql`${t.origem} IN ('exemplo','relogio')`),
    check("dp_ponto_importacoes_fonte_check", sql`${t.fonte} IN ('arquivo','exemplo')`),
    check("dp_ponto_importacoes_leiaute_check", sql`${t.leiaute} IN ('003','004')`),
    check("dp_ponto_importacoes_nome_check", sql`length(${t.arquivoNome}) BETWEEN 1 AND 200`),
    index("dp_ponto_importacoes_empresa_idx").on(t.empresaId, t.importadoEm)
  ]
);

// A batida BRUTA como o relógio gravou (10.2): uma por (relógio, NSR). Nunca muda. O CPF fica cifrado (contexto
// "dp_ponto_batidas.cpf", D-02) com o hash de busca ao lado; a ligação com o colaborador é feita na leitura, pelo cpf_hash de
// colaboradores, para a batida não precisar mudar quando a pessoa for cadastrada depois. registro_hash = SHA-256 da linha do arquivo;
// rep_hash = o hash SHA-256 que o REP-P grava no tipo 7.
export const dpPontoBatidas = pgTable(
  "dp_ponto_batidas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id")
      .notNull()
      .references(() => empresas.id),
    importacaoId: uuid("importacao_id")
      .notNull()
      .references(() => dpPontoImportacoes.id),
    origem: text("origem").notNull(),
    repNumero: text("rep_numero").notNull(),
    nsr: integer("nsr").notNull(),
    tipoRegistro: smallint("tipo_registro").notNull(),
    data: date("data", { mode: "string" }).notNull(),
    hora: time("hora").notNull(),
    fuso: text("fuso").notNull(),
    cpfCifrado: text("cpf_cifrado").notNull(),
    cpfHash: text("cpf_hash").notNull(),
    registroHash: text("registro_hash").notNull(),
    repHash: text("rep_hash"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    check("dp_ponto_batidas_origem_check", sql`${t.origem} IN ('exemplo','relogio')`),
    check("dp_ponto_batidas_nsr_check", sql`${t.nsr} BETWEEN 1 AND 999999999`),
    check("dp_ponto_batidas_tipo_check", sql`${t.tipoRegistro} IN (3,7)`),
    check("dp_ponto_batidas_fuso_check", sql`${t.fuso} ~ '^[+-][0-9]{4}$'`),
    uniqueIndex("dp_ponto_batidas_rep_nsr_uq").on(t.empresaId, t.repNumero, t.nsr),
    index("dp_ponto_batidas_cpf_dia_idx").on(t.empresaId, t.cpfHash, t.data),
    index("dp_ponto_batidas_dia_idx").on(t.empresaId, t.data)
  ]
);

// O AJUSTADO (10.4), em camada separada: por posição do dia (1 entrada, 2 saída intervalo, 3 volta, 4 saída), com motivo, quem e
// quando. Só acrescenta: vale o mais novo de cada posição; "automatico" volta ao encaixe sugerido. Horário informado não é batida.
// origem = "exemplo" quando o dia do colaborador só tem batidas de exemplo (o servidor decide).
export const dpPontoAjustes = pgTable(
  "dp_ponto_ajustes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    empresaId: uuid("empresa_id").notNull(),
    colaboradorId: text("colaborador_id").notNull(),
    dia: date("dia", { mode: "string" }).notNull(),
    posicao: smallint("posicao").notNull(),
    tipo: text("tipo").notNull(),
    batidaId: uuid("batida_id").references(() => dpPontoBatidas.id),
    hora: time("hora"),
    motivo: text("motivo").notNull(),
    origem: text("origem").notNull(),
    criadoPor: text("criado_por")
      .notNull()
      .references(() => usuarioAutenticacao.id),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    foreignKey({
      columns: [t.empresaId, t.colaboradorId],
      foreignColumns: [colaboradores.empresaId, colaboradores.id],
      name: "dp_ponto_ajustes_colaborador_fk"
    }),
    check("dp_ponto_ajustes_posicao_check", sql`${t.posicao} BETWEEN 1 AND 4`),
    check("dp_ponto_ajustes_tipo_check", sql`${t.tipo} IN ('batida','sem_marcacao','horario_informado','automatico')`),
    check("dp_ponto_ajustes_batida_check", sql`(${t.tipo} = 'batida') = (${t.batidaId} IS NOT NULL)`),
    check("dp_ponto_ajustes_hora_check", sql`(${t.tipo} = 'horario_informado') = (${t.hora} IS NOT NULL)`),
    check("dp_ponto_ajustes_motivo_check", sql`length(trim(${t.motivo})) BETWEEN 3 AND 500`),
    check("dp_ponto_ajustes_origem_check", sql`${t.origem} IN ('exemplo','relogio')`),
    index("dp_ponto_ajustes_dia_idx").on(t.empresaId, t.colaboradorId, t.dia)
  ]
);
