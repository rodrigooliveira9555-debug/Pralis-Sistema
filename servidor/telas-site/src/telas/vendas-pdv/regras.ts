import type { AbaPdv, ErroApi, Filtro, Janela, Pdv, Totais, TotalDoPdv, Venda } from "./tipos.ts";

// Regras de tela de VND - API Vendas Geral TNP, sem React e sem DOM: os mesmos textos e contas da tela antiga (dist/vendas-pdv/dados.js,
// filtros.js e tela.js, removidos na migração de 12/12/2026). Dinheiro: os valores vêm da API (em reais) e só são formatados, com DUAS
// contas que a tela antiga já fazia e que continuam idênticas aqui: o ticket médio (total ÷ quantidade) e a soma das barras de "Por tipo
// de pagamento" (a base da parte de cada tipo).

const FUSO = "America/Sao_Paulo";

/* ---------- Datas e formatos ---------- */

export const hojeIso = (agora: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(agora);
export function somarDias(iso: string, dias: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
const moedaFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const moeda = (v: unknown) => moedaFmt.format(Number(v) || 0);
export const numero = (v: unknown) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
export const hora = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: FUSO,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(iso))
    : "—";
export const dataCurta = (iso: string | null | undefined) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : "—");
export const nomePagamento = (p: { formaPagamentoNome?: string | null; tipoPagamentoAutomacao?: string | null }) =>
  (p.formaPagamentoNome || "").trim() || (p.tipoPagamentoAutomacao || "").trim() || "Sem forma";
/** [rótulo, tom da etiqueta] de cada situação da venda; desconhecida: o próprio texto, em neutro. */
export const ROTULO_STATUS: Record<string, [string, string]> = {
  aprovado: ["Aprovada", "positivo"],
  aguardando_aprovacao: ["Aguardando", "atencao"],
  cancelado: ["Cancelada", "negativo"],
};
export const rotuloStatus = (status: string): [string, string] => ROTULO_STATUS[status] || [status, "neutro"];
/** "1 venda" / "N vendas". */
export const vendasTexto = (n: number) => numero(n) + (n === 1 ? " venda" : " vendas");

export const filtroVazio = (agora?: Date): Filtro => ({
  dataInicio: hojeIso(agora),
  dataFim: hojeIso(agora),
  horaInicio: "",
  horaFim: "",
  janelaInicio: "",
  janelaFim: "",
  pdvId: "",
  grupoId: "",
  formaPagamentoId: "",
  turnoId: "",
  status: "",
  produto: "",
});

export function mensagemErro(erro: ErroApi | null | undefined) {
  if (!erro) return "Algo deu errado.";
  if (erro.status === 0) return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  if (erro.status === 401) return "Sua sessão terminou. Entre de novo.";
  if (erro.status === 403) return "Você não tem acesso às vendas dos PDVs. Peça ao administrador.";
  if (erro.detalhes && erro.detalhes.length)
    return (
      erro.detalhes
        .map((d) => d.mensagem || d.message)
        .filter(Boolean)
        .join(" ") ||
      erro.message ||
      ""
    );
  return erro.message || "Algo deu errado.";
}

/* ---------- Consulta ---------- */

const CAMPOS_DA_CONSULTA = [
  "horaInicio",
  "horaFim",
  "janelaInicio",
  "janelaFim",
  "pdvId",
  "formaPagamentoId",
  "turnoId",
  "status",
  "produto",
] as const;

/** Parâmetros que vão à API. Com a janela do grupo de vendas, ela entra no lugar da janela do filtro; extra troca (ou tira, com null). */
export function parametros(f: Filtro, janela: Janela | null, extra: Record<string, string | number | null> = {}) {
  const p = new URLSearchParams({ dataInicio: f.dataInicio, dataFim: f.dataFim });
  CAMPOS_DA_CONSULTA.forEach((k) => {
    if (janela && (k === "janelaInicio" || k === "janelaFim")) return;
    if (f[k]) p.set(k, f[k]);
  });
  if (janela) {
    p.set("janelaInicio", janela.inicio);
    p.set("janelaFim", janela.fim);
  }
  Object.entries(extra).forEach(([k, v]) => {
    if (v === null) p.delete(k);
    else p.set(k, String(v));
  });
  return p;
}

