import { hojeIso, hora, somarDias } from "../vendas-pdv/regras.ts";
import type { Dados, ErroApi, Filtro, Grupo, Opcao, Venda } from "./tipos.ts";

// Regras de tela de VND - API Cartões (Stone), sem React e sem DOM: os mesmos textos e contas da tela antiga (dist/cartao-api/dados.js,
// filtros.js, paineis.js e detalhe.js, removidos na migração de 12/12/2026). Dinheiro: os valores vêm da API em CENTAVOS inteiros. As contas
// abaixo são as que a tela antiga já fazia, idênticas: os totais do recorte (aprovado = valor − cancelamento parcial; o cancelado, recusado e
// contestado à parte; taxa e líquido das aprovadas que têm taxa), as barras (soma do aprovado por grupo), o ticket médio (aprovado ÷
// aprovadas, arredondado ao centavo), o "Ficou" do cancelamento parcial (valor − cancelado) e os reais do CSV (centavos ÷ 100).

export { hojeIso, hora, somarDias };

const FUSO = { timeZone: "America/Sao_Paulo" };

/* ---------- Formatos ---------- */

const moedaFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/** Centavos em reais (R$ 1.234,56). */
export const moeda = (centavos: unknown) => moedaFmt.format((Number(centavos) || 0) / 100);
export const numero = (v: unknown) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
/** O dia (AAAA-MM-DD) de um instante, em São Paulo. */
export const diaDe = (iso: string) => new Intl.DateTimeFormat("en-CA", FUSO).format(new Date(iso));
export const dataCurta = (iso: string) => {
  const d = diaDe(iso);
  return d.slice(8, 10) + "/" + d.slice(5, 7);
};
/** AAAA-MM-DD em DD/MM/AAAA. */
export const dataLonga = (isoDia: string) => isoDia.slice(8, 10) + "/" + isoDia.slice(5, 7) + "/" + isoDia.slice(0, 4);
/** "DD/MM HH:MM" (contestações e alertas). */
export const quandoCurto = (iso: string) => dataCurta(iso) + " " + hora(iso).slice(0, 5);
/** "1 venda" / "N vendas". */
export const vendasTexto = (n: number) => numero(n) + (n === 1 ? " venda" : " vendas");

