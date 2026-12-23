import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista } from "../../site/vista.ts";
import { CapacitacaoTela } from "./CapacitacaoTela.tsx";

// Monta o DES - Capacitação / Desenvolvimento (DP bloco 15.1; antes um cartão vazio em Lançamentos Colaboradores) e publica
// window.showCapacitacao, que o cartão do menu chama. Cada abertura relê do servidor.

export function montarCapacitacao() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const vista = criarVista(pecas, {
    viewId: "capacitacao-view",
    titulo: "DES - Capacitação / Desenvolvimento",
    tituloCurto: "Capacitação / Desenvolvimento",
    grupo: "Lançamentos Colaboradores",
  });
  let abrir = () => {};
  flushSync(() => createRoot(vista.corpo).render(<CapacitacaoTela registrar={(f) => void (abrir = f)} />));
  site().showCapacitacao = () => {
    vista.mostrar();
    abrir();
    pecas.normalizeHeaderActions(vista.view);
  };
}
