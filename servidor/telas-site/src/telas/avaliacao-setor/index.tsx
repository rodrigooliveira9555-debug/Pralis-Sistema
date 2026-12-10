import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista } from "../../site/vista.ts";
import { AvaliacaoSetorTela } from "./AvaliacaoSetorTela.tsx";

// Monta Avaliações › Avaliação do setor (DP bloco 14c; entra no lugar de "Vínculos do setor", que guardava bens e produtos do setor
// só no aparelho) e publica window.showAvaliacaoSetor, que o menu Avaliações chama. Cada abertura relê do servidor.

export function montarAvaliacaoSetor() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  // Volta como as outras Avaliações (dist/avaliacoes.js): para a visão geral.
  const voltar = () => (document.querySelector<HTMLElement>(".overview-item") ?? document.body).click();
  const vista = criarVista(pecas, {
    viewId: "avaliacao-setor-view",
    titulo: "Avaliação do setor",
    tituloCurto: "Avaliação do setor",
    grupo: "Avaliações",
    voltar,
  });
  let abrir = () => {};
  flushSync(() => createRoot(vista.corpo).render(<AvaliacaoSetorTela registrar={(f) => void (abrir = f)} />));
  site().showAvaliacaoSetor = () => {
    vista.mostrar();
    abrir();
    pecas.normalizeHeaderActions(vista.view);
  };
}
