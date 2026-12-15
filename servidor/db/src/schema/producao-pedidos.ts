import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, jsonb, numeric, pgTable, primaryKey, smallint, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./cadastro.ts";
import { producaoFichasTecnicas } from "./fichas.ts";
import { produtos } from "./produtos.ts";

// P-97, entrega 6 (Zé, 15/12/2026): MER - Agenda de Produção, MER - Pedidos de Produção e MER - Abastecimento passam para React, e os
// dados saem do documento cicluz-producao-v1 (agendas, ocorrencias, pedidos, ordens) para estas tabelas; o documento fica como estava
// (cópia única na primeira leitura, marcada em producao_copias_documento). O número do pedido e da ordem é dado pelo servidor (no aparelho
// dois iPads davam o mesmo número). Quantidades em numeric(12,3) como o estoque. Horas "HH:MM" em texto, como no documento.

const hora = (c: unknown) => sql`${c} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`;

/** O agendamento: a loja pede estes produtos nesta repetição, para esta janela. A repetição é a do Compras (campoRepeticao). */
export const producaoAgendas = pgTable(
  "producao_agendas",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    status: text("status").notNull().default("ativa"),
    produtoIds: jsonb("produto_ids").$type<string[]>().notNull().default([]),
    quantidades: jsonb("quantidades").$type<Record<string, number>>().notNull().default({}), // pré-programadas (opcionais)
    inicio: text("inicio").notNull(), // AAAA-MM-DD
    hora: text("hora").notNull(), // quando a loja pede
    regra: jsonb("regra").$type<Record<string, unknown>>().notNull(), // { tipo, personalizada? }
    termino: jsonb("termino").$type<Record<string, unknown>>(), // { tipo: nunca | data | vezes }
    excecoes: jsonb("excecoes").$type<Record<string, unknown>>().notNull().default({}), // { [previsto]: { cancelada: true } }
    janelaDe: text("janela_de").notNull(),
    janelaAte: text("janela_ate").notNull(),
    entrega: text("entrega").notNull().default("seguinte"),
    responsavelId: text("responsavel_id"),
    unidadeId: text("unidade_id"),
    serieAnteriorId: text("serie_anterior_id"), // a série que esta continua (edição "a partir de")
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_agendas_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_agendas_empresa_fk" }),
    check("producao_agendas_status_check", sql`${t.status} in ('ativa', 'encerrada')`),
    check("producao_agendas_entrega_check", sql`${t.entrega} in ('seguinte', 'mesmo')`),
    check("producao_agendas_inicio_check", sql`${t.inicio} ~ '^\\d{4}-\\d{2}-\\d{2}$'`),
    check("producao_agendas_horas_check", sql`${hora(t.hora)} and ${hora(t.janelaDe)} and ${hora(t.janelaAte)}`),
    check("producao_agendas_produtos_check", sql`jsonb_typeof(${t.produtoIds}) = 'array'`)
  ]
);

/** Cada data da agenda que já virou pedido: a mesma data não gera dois pedidos. */
export const producaoAgendaOcorrencias = pgTable(
  "producao_agenda_ocorrencias",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    agendaId: text("agenda_id").notNull(),
    previsto: text("previsto").notNull(), // a data e hora previstas na série (chave das exceções)
    data: text("data").notNull(),
    hora: text("hora").notNull(),
    pedidoId: text("pedido_id"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_agenda_ocorrencias_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId, t.agendaId], foreignColumns: [producaoAgendas.empresaId, producaoAgendas.id], name: "producao_agenda_ocorrencias_agenda_fk" }),
    unique("producao_agenda_ocorrencias_uq").on(t.empresaId, t.agendaId, t.previsto)
  ]
);

export const STATUS_PEDIDO_PRODUCAO = ["rascunho", "enviado", "pronto", "conferencia_loja", "abastecido", "cancelado"] as const;