/* ---------- PDVs e grupos de vendas ---------- */

/** Abas do topo: os PDVs de caixa (nome terminando em CXPDV-N), na ordem do número e com o nome real; sem esse padrão, todos os ativos. */
export function abasPdv(pdvs: Pdv[]): AbaPdv[] {
  const ativos = pdvs.filter((p) => p.ativo);
  const caixa = ativos
    .map((p) => ({ p, n: /CXPDV-?(\d+)$/i.exec(String(p.nome).trim()) }))
    .filter((x): x is { p: Pdv; n: RegExpExecArray } => Boolean(x.n));
  if (!caixa.length) return ativos.map((p) => ({ id: p.id, rotulo: p.nome, nome: p.nome }));
  return caixa
    .sort((a, b) => Number(a.n[1]) - Number(b.n[1]))
    .map(({ p }) => ({ id: p.id, rotulo: String(p.nome).trim(), nome: p.nome }));
}

/** Turno do posto pelo nome do subgrupo ("1M" → M, "3T" → T); '' quando o nome não é de um caixa PDV. */
export const letraDo = (nome: unknown) => {
  const m = /^[1-9]([MT])$/i.exec(String(nome || "").trim());
  return m ? m[1]!.toUpperCase() : "";
};
export const isoDe = (d: Date) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

/**
 * A janela diária para o período: do primeiro "abre" ao último "fecha" entre os dias (a API aceita UMA janela para todos os dias). faixaNoDia
 * devolve a faixa do caixa num dia (Date ao meio-dia local) ou null. Sem faixa em nenhum dia, null (a consulta vai sem janela).
 */
export function faixaDoPeriodo(
  dataInicio: string,
  dataFim: string,
  faixaNoDia: (d: Date) => { abre: string; fecha: string } | null,
) {
  const ini = new Date(dataInicio + "T12:00:00");
  const fim = new Date(dataFim + "T12:00:00");
  if (isNaN(ini.getTime()) || isNaN(fim.getTime()) || fim < ini) return null;
  let abre = "";
  let fecha = "";
  for (let d = ini, n = 0; d <= fim && n < 400; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12), n++) {
    const f = faixaNoDia(d);
    if (!f) continue;
    if (!abre || f.abre < abre) abre = f.abre;
    if (!fecha || f.fecha > fecha) fecha = f.fecha;
  }
  return abre && fecha ? { abre, fecha } : null;
}

/** A nota da janela aplicada, embaixo do resumo. */
export function notaDaJanela(j: Janela, umDia: boolean) {
  return (
    "Janela do caixa: " +
    j.inicio +
    " às " +
    j.fim +
    (j.daPrimeiraVenda
      ? " (o início é a primeira venda do PDV, às " + j.primeiraVenda + "; o fim é o horário do caixa)."
      : umDia
        ? " (horário do caixa: o PDV não tem venda neste turno para marcar o início)."
        : " (horário do caixa; em vários dias vale a janela mais larga e a primeira venda não entra).")
  );
}

/* ---------- Filtros ---------- */

export type Atalho = "hoje" | "ontem" | "7" | "mes";
export const ATALHOS: [Atalho, string][] = [
  ["hoje", "Hoje"],
  ["ontem", "Ontem"],
  ["7", "7 dias"],
  ["mes", "Este mês"],
];
export function faixasDosAtalhos(hoje: string): Record<Atalho, [string, string]> {
  const ontem = somarDias(hoje, -1);
  return {
    hoje: [hoje, hoje],
    ontem: [ontem, ontem],
    7: [somarDias(hoje, -6), hoje],
    mes: [hoje.slice(0, 8) + "01", hoje],
  };
}
/** O atalho que corresponde ao período (sem hora escolhida); '' se nenhum. */
export function atalhoDoPeriodo(f: Filtro, hoje: string): Atalho | "" {
  if (f.horaInicio || f.horaFim) return "";
  const faixas = faixasDosAtalhos(hoje);
  return ATALHOS.map(([k]) => k).find((k) => faixas[k][0] === f.dataInicio && faixas[k][1] === f.dataFim) || "";
}
export const horaValida = (t: string) => !t || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
/** O erro do período (início depois do fim) ou ''. */
export const erroDoPeriodo = (di: string, df: string, hi: string, hf: string) =>
  di + "T" + (hi || "00:00") > df + "T" + (hf || "23:59") ? "O início está depois do fim." : "";
