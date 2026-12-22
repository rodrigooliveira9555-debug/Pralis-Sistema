import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarVista, MENU_PESSOAS } from "../../site/vista.ts";
import { criarControle } from "./controle.ts";
import { VinculacaoTela } from "./VinculacaoTela.tsx";

// Monta DES - Vinculação Rápida (Gestão de Pessoas › Cadastros) e publica window.showQuickLink. "Editar" do Uniforme por cargo, em DES -
// Tipos de Uniforme, abre daqui já no cargo, e o Voltar leva de volta para lá.

const GRUPO = "Cadastros";

export function montarVinculacao() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const ctl = criarControle();
  let voltar: (() => void) | undefined;
  const vista = criarVista(pecas, {
    viewId: "quick-link-view",
    titulo: "DES - Vinculação Rápida",
    tituloCurto: "Vinculação Rápida",
    grupo: GRUPO,
    voltar: () => (voltar ?? pecas.menuBack(MENU_PESSOAS, GRUPO))(),
  });
  flushSync(() => createRoot(vista.corpo).render(<VinculacaoTela ctl={ctl} />));
  // As mudanças por salvar ficam só na memória: fechar ou recarregar a página pergunta antes.
  window.addEventListener("beforeunload", (ev) => {
    if (ctl.total()) ev.preventDefault();
  });
  site().showQuickLink = (o = {}) => {
    voltar = o.voltar;
    vista.mostrar();
    void ctl.abrir(o);
    pecas.normalizeHeaderActions(vista.view);
  };
}
