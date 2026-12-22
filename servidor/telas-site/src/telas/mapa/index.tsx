import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import type { MapaLojaResposta } from "@cicluz/shared/dp/mapa-loja.ts";
import { pedir } from "../../api/dp.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { MapaTela, type EstadoMapa } from "./MapaTela.tsx";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Monta o DES - Mapa da Loja (DP bloco 11, PROVISÓRIO: presença do ponto do relógio no dia ou, sem ele, simulada) e publica window.showMapaLoja,
// chamado pelo cartão em DES › Relatórios, ao lado do Quadro de Lotação. Mesma moldura (CicluzComprasUI.criarTela, criada na
// primeira abertura); cada abertura relê do servidor e refaz o corpo (key).

const GRUPO = "Relatórios";
const SEM_ACESSO = 'Você não tem acesso ao mapa da loja. Peça a permissão "Ver colaboradores" ao administrador.';

export function montarMapaLoja() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  let tela: { body: HTMLElement; ativar(): void } | null = null;
  let raiz: Root | null = null;
  let carga = 0;
  const desenhar = (estado: EstadoMapa) =>
    flushSync(() => raiz!.render(<MapaTela key={++carga} estado={estado} tentar={() => void carregar()} />));

  async function carregar() {
    desenhar({ tipo: "carregando" });
    const r = await pedir<MapaLojaResposta>("GET", "mapa-loja");
    if (r.ok) return desenhar({ tipo: "pronto", dados: r.data });
    desenhar({ tipo: "falha", semAcesso: r.status === 403, erro: r.status === 403 ? SEM_ACESSO : r.erro });
  }

  site().showMapaLoja = () => {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (!tela) {
      tela = U.criarTela({
        id: "mapa-loja",
        titulo: "DES - Mapa da Loja",
        caminho: "Gestão de Pessoas / " + GRUPO + " / DES - Mapa da Loja",
        icone: "cadastro",
        voltar: () => pecas.menuBack(MENU_PESSOAS, GRUPO)(),
        cor: U.corOrigem("despesas", "#ef4444"),
        corTexto: "#a11c1c",
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    void carregar();
  };
}
