import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { PainelTipos } from "../tipos-ocorrencia/PainelTipos.tsx";

// Publica window.CicluzPaineisDp: DES - Tipos de Ocorrência continua em JavaScript (dist/occurrence-catalog.js), mas o painel dela
// (10/12/2026) é React. A tela chama o painel com a sua caixa ao abrir; a raiz nasce na primeira vez e depois só se redesenha pelos
// avisos de mudança. DES - Ocorrências virou React (16/12/2026) e usa as partes do painel dela direto (src/telas/ocorrencias).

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
    tipos: (caixa) => montar(caixa, () => <PainelTipos />),
  };
}
