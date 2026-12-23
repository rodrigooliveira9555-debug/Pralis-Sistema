import { doSite, type LinhaDoCatalogo } from "./site.ts";
import type { Ocorrencia } from "./tipos.ts";

// A categoria e a subcategoria do lançamento (antes create() de dist/occurrence-matrix.js): as linhas ativas do tipo em DES - Tipos de
// Ocorrência (CicluzOccurrenceCatalog), o documento associado, o apoio à decisão e o histórico da pessoa na mesma categoria. Os nomes
// das categorias ficam na lista do DP (CicluzMatrix, tipos-ocorrencia/listaDoDp.ts: DES - Tipos de Ocorrência e as Avaliações também a usam). Nada aqui
// aplica advertência, suspensão ou justa causa.

const C = () => doSite().CicluzOccurrenceCatalog;
const nomeDaCategoria = (id: string) => doSite().CicluzMatrix?.catById(id) || null;
export const linhaPorId = (id: string) => (id ? C()?.byId(id) || null : null);
export const linhasDoTipo = (tipo: string) => (tipo ? C()?.catsOf(tipo) || [] : []);

/** As categorias do tipo (e a da ocorrência editada, se saiu do cadastro). */
export function categoriasDoTipo(tipo: string, atual: string) {
  const ids = [
    ...new Set(
      linhasDoTipo(tipo)
        .map((r) => r.catId)
        .filter(Boolean),
    ),
  ];
  const opcoes = ids.map((id) => ({ id, nome: nomeDaCategoria(id)?.name || "—" }));
  const propria = atual && !ids.includes(atual) ? nomeDaCategoria(atual) : null;
  if (propria) opcoes.push({ id: propria.id, nome: propria.name + " (registro anterior)" });
  return opcoes;
}
/** As subcategorias (linhas do cadastro) da categoria, e a da ocorrência editada. */
export function subcategoriasDe(tipo: string, categoria: string, atual: string) {
  if (!categoria || !nomeDaCategoria(categoria)) return [];
  const linhas = linhasDoTipo(tipo).filter((r) => r.catId === categoria);
  const propria = atual && !linhas.some((r) => r.id === atual) ? linhaPorId(atual) : null;
  return [...linhas, ...(propria ? [propria] : [])].map((r) => ({
    id: r.id,
    nome: (r.subcategory || "(sem subcategoria)") + (r.active ? "" : " (inativa)"),
  }));
}
/** A escolha que vale: a categoria e a linha só contam se ainda estão entre as opções. */
export function escolha(tipo: string, categoria: string, linha: string) {
  const cat = categoriasDoTipo(tipo, categoria).some((c) => c.id === categoria) ? categoria : "";
  const lin = cat && subcategoriasDe(tipo, cat, linha).some((s) => s.id === linha) ? linha : "";
  return { categoria: cat, linha: lin };
}
/** A nota embaixo da subcategoria: tipo sem cadastro, cadastro incompleto ou categoria sem subcategoria. */
export function notaDaCategoria(tipo: string, categoria: string, linha: string) {
  if (!tipo) return "";
  const linhas = linhasDoTipo(tipo);
  if (!linhas.length)
    return "Este tipo não tem categorias ativas cadastradas em DES - Tipos de Ocorrência; o lançamento segue sem classificação.";
  const c = escolha(tipo, categoria, linha).categoria;
  if (c && !subcategoriasDe(tipo, c, linha).length)
    return "Esta categoria não tem subcategorias ativas para este tipo: corrija em DES - Tipos de Ocorrência.";
  if (linhas.some((r) => !r.catId || (!r.subId && r.subcategory)))
    return "Há cadastro incompleto para este tipo: corrija em Cadastros Geral Colaboradores → DES - Tipos de Ocorrência.";
  return "";
}

