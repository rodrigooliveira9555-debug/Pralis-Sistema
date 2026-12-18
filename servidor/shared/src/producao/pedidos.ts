import { z } from "zod";
import type { ChavePermissao } from "../acessos.ts";

// P-97, entrega 6, parte 1 (Zé, 15/12/2026; 0087): agendas, ocorrências, pedidos e ordens da Produção em tabelas. O formato é o MESMO que o
// site antigo guarda (dist/producao/servico.js): a porta do site (dist/producao/pedidos-api.js) manda e recebe os registros como estão, e
// o servidor confere o formato, dá o número e grava. As regras do pedido (janela, motor, estoque) continuam no site nesta parte.

export const PERMISSAO_VER_PEDIDOS_PRODUCAO: ChavePermissao[] = ["producao_visualizar", "producao_lancar"];
export const PERMISSAO_LANCAR_PEDIDOS_PRODUCAO: ChavePermissao[] = ["producao_lancar"];

const id = z.string().trim().min(1).max(80);
const idOpcional = z.string().trim().max(80).nullish();
const textoOpcional = (max: number) => z.string().max(max).nullish();
const horaHM = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Hora no formato HH:MM");
const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD");
const instante = z.string().max(40).nullish(); // ISO do aparelho
const qtd = z.number().finite().min(0).max(1_000_000_000);
const qtdOpcional = qtd.nullish();
const lista = z.array(z.unknown()).max(500);

export const STATUS_AGENDA_PRODUCAO = ["ativa", "encerrada"] as const;
export const STATUS_PEDIDO_PRODUCAO = ["rascunho", "enviado", "pronto", "conferencia_loja", "abastecido", "cancelado"] as const;
export const ORIGENS_PEDIDO_PRODUCAO = ["agendamento", "extra", "estoque_horario"] as const;
export const ORIGENS_ORDEM_PRODUCAO = ["pedido", "massa_base", "reposicao"] as const;
export const TRATAMENTOS_PEDIDO = ["", "transferencia", "compra_venda", "a_definir"] as const;

export const agendaProducaoSchema = z.object({
  id,
  status: z.enum(STATUS_AGENDA_PRODUCAO).default("ativa"),
  produtoIds: z.array(id).max(500),
  quantidades: z.record(z.string(), qtd.nullable()).nullish(),
  inicio: dataISO,
  hora: horaHM,
  regra: z.record(z.string(), z.unknown()),
  termino: z.record(z.string(), z.unknown()).nullish(),
  excecoes: z.record(z.string(), z.unknown()).nullish(),
  janelaDe: horaHM,
  janelaAte: horaHM,
  entrega: z.enum(["seguinte", "mesmo"]).default("seguinte"),
  responsavelId: idOpcional,
  unidadeId: idOpcional,
  serieAnteriorId: idOpcional,
  criadaEm: instante
});
export type AgendaProducao = z.infer<typeof agendaProducaoSchema>;

export const ocorrenciaAgendaSchema = z.object({
  id,
  agendaId: id,
  previsto: z.string().min(1).max(40),
  data: dataISO,
  hora: horaHM,
  pedidoId: idOpcional,
  criadaEm: instante
});
export type OcorrenciaAgenda = z.infer<typeof ocorrenciaAgendaSchema>;

export const itemPedidoProducaoSchema = z.object({
  produtoId: id,
  quantidade: qtdOpcional,
  doEstoque: qtdOpcional,
  produzir: qtdOpcional,
  comEstoque: z.boolean().nullish(),
  conferencia: z.enum(["nenhuma", "1", "2"]).nullish(),
  localProducaoId: idOpcional,
  tratamento: z.enum(TRATAMENTOS_PEDIDO).nullish(),
  entrouEstoque: qtdOpcional,
  real: qtdOpcional,
  recebido: qtdOpcional,
  sobra: qtdOpcional,
  descarte: qtdOpcional,
  entradaHorarioEm: instante
});
export type ItemPedidoProducao = z.infer<typeof itemPedidoProducaoSchema>;

