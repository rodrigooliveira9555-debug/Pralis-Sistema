import type { CSSProperties } from "react";
import type { Tema } from "./tema";

// Cor de origem de cada área (DESIGN_SYSTEM do site) e os tons que passam no contraste WCAG AA:
// - forte: fundo do cabeçalho e botão preenchido, com texto BRANCO (≥ 4,5:1);
// - clara: texto, contorno e foco sobre a superfície escura do tema Sombra (≥ 4,5:1 sobre #222128).
// Mesmos valores do app Nuxt (servidor/web/utils/cores.ts); quando Lançamentos vier para o React,
// aquele arquivo sai e este fica sendo a fonte única.
export type Origem = "vendas" | "despesas" | "mercadorias" | "retiradas" | "formularios";

type Tons = { original: string; forte: string; clara: string };

export const CORES: Record<Origem, Tons> = {
  vendas: { original: "#eab308", forte: "#a16207", clara: "rgb(234,179,8)" },
  despesas: { original: "#ef4444", forte: "#dc2626", clara: "rgb(248,113,113)" },
  mercadorias: { original: "#22c55e", forte: "#15803d", clara: "rgb(74,222,128)" },
  retiradas: { original: "#2563eb", forte: "#2563eb", clara: "rgb(96,165,250)" },
  formularios: { original: "#7c3aed", forte: "#7c3aed", clara: "rgb(177,151,252)" },
};

/** Sigla da origem no selo do cabeçalho (a mesma do menu do site). */
export const SIGLA: Record<Origem, string> = {
  vendas: "VND",
  despesas: "DES",
  mercadorias: "MER",
  retiradas: "RET",
  formularios: "FOR",
};

/**
 * Variáveis da tela. --cor-menu é a cor do menu do site (o tom original): o cabeçalho, a barra de baixo e o formulário no padrão
 * usam ela, como o site (Zé, 18/12/2026). --cor-origem (tom forte) fica nos botões cheios do conteúdo; texto e foco seguem o tema.
 */
export function estiloDaOrigem(origem: Origem, tema: Tema): CSSProperties {
  const tons = CORES[origem];
  return {
    "--cor-menu": tons.original,
    "--cor-origem": tons.forte,
    "--cor-origem-texto": tema === "sombra" ? tons.clara : tons.forte,
  } as CSSProperties;
}
