import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { abrirSecaoDeEntradas, site } from "../../site/globais.ts";
import { DADOS } from "./dados.ts";
import { abrirPopup } from "./Popup.tsx";
import { COR, COR_TEXTO, VendasTela } from "./VendasTela.tsx";

// VND - API Vendas Geral TNP / Sistema Criare (Entradas › API). Publica, já ao carregar o bundle (antes de extrato-tnp/ e cartao-api/):
//   - window.CicluzVendasPdv: cards() e abrir("relatorio"), que o menu do site chama (dist/index.html: menuCardsOf e openSection com
//     "vendas-pdv:relatorio"); o endereço #/entradas-vendas/api/vendas-pdv-relatorio e o atalho PDV do menu rápido passam pelo mesmo cartão;
//   - window.CicluzVendasPdvPopup: o popup só de leitura (extrato-tnp/detalhe.js, cartao-api/detalhe.js e a Comandas em React);
//   - window.CicluzVendasPdvDados: os dados (groups.js, VND - Grupos de Vendas › Nome histórico, lê estado.opcoes.pdvs).
// Moldura das telas do Compras (CicluzComprasUI.criarTela), criada na primeira abertura; o React desenha o corpo.
// Antes: dist/vendas-pdv/ (dados.js, filtros.js, popup.js e tela.js), removidos na migração de 12/12/2026; vendas-pdv.css continua lá.

const TITULO = "VND - API Vendas Geral TNP / Sistema Criare";
const ICONE = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
const CARDS = [[TITULO, "Vendas do CREARE ao vivo, por PDV, horário e tipo de pagamento", "vendas-pdv:relatorio"]];

export function montarVendasPdv() {
  let tela: { view: HTMLElement; body: HTMLElement; ativar(): void } | null = null;
  let raiz: Root | null = null;
  let abertura = 0;

  function abrirRelatorio() {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (U.ICONES && !U.ICONES["vendasPdv"]) U.ICONES["vendasPdv"] = ICONE;
    if (!tela) {
      tela = U.criarTela({
        id: "vendas-pdv-view",
        titulo: TITULO,
        caminho: "Entradas · Vendas / Faturamento / API / " + TITULO,
        icone: "vendasPdv",
        voltar: () => abrirSecaoDeEntradas("API", COR),
        cor: COR,
        corTexto: COR_TEXTO,
        classe: "vendas-pdv-view",
      });
      raiz = createRoot(tela.body);
    }
    tela.ativar();
    abertura += 1;
    const view = tela.view;
    flushSync(() => raiz!.render(<VendasTela abertura={abertura} view={view} />));
  }

  site().CicluzVendasPdvPopup = { abrir: abrirPopup };
  site().CicluzVendasPdvDados = DADOS;
  site().CicluzVendasPdv = {
    cards: () => CARDS.map((c) => [...c]),
    abrir: (id: string) => {
      if (id === "relatorio") abrirRelatorio();
    },
  };
}
