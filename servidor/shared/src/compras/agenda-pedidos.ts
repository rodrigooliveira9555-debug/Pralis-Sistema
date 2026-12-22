import { z } from "zod";
import { datasVencidas, ocorrencias, regraRepeticaoSchema, resumoRegra, somarDias, terminoSchema, type Ocorrencia, type RegraRepeticao, type Termino } from "../producao/agenda-producao.ts";
import type { Resultado } from "./catalogo-preco-base.ts";
import { bolinhas, mesmoLocal, type ProdutoDoEstoque, type Ranking } from "./contagem-estoque.ts";

// MER - Agenda de Pedidos (Saídas · Mercadorias › Lançamentos), migração para React, entrega 14 (21/12/2026). As regras de
// dist/compras/servico.js (Agendamento de pedidos) e telas-pedido.js, as mesmas, agora no servidor. Os dados continuam no documento do
// Compras (cicluz-compras-v1 › agendas, ocorrencias e solicitacoes), no formato de sempre: a tela antiga de MER - Pedido de Compra lê e
// envia o pedido a partir deles (P-103). A agenda não tem quantidade: o responsável informa no dia do pedido.
// O agendador (no S1 rodava a cada 60 s no servidor; no site, ao abrir MER - Pedido de Compra): quando a data e a hora da loja chegam,
// cria a ocorrência "aguardando conferência" e uma solicitação sem quantidade, e avisa o responsável (tarefa na Agenda, P-46). Nunca
// envia cotação nem mexe em estoque.

type Doc = Record<string, unknown>;
const texto = (v: unknown) => (v == null ? "" : String(v));
const lista = (doc: Doc | null | undefined, chave: string): Doc[] =>
  Array.isArray(doc?.[chave]) ? (doc![chave] as unknown[]).filter((x): x is Doc => Boolean(x) && typeof x === "object") : [];
const num = (v: unknown, padrao: number) => (v == null || v === "" || !Number.isFinite(Number(v)) ? padrao : Number(v));