/** A subcategoria escolhida, no formato que a gravação usa (a configuração vem do próprio cadastro). */
export type Sub = {
  id: string;
  name: string;
  row: LinhaDoCatalogo;
  needsDP?: boolean;
  needsLegal?: boolean;
  guidance?: string;
  severity?: string;
};
export function subDe(linha: string): Sub | null {
  const r = linhaPorId(linha);
  return r ? { id: r.subId || "", name: r.subcategory || "(sem subcategoria)", row: r, ...(r.config || {}) } : null;
}
/** O que a ocorrência guarda da classificação. */
export function valorDaMatriz(tipo: string, categoria: string, linha: string) {
  const x = escolha(tipo, categoria, linha);
  const s = subDe(x.linha),
    c = nomeDaCategoria(x.categoria);
  return {
    matrixCatId: x.categoria,
    matrixSubId: s?.id || "",
    matrixLabel: c ? c.name + (s && s.id ? " · " + s.name : "") : "",
    rowId: x.linha,
  };
}
/** O documento associado da linha, ou a pendência. */
export function documentoDaLinha(linha: string) {
  const s = subDe(linha);
  if (!s) return { texto: "", pendente: false };
  const di = C()?.docInfo(s.row);
  if (!di || s.row.docCatId === "none")
    return { texto: "Pendência: sem documento vinculado (corrija em DES - Tipos de Ocorrência)", pendente: true };
  return { texto: di.name + (di.note ? " — " + di.note : ""), pendente: false };
}
/** O apoio à decisão: o que o cadastro da linha diz. */
export function apoioADecisao(linha: string): [string, string][] {
  const s = subDe(linha);
  if (!s) return [];
  const cat = C();
  return [
    ["Grupo", cat?.grupoText(s.row) || "—"],
    ["Nível", cat?.nivelText(s.row) || "Não definido"],
    ["Orientação administrativa", s.guidance || "—"],
    ["Análise do DP", s.needsDP ? "Necessária" : "Não exigida"],
    ["Análise jurídica", s.needsLegal ? "Necessária" : "Não exigida"],
  ];
}

/* ---------- Histórico de reincidências ---------- */
const DISCIPLINARES = ["ADVERTÊNCIA", "SUSPENSÃO", "JUSTA CAUSA"];
const CONFIRMADAS = ["Documento emitido", "Aguardando ciência ou assinatura", "Concluído"];
const cancelada = (s: string) => /^Cancelad/.test(s || "");
/** Registro confirmado como penalidade aplicada: cancelados e não confirmados não contam (a mesma regra da matriz antiga). */
export const conta = (r: Ocorrencia) =>
  cancelada(r.status)
    ? false
    : DISCIPLINARES.includes(r.type)
      ? CONFIRMADAS.includes(r.status)
      : !["Rascunho", "Pendente", "Em análise"].includes(r.status);

export type Faixa = "90" | "360" | "custom";
export const FAIXAS: [Faixa, string][] = [
  ["90", "Últimos 90 dias"],
  ["360", "Últimos 360 dias"],
  ["custom", "Período personalizado"],
];
/** O período do histórico: os últimos N dias até a data da ocorrência, ou o personalizado. */
export function periodo(faixa: Faixa, referencia: string, de: string, ate: string) {
  if (faixa === "custom") return { de, ate };
  const d = new Date(referencia + "T12:00:00");
  d.setDate(d.getDate() - Number(faixa));
  return { de: d.toISOString().slice(0, 10), ate: referencia };
}
/** As ocorrências da pessoa na mesma categoria, no período, da mais recente à mais antiga (sem a que se edita). */
export function historicoDaCategoria(
  registros: Ocorrencia[],
  o: { pessoa: string; categoria: string; editando: string | null; de: string; ate: string },
) {
  if (!o.pessoa || !o.categoria) return [];
  return registros
    .filter(
      (r) =>
        r.id !== o.editando &&
        r.collaboratorId === o.pessoa &&
        r.matrixCatId === o.categoria &&
        (!o.de || r.date >= o.de) &&
        (!o.ate || r.date <= o.ate),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}
/** A frase do histórico: quantas no período, quantas confirmadas e quantas da subcategoria. */
export function fraseDoHistorico(lista: Ocorrencia[], sub: Sub | null) {
  if (!lista.length) return "Nenhuma ocorrência anterior desta categoria no período.";
  const confirmadas = lista.filter(conta).length;
  const daSub = sub ? lista.filter((r) => r.matrixSubId === sub.id) : [];
  return (
    lista.length +
    " ocorrência(s) desta categoria no período · " +
    confirmadas +
    " confirmada(s) (cancelados e não confirmados não contam como penalidade aplicada)" +
    (sub ? " · " + daSub.length + " da subcategoria, " + daSub.filter(conta).length + " confirmada(s)" : "") +
    "."
  );
}
export const nomeDaCategoriaDe = (r: Ocorrencia) =>
  nomeDaCategoria(r.matrixCatId)?.name || (r.matrixLabel || "").split(" · ")[0] || "—";
export const nomeDaSubcategoriaDe = (r: Ocorrencia) =>
  r.subcategoryName ||
  nomeDaCategoria(r.matrixCatId)?.subs.find((s) => s.id === r.matrixSubId)?.name ||
  (r.matrixLabel || "").split(" · ")[1] ||
  "—";
