import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { pecasDoSite, site } from "../../site/globais.ts";
import { hoje } from "../../site/formato.ts";
import { criarControle } from "./controle.ts";
import { PontoTela } from "./PontoTela.tsx";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Monta o DES - Ponto Eletrônico Importação (DP bloco 10) e publica window.showPontoEletronico, chamado pelo cartão em Lançamentos
// Colaboradores. Mesma moldura da tela antiga (dist/ponto.js, removida): CicluzComprasUI.criarTela, criada na primeira abertura.

const GRUPO = "Ponto Eletrônico";

export function montarPonto() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  const ctl = criarControle(hoje);
  let tela: { body: HTMLElement; ativar(): void } | null = null;
  let raiz: Root | null = null;

  site().showPontoEletronico = () => {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (!tela) {
      tela = U.criarTela({
        id: "ponto-eletronico",
        titulo: "DES - Ponto Eletrônico Importação",
        caminho: "Gestão de Pessoas / " + GRUPO + " / DES - Ponto Eletrônico Importação",
        icone: "cadastro",
        voltar: () => pecas.menuBack(MENU_PESSOAS, GRUPO)(),
        cor: U.corOrigem("despesas", "#ef4444"),
        corTexto: "#a11c1c",
      });
      raiz = createRoot(tela.body);
      flushSync(() => raiz!.render(<PontoTela ctl={ctl} />));
    }
    tela.ativar();
    ctl.mudar({ janela: null, status: "", erro: "", resultado: null, pessoas: [] });
    void ctl.carregar();
    void site().CicluzParametrosDp?.atualizar();
  };
  // A tolerância mudou nos Parâmetros do fim da tela: relê o dia ou o mês com a conta nova.
  window.addEventListener("cicluz-parametros-dp", (ev) => {
    if (tela && (ev as CustomEvent<{ grupo?: string }>).detail?.grupo === "ponto") void ctl.carregar();
  });
}
