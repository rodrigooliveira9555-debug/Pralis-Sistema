import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { abrirSecaoDeEntradas, site } from "../../site/globais.ts";
import { COR, COR_TEXTO, ComandasTela } from "./ComandasTela.tsx";

// VND - API Vendas Comandas TNP / Sistema Compilart (Entradas › API): publica window.CicluzComandasCreare, que o menu do site chama
// (dist/index.html: menuCardsOf lê cards(); openSection abre "comandas-creare:painel" com abrir("painel")). O endereço
// #/entradas-vendas/api/comandas-creare-painel e o atalho CMD do menu rápido passam pelo mesmo cartão. Moldura das telas do Compras
// (CicluzComprasUI.criarTela, com as classes de Vendas dos PDVs), criada na primeira abertura; o React desenha o corpo.
// Antes: dist/comandas-creare/ (dados.js, detalhe.js, tela.js e comandas-creare.css), removida na migração de 12/12/2026.

const TITULO = "VND - API Vendas Comandas TNP / Sistema Compilart";
const ICONE = '<path d="M7 3h10l1 18-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>';
const CARDS = [
  [TITULO, "Comandas do CREARE ao vivo: abertas, puxadas no caixa, abandonadas e pagas", "comandas-creare:painel"],
];

export function montarComandasCreare() {
  let tela: { view: HTMLElement; body: HTMLElement; ativar(): void } | null = null;
  let raiz: Root | null = null;
  let abertura = 0;

  function abrirPainel() {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (U.ICONES && !U.ICONES["comandasCreare"]) U.ICONES["comandasCreare"] = ICONE;
    if (!tela) {
      tela = U.criarTela({
        id: "comandas-creare-view",
        titulo: TITULO,
        caminho: "Entradas · Vendas / Faturamento / API / " + TITULO,
        icone: "comandasCreare",
        voltar: () => abrirSecaoDeEntradas("API", COR),
        cor: COR,
        corTexto: COR_TEXTO,
        classe: "vendas-pdv-view comandas-creare-view",
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    abertura += 1;
    const view = tela.view;
    flushSync(() => raiz!.render(<ComandasTela abertura={abertura} view={view} />));
  }

  site().CicluzComandasCreare = {
    cards: () => CARDS.map((c) => [...c]),
    abrir: (id: string) => {
      if (id === "painel") abrirPainel();
    },
  };
}
