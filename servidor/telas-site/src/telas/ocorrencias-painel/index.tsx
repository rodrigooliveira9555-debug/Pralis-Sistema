import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { PainelTipos } from "../tipos-ocorrencia/PainelTipos.tsx";
import { PainelOcorrencias } from "./PainelOcorrencias.tsx";

// Publica window.CicluzPaineisDp: DES - Ocorrências e DES - Tipos de Ocorrência continuam em JavaScript (dist/occurrences.js e
// dist/occurrence-catalog.js; migrar é o último passo da lista do DP), mas o que é novo nelas (10/12/2026) é TypeScript/React. Cada
// tela chama o painel com a sua caixa ao abrir; a raiz nasce na primeira vez e depois só se redesenha pelos avisos de mudança.

const raizes = new WeakMap<HTMLElement, Root>();
function montar(caixa: HTMLElement, desenhar: () => ReactNode) {
  let raiz = raizes.get(caixa);
  if (!raiz) {
    raiz = createRoot(caixa);
    raizes.set(caixa, raiz);
  }
  const r = raiz;
  flushSync(() => r.render(desenhar()));
}

export function montarPaineisOcorrencias() {
  site().CicluzPaineisDp = {
    ocorrencias: (caixa) => montar(caixa, () => <PainelOcorrencias />),
    tipos: (caixa) => montar(caixa, () => <PainelTipos />),
  };
}
