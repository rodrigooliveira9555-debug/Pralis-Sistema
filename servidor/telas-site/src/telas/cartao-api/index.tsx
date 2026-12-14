import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { abrirSecaoDeEntradas, site } from "../../site/globais.ts";
import { CartaoTela, COR, COR_TEXTO } from "./CartaoTela.tsx";
import { trocarFonte } from "./dados.ts";
import type { Fonte } from "./tipos.ts";

// VND - API Cartões TNP / HORA / LI (Stone), em Entradas › API. Publica window.CicluzCartaoApi, que o menu do site chama (dist/index.html:
// menuCardsOf lê cards(); openSection abre "cartao-api:<fonte>" com abrir(fonte)). Os endereços #/entradas-vendas/api/cartao-api-tnp (-hora,
// -lisboa) e o atalho CAR do menu rápido passam pelos mesmos cartões. Uma tela por negócio, na moldura das telas do Compras
// (CicluzComprasUI.criarTela, com as classes de Vendas dos PDVs), criada na primeira abertura; o React desenha o corpo. O detalhe da venda
// usa o popup das Vendas dos PDVs (vendas-pdv/Popup.tsx, o mesmo de window.CicluzVendasPdvPopup).
// Antes: dist/cartao-api/ (dados.js, filtros.js, paineis.js, detalhe.js e tela.js), removidos na migração de 12/12/2026; cartao-api.css fica.

const ICONE = '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>';
const FONTES: Record<Fonte, { titulo: string; descricao: string; idTela: string }> = {
  tnp: {
    titulo: "VND - API Cartões TNP / Stone",
    descricao: "Vendas das maquininhas Stone da Padaria TNP, ao vivo, por PDV",
    idTela: "cartao-api-tnp-view",
  },
  hora: {
    titulo: "VND - API Cartões HORA / Stone",
    descricao: "Vendas das maquininhas Stone do HORA Restaurante, ao vivo",
    idTela: "cartao-api-hora-view",
  },
  lisboa: {
    titulo: "VND - API Cartões LI / Stone",
    descricao: "Vendas das maquininhas Stone da Padaria Lisboa, ao vivo",
    idTela: "cartao-api-lisboa-view",
  },
};
const ehFonte = (id: string): id is Fonte => Object.prototype.hasOwnProperty.call(FONTES, id);

export function montarCartaoApi() {
  const telas: Partial<Record<Fonte, { view: HTMLElement; raiz: Root; ativar(): void }>> = {};
  let abertura = 0;

  function abrir(fonte: Fonte) {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (U.ICONES && !U.ICONES["cartaoApi"]) U.ICONES["cartaoApi"] = ICONE;
    const f = FONTES[fonte];
    let t = telas[fonte];
    if (!t) {
      const tela = U.criarTela({
        id: f.idTela,
        titulo: f.titulo,
        caminho: "Entradas · Vendas / Faturamento / API / " + f.titulo,
        icone: "cartaoApi",
        voltar: () => abrirSecaoDeEntradas("API", COR),
        cor: COR,
        corTexto: COR_TEXTO,
        classe: "vendas-pdv-view cartao-api-view",
      });
      t = { view: tela.view, raiz: createRoot(tela.body), ativar: () => tela.ativar() };
      telas[fonte] = t;
    }
    trocarFonte(fonte);
    // A tela de outro negócio fica sem corpo (o estado é um só): nada dela continua lendo nem mostra dado velho.
    (Object.keys(telas) as Fonte[]).forEach((outra) => {
      if (outra !== fonte) flushSync(() => telas[outra]!.raiz.render(null));
    });
    t.ativar();
    abertura += 1;
    const view = t.view;
    flushSync(() => t.raiz.render(<CartaoTela key={fonte} fonte={fonte} abertura={abertura} view={view} />));
  }

  site().CicluzCartaoApi = {
    cards: () =>
      (Object.keys(FONTES) as Fonte[]).map((fonte) => [
        FONTES[fonte].titulo,
        FONTES[fonte].descricao,
        "cartao-api:" + fonte,
      ]),
    abrir: (id: string) => {
      if (ehFonte(id)) abrir(id);
    },
  };
}