/** Quantos filtros de "Mais filtros" estão escolhidos (o número no botão). */
export const quantosMaisFiltros = (f: Filtro) =>
  (["formaPagamentoId", "grupoId", "turnoId", "status", "produto"] as const).filter((k) => f[k]).length;
export const rotuloMaisFiltros = (aberto: boolean, n: number) =>
  (aberto ? "Menos filtros" : "Mais filtros") + (n ? " (" + n + ")" : "");

/* ---------- Resultados ---------- */

/** Ticket médio (conta da tela antiga, idêntica): total ÷ quantidade, em reais; sem venda, 0. */
export const ticketMedio = (t: Pick<Totais, "totalGeral" | "quantidade">) =>
  t.quantidade ? t.totalGeral / t.quantidade : 0;

export type LinhaBarra = { id: string | null; nome: string; total: number; quantidade: number };

/** Por PDV: só quem vendeu, do maior ao menor, com o rótulo da aba (ou o nome do PDV). */
export function linhasPorPdv(porPdv: TotalDoPdv[], abas: AbaPdv[]): LinhaBarra[] {
  const rotulos = new Map(abas.map((a) => [a.id, a.rotulo]));
  return porPdv
    .filter((x) => x.totais.quantidade > 0)
    .map((x) => ({
      id: x.pdv.id,
      nome: rotulos.get(x.pdv.id) || x.pdv.nome,
      total: x.totais.totalGeral,
      quantidade: x.totais.quantidade,
    }))
    .sort((a, b) => b.total - a.total);
}
/** Por tipo de pagamento, do maior ao menor. */
export function linhasPorTipo(totais: Totais | null): LinhaBarra[] {
  return (totais ? totais.porFormaPagamento : [])
    .map((x) => ({ id: x.formaPagamentoId, nome: x.formaPagamento, total: x.total, quantidade: x.quantidade }))
    .sort((a, b) => b.total - a.total);
}
/** A base das barras de "Por tipo de pagamento" (conta da tela antiga, idêntica): a soma dos totais das linhas. */
export const somaDasLinhas = (linhas: LinhaBarra[]) => linhas.reduce((t, l) => t + l.total, 0);
/** A parte da linha no total, de 0 a 100. */
export const parteDe = (valor: number, total: number) =>
  total > 0 ? Math.max(0, Math.min(100, (valor / total) * 100)) : 0;
export const rodapeDaBarra = (quantidade: number, parte: number) =>
  vendasTexto(quantidade) + " · " + parte.toFixed(1).replace(".", ",") + "%";

/** Paginação: só aparece com mais vendas do que cabem numa página. */
export function paginacao(total: number, pagina: number, porPagina: number) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const inicio = (pagina - 1) * porPagina + 1;
  const fim = Math.min(total, pagina * porPagina);
  return {
    mostrar: total > porPagina,
    texto: numero(inicio) + "–" + numero(fim) + " de " + numero(total),
    temAnterior: pagina > 1,
    temProxima: pagina < paginas,
  };
}

/** Hora da venda na tabela: num dia só, a hora; em vários, "DD/MM hora". */
export const horaDaLinha = (v: Pick<Venda, "dataReferencia" | "dataVenda">, umDia: boolean) =>
  (umDia ? "" : dataCurta(v.dataReferencia) + " ") + hora(v.dataVenda);
export const pagamentoDaLinha = (v: Pick<Venda, "pagamentos">) =>
  v.pagamentos.length ? v.pagamentos.map(nomePagamento).join(" + ") : "—";
/** "Atualizado às …" / "Sincronizando…" ao lado do Sincronizar. */
export const textoSincronia = (carregando: boolean, atualizadoEm: Date | null) =>
  carregando ? "Sincronizando…" : atualizadoEm ? "Atualizado às " + hora(atualizadoEm.toISOString()) : "";
