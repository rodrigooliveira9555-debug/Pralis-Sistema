import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { EtapasDaAdmissao, ResumoDoCompleto } from "./Entrada.tsx";

// Publica window.CicluzDPTopo: o topo (em React) das listas de entrada do DES - Simples Colaborador e do DES - Completo Colaborador
// C/Dependente, que continuam telas do site (dist/people.js + dist/gp-entrada.js). A lista chama topo.desenhar() a cada vez que se
// refaz e põe topo.no antes do quadro dela. Sem as pessoas do site, nada é publicado e a lista segue sem o topo.

type Topo = { no: HTMLElement; desenhar(): void };

function criar(Corpo: typeof EtapasDaAdmissao): Topo | null {
  const pecas = pecasDoSite();
  if (!pecas) return null;
  const P = pecas.pessoas;
  const no = document.createElement("div");
  no.className = "dp-topo-entrada";
  const raiz = createRoot(no);
  return {
    no,
    desenhar() {
      P.load();
      flushSync(() => raiz.render(<Corpo P={P} />));
    },
  };
}

export function montarTopoDasEntradas() {
  (site() as unknown as Record<string, unknown>)["CicluzDPTopo"] = {
    simples: () => criar(EtapasDaAdmissao),
    completo: () => criar(ResumoDoCompleto),
  };
}
