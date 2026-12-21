import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import type { MapaLojaResposta } from "@cicluz/shared/dp/mapa-loja.ts";
import { LOJAS_COM_PLANTA } from "@cicluz/shared/dp/planta-loja.ts";
import { pedir } from "../../api/dp.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import type { EstadoMapa } from "./MapaTela.tsx";
import { MapaLoja, type Aba, type Carga } from "./MapaLoja.tsx";
import { lerBens, lerPlanta } from "./dados.ts";

// Monta o DES - Mapa da Loja e publica window.showMapaLoja, chamado pelo cartão em DES › Relatórios, ao lado do Quadro de Lotação.
// Desde 21/12/2026 a tela tem a planta clicável da loja (aba "Planta da loja") além da lista "Hoje por posto" (DP bloco 11: presença do
// ponto do relógio no dia ou, sem ele, simulada). Mesma moldura (CicluzComprasUI.criarTela, criada na primeira abertura); cada abertura
// relê o mapa, o desenho e os bens do Patrimônio, em paralelo, e refaz o corpo (key).

const GRUPO = "Relatórios";
const SEM_ACESSO = 'Você não tem acesso ao mapa da loja. Peça a permissão "Ver colaboradores" ao administrador.';
const LOJA = LOJAS_COM_PLANTA[0];

export function montarMapaLoja() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  let tela: { body: HTMLElement; ativar(): void } | null = null;
  let raiz: Root | null = null;
  let carga = 0;
  let aba: Aba = "planta";
  const desenhar = (estado: EstadoMapa, dados: Carga | null) =>
    flushSync(() =>
      raiz!.render(
        <MapaLoja
          key={++carga}
          estado={estado}
          carga={dados}
          tentar={() => void carregar()}
          abaInicial={aba}
          aoTrocarAba={(a) => (aba = a)}
        />,
      ),
    );

  async function carregar() {
    desenhar({ tipo: "carregando" }, null);
    const [r, planta, bens] = await Promise.all([
      pedir<MapaLojaResposta>("GET", "mapa-loja"),
      lerPlanta(LOJA.arquivo),
      lerBens(),
    ]);
    const dados: Carga = { loja: LOJA.id, planta, bens };
    if (r.ok) return desenhar({ tipo: "pronto", dados: r.data }, dados);
    desenhar({ tipo: "falha", semAcesso: r.status === 403, erro: r.status === 403 ? SEM_ACESSO : r.erro }, null);
  }

  site().showMapaLoja = () => {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (!tela) {
      tela = U.criarTela({
        id: "mapa-loja",
        titulo: "DES - Mapa da Loja",
        caminho: "Saídas · Despesas / " + GRUPO + " / DES - Mapa da Loja",
        icone: "cadastro",
        voltar: () => pecas.menuBack(2, GRUPO)(),
        cor: U.corOrigem("despesas", "#ef4444"),
        corTexto: "#a11c1c",
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    void carregar();
  };
}