/** O pedido da loja para a produção (agendado, extra ou do estoque de horário). */
export const producaoPedidos = pgTable(
  "producao_pedidos",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    numero: integer("numero").notNull(),
    origem: text("origem").notNull(),
    agendaId: text("agenda_id"),
    estoqueHorarioId: text("estoque_horario_id"),
    estoqueHorarioNome: text("estoque_horario_nome"),
    horarioLimite: text("horario_limite"),
    status: text("status").notNull().default("rascunho"),
    dataEntrega: text("data_entrega").notNull(),
    janelaDe: text("janela_de").notNull(),
    janelaAte: text("janela_ate").notNull(),
    responsavelId: text("responsavel_id"), // pessoa, 'automatico' ou vazio
    unidadeId: text("unidade_id"),
    observacao: text("observacao"),
    motor: jsonb("motor").$type<unknown[]>().notNull().default([]), // massas e batidas calculadas no envio
    eventos: jsonb("eventos").$type<unknown[]>().notNull().default([]), // enviado, pronto, cancelado, abastecido, conferido_loja
    conferenteId: text("conferente_id"),
    conferirSo: text("conferir_so"),
    conferenteLojaId: text("conferente_loja_id"),
    ciente: jsonb("ciente").$type<Record<string, unknown>>(), // campo antigo, só lido
    enviadoEm: timestamp("enviado_em", { withTimezone: true }),
    abastecidoEm: timestamp("abastecido_em", { withTimezone: true }),
    fechadoEm: timestamp("fechado_em", { withTimezone: true }),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_pedidos_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_pedidos_empresa_fk" }),
    foreignKey({ columns: [t.empresaId, t.agendaId], foreignColumns: [producaoAgendas.empresaId, producaoAgendas.id], name: "producao_pedidos_agenda_fk" }),
    unique("producao_pedidos_numero_uq").on(t.empresaId, t.numero),
    index("producao_pedidos_entrega_idx").on(t.empresaId, t.dataEntrega),
    check("producao_pedidos_numero_check", sql`${t.numero} > 0`),
    check("producao_pedidos_origem_check", sql`${t.origem} in ('agendamento', 'extra', 'estoque_horario')`),
    check("producao_pedidos_status_check", sql`${t.status} in ('rascunho', 'enviado', 'pronto', 'conferencia_loja', 'abastecido', 'cancelado')`),
    check("producao_pedidos_conferir_check", sql`${t.conferirSo} is null or ${t.conferirSo} in ('todos', 'curva')`),
    check("producao_pedidos_data_check", sql`${t.dataEntrega} ~ '^\\d{4}-\\d{2}-\\d{2}$'`),
    check("producao_pedidos_janela_check", sql`${hora(t.janelaDe)} and ${hora(t.janelaAte)}`)
  ]
);