/* ---------- O que a tela manda ---------- */
const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data e a hora do primeiro pedido.");
const horaHM = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Informe a data e a hora do primeiro pedido.");
const horaOuVazio = z.union([z.literal(""), z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Hora do recebimento no formato HH:MM.")]);
/** Os prazos de resposta da cotação e as variações de quantidade da tela (os chips). */
export const PRAZOS_RESPOSTA = [
  [4, "4h"],
  [12, "12h"],
  [24, "1 dia"],
  [48, "2 dias"]
] as const;
export const MARGENS = [10, 20, 30, 40] as const;
export const agendaPedidoEntradaSchema = z.object({
  grupoId: z.string().max(120).default(""),
  subgrupoId: z.string().max(120).default(""),
  produtoIds: z.array(z.string().trim().min(1).max(120)).max(500, "No máximo 500 produtos por agendamento.").default([]),
  inicio: dataISO,
  hora: horaHM,
  regra: regraRepeticaoSchema,
  termino: terminoSchema,
  responsavelId: z.string().max(120).default(""),
  prazoHoras: z.number().int().default(24),
  recebimentoInicio: horaOuVazio.default(""),
  recebimentoFim: horaOuVazio.default(""),
  margemPct: z.number().int().min(0).max(100).default(10)
});
export type AgendaPedidoEntrada = z.infer<typeof agendaPedidoEntradaSchema>;
/** Editar: as mudanças valem a partir de uma data (a série antiga termina na véspera e uma nova continua dela, como no S1). */
export const agendaPedidoEdicaoSchema = agendaPedidoEntradaSchema.extend({ aPartirDe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });
export type AgendaPedidoEdicao = z.infer<typeof agendaPedidoEdicaoSchema>;
const previsto = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const dataDaAgendaSchema = z.object({ previsto });
export const moverDataSchema = z.object({
  previsto,
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a nova data e a nova hora."),
  hora: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Informe a nova data e a nova hora.")
});

/* ---------- No documento ---------- */
export type AgendaPedido = Omit<AgendaPedidoEntrada, "termino"> & {
  id: string;
  status: "ativa" | "encerrada";
  termino: Termino;
  excecoes: Record<string, unknown>;
  criadaEm: string;
  serieAnteriorId?: string;
};
export type SituacaoOcorrencia = "aguardando_conferencia" | "enviada" | "cancelada";
export type OcorrenciaPedido = { id: string; agendaId: string; previsto: string; data: string; hora: string; situacao: SituacaoOcorrencia; solicitacaoId: string };

export function agendasDoDocumento(doc: Doc | null): AgendaPedido[] {
  return lista(doc, "agendas")
    .filter((a) => texto(a["id"]))
    .map((a) => ({
      id: texto(a["id"]),
      status: a["status"] === "encerrada" ? "encerrada" : "ativa",
      grupoId: texto(a["grupoId"]),
      subgrupoId: texto(a["subgrupoId"]),
      produtoIds: (Array.isArray(a["produtoIds"]) ? (a["produtoIds"] as unknown[]) : []).map(texto).filter(Boolean),
      inicio: texto(a["inicio"]),
      hora: texto(a["hora"]) || "08:00",
      regra: (a["regra"] ?? { tipo: "nunca" }) as RegraRepeticao,
      termino: (a["termino"] ?? { tipo: "nunca" }) as Termino,
      responsavelId: texto(a["responsavelId"]),
      prazoHoras: num(a["prazoHoras"], 24),
      recebimentoInicio: texto(a["recebimentoInicio"]),
      recebimentoFim: texto(a["recebimentoFim"]),
      margemPct: num(a["margemPct"], 10),
      excecoes: (a["excecoes"] && typeof a["excecoes"] === "object" ? a["excecoes"] : {}) as Record<string, unknown>,
      criadaEm: texto(a["criadaEm"]),
      ...(a["serieAnteriorId"] ? { serieAnteriorId: texto(a["serieAnteriorId"]) } : {})
    }));
}
export function ocorrenciasDoDocumento(doc: Doc | null): OcorrenciaPedido[] {
  return lista(doc, "ocorrencias")
    .filter((o) => texto(o["id"]) && texto(o["agendaId"]))
    .map((o) => ({
      id: texto(o["id"]),
      agendaId: texto(o["agendaId"]),
      // A cópia antiga pode trazer a hora junto ("2026-12-16T18:00"): só a data identifica a ocorrência.
      previsto: texto(o["previsto"]).slice(0, 10),
      data: texto(o["data"]),
      hora: texto(o["hora"]),
      situacao: o["situacao"] === "enviada" || o["situacao"] === "cancelada" ? (o["situacao"] as SituacaoOcorrencia) : "aguardando_conferencia",
      solicitacaoId: texto(o["solicitacaoId"])
    }));
}

/* ---------- Os produtos que a agenda pode ter ---------- */
/** Liberado para compra e ativo: só esses entram (como antes). */
export const podeAgendar = (p: Pick<ProdutoDoEstoque, "ativo" | "liberadoCompra">) => p.ativo && p.liberadoCompra;
export type FiltroDosProdutos = { grupoId: string; subgrupoId: string; area: string; setor: string; localVenda: string; busca: string };
const dobrar = (t: string) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
/** A lista da tela: o grupo do agendamento, os filtros (área, setor, local de venda, busca pelo nome ou código). */
export function produtosListados<T extends ProdutoDoEstoque>(produtos: readonly T[], f: Partial<FiltroDosProdutos>): T[] {
  const busca = dobrar(f.busca ?? "");
  return produtos.filter(
    (p) =>
      podeAgendar(p) &&
      (!f.grupoId || p.grupoId === f.grupoId) &&
      (!f.subgrupoId || p.subgrupoId === f.subgrupoId) &&
      (!f.area || mesmoLocal(p.areaEstoque, f.area)) &&
      (!f.setor || mesmoLocal(p.setorEstoque, f.setor)) &&
      (!f.localVenda || p.locaisVenda.some((l) => mesmoLocal(l, f.localVenda!))) &&
      dobrar(p.descricao + " " + p.codigoInterno + " " + p.codigoBarras).includes(busca)
  );
}
/** As bolinhas de cada produto (o topo 20% de vendas, compras e lucro dos últimos 3 meses). */
export function bolinhasDosProdutos(produtos: readonly ProdutoDoEstoque[]): Map<string, Ranking[]> {
  const b = bolinhas(produtos);
  return new Map(produtos.map((p) => [p.id, (["vende", "compra", "lucro"] as const).filter((k) => b[k].has(p.id))]));
}

/* ---------- Validar e salvar ---------- */
type Ajuda = { agoraIso: string; hoje: string; novoId: (prefixo: string) => string };
const erro = <T>(mensagem: string, campo?: string): Resultado<T> => (campo ? { ok: false, erro: mensagem, campo } : { ok: false, erro: mensagem });

/** Mensagem do primeiro problema do agendamento ('' = em ordem). As mesmas recusas da tela antiga, na mesma ordem. */
export function validarAgenda(a: AgendaPedidoEntrada, produto: (id: string) => Pick<ProdutoDoEstoque, "descricao" | "ativo" | "liberadoCompra"> | undefined): { erro: string; campo?: string } | null {
  if (!a.grupoId) return { erro: "Escolha o grupo.", campo: "grupoId" };
  if (!a.produtoIds.length) return { erro: "Marque ao menos um produto na lista.", campo: "produtoIds" };
  if (a.produtoIds.length > 500) return { erro: "No máximo 500 produtos por agendamento.", campo: "produtoIds" };
  if (!a.inicio || !a.hora) return { erro: "Informe a data e a hora do primeiro pedido.", campo: "inicio" };
  if (!a.responsavelId) return { erro: "Escolha o responsável por executar.", campo: "responsavelId" };
  if (!(a.prazoHoras >= 1 && a.prazoHoras <= 720)) return { erro: "O tempo de resposta deve ficar entre 1 e 720 horas.", campo: "prazoHoras" };
  if (Boolean(a.recebimentoInicio) !== Boolean(a.recebimentoFim)) return { erro: "Preencha os dois horários de recebimento ou nenhum.", campo: "recebimentoInicio" };
  if (a.recebimentoInicio && a.recebimentoFim <= a.recebimentoInicio) return { erro: "O fim do recebimento deve ser depois do início.", campo: "recebimentoFim" };
  if (a.termino.tipo === "data" && a.termino.data && a.termino.data < a.inicio) return { erro: "O término não pode ser antes do início.", campo: "termino" };
  if (new Set(a.produtoIds).size !== a.produtoIds.length) return { erro: "Um produto aparece duas vezes.", campo: "produtoIds" };
  for (const id of a.produtoIds) {
    const p = produto(id);
    if (!p || !podeAgendar(p)) return { erro: "Produto não liberado para compra: " + (p ? p.descricao : id), campo: "produtoIds" };
  }
  return null;
}

const dadosDaAgenda = (a: AgendaPedidoEntrada) => ({
  grupoId: a.grupoId,
  subgrupoId: a.subgrupoId,
  produtoIds: a.produtoIds,
  inicio: a.inicio,
  hora: a.hora,
  regra: a.regra,
  termino: a.termino,
  responsavelId: a.responsavelId,
  prazoHoras: a.prazoHoras,
  recebimentoInicio: a.recebimentoInicio,
  recebimentoFim: a.recebimentoFim,
  margemPct: a.margemPct
});

/**
 * Cria (sem id) ou edita o agendamento. Na edição, sem "a partir de" (ou até o início), muda a série inteira; com uma data depois do
 * início, a série antiga termina na véspera e uma nova continua dela (as datas que já viraram pedido ficam na antiga), como no S1.
 */
export function salvarAgendaNoDocumento(
  doc: Doc,
  e: AgendaPedidoEdicao,
  existenteId: string | null,
  produto: (id: string) => Pick<ProdutoDoEstoque, "descricao" | "ativo" | "liberadoCompra"> | undefined,
  ajuda: Ajuda
): Resultado<{ id: string }> {
  const agendas = lista(doc, "agendas");
  if (!existenteId) {
    const v = validarAgenda(e, produto);
    if (v) return erro(v.erro, v.campo);
    if (e.inicio < ajuda.hoje) return erro("A data do primeiro pedido não pode estar no passado.", "inicio");
    const id = ajuda.novoId("ag");
    return { ok: true, doc: { ...doc, agendas: [...agendas, { id, status: "ativa", excecoes: {}, criadaEm: ajuda.agoraIso, ...dadosDaAgenda(e) }] }, valor: { id } };
  }
  const i = agendas.findIndex((a) => texto(a["id"]) === existenteId);
  if (i < 0 || agendas[i]!["status"] === "encerrada") return erro("Este agendamento não existe mais.");
  const antiga = agendas[i]!;
  const corte = e.aPartirDe || ajuda.hoje;
  const novaSerie = corte > texto(antiga["inicio"]);
  const dados = dadosDaAgenda(novaSerie ? { ...e, inicio: corte } : e);
  const v = validarAgenda(dados, produto);
  if (v) return erro(v.erro, v.campo);
  const novas = [...agendas];
  if (!novaSerie) {
    novas[i] = { ...antiga, ...dados };
    return { ok: true, doc: { ...doc, agendas: novas }, valor: { id: existenteId } };
  }
  novas[i] = { ...antiga, termino: { tipo: "data", data: somarDias(corte, -1) } };
  const id = ajuda.novoId("ag");
  novas.push({ id, status: "ativa", excecoes: {}, criadaEm: ajuda.agoraIso, serieAnteriorId: existenteId, ...dados });
  return { ok: true, doc: { ...doc, agendas: novas }, valor: { id } };
}

function mudarAgenda(doc: Doc, id: string, mudar: (a: Doc) => Doc): Resultado<{ id: string }> {
  const agendas = lista(doc, "agendas");
  const i = agendas.findIndex((a) => texto(a["id"]) === id);
  if (i < 0 || agendas[i]!["status"] === "encerrada") return erro("Este agendamento não existe mais.");
  const novas = [...agendas];
  novas[i] = mudar(agendas[i]!);
  return { ok: true, doc: { ...doc, agendas: novas }, valor: { id } };
}
const excecoesDe = (a: Doc) => (a["excecoes"] && typeof a["excecoes"] === "object" ? (a["excecoes"] as Record<string, unknown>) : {});

/** "Excluir todas as futuras": a série para. Os pedidos já gerados continuam. */
export const encerrarAgendaNoDocumento = (doc: Doc, id: string) => mudarAgenda(doc, id, (a) => ({ ...a, status: "encerrada" }));
/** "Excluir só esta data". A data que já virou pedido não pode. */
export function cancelarDataNoDocumento(doc: Doc, id: string, previstoData: string): Resultado<{ id: string }> {
  if (ocorrenciasDoDocumento(doc).some((o) => o.agendaId === id && o.previsto === previstoData && o.situacao !== "cancelada"))
    return erro("Esta data já virou pedido e não pode ser cancelada.");
  return mudarAgenda(doc, id, (a) => ({ ...a, excecoes: { ...excecoesDe(a), [previstoData]: { cancelada: true } } }));
}
/** "Salvar só esta": a data muda de dia ou de hora; as demais continuam iguais. A que já virou pedido não pode. */
export function moverDataNoDocumento(doc: Doc, id: string, previstoData: string, data: string, hora: string): Resultado<{ id: string }> {
  if (!data || !hora) return erro("Informe a nova data e a nova hora.");
  if (ocorrenciasDoDocumento(doc).some((o) => o.agendaId === id && o.previsto === previstoData)) return erro("Esta data já virou pedido.");
  return mudarAgenda(doc, id, (a) => ({ ...a, excecoes: { ...excecoesDe(a), [previstoData]: { data, hora } } }));
}

/* ---------- O agendador ---------- */
export type PedidoAgendado = { ocorrenciaId: string; solicitacaoId: string; agendaId: string; grupoId: string; data: string; hora: string; responsavelId: string };
/**
 * Cria as ocorrências das datas que chegaram (data e hora da loja) e ainda não viraram pedido, cada uma com a sua solicitação
 * "rascunho" sem quantidade. Com `forcar`, também a data escolhida ("Gerar o pedido agora"). A mesma data não nasce duas vezes.
 */
export function processarNoDocumento(
  doc: Doc,
  agora: { data: string; hora: string },
  ajuda: Pick<Ajuda, "agoraIso" | "novoId">,
  forcar?: { agendaId: string; previsto: string }
): { doc: Doc; novos: PedidoAgendado[] } {
  const ocorrenciasAntes = ocorrenciasDoDocumento(doc);
  const novasOcorrencias: Doc[] = [];
  const novasSolicitacoes: Doc[] = [];
  const novos: PedidoAgendado[] = [];
  for (const a of agendasDoDocumento(doc).filter((x) => x.status === "ativa")) {
    const feitas = new Set(ocorrenciasAntes.filter((o) => o.agendaId === a.id).map((o) => o.previsto));
    const vencidas = datasVencidas(a, feitas, agora);
    if (forcar?.agendaId === a.id) vencidas.push(...ocorrencias(a, { limite: 400 }).filter((o) => o.previsto === forcar.previsto));
    for (const o of vencidas) {
      if (feitas.has(o.previsto)) continue;
      feitas.add(o.previsto);
      const solicitacaoId = ajuda.novoId("sol");
      const ocorrenciaId = ajuda.novoId("oc");
      novasSolicitacoes.push({ id: solicitacaoId, origem: "agendamento", agendaId: a.id, grupoId: a.grupoId, status: "rascunho", itens: [], criadaEm: ajuda.agoraIso, responsavelId: a.responsavelId });
      novasOcorrencias.push({ id: ocorrenciaId, agendaId: a.id, previsto: o.previsto, data: o.data, hora: o.hora, situacao: "aguardando_conferencia", solicitacaoId, criadaEm: ajuda.agoraIso });
      novos.push({ ocorrenciaId, solicitacaoId, agendaId: a.id, grupoId: a.grupoId, data: o.data, hora: o.hora, responsavelId: a.responsavelId });
    }
  }
  if (!novos.length) return { doc, novos };
  return {
    doc: { ...doc, ocorrencias: [...lista(doc, "ocorrencias"), ...novasOcorrencias], solicitacoes: [...lista(doc, "solicitacoes"), ...novasSolicitacoes] },
    novos
  };
}
/** As próximas datas do agendamento que ainda não viraram pedido e não passaram. */
export function proximasDatas(agenda: AgendaPedido, ocorrenciasFeitas: readonly OcorrenciaPedido[], agora: { data: string; hora: string }, limite = 6): Ocorrencia[] {
  const feitas = new Set(ocorrenciasFeitas.filter((o) => o.agendaId === agenda.id).map((o) => o.previsto));
  return ocorrencias(agenda, { limite: limite + feitas.size + 2, desde: agenda.inicio > agora.data ? agenda.inicio : agora.data })
    .filter((o) => !feitas.has(o.previsto) && o.data + o.hora > agora.data + agora.hora)
    .slice(0, limite);
}
export const resumoDaRepeticao = (a: Pick<AgendaPedido, "regra" | "inicio">) => resumoRegra(a.regra, a.inicio);

/** O nome do grupo (e do subgrupo) no cadastro de grupos de mercadorias (cicluz-financial-hierarchy-v1 › mercadorias). */
export function nomeDoGrupo(hierarquia: unknown, grupoId: string, subgrupoId = ""): string {
  const grupos = lista((hierarquia ?? null) as Doc | null, "mercadorias");
  const g = grupos.find((x) => texto(x["id"]) === grupoId);
  if (!g) return "";
  const s = lista(g, "children").find((x) => texto(x["id"]) === subgrupoId);
  return s ? texto(g["name"]) + " › " + texto(s["name"]) : texto(g["name"]);
}

/* ---------- A resposta para a tela ---------- */
export type AgendaPedidoNaTela = AgendaPedido & { proximas: Ocorrencia[]; resumo: string };
export type ProdutoDaAgenda = Pick<
  ProdutoDoEstoque,
  "id" | "descricao" | "codigoInterno" | "codigoBarras" | "unidade" | "grupoId" | "subgrupoId" | "areaEstoque" | "setorEstoque" | "locaisVenda" | "saldo" | "estoqueMin" | "estoqueMax"
> & { pode: boolean; bolinhas: Ranking[] };
export type AgendaPedidosResposta = {
  agendas: AgendaPedidoNaTela[];
  produtos: ProdutoDaAgenda[];
  locaisDeVenda: string[];
  podeEditar: boolean;
};
