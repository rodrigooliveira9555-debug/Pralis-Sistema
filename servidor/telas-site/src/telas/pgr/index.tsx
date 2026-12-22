import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarControle } from "./controle.ts";
import { PgrTela } from "./PgrTela.tsx";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Monta o DES - PGR / Riscos (DP bloco 13, tela nova) e publica window.showPgr, chamado pelo cartão em DES › Cadastros Geral
// Colaboradores. Usa a moldura das telas do Compras (CicluzComprasUI.criarTela), criada na primeira abertura, como o Quadro de Lotação.

const GRUPO = "Cadastros";

export function montarPgr() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const ctl = criarControle();
  let tela: { body: HTMLElement; ativar(): void } | null = null;
  let raiz: Root | null = null;

  site().showPgr = () => {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (!tela) {
      tela = U.criarTela({
        id: "pgr-riscos",
        titulo: "DES - PGR / Riscos",
        caminho: "Gestão de Pessoas / " + GRUPO + " / DES - PGR / Riscos",
        icone: "cadastro",
        voltar: () => pecas.menuBack(MENU_PESSOAS, GRUPO)(),
        cor: U.corOrigem("despesas", "#ef4444"),
        corTexto: "#a11c1c",
      });
      raiz = createRoot(tela.body);
      flushSync(() => raiz!.render(<PgrTela ctl={ctl} />));
    }
    tela.ativar();
    ctl.mudar({ janela: null, status: "" });
    void ctl.carregar();
  };
}
