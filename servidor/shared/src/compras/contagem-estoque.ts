import { z } from "zod";
import { ocorrencias, datasVencidas, regraRepeticaoSchema, resumoRegra, terminoSchema, type Ocorrencia, type RegraRepeticao } from "../producao/agenda-producao.ts";
import { topoDoRanking } from "../produto/regras.ts";
import type { Resultado } from "./catalogo-preco-base.ts";

// MER - Contagem de Estoque e MER - Grupo Mercadorias (o estoque por produto e o extrato), migração para React, entrega 13 (21/12/2026).
// As regras de dist/compras/servico.js (Conferências de estoque), telas-conferencia.js e telas-recebimento.js (Estoques de produtos),
// as mesmas, agora no servidor. Os dados continuam no documento do Compras (cicluz-compras-v1 › conferenciaAgendas, conferencias,
// produtos[].saldo e movimentos), no formato de sempre: o recebimento do site antigo, a Produção e o Abastecimento mexem no mesmo
// estoque (P-102). Conferência com controle (decisão do Zé, 04/11/2026):
// A) contagem cega: quem conta não vê o saldo do sistema (agora o servidor nem manda o saldo enquanto se conta);
// B) o que continuar diferente depois da recontagem exige motivo;
// C) o que não bater na 1ª contagem volta para recontagem cega antes de concluir;
// D) cada número digitado fica no histórico do item (quando e quem);
// E) concluída, outra pessoa aprova; só então o estoque é ajustado (movimento no extrato). Recusada, o estoque não muda.
// Situações: agendada → recontagem → concluida → aprovada | recusada.

type Doc = Record<string, unknown>;
const texto = (v: unknown) => (v == null ? "" : String(v));
const lista = (doc: Doc | null | undefined, chave: string): Doc[] =>
  Array.isArray(doc?.[chave]) ? (doc![chave] as unknown[]).filter((x): x is Doc => Boolean(x) && typeof x === "object") : [];
const num = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
/** Quantidades com 3 casas, como antes. */
export const q3 = (n: number) => Math.round(Number(n) * 1000) / 1000;
/** DD/MM/AA. */
export const dataLonga = (iso: string) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(2, 4) : "");

/* ---------- O produto como o estoque precisa ---------- */
export type ProdutoDoEstoque = {
  id: string;
  descricao: string;
  unidade: string;
  ativo: boolean;
  /** Liberado para compra (MER - Produtos): só esses entram na Agenda de Pedidos. */
  liberadoCompra: boolean;
  codigoInterno: string;
  codigoBarras: string;
  grupoId: string;
  subgrupoId: string;
  areaEstoque: string;
  setorEstoque: string;
  locaisVenda: string[];
  saldo: number;
  estoqueMin: number | null;
  estoqueMax: number | null;
  /** Custo de UMA unidade de estoque, em reais: o custo é o da embalagem de compra (o S1 divide pela Qt. embalagem). */
  custoUnitario: number;
  vendas3m: number;
  compras3m: number;
  lucro3m: number;
};
/** O estado da loja no documento do Compras (saldo e números dos 3 meses), pelo id. */
export function estadoDoDocumento(doc: Doc | null): Map<string, Doc> {
  return new Map(lista(doc, "produtos").filter((p) => texto(p["id"])).map((p) => [texto(p["id"]), p]));
}
/**
 * Junta o cadastro (da tabela, ou do próprio documento antes de o catálogo ir ao servidor) com o estado da loja. `cadastro` traz os campos
 * do produto no formato do site (os de `dados` já espalhados).
 */
export function produtoDoEstoque(cadastro: Doc, estado: Doc | undefined): ProdutoDoEstoque {
  const e = estado ?? {};
  const custo = num(cadastro["custo"]) ?? 0;
  const emb = num(cadastro["qtdEmbalagem"]) || 1;
  return {
    id: texto(cadastro["id"]),
    descricao: texto(cadastro["descricao"]) || "Produto sem nome",
    unidade: texto(cadastro["unidade"]),
    ativo: (cadastro["status"] ?? "ativo") === "ativo",
    liberadoCompra: Boolean(cadastro["liberadoCompra"]),
    codigoInterno: texto(cadastro["codigoInterno"]),
    codigoBarras: texto(cadastro["codigoBarras"]),
    grupoId: texto(cadastro["grupoId"]),
    subgrupoId: texto(cadastro["subgrupoId"]),
    areaEstoque: texto(cadastro["areaEstoque"]),
    setorEstoque: texto(cadastro["setorEstoque"]),
    locaisVenda: [cadastro["localVenda1"], cadastro["localVenda2"]].map(texto).filter(Boolean),
    saldo: num(e["saldo"]) ?? 0,
    estoqueMin: num(cadastro["estoqueMin"]),
    estoqueMax: num(cadastro["estoqueMax"]),
    custoUnitario: custo / emb,
    vendas3m: num(e["vendas3m"]) ?? 0,
    compras3m: num(e["compras3m"]) ?? 0,
    lucro3m: num(e["lucro3m"]) ?? 0
  };
}