export const pedidoProducaoSchema = z
  .object({
    id,
    numero: z.number().int().positive().max(99_999_999),
    origem: z.enum(ORIGENS_PEDIDO_PRODUCAO),
    agendaId: idOpcional,
    estoqueHorarioId: idOpcional,
    estoqueHorarioNome: textoOpcional(120),
    horarioLimite: z.union([horaHM, z.literal("")]).nullish(),
    status: z.enum(STATUS_PEDIDO_PRODUCAO),
    dataEntrega: dataISO,
    janelaDe: horaHM,
    janelaAte: horaHM,
    responsavelId: idOpcional,
    unidadeId: idOpcional,
    observacao: textoOpcional(1000),
    itens: z.array(itemPedidoProducaoSchema).max(500),
    motor: lista.nullish(),
    eventos: lista.nullish(),
    conferenteId: idOpcional,
    conferirSo: z.enum(["todos", "curva"]).nullish(),
    conferenteLojaId: idOpcional,
    ciente: z.record(z.string(), z.unknown()).nullish(),
    criadoEm: instante,
    enviadoEm: instante,
    abastecidoEm: instante,
    fechadoEm: instante
  })
  .refine((p) => new Set(p.itens.map((i) => i.produtoId)).size === p.itens.length, { message: "O mesmo produto aparece duas vezes no pedido.", path: ["itens"] });
export type PedidoProducao = z.infer<typeof pedidoProducaoSchema>;

export const etapaOrdemSchema = z.object({
  etapaId: idOpcional,
  numero: z.number().int().positive().max(999),
  processo: textoOpcional(200),
  parte: textoOpcional(200),
  localId: idOpcional,
  instrucao: textoOpcional(1000),
  ingredientes: lista.nullish(),
  kg: qtdOpcional,
  lotes: qtdOpcional,
  tempo: qtdOpcional,
  tempoEquipe: qtdOpcional,
  recursos: lista.nullish(),
  inicio: instante,
  fim: instante,
  responsavelId: idOpcional
});
export type EtapaOrdem = z.infer<typeof etapaOrdemSchema>;

export const ordemProducaoSchema = z
  .object({
    id,
    numero: z.number().int().positive().max(99_999_999),
    pedidoId: idOpcional,
    origem: z.enum(ORIGENS_ORDEM_PRODUCAO),
    aprovadoPor: idOpcional,
    produtoId: id,
    fichaId: idOpcional,
    quantidade: z.number().finite().positive().max(1_000_000_000),
    dataEntrega: dataISO,
    janelaDe: horaHM,
    janelaAte: horaHM,
    status: z.enum(["ativa", "cancelada"]),
    localProducaoId: idOpcional,
    unidadeId: idOpcional,
    tratamento: z.enum(TRATAMENTOS_PEDIDO).nullish(),
    estoqueLancado: instante,
    pendenciasEstoque: z.array(z.string().max(500)).max(500).nullish(),
    cascataPendente: z.unknown().optional(),
    entradaCascataEm: instante,
    entradaCascataRecusada: textoOpcional(500),
    criadaEm: instante,
    etapas: z.array(etapaOrdemSchema).max(200)
  })
  .refine((o) => new Set(o.etapas.map((e) => e.numero)).size === o.etapas.length, { message: "Etapa repetida na ordem.", path: ["etapas"] });
export type OrdemProducao = z.infer<typeof ordemProducaoSchema>;

/** Um registro que muda: versao = a do servidor que a tela leu; vazia = registro novo. */
const comVersao = <T extends z.ZodTypeAny>(s: T) => z.object({ registro: s, versao: z.number().int().positive().nullable() });

/**
 * Um lote = o que UMA transação da tela mudou (ex.: enviar o pedido muda o pedido e cria as ordens). O servidor grava tudo ou nada: se
 * outra pessoa mudou um dos registros antes (versão velha), nada grava e a tela volta ao que está no servidor.
 */
