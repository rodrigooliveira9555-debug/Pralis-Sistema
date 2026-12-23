import { planoDoToque, type Direcao, type No } from "./arvore.ts";
import type { Ordem, Posicoes } from "./posicoes.ts";

// O que o organograma guarda enquanto a página está aberta (blocos abertos, o selecionado) e neste aparelho (a visão, o zoom, o dia da Barra e
// o que foi arrastado). Nada disto é cadastro. Quem muda chama redesenhar(); a tela (index.tsx) escuta.

const VISAO = "cicluz-organograma-visao";
const POSICOES = "cicluz-organograma-posicoes-v1";
const ORDEM = "cicluz-organograma-ordem-v1";

export type Visao = "organograma" | "barra";
type Prefs = { visao: Visao; zoom: number; dia: string };
const objetoGuardado = (chave: string): Record<string, unknown> => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(chave) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
/** Objeto vazio: a chave sai do aparelho. Sem espaço, vale só nesta visita. */
const guardar = (chave: string, valor: object) => {
  try {
    if (Object.keys(valor).length) localStorage.setItem(chave, JSON.stringify(valor));
    else localStorage.removeItem(chave);
  } catch {
    /* só nesta visita */
  }
};

let prefs = { visao: "organograma", zoom: 1, dia: "", ...objetoGuardado(VISAO) } as Prefs;
if (prefs.visao !== "barra") prefs.visao = "organograma";
let posicoes = objetoGuardado(POSICOES) as Posicoes;
let ordem = objetoGuardado(ORDEM) as Ordem;
const abertos = new Set<string>();
/** Para onde vai o próximo toque de cada bloco. */
const direcoes = new Map<string, Direcao>();
let selecionado = "raiz";

let tela: (focar: boolean) => void = () => {};
export const aoRedesenhar = (f: typeof tela) => {
  tela = f;
};
/** focar: o teclado continua no desenho. */
export const redesenhar = (focar = false) => tela(focar);

export const estado = () => ({ prefs, posicoes, ordem, abertos: abertos as ReadonlySet<string>, selecionado });
export const mudarPrefs = (parcial: Partial<Prefs>) => {
  prefs = { ...prefs, ...parcial };
  guardar(VISAO, prefs);
};
export const mudarZoom = (passo: number) => {
  mudarPrefs({ zoom: Math.min(2, Math.max(0.4, Math.round((prefs.zoom + passo) * 10) / 10)) });
  redesenhar();
};
export const abrirBlocos = (...ids: string[]) => ids.forEach((id) => abertos.add(id));
export const selecionar = (id: string) => {
  selecionado = id;
};

/** O próximo passo do bloco; null: não há o que abrir. */
export const proximoPasso = (no: No) => planoDoToque(no, abertos, direcoes.get(no.id));
export function darPasso(no: No) {
  const plano = proximoPasso(no);
  if (plano) {
    for (const id of plano.alvos)
      if (plano.direcao === "abrir") abertos.add(id);
      else abertos.delete(id);
    direcoes.set(no.id, plano.direcao);
  }
  redesenhar(true);
}
/** Tocar: seleciona e abre (ou recolhe) um nível do que está dentro. */
export function tocar(no: No) {
  selecionado = no.id;
  darPasso(no);
}

/* ---------- O que foi arrastado ---------- */
export function guardarNaLinha(id: string, paiId: string, irmaos: string[]) {
  ordem = { ...ordem, [paiId]: irmaos };
  guardar(ORDEM, ordem);
  posicoes = Object.fromEntries(Object.entries(posicoes).filter(([k]) => k !== id));
  guardar(POSICOES, posicoes);
}
export function guardarSolto(id: string, lugar: [number, number]) {
  posicoes = { ...posicoes, [id]: lugar };
  guardar(POSICOES, posicoes);
}
export const temArrastados = () => Object.keys(posicoes).length > 0 || Object.keys(ordem).length > 0;
export function esquecerArrastados() {
  posicoes = {};
  ordem = {};
  guardar(POSICOES, posicoes);
  guardar(ORDEM, ordem);
}