/* ---------- Situação do estoque (dist/compras/dominio.js) ---------- */
export type SituacaoEstoque = "no_minimo" | "no_maximo" | "sem_faixa" | "regular";
export const SITUACOES_ESTOQUE: Record<SituacaoEstoque, readonly [string, "atencao" | "info" | "neutro" | "positivo"]> = {
  no_minimo: ["No mínimo", "atencao"],
  no_maximo: ["No máximo", "info"],
  sem_faixa: ["Sem faixa", "neutro"],
  regular: ["Regular", "positivo"]
};
export function situacaoEstoque(saldo: number, min: number | null, max: number | null): SituacaoEstoque {
  if (min == null && max == null) return "sem_faixa";
  if (min != null && saldo <= min) return "no_minimo";
  if (max != null && saldo >= max) return "no_maximo";
  return "regular";
}
/** Dá para completar até o máximo (o indicador da tela). */
export const daParaCompletar = (p: Pick<ProdutoDoEstoque, "saldo" | "estoqueMax">) => p.estoqueMax != null && p.saldo < p.estoqueMax;

/* ---------- O recorte da conferência ---------- */
export const RANKINGS = [
  ["vende", "Mais vendidos"],
  ["compra", "Mais comprados"],
  ["lucro", "Mais lucro"]
] as const;
export type Ranking = (typeof RANKINGS)[number][0];
export const filtroConferenciaSchema = z.object({
  grupoId: z.string().max(120).default(""),
  subgrupoId: z.string().max(120).default(""),
  area: z.string().max(200).default(""),
  setor: z.string().max(200).default(""),
  localVenda: z.string().max(200).default(""),
  ranking: z.array(z.enum(["vende", "compra", "lucro"])).max(3).default([])
});
export type FiltroConferencia = z.infer<typeof filtroConferenciaSchema>;

/** Nome de local igual, sem olhar maiúsculas, minúsculas e acentos (o setor do produto é gravado em maiúsculas; a árvore, não). */
const semAcento = (t: string) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLocaleUpperCase("pt-BR");
export const mesmoLocal = (a: string, b: string) => semAcento(a) === semAcento(b);

/** Bolinhas: o topo 20% de vendas, compras e lucro dos últimos 3 meses, entre os ativos. */
export function bolinhas(produtos: readonly ProdutoDoEstoque[]): Record<Ranking, Set<string>> {
  const ativos = produtos.filter((p) => p.ativo);
  return {
    vende: topoDoRanking(ativos.map((p) => ({ id: p.id, valor: p.vendas3m }))),
    compra: topoDoRanking(ativos.map((p) => ({ id: p.id, valor: p.compras3m }))),
    lucro: topoDoRanking(ativos.map((p) => ({ id: p.id, valor: p.lucro3m })))
  };
}
export function produtosDoRecorte(produtos: readonly ProdutoDoEstoque[], f: Partial<FiltroConferencia>): ProdutoDoEstoque[] {
  const b = bolinhas(produtos);
  const rank = f.ranking ?? [];
  return produtos.filter(
    (p) =>
      p.ativo &&
      (!f.grupoId || p.grupoId === f.grupoId) &&
      (!f.subgrupoId || p.subgrupoId === f.subgrupoId) &&
      (!f.area || mesmoLocal(p.areaEstoque, f.area)) &&
      (!f.setor || mesmoLocal(p.setorEstoque, f.setor)) &&
      (!f.localVenda || p.locaisVenda.some((l) => mesmoLocal(l, f.localVenda!))) &&
      (!rank.length || rank.some((k) => b[k].has(p.id)))
  );
}
/** "Grupo › Subgrupo · Área · Mais vendidos" ou "Estoque todo". */
export function textoDoRecorte(f: Partial<FiltroConferencia> | null | undefined, nomeGrupo: (grupoId: string, subgrupoId: string) => string): string {
  if (!f) return "Estoque todo";
  const partes = [
    f.grupoId ? nomeGrupo(f.grupoId, f.subgrupoId ?? "") : "",
    f.area ?? "",
    f.setor ?? "",
    f.localVenda ?? "",
    (f.ranking ?? []).map((k) => RANKINGS.find((r) => r[0] === k)?.[1] ?? k).join(", ")
  ].filter(Boolean);
  return partes.join(" · ") || "Estoque todo";
}