export const lotePedidosProducaoSchema = z.object({
  agendas: z.array(comVersao(agendaProducaoSchema)).max(200).default([]),
  ocorrencias: z.array(ocorrenciaAgendaSchema).max(500).default([]),
  pedidos: z.array(comVersao(pedidoProducaoSchema)).max(200).default([]),
  ordens: z.array(comVersao(ordemProducaoSchema)).max(500).default([])
});
export type LotePedidosProducao = z.infer<typeof lotePedidosProducaoSchema>;

export type ComVersao<T> = T & { versao: number };
export type PedidosProducaoResposta = {
  agendas: ComVersao<AgendaProducao>[];
  ocorrencias: OcorrenciaAgenda[];
  pedidos: ComVersao<PedidoProducao>[];
  ordens: ComVersao<OrdemProducao>[];
  podeLancar: boolean;
};
/** O que o servidor devolve do lote: a versão nova de cada registro e o número (que pode ter mudado se outro aparelho usou o mesmo). */
export type LotePedidosResposta = {
  agendas: { id: string; versao: number }[];
  pedidos: { id: string; versao: number; numero: number }[];
  ordens: { id: string; versao: number; numero: number }[];
};

/* ---------- P-97, entrega 6, parte 4: o que as telas mandam para enviar, pedir extra, aprovar reposição e ver a prévia do motor ---------- */
const itensDaTela = z.array(z.object({ produtoId: id, quantidade: z.number().finite().min(0).max(1_000_000).nullable() })).max(500);
export const enviarPedidoSchema = z.object({ itens: itensDaTela, responsavelId: z.string().trim().max(80).default(""), unidadeId: z.string().trim().max(80).optional() });
export const pedidoExtraSchema = z.object({
  dataEntrega: dataISO,
  janelaDe: horaHM,
  janelaAte: horaHM,
  itens: itensDaTela,
  responsavelId: z.string().trim().min(1, "Escolha quem está pedindo.").max(80),
  observacao: z.string().trim().max(1000).default(""),
  unidadeId: z.string().trim().max(80).default("")
});
export const aprovarReposicaoSchema = z.object({
  produtoId: id,
  quantidade: z.number().finite().positive().max(1_000_000),
  dataEntrega: dataISO,
  janelaDe: horaHM,
  janelaAte: horaHM,
  responsavelId: z.string().trim().min(1, "Escolha quem aprovou.").max(80)
});
export const previaMotorSchema = z.object({ itens: itensDaTela, unidadeId: z.string().trim().max(80).default(""), pedidoId: z.string().trim().max(80).optional() });

/* ---------- P-97, entrega 6, parte 5: o Abastecimento (tela React), calculado no servidor ---------- */
/** Quantidade por produto, como a tela manda (vazio = não informado). */
const valoresPorProduto = z.record(id, qtd.nullable()).refine((r) => Object.keys(r).length <= 500, "Produtos demais.");
export const abastecerSchema = z.object({ reais: valoresPorProduto, conferenteId: z.string().trim().max(80).default(""), conferirSo: z.enum(["todos", "curva"]).default("todos") });
export const conferirLojaSchema = z.object({ recebidos: valoresPorProduto, conferenteId: z.string().trim().max(80).default("") });
export const fecharPedidoSchema = z.object({
  valores: z.record(id, z.object({ sobra: qtd.nullable().default(null), descarte: qtd.nullable().default(null) })).refine((r) => Object.keys(r).length <= 500, "Produtos demais.")
});

/* ---------- P-97, entrega 8: a execução da ordem no Mapa (iniciar, concluir e desfazer a etapa), no servidor ---------- */
export const marcarEtapaSchema = z.object({ acao: z.enum(["iniciar", "concluir", "desfazer"]), responsavelId: z.string().trim().max(80).optional() });