/** Os produtos do pedido: um por produto (não se repete). Depois do envio, o plano (do estoque, produzir) e o abastecimento. */
export const producaoPedidoItens = pgTable(
  "producao_pedido_itens",
  {
    empresaId: uuid("empresa_id").notNull(),
    pedidoId: text("pedido_id").notNull(),
    produtoId: text("produto_id").notNull(),
    posicao: smallint("posicao").notNull(),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }), // vazio no rascunho = ainda não pedido
    doEstoque: numeric("do_estoque", { precision: 12, scale: 3 }),
    produzir: numeric("produzir", { precision: 12, scale: 3 }),
    comEstoque: boolean("com_estoque"),
    conferencia: text("conferencia"),
    localProducaoId: text("local_producao_id"),
    tratamento: text("tratamento"),
    entrouEstoque: numeric("entrou_estoque", { precision: 12, scale: 3 }),
    real: numeric("real", { precision: 12, scale: 3 }), // o que saiu da produção
    recebido: numeric("recebido", { precision: 12, scale: 3 }), // o que a loja conferiu
    sobra: numeric("sobra", { precision: 12, scale: 3 }),
    descarte: numeric("descarte", { precision: 12, scale: 3 }),
    entradaHorarioEm: timestamp("entrada_horario_em", { withTimezone: true })
  },
  (t) => [
    primaryKey({ name: "producao_pedido_itens_pk", columns: [t.empresaId, t.pedidoId, t.produtoId] }),
    foreignKey({ columns: [t.empresaId, t.pedidoId], foreignColumns: [producaoPedidos.empresaId, producaoPedidos.id], name: "producao_pedido_itens_pedido_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "producao_pedido_itens_produto_fk" }),
    index("producao_pedido_itens_produto_idx").on(t.empresaId, t.produtoId),
    check("producao_pedido_itens_qtd_check", sql`(${t.quantidade} is null or ${t.quantidade} >= 0) and (${t.doEstoque} is null or ${t.doEstoque} >= 0) and (${t.produzir} is null or ${t.produzir} >= 0)`),
    check("producao_pedido_itens_saida_check", sql`(${t.entrouEstoque} is null or ${t.entrouEstoque} >= 0) and (${t.real} is null or ${t.real} >= 0) and (${t.recebido} is null or ${t.recebido} >= 0) and (${t.sobra} is null or ${t.sobra} >= 0) and (${t.descarte} is null or ${t.descarte} >= 0)`),
    check("producao_pedido_itens_conferencia_check", sql`${t.conferencia} is null or ${t.conferencia} in ('nenhuma', '1', '2')`),
    check("producao_pedido_itens_tratamento_check", sql`${t.tratamento} is null or ${t.tratamento} in ('', 'transferencia', 'compra_venda', 'a_definir')`)
  ]
);

/** A ordem de produção: um produto, a ficha padrão do dia e a cópia das etapas (em producao_ordem_etapas). */
export const producaoOrdens = pgTable(
  "producao_ordens",
  {
    empresaId: uuid("empresa_id").notNull(),
    id: text("id").notNull(),
    numero: integer("numero").notNull(),
    pedidoId: text("pedido_id"), // vazio na reposição
    origem: text("origem").notNull(),
    aprovadoPor: text("aprovado_por"), // 'automatico' ou quem deu o aval (reposição)
    produtoId: text("produto_id").notNull(),
    fichaId: text("ficha_id"),
    quantidade: numeric("quantidade", { precision: 12, scale: 3 }).notNull(),
    dataEntrega: text("data_entrega").notNull(),
    janelaDe: text("janela_de").notNull(),
    janelaAte: text("janela_ate").notNull(),
    status: text("status").notNull().default("ativa"), // a situação (aguardando, em produção, pronta) vem das etapas
    localProducaoId: text("local_producao_id"),
    unidadeId: text("unidade_id"),
    tratamento: text("tratamento"),
    estoqueLancado: timestamp("estoque_lancado", { withTimezone: true }),
    pendenciasEstoque: jsonb("pendencias_estoque").$type<string[]>(),
    cascataPendente: jsonb("cascata_pendente").$type<unknown>(),
    entradaCascataEm: timestamp("entrada_cascata_em", { withTimezone: true }),
    entradaCascataRecusada: text("entrada_cascata_recusada"),
    versao: integer("versao").notNull().default(1),
    atualizadoPor: text("atualizado_por"),
    criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    primaryKey({ name: "producao_ordens_pk", columns: [t.empresaId, t.id] }),
    foreignKey({ columns: [t.empresaId], foreignColumns: [empresas.id], name: "producao_ordens_empresa_fk" }),
    foreignKey({ columns: [t.empresaId, t.pedidoId], foreignColumns: [producaoPedidos.empresaId, producaoPedidos.id], name: "producao_ordens_pedido_fk" }),
    foreignKey({ columns: [t.empresaId, t.produtoId], foreignColumns: [produtos.empresaId, produtos.id], name: "producao_ordens_produto_fk" }),
    // A ficha usada numa ordem não se exclui (antes a regra só existia no serviço: FICHA_EM_USO).
    foreignKey({ columns: [t.empresaId, t.fichaId], foreignColumns: [producaoFichasTecnicas.empresaId, producaoFichasTecnicas.id], name: "producao_ordens_ficha_fk" }),
    unique("producao_ordens_numero_uq").on(t.empresaId, t.numero),
    index("producao_ordens_pedido_idx").on(t.empresaId, t.pedidoId),
    index("producao_ordens_entrega_idx").on(t.empresaId, t.dataEntrega),
    index("producao_ordens_ficha_idx").on(t.empresaId, t.fichaId),
    check("producao_ordens_numero_check", sql`${t.numero} > 0`),
    check("producao_ordens_origem_check", sql`${t.origem} in ('pedido', 'massa_base', 'reposicao')`),
    check("producao_ordens_status_check", sql`${t.status} in ('ativa', 'cancelada')`),
    check("producao_ordens_quantidade_check", sql`${t.quantidade} > 0`),
    check("producao_ordens_data_check", sql`${t.dataEntrega} ~ '^\\d{4}-\\d{2}-\\d{2}$'`)
  ]
);

/** As etapas da ordem (cópia do plano da ficha no envio). Início, fim e quem fez: o relatório por profissional (entrega 7) lê daqui. */
export const producaoOrdemEtapas = pgTable(
  "producao_ordem_etapas",
  {
    empresaId: uuid("empresa_id").notNull(),
    ordemId: text("ordem_id").notNull(),
    numero: smallint("numero").notNull(),
    etapaId: text("etapa_id"),
    processo: text("processo"),
    parte: text("parte"),
    localId: text("local_id"),
    instrucao: text("instrucao"),
    kg: numeric("kg", { precision: 12, scale: 3 }),
    lotes: numeric("lotes", { precision: 10, scale: 2 }),
    tempo: numeric("tempo", { precision: 10, scale: 2 }), // minutos
    tempoEquipe: numeric("tempo_equipe", { precision: 10, scale: 2 }),
    ingredientes: jsonb("ingredientes").$type<unknown[]>().notNull().default([]),
    recursos: jsonb("recursos").$type<unknown[]>().notNull().default([]),
    inicio: timestamp("inicio", { withTimezone: true }),
    fim: timestamp("fim", { withTimezone: true }),
    responsavelId: text("responsavel_id")
  },
  (t) => [
    primaryKey({ name: "producao_ordem_etapas_pk", columns: [t.empresaId, t.ordemId, t.numero] }),
    foreignKey({ columns: [t.empresaId, t.ordemId], foreignColumns: [producaoOrdens.empresaId, producaoOrdens.id], name: "producao_ordem_etapas_ordem_fk" }).onDelete("cascade"),
    check("producao_ordem_etapas_numero_check", sql`${t.numero} > 0`),
    check("producao_ordem_etapas_tempos_check", sql`(${t.tempo} is null or ${t.tempo} >= 0) and (${t.tempoEquipe} is null or ${t.tempoEquipe} >= 0)`),
    check("producao_ordem_etapas_fim_check", sql`${t.fim} is null or ${t.inicio} is null or ${t.fim} >= ${t.inicio}`)
  ]
);