/* ---------- Agendamento (no documento: conferenciaAgendas) ---------- */
const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data e a hora da primeira conferência.");
const horaHM = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Informe a data e a hora da primeira conferência.");
export const agendaConferenciaEntradaSchema = z.object({
  filtro: filtroConferenciaSchema,
  responsavelId: z.string().max(120),
  inicio: dataISO,
  hora: horaHM,
  regra: regraRepeticaoSchema,
  termino: terminoSchema,
  orientacao: z.string().max(1000).default("")
});
export type AgendaConferenciaEntrada = z.infer<typeof agendaConferenciaEntradaSchema>;
export type AgendaConferencia = AgendaConferenciaEntrada & { id: string; status: "ativa" | "encerrada"; excecoes: Record<string, unknown>; criadaEm: string };
export const gerarConferenciaSchema = z.object({ previsto: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export function agendasDoDocumento(doc: Doc | null): AgendaConferencia[] {
  return lista(doc, "conferenciaAgendas")
    .filter((a) => texto(a["id"]))
    .map((a) => {
      const f = (a["filtro"] ?? {}) as Doc;
      return {
        id: texto(a["id"]),
        status: a["status"] === "encerrada" ? "encerrada" : "ativa",
        filtro: {
          grupoId: texto(f["grupoId"]),
          subgrupoId: texto(f["subgrupoId"]),
          area: texto(f["area"]),
          setor: texto(f["setor"]),
          localVenda: texto(f["localVenda"]),
          ranking: (Array.isArray(f["ranking"]) ? (f["ranking"] as unknown[]) : []).filter((k): k is Ranking => k === "vende" || k === "compra" || k === "lucro")
        },
        responsavelId: texto(a["responsavelId"]),
        inicio: texto(a["inicio"]),
        hora: texto(a["hora"]) || "07:00",
        regra: (a["regra"] ?? { tipo: "nunca" }) as RegraRepeticao,
        termino: (a["termino"] ?? { tipo: "nunca" }) as AgendaConferencia["termino"],
        orientacao: texto(a["orientacao"]),
        excecoes: (a["excecoes"] && typeof a["excecoes"] === "object" ? a["excecoes"] : {}) as Record<string, unknown>,
        criadaEm: texto(a["criadaEm"])
      };
    });
}

type Ajuda = { agoraIso: string; hoje: string; novoId: (prefixo: string) => string };
const erro = <T>(mensagem: string, campo?: string): Resultado<T> => (campo ? { ok: false, erro: mensagem, campo } : { ok: false, erro: mensagem });

/** Cria (sem id) ou edita o agendamento. As mesmas recusas da tela antiga. */
export function salvarAgendaNoDocumento(
  doc: Doc,
  e: AgendaConferenciaEntrada,
  existenteId: string | null,
  produtos: readonly ProdutoDoEstoque[],
  ajuda: Ajuda
): Resultado<{ id: string }> {
  if (!e.responsavelId) return erro("Escolha quem conta.", "responsavelId");
  if (!existenteId && e.inicio < ajuda.hoje) return erro("A primeira conferência não pode estar no passado.", "inicio");
  if (!produtosDoRecorte(produtos, e.filtro).length) return erro("Nenhum produto ativo neste recorte.", "filtro");
  const agendas = lista(doc, "conferenciaAgendas");
  const dados = { filtro: e.filtro, responsavelId: e.responsavelId, inicio: e.inicio, hora: e.hora, regra: e.regra, termino: e.termino, orientacao: e.orientacao };
  if (existenteId) {
    const i = agendas.findIndex((a) => texto(a["id"]) === existenteId);
    if (i < 0 || agendas[i]!["status"] === "encerrada") return erro("Este agendamento não existe mais.");
    const novas = [...agendas];
    novas[i] = { ...agendas[i], ...dados };
    return { ok: true, doc: { ...doc, conferenciaAgendas: novas }, valor: { id: existenteId } };
  }
  const id = ajuda.novoId("ca");
  return { ok: true, doc: { ...doc, conferenciaAgendas: [...agendas, { id, status: "ativa", excecoes: {}, criadaEm: ajuda.agoraIso, ...dados }] }, valor: { id } };
}
export function encerrarAgendaNoDocumento(doc: Doc, id: string): Resultado<{ id: string }> {
  const agendas = lista(doc, "conferenciaAgendas");
  const i = agendas.findIndex((a) => texto(a["id"]) === id);
  if (i < 0 || agendas[i]!["status"] === "encerrada") return erro("Este agendamento não existe mais.");
  const novas = [...agendas];
  novas[i] = { ...agendas[i], status: "encerrada" };
  return { ok: true, doc: { ...doc, conferenciaAgendas: novas }, valor: { id } };
}

/* ---------- As conferências (no documento: conferencias) ---------- */
export type HistoricoDoItem = { valor: number; etapa: "contagem" | "recontagem"; em: string; por: string };
export type ItemConferencia = {
  produtoId: string;
  saldoSistema: number;
  contado: number | null;
  recontado?: number | null;
  recontar?: boolean;
  motivo?: string;
  historico?: HistoricoDoItem[];
};
export type SituacaoConferencia = "agendada" | "recontagem" | "concluida" | "aprovada" | "recusada";
export type Conferencia = {
  id: string;
  agendaId: string;
  previsto: string;
  data: string;
  hora: string;
  status: SituacaoConferencia;
  responsavelId: string;
  itens: ItemConferencia[];
  aprovadorId?: string;
  decididaEm?: string;
  motivoRecusa?: string;
  contagemConcluidaEm?: string;
  concluidaEm?: string;
  resultado?: { faltas: number; sobras: number; liquido: number };
};
const SITUACOES: SituacaoConferencia[] = ["agendada", "recontagem", "concluida", "aprovada", "recusada"];
export function conferenciasDoDocumento(doc: Doc | null): Conferencia[] {
  return lista(doc, "conferencias")
    .filter((c) => texto(c["id"]))
    .map((c) => ({
      ...(c as unknown as Conferencia),
      id: texto(c["id"]),
      agendaId: texto(c["agendaId"]),
      status: SITUACOES.includes(c["status"] as SituacaoConferencia) ? (c["status"] as SituacaoConferencia) : "agendada",
      responsavelId: texto(c["responsavelId"]),
      itens: (Array.isArray(c["itens"]) ? (c["itens"] as ItemConferencia[]) : []).filter((i) => i && texto(i.produtoId))
    }));
}

/**
 * O agendador: cria as conferências vencidas (data e hora da loja já chegaram) e, com `forcar`, a da data escolhida ("Gerar a contagem
 * agora"). Congela o saldo do sistema de cada produto do recorte no momento em que a contagem nasce. A mesma data não nasce duas vezes.
 */
export function processarNoDocumento(
  doc: Doc,
  produtos: readonly ProdutoDoEstoque[],
  agora: { data: string; hora: string },
  ajuda: Pick<Ajuda, "novoId">,
  forcar?: { agendaId: string; previsto: string }
): { doc: Doc; criadas: number } {
  const conferencias = lista(doc, "conferencias");
  const novas: Doc[] = [];
  for (const a of agendasDoDocumento(doc).filter((x) => x.status === "ativa")) {
    const feitas = new Set([...conferencias, ...novas].filter((c) => texto(c["agendaId"]) === a.id).map((c) => texto(c["previsto"])));
    const vencidas = datasVencidas(a, feitas, agora);
    if (forcar?.agendaId === a.id) vencidas.push(...ocorrencias(a, { limite: 400 }).filter((o) => o.previsto === forcar.previsto));
    for (const o of vencidas) {
      if (feitas.has(o.previsto)) continue;
      feitas.add(o.previsto);
      novas.push({
        id: ajuda.novoId("cf"),
        agendaId: a.id,
        previsto: o.previsto,
        data: o.data,
        hora: o.hora,
        status: "agendada",
        responsavelId: a.responsavelId,
        itens: produtosDoRecorte(produtos, a.filtro).map((p) => ({ produtoId: p.id, saldoSistema: p.saldo, contado: null }))
      });
    }
  }
  return { doc: novas.length ? { ...doc, conferencias: [...conferencias, ...novas] } : doc, criadas: novas.length };
}
/** As próximas datas do agendamento que ainda não viraram contagem e não passaram. */
export function proximasConferencias(agenda: AgendaConferencia, conferencias: readonly Conferencia[], agora: { data: string; hora: string }, limite = 6): Ocorrencia[] {
  const feitas = new Set(conferencias.filter((c) => c.agendaId === agenda.id).map((c) => c.previsto));
  return ocorrencias(agenda, { limite: limite + feitas.size + 2 })
    .filter((o) => !feitas.has(o.previsto) && o.data + o.hora > agora.data + agora.hora)
    .slice(0, limite);
}
export const resumoDaRepeticao = (a: AgendaConferencia) => resumoRegra(a.regra, a.inicio);

const valorFinal = (i: ItemConferencia) => (i.recontado != null ? i.recontado : i.contado);
const diverge = (contado: number | null | undefined, sistema: number) => contado != null && q3(contado) !== q3(sistema);

/** Diferença (contado − sistema) de cada item e o valor em centavos inteiros (falta negativa, sobra positiva). */
export function resumoConferencia(c: Pick<Conferencia, "itens">, custoUnitario: (produtoId: string) => number) {
  let faltas = 0;
  let sobras = 0;
  const itens = c.itens.map((i) => {
    const final = valorFinal(i) ?? null;
    const diferenca = final == null ? null : q3(final - i.saldoSistema);
    const centavos = diferenca ? Math.round(diferenca * custoUnitario(i.produtoId) * 100) : 0;
    if (centavos < 0) faltas += centavos;
    else sobras += centavos;
    return { ...i, final, diferenca, centavos };
  });
  return { itens, divergentes: itens.filter((i) => i.diferenca), faltasCentavos: faltas, sobrasCentavos: sobras, liquidoCentavos: faltas + sobras };
}

export const contagemEntradaSchema = z.object({
  valores: z.record(z.string(), z.number().finite().nullable()),
  motivos: z.record(z.string(), z.string().max(200)).default({}),
  concluir: z.boolean()
});
export type ContagemEntrada = z.infer<typeof contagemEntradaSchema>;
export type ResultadoContagem = { resultado: "salva" | "recontagem" | "concluida"; recontar: number };

/**
 * Grava a contagem (etapa "contagem") ou a recontagem (etapa "recontagem"). Vazio (null) não muda o que já estava. Concluir a contagem
 * manda para recontagem o que não bateu; concluir a recontagem fecha a conferência. `por` é quem conta (o responsável, como antes).
 */
export function salvarContagemNoDocumento(doc: Doc, id: string, e: ContagemEntrada, nomeProduto: (id: string) => string, ajuda: Pick<Ajuda, "agoraIso">): Resultado<ResultadoContagem> {
  const conferencias = lista(doc, "conferencias");
  const k = conferencias.findIndex((c) => texto(c["id"]) === id);
  const c = k < 0 ? null : conferenciasDoDocumento({ conferencias: [conferencias[k]] })[0]!;
  if (!c || (c.status !== "agendada" && c.status !== "recontagem")) return erro("Esta conferência já foi fechada.");
  const etapa = c.status === "agendada" ? "contagem" : "recontagem";
  const campo = etapa === "contagem" ? "contado" : "recontado";
  const abertos = c.itens.filter((i) => etapa === "contagem" || i.recontar);
  const novos = new Map<string, number>();
  for (const i of abertos) {
    const v = e.valores[i.produtoId];
    if (v == null) continue;
    if (!Number.isFinite(v) || v < 0) return erro("Quantidade inválida em " + nomeProduto(i.produtoId) + ".");
    novos.set(i.produtoId, q3(v));
  }
  const valorDe = (i: ItemConferencia) => (novos.has(i.produtoId) ? novos.get(i.produtoId)! : (i[campo] ?? null));
  if (e.concluir) {
    const faltam = abertos.filter((i) => valorDe(i) == null).length;
    if (faltam)
      return erro(etapa === "contagem" ? "Conte todos os produtos para concluir (faltam " + faltam + ")." : "Reconte todos os produtos da lista para concluir (faltam " + faltam + ").");
    if (etapa === "recontagem") {
      const semMotivo = abertos.filter((i) => diverge(valorDe(i), i.saldoSistema) && !String(e.motivos[i.produtoId] ?? i.motivo ?? "").trim());
      if (semMotivo.length) return erro("A recontagem continua diferente do sistema. Explique o motivo de: " + semMotivo.map((i) => nomeProduto(i.produtoId)).join(", ") + ".");
    }
  }
  const em = ajuda.agoraIso;
  const x: Conferencia = { ...c, itens: c.itens.map((i) => ({ ...i, ...(i.historico ? { historico: [...i.historico] } : {}) })) };
  for (const i of x.itens) {
    if (etapa === "recontagem" && !i.recontar) continue;
    const novo = novos.get(i.produtoId);
    if (novo != null && novo !== i[campo]) {
      i[campo] = novo;
      (i.historico ??= []).push({ valor: novo, etapa, em, por: x.responsavelId });
    }
    if (etapa === "recontagem" && e.motivos[i.produtoId] != null) i.motivo = String(e.motivos[i.produtoId]).trim().slice(0, 200);
  }
  let resultado: ResultadoContagem["resultado"] = "salva";
  if (e.concluir) {
    const divergentes = etapa === "contagem" ? x.itens.filter((i) => diverge(i.contado, i.saldoSistema)) : [];
    if (etapa === "contagem") x.contagemConcluidaEm = em;
    if (divergentes.length) {
      for (const i of divergentes) i.recontar = true;
      x.status = "recontagem";
      resultado = "recontagem";
    } else {
      for (const i of x.itens) if (!diverge(valorFinal(i), i.saldoSistema)) delete i.motivo;
      x.status = "concluida";
      x.concluidaEm = em;
      resultado = "concluida";
    }
  }
  const novas = [...conferencias];
  novas[k] = { ...conferencias[k], ...x };
  return { ok: true, doc: { ...doc, conferencias: novas }, valor: { resultado, recontar: resultado === "recontagem" ? x.itens.filter((i) => i.recontar).length : 0 } };
}

export const aprovarConferenciaSchema = z.object({ aprovadorId: z.string().max(120) });
export const recusarConferenciaSchema = z.object({ aprovadorId: z.string().max(120), motivo: z.string().max(300) });
function validarAprovador(c: Conferencia | null, aprovadorId: string): string | null {
  if (!c || c.status !== "concluida") return "Só a conferência concluída e ainda não aprovada pode ser decidida.";
  if (!aprovadorId) return "Escolha quem aprova.";
  if (aprovadorId === c.responsavelId) return "Quem contou não pode aprovar a própria conferência.";
  return null;
}
const conferenciaNo = (doc: Doc, id: string) => {
  const conferencias = lista(doc, "conferencias");
  const k = conferencias.findIndex((c) => texto(c["id"]) === id);
  return { conferencias, k, c: k < 0 ? null : conferenciasDoDocumento({ conferencias: [conferencias[k]] })[0]! };
};

/**
 * Aprova e ajusta o estoque pela diferença (contado − saldo congelado), com um movimento no extrato por produto. A diferença vale sobre o
 * saldo ATUAL: o que entrou ou saiu depois da contagem continua contado. `conferente` é o nome de quem contou (como o extrato mostra).
 */
export function aprovarNoDocumento(
  doc: Doc,
  id: string,
  aprovadorId: string,
  o: { custoUnitario: (produtoId: string) => number; conferente: string; agoraIso: string; novoId: (prefixo: string) => string; decididaPor: string }
): Resultado<{ ajustados: number }> {
  const { conferencias, k, c } = conferenciaNo(doc, id);
  const msg = validarAprovador(c, aprovadorId);
  if (msg || !c) return erro(msg ?? "Esta conferência não existe mais.", "aprovadorId");
  const resumo = resumoConferencia(c, o.custoUnitario);
  const produtos = lista(doc, "produtos").map((p) => ({ ...p }));
  const movimentos = [...lista(doc, "movimentos")];
  let ajustados = 0;
  for (const i of c.itens) {
    const final = valorFinal(i);
    if (final == null) continue;
    const dif = q3(final - i.saldoSistema);
    if (!dif) continue;
    let p = produtos.find((x) => texto(x["id"]) === i.produtoId);
    if (!p) {
      p = { id: i.produtoId, saldo: 0, vendas3m: 0, compras3m: 0, lucro3m: 0 };
      produtos.push(p);
    }
    const antes = Number(p["saldo"]) || 0;
    p["saldo"] = q3(antes + dif);
    movimentos.push({
      id: o.novoId("mov"),
      em: o.agoraIso,
      produtoId: i.produtoId,
      conferenciaId: c.id,
      tipo: "ajuste_conferencia",
      entrada: dif,
      saldoAnterior: antes,
      saldoPosterior: p["saldo"],
      conferente: o.conferente,
      aprovadorId,
      motivo: i.motivo || ""
    });
    ajustados++;
  }
  const novas = [...conferencias];
  novas[k] = {
    ...conferencias[k],
    status: "aprovada",
    aprovadorId,
    decididaEm: o.agoraIso,
    decididaPor: o.decididaPor,
    resultado: { faltas: resumo.faltasCentavos / 100, sobras: resumo.sobrasCentavos / 100, liquido: resumo.liquidoCentavos / 100 }
  };
  return { ok: true, doc: { ...doc, conferencias: novas, produtos, movimentos }, valor: { ajustados } };
}
/** Recusa a conferência concluída: o estoque não muda e o motivo fica registrado. */
export function recusarNoDocumento(doc: Doc, id: string, aprovadorId: string, motivo: string, o: { agoraIso: string; decididaPor: string }): Resultado<{ id: string }> {
  const { conferencias, k, c } = conferenciaNo(doc, id);
  const msg = validarAprovador(c, aprovadorId);
  if (msg) return erro(msg, "aprovadorId");
  const t = String(motivo || "").trim();
  if (!t) return erro("Explique por que a conferência foi recusada.", "motivo");
  const novas = [...conferencias];
  novas[k] = { ...conferencias[k], status: "recusada", aprovadorId, decididaEm: o.agoraIso, decididaPor: o.decididaPor, motivoRecusa: t.slice(0, 300) };
  return { ok: true, doc: { ...doc, conferencias: novas }, valor: { id } };
}

/* ---------- O que a tela recebe (a contagem continua cega) ---------- */
export type ItemParaContar = { produtoId: string; valor: number | null; motivo: string };
export type ItemConferido = {
  produtoId: string;
  saldoSistema: number;
  final: number | null;
  contado: number | null;
  recontado: number | null;
  diferenca: number | null;
  centavos: number;
  motivo: string;
  historico: HistoricoDoItem[];
};
export type ConferenciaNaTela = {
  id: string;
  agendaId: string;
  previsto: string;
  data: string;
  hora: string;
  status: SituacaoConferencia;
  responsavelId: string;
  recorte: Partial<FiltroConferencia> | null;
  orientacao: string;
  total: number;
  contados: number;
  /** Só enquanto se conta: os itens SEM o saldo do sistema (e, na recontagem, sem a 1ª contagem e só o que não bateu). */
  paraContar: ItemParaContar[] | null;
  /** Só depois de concluída: sistema x contado, a diferença em centavos e o histórico. */
  conferidos: ItemConferido[] | null;
  faltasCentavos: number | null;
  sobrasCentavos: number | null;
  liquidoCentavos: number | null;
  aprovadorId: string;
  decididaEm: string;
  motivoRecusa: string;
};
export function conferenciaParaTela(c: Conferencia, agenda: AgendaConferencia | undefined, custoUnitario: (produtoId: string) => number): ConferenciaNaTela {
  const contando = c.status === "agendada" || c.status === "recontagem";
  const recontagem = c.status === "recontagem";
  const base = {
    id: c.id,
    agendaId: c.agendaId,
    previsto: c.previsto,
    data: c.data,
    hora: c.hora,
    status: c.status,
    responsavelId: c.responsavelId,
    recorte: agenda?.filtro ?? null,
    orientacao: agenda?.orientacao ?? "",
    total: recontagem ? c.itens.filter((i) => i.recontar).length : c.itens.length,
    contados: recontagem ? c.itens.filter((i) => i.recontar && i.recontado != null).length : c.itens.filter((i) => i.contado != null).length,
    aprovadorId: c.aprovadorId ?? "",
    decididaEm: c.decididaEm ?? "",
    motivoRecusa: c.motivoRecusa ?? ""
  };
  if (contando)
    return {
      ...base,
      paraContar: c.itens
        .filter((i) => !recontagem || i.recontar)
        .map((i) => ({ produtoId: i.produtoId, valor: (recontagem ? i.recontado : i.contado) ?? null, motivo: recontagem ? (i.motivo ?? "") : "" })),
      conferidos: null,
      faltasCentavos: null,
      sobrasCentavos: null,
      liquidoCentavos: null
    };
  const r = resumoConferencia(c, custoUnitario);
  return {
    ...base,
    paraContar: null,
    conferidos: r.itens.map((i) => ({
      produtoId: i.produtoId,
      saldoSistema: i.saldoSistema,
      final: i.final,
      contado: i.contado ?? null,
      recontado: i.recontado ?? null,
      diferenca: i.diferenca,
      centavos: i.centavos,
      motivo: i.motivo ?? "",
      historico: i.historico ?? []
    })),
    faltasCentavos: r.faltasCentavos,
    sobrasCentavos: r.sobrasCentavos,
    liquidoCentavos: r.liquidoCentavos
  };
}
/** A aba da lista: a fazer (agendada e recontagem), para aprovar (concluída) e feitas (aprovada e recusada). */
export const ABAS_CONFERENCIA = {
  fazer: ["agendada", "recontagem"],
  aprovar: ["concluida"],
  feitas: ["aprovada", "recusada"]
} as const satisfies Record<string, readonly SituacaoConferencia[]>;

export type AgendaConferenciaNaTela = AgendaConferencia & { proximas: Ocorrencia[]; resumo: string };
export type ConferenciasResposta = {
  agendas: AgendaConferenciaNaTela[];
  conferencias: ConferenciaNaTela[];
  /** Os nomes dos produtos das conferências e quantos produtos ativos há (para o aviso do recorte). */
  produtos: { id: string; descricao: string; unidade: string }[];
  locaisDeVenda: string[];
  podeEditar: boolean;
};

/* ---------- O extrato do estoque ---------- */
export type MovimentoDoExtrato = {
  id: string;
  em: string;
  produtoId: string;
  tipo: string;
  origem: string;
  conferente: string;
  aprovadorId: string;
  entrada: number;
  saldoAnterior: number;
  saldoPosterior: number;
};
/** De onde veio o movimento, em texto (telas-recebimento.js › origem). `dataLonga` escreve a data da conferência. */
export function origemDoMovimento(m: Doc, conferencias: readonly Doc[], pedidos: readonly Doc[], dataLonga: (iso: string) => string): string {
  const tipo = texto(m["tipo"]);
  if (tipo === "consumo_producao") return "consumo da produção (ordem nº " + texto(m["ordemNumero"]) + ")";
  if (tipo === "entrada_producao") return "produção pronta (ordem nº " + texto(m["ordemNumero"]) + ")";
  if (tipo === "sobra_retorno") return "sobra que voltou da loja (pedido de produção nº " + texto(m["producaoPedidoNumero"]) + ")";
  if (tipo === "saida_abastecimento") return "abastecimento da loja (pedido de produção nº " + texto(m["producaoPedidoNumero"]) + ")";
  if (tipo === "ajuste_conferencia") {
    const c = conferencias.find((x) => texto(x["id"]) === texto(m["conferenciaId"]));
    return "ajuste da conferência" + (c && texto(c["data"]) ? " de " + dataLonga(texto(c["data"])) : "") + (texto(m["motivo"]) ? " (" + texto(m["motivo"]) + ")" : "");
  }
  return "pedido nº " + (texto(pedidos.find((p) => texto(p["id"]) === texto(m["pedidoId"]))?.["numero"]) || "—");
}
export const extratoFiltroSchema = z.object({
  produtoId: z.string().max(120).optional(),
  de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});
export type ExtratoFiltro = z.infer<typeof extratoFiltroSchema>;
/** Os movimentos do filtro, do mais novo para o mais velho. O dia do filtro é o do registro (`em`, como antes). */
export function extratoDoDocumento(doc: Doc | null, f: ExtratoFiltro, dataLonga: (iso: string) => string): MovimentoDoExtrato[] {
  const conferencias = lista(doc, "conferencias");
  const pedidos = lista(doc, "pedidos");
  return lista(doc, "movimentos")
    .filter((m) => {
      const dia = texto(m["em"]).slice(0, 10);
      return (!f.produtoId || texto(m["produtoId"]) === f.produtoId) && (!f.de || dia >= f.de) && (!f.ate || dia <= f.ate);
    })
    .sort((a, b) => texto(b["em"]).localeCompare(texto(a["em"])))
    .map((m) => ({
      id: texto(m["id"]),
      em: texto(m["em"]),
      produtoId: texto(m["produtoId"]),
      tipo: texto(m["tipo"]),
      origem: origemDoMovimento(m, conferencias, pedidos, dataLonga),
      conferente: texto(m["conferente"]),
      aprovadorId: texto(m["aprovadorId"]),
      entrada: Number(m["entrada"]) || 0,
      saldoAnterior: Number(m["saldoAnterior"]) || 0,
      saldoPosterior: Number(m["saldoPosterior"]) || 0
    }));
}
export type ProdutoNoEstoque = Omit<ProdutoDoEstoque, "custoUnitario" | "vendas3m" | "compras3m" | "lucro3m"> & { situacao: SituacaoEstoque };
export type EstoqueResposta = { produtos: ProdutoNoEstoque[] };
