import { documentoDoAparelho, novoId } from "../../site/documento.ts";
import { dobrar } from "../../site/formato.ts";

// A lista de categorias e subcategorias do DP (só os nomes; 4 categorias principais de saída), guardada no aparelho em
// cicluz-ocorrencias-matriz-v1 (antes dist/occurrence-matrix.js). DES - Tipos de Ocorrência cria e reativa categorias aqui; as Avaliações
// e a tela de Ocorrências leem os nomes por window.CicluzMatrix. Nada aqui aplica penalidade.

export type Subcategoria = {
  id: string;
  name: string;
  active: boolean;
  severity: string;
  guidance: string;
  needsDP: boolean;
  needsLegal: boolean;
  lookbackDays: number | null;
  alertRecurrences: number | null;
  priority: boolean;
};
export type Categoria = { id: string; name: string; active: boolean; subs: Subcategoria[] };
type Lista = { version: number; seeded: boolean; categories: Categoria[] };

export const HORARIOS = "Cumprimento de Horários e Disciplina";
const INICIAIS: [string, string[]][] = [
  [
    HORARIOS,
    [
      "Atraso",
      "Saída antecipada",
      "Descumprimento de intervalo",
      "Falta injustificada",
      "Falta justificada",
      "Ausência de comunicação de atraso",
      "Ausência de comunicação de falta",
      "Descumprimento de escala",
    ],
  ],
  [
    "Apresentação e Higiene Pessoal",
    [
      "Uniforme incompleto",
      "Uniforme inadequado",
      "Ausência de crachá",
      "Descumprimento de protocolo de apresentação",
      "Descumprimento de protocolo de higiene",
      "Uso de adereços incompatíveis com a atividade",
    ],
  ],
  [
    "Cumprimento de Atividades e Rotinas",
    [
      "Atividade não realizada",
      "Descumprimento de procedimento",
      "Falta de organização",
      "Falta de limpeza",
      "Falta de reposição",
      "Descumprimento de rotina operacional",
    ],
  ],
  [
    "Respeito, Comunicação e Relacionamento",
    [
      "Desrespeito a colegas",
      "Desrespeito a clientes",
      "Desrespeito a fornecedores",
      "Desrespeito à liderança",
      "Comunicação inadequada",
      "Conduta incompatível com normas internas",
    ],
  ],
];

const nova = (name: string): Subcategoria => ({
  id: novoId(),
  name,
  active: true,
  severity: "",
  guidance: "",
  needsDP: false,
  needsLegal: false,
  lookbackDays: null,
  alertRecurrences: null,
  priority: false,
});
const comIniciais = (d: Lista): Lista => ({
  ...d,
  seeded: true,
  categories: [
    ...d.categories,
    ...INICIAIS.map(([name, subs]) => ({ id: novoId(), name, active: true, subs: subs.map(nova) })),
  ],
});

const doc = documentoDoAparelho<Lista>(
  "cicluz-ocorrencias-matriz-v1",
  { version: 1, seeded: false, categories: [] },
  (d) => d.version === 1 && Array.isArray(d.categories),
);

/** As categorias de saída num aparelho sem espaço para gravá-las: valem nesta visita. */
let soNaMemoria: Lista | null = null;
const lista = () => soNaMemoria ?? doc.dados();
/** Lê o aparelho e, na primeira vez, grava as quatro categorias de saída. */
export function ler() {
  const d = doc.ler();
  const semLista = !doc.leituraFalhou() && !d.seeded;
  soNaMemoria = semLista && !doc.gravar(comIniciais) ? (soNaMemoria ?? comIniciais(d)) : null;
}
export const categoriaPorId = (id: string | null | undefined) => lista().categories.find((c) => c.id === id) ?? null;
export function categoriasAtivas() {
  ler();
  return lista().categories.filter((c) => c.active);
}
export function nomeCompleto(catId: string | null | undefined, subId: string | null | undefined) {
  const c = categoriaPorId(catId);
  const s = c?.subs.find((x) => x.id === subId);
  return c ? c.name + (s ? " · " + s.name : "") : "";
}

const mudarCategoria = (id: string, mudar: (c: Categoria) => Categoria) =>
  doc.gravar((d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? mudar(c) : c)) }));

/** Cria a categoria (ou reativa a de mesmo nome) e devolve o id; null: não gravou. */
export function criarCategoria(nome: string): string | null {
  ler();
  const name = nome.trim();
  if (!name || doc.leituraFalhou()) return null;
  const igual = doc.dados().categories.find((c) => dobrar(c.name) === dobrar(name));
  if (igual) return igual.active || mudarCategoria(igual.id, (c) => ({ ...c, active: true })) ? igual.id : null;
  const id = novoId();
  const gravou = doc.gravar((d) => ({ ...d, categories: [...d.categories, { id, name, active: true, subs: [] }] }));
  return gravou ? id : null;
}
/** Cria a subcategoria (ou reativa a de mesmo nome) e devolve o id; null: não gravou. */
export function criarSubcategoria(catId: string, nome: string): string | null {
  ler();
  const name = nome.trim();
  const c = categoriaPorId(catId);
  if (!name || !c || doc.leituraFalhou()) return null;
  const igual = c.subs.find((s) => dobrar(s.name) === dobrar(name));
  if (igual) {
    const reativar = (x: Categoria) => ({
      ...x,
      subs: x.subs.map((s) => (s.id === igual.id ? { ...s, active: true } : s)),
    });
    return igual.active || mudarCategoria(catId, reativar) ? igual.id : null;
  }
  const sub = nova(name);
  return mudarCategoria(catId, (x) => ({ ...x, subs: [...x.subs, sub] })) ? sub.id : null;
}

/** window.CicluzMatrix: o que as Avaliações e a tela de Ocorrências leem. */
export const PONTE = { catById: categoriaPorId, label: nomeCompleto, activeCats: categoriasAtivas };