export function mensagemErro(erro: ErroApi | null | undefined) {
  if (!erro) return "Algo deu errado.";
  if (erro.status === 0) return "Sem conexão com o servidor. Confira a internet e tente de novo.";
  if (erro.status === 401) return "Sua sessão terminou. Entre de novo.";
  if (erro.status === 403) return "Você não tem acesso às vendas de cartão. Peça ao administrador.";
  if (erro.status === 429) return "Muitas leituras seguidas. Espere um minuto e tente de novo.";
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

/* ---------- Nomes ---------- */

export const FORMAS: Record<string, string> = {
  credito: "Crédito",
  debito: "Débito",
  pix: "Pix",
  voucher: "Voucher",
  outro: "Outro",
};
/** [rótulo, tom da etiqueta, rótulo no plural para os filtros] de cada situação. */
export const SITUACOES: Record<string, [string, string, string]> = {
  aprovada: ["Aprovada", "positivo", "Aprovadas"],
  cancelada: ["Cancelada", "negativo", "Canceladas"],
  contestada: ["Contestada", "atencao", "Contestadas (chargeback)"],
  recusada: ["Recusada", "neutro", "Recusadas"],
};
const LEITURAS: Record<string, string> = {
  contactless_emv: "Aproximação",
  contactless_magstripe: "Aproximação",
  emv: "Chip",
  chip: "Chip",
  magstripe: "Tarja",
  ecommerce: "Digitada",
  manual: "Digitada",
};
const TIPOS_CARTAO: Record<string, string> = {
  credit: "Crédito",
  debit: "Débito",
  prepaid: "Pré-pago",
  voucher: "Voucher",
};
/** Situação da disputa como a Stone manda; o que não estiver aqui aparece como veio. */
const SITUACAO_CONTESTACAO: Record<string, string> = {
  pending: "Aguardando resposta",
  opened: "Aberta",
  won: "Ganha pela loja",
  lost: "Perdida",
  accepted: "Aceita",
  canceled: "Cancelada",
  closed: "Encerrada",
};
export const nomeForma = (f: string) => FORMAS[f] || "Outro";
export const nomeLeitura = (l: string | null) => (l ? LEITURAS[l] || l : null);
export const nomeTipoCartao = (t: string | null) => (t ? TIPOS_CARTAO[t] || t : null);
export const nomeContestacao = (s: string | null) => (s ? SITUACAO_CONTESTACAO[s] || s : "") || "—";
export const formaComParcelas = (v: Pick<Venda, "forma" | "parcelas">) =>
  nomeForma(v.forma) +
  (v.forma === "credito" && (v.parcelas ?? 0) > 1 ? " " + v.parcelas + "x" : v.forma === "credito" ? " à vista" : "");
const bandeiraDe = (v: Pick<Venda, "bandeira">) => v.bandeira || "Sem bandeira";
/** A situação na etiqueta: [rótulo, tom]; aprovada com cancelamento parcial é "Cancelada em parte". */
export function situacaoDaVenda(v: Pick<Venda, "situacao" | "valorCancelado">): [string, string] {
  if (v.situacao === "aprovada" && v.valorCancelado > 0) return ["Cancelada em parte", "atencao"];
  const s = SITUACOES[v.situacao];
  return s ? [s[0], s[1]] : [v.situacao, "neutro"];
}
export const ehParcial = (v: Pick<Venda, "situacao" | "valorCancelado">) =>
  v.situacao === "aprovada" && v.valorCancelado > 0;

/* ---------- Filtros ---------- */

export const filtroVazio = (): Filtro => ({ serie: "", forma: "", bandeira: "", situacao: "", busca: "" });
/** Quantos filtros de "Mais filtros" estão escolhidos (o número no botão). */
export const filtrosEmUso = (f: Filtro) => (["forma", "bandeira", "situacao"] as const).filter((k) => f[k]).length;
export const rotuloMaisFiltros = (aberto: boolean, n: number) =>
  (aberto ? "Menos filtros" : "Mais filtros") + (n ? " (" + n + ")" : "");
/** O resumo diz "(filtrado)" com maquininha, algum filtro ou busca. */
export const estaFiltrado = (f: Filtro) => Boolean(f.serie || filtrosEmUso(f) || f.busca);

export type Atalho = "hoje" | "ontem" | "7" | "mes" | "passado" | "31";
export const ATALHOS: [Atalho, string][] = [
  ["hoje", "Hoje"],
  ["ontem", "Ontem"],
  ["7", "7 dias"],
  ["mes", "Este mês"],
  ["passado", "Mês passado"],
  ["31", "31 dias"],
];
export function faixasDosAtalhos(hoje: string): Record<Atalho, [string, string]> {
  const ontem = somarDias(hoje, -1);
  const inicioMes = hoje.slice(0, 8) + "01";
  const fimMesPassado = somarDias(inicioMes, -1);
  return {
    hoje: [hoje, hoje],
    ontem: [ontem, ontem],
    7: [somarDias(hoje, -6), hoje],
    mes: [inicioMes, hoje],
    passado: [fimMesPassado.slice(0, 8) + "01", fimMesPassado],
    31: [somarDias(hoje, -30), hoje],
  };
}
/** O atalho que corresponde ao período; '' se nenhum. */
export function atalhoDoPeriodo(desde: string, ate: string, hoje: string): Atalho | "" {
  const faixas = faixasDosAtalhos(hoje);
  return ATALHOS.map(([k]) => k).find((k) => faixas[k][0] === desde && faixas[k][1] === ate) || "";
}
/** O erro do período escolhido à mão (até 31 dias, como a API aceita) ou ''. */
export function erroDoPeriodo(a: string, b: string) {
  const dias = (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000;
  return a > b ? "A data inicial está depois da final." : dias > 30 ? "O período vai até 31 dias." : "";
}

/** As vendas do recorte. ignorar: as barras ignoram o próprio filtro (a de bandeira mostra todas as bandeiras). */
export function filtradas(vendas: Venda[], f: Filtro, ignorar: (keyof Filtro)[] = []) {
  const busca = f.busca.trim().toLowerCase().replace(",", ".");
  return vendas.filter((v) => {
    if (f.serie && !ignorar.includes("serie") && v.serie !== f.serie) return false;
    if (f.forma && !ignorar.includes("forma") && v.forma !== f.forma) return false;
    if (f.bandeira && !ignorar.includes("bandeira") && bandeiraDe(v) !== f.bandeira) return false;
    if (f.situacao && v.situacao !== f.situacao) return false;
    if (busca) {
      const texto = [v.nsu, v.autorizacao, v.id, v.bandeira, (v.valor / 100).toFixed(2)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!texto.includes(busca)) return false;
    }
    return true;
  });
}

/** Opções dos filtros, com a quantidade no período (só o que existe nele), da mais usada à menos. */
export function opcoes(vendas: Venda[]) {
  const contar = (chave: (v: Venda) => string, nome: (v: Venda) => string): Opcao[] => {
    const m = new Map<string, Opcao>();
    vendas.forEach((v) => {
      const id = chave(v);
      const o = m.get(id) || { id, nome: nome(v), quantidade: 0 };
      o.quantidade += 1;
      m.set(id, o);
    });
    return [...m.values()].sort((a, b) => b.quantidade - a.quantidade);
  };
  return {
    formas: contar(
      (v) => v.forma,
      (v) => nomeForma(v.forma),
    ),
    bandeiras: contar(bandeiraDe, bandeiraDe),
    situacoes: contar(
      (v) => v.situacao,
      (v) => SITUACOES[v.situacao]?.[2] ?? v.situacao,
    ),
  };
}
/** "Crédito (3)". */
export const comQuantos = (o: Opcao) => o.nome + " (" + numero(o.quantidade) + ")";

/* ---------- Maquininhas (abas) ---------- */

/** As do painel (com nome) e as que passaram venda no período sem nome cadastrado. Em ordem de nome. */
export function maquininhas(d: Dados | null) {
  if (!d) return [];
  const mapa = new Map(d.maquininhas.map((m) => [m.serie, m.nome]));
  d.vendas.forEach((v) => {
    if (v.serie && !mapa.has(v.serie)) mapa.set(v.serie, v.maquininha);
  });
  return [...mapa]
    .map(([serie, nome]) => ({ serie, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }));
}

/* ---------- Totais e barras (conta da tela antiga, idêntica) ---------- */

export type Totais = {
  aprovado: number;
  aprovadas: number;
  canceladas: number;
  valorCancelado: number;
  recusadas: number;
  valorRecusado: number;
  contestadas: number;
  valorContestado: number;
  taxa: number;
  liquido: number;
  comTaxa: number;
};
/** Totais do recorte. "Aprovado" só soma vendas aprovadas (menos cancelamento parcial); o resto vai à parte. */
export function totais(lista: Venda[]): Totais {
  const t: Totais = {
    aprovado: 0,
    aprovadas: 0,
    canceladas: 0,
    valorCancelado: 0,
    recusadas: 0,
    valorRecusado: 0,
    contestadas: 0,
    valorContestado: 0,
    taxa: 0,
    liquido: 0,
    comTaxa: 0,
  };
  lista.forEach((v) => {
    if (v.situacao === "aprovada") {
      t.aprovadas += 1;
      t.aprovado += v.valor - v.valorCancelado;
      if (v.valorCancelado) t.valorCancelado += v.valorCancelado;
      if (v.taxa !== null) {
        t.taxa += v.taxa;
        t.liquido += v.liquido ?? 0;
        t.comTaxa += 1;
      }
    } else if (v.situacao === "cancelada") {
      t.canceladas += 1;
      t.valorCancelado += v.valor;
    } else if (v.situacao === "recusada") {
      t.recusadas += 1;
      t.valorRecusado += v.valor;
    } else if (v.situacao === "contestada") {
      t.contestadas += 1;
      t.valorContestado += v.valor;
    }
  });
  return t;
}
/** Ticket médio em centavos: aprovado ÷ aprovadas, arredondado; sem aprovada, 0. */
export const ticketMedio = (t: Pick<Totais, "aprovado" | "aprovadas">) =>
  t.aprovadas ? Math.round(t.aprovado / t.aprovadas) : 0;

/** Barras: total aprovado por chave (maquininha, forma, bandeira), do maior para o menor. */
export function agrupar(lista: Venda[], chave: (v: Venda) => string, nome: (v: Venda) => string): Grupo[] {
  const grupos = new Map<string, Grupo>();
  lista
    .filter((v) => v.situacao === "aprovada")
    .forEach((v) => {
      const id = chave(v);
      const g = grupos.get(id) || { id, nome: nome(v), total: 0, quantidade: 0 };
      g.total += v.valor - v.valorCancelado;
      g.quantidade += 1;
      grupos.set(id, g);
    });
  return [...grupos.values()].sort((a, b) => b.total - a.total);
}
export const porMaquininha = (lista: Venda[]) =>
  agrupar(
    lista,
    (v) => v.serie,
    (v) => v.maquininha,
  );
export const porForma = (lista: Venda[]) =>
  agrupar(
    lista,
    (v) => v.forma,
    (v) => nomeForma(v.forma),
  );
export const porBandeira = (lista: Venda[]) => agrupar(lista, bandeiraDe, bandeiraDe);
/** A soma das barras (a base da parte de cada uma). */
export const somaDosGrupos = (grupos: Grupo[]) => grupos.reduce((t, l) => t + l.total, 0);

/* ---------- Tabela e detalhe ---------- */

/** As vendas da tabela: da mais nova à mais velha. */
export const ordenadas = (lista: Venda[]) => lista.slice().sort((a, b) => b.pagoEm.localeCompare(a.pagoEm));
/** Hora na tabela: num dia só, a hora; em vários, "DD/MM hora". */
export const horaDaLinha = (v: Pick<Venda, "pagoEm">, umDia: boolean) =>
  (umDia ? "" : dataCurta(v.pagoEm) + " ") + hora(v.pagoEm);
/** O que a venda deixou depois do cancelamento parcial (centavos). */
export const ficou = (v: Pick<Venda, "valor" | "valorCancelado">) => v.valor - v.valorCancelado;
/** "PDV 1 · série SN-0001" (a série só quando é diferente do nome). */
export const quemDaVenda = (v: Pick<Venda, "maquininha" | "serie">) =>
  [v.maquininha, v.serie && v.serie !== v.maquininha ? "série " + v.serie : ""].filter(Boolean).join(" · ");
/** "DD/MM/AAAA às HH:MM:SS". */
export const diaEHora = (iso: string) => dataLonga(diaDe(iso)) + " às " + hora(iso);

/* ---------- CSV (abre no Excel em português: ponto e vírgula, vírgula decimal, BOM) ---------- */

export function csv(lista: Venda[]) {
  const cel = (v: unknown) => {
    const t = String(v ?? "");
    return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  const reais = (c: number | null | undefined) =>
    c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ",");
  const linhas: unknown[][] = [
    [
      "Data",
      "Hora",
      "Maquininha",
      "Série",
      "Forma",
      "Parcelas",
      "Bandeira",
      "Valor",
      "Cancelado",
      "Situação",
      "NSU",
      "Autorização",
      "Taxa",
      "Líquido",
      "Cai em",
      "Motivo da recusa",
    ],
  ];
  lista.forEach((v) =>
    linhas.push([
      dataLonga(diaDe(v.pagoEm)),
      hora(v.pagoEm),
      v.maquininha,
      v.serie,
      nomeForma(v.forma),
      v.parcelas ?? "",
      v.bandeira ?? "",
      reais(v.valor),
      reais(v.valorCancelado),
      SITUACOES[v.situacao]?.[0] ?? v.situacao,
      v.nsu ?? "",
      v.autorizacao ?? "",
      reais(v.taxa),
      reais(v.liquido),
      v.caiEm.map(dataLonga).join(" "),
      v.motivoRecusa ?? "",
    ]),
  );
  return "﻿" + linhas.map((l) => l.map(cel).join(";")).join("\r\n");
}
export const nomeDoCsv = (fonte: string, desde: string, ate: string) =>
  "cartoes-" + fonte + "-" + desde + "-a-" + ate + ".csv";
