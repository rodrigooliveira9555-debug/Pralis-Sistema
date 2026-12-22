import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { abrirSecaoDeTransferencias, siteVendasCaixa, type ExtratoTnpDoSite } from "../../site/globais-vendas-caixa.ts";
import { COR, COR_TEXTO, ExtratoTela } from "./ExtratoTela.tsx";
import { estado, trocarFonte } from "./dados.ts";
import type { Fonte } from "./tipos.ts";

// CNT - API Open Finance TNP / HORA / LI (Transferências › API; até 28/11/2026 morava em Resultados › API). Publica window.CicluzExtratoTnp,
// que o menu do site chama (dist/index.html: menuCardsOf lê cards(); openSection abre "extrato-tnp:<cartão>" com abrir(cartão)). Uma tela
// por empresa, na moldura das telas do Compras (CicluzComprasUI.criarTela), criada na primeira abertura; o React desenha o corpo. O detalhe
// usa o popup das Vendas dos PDVs (vendas-pdv/Popup.tsx).
// Antes: dist/extrato-tnp/ (dados.js, filtros.js, paineis.js, detalhe.js e tela.js), removidos na migração de 22/12/2026; extrato-tnp.css fica.

const ICONE = '<path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>';
// O cartão da TNP continua "extrato-tnp:extrato" (endereço e acesso já gravados); os outros, "extrato-tnp:<fonte>".
const FONTES: Record<Fonte, { cartao: string; titulo: string; descricao: string; idTela: string }> = {
  tnp: {
    cartao: "extrato",
    titulo: "CNT - API Open Finance TNP / Banco Caixa Econômica",
    descricao: "Conta, poupança e cartão da Caixa PJ da TNP, pelo Meu Pluggy",
    idTela: "extrato-tnp-view",
  },
  hora: {
    cartao: "hora",
    titulo: "CNT - API Open Finance HORA / Banco Bradesco",
    descricao: "Conta, poupança e cartão do Bradesco PJ do restaurante HORA, pelo Meu Pluggy",
    idTela: "extrato-hora-view",
  },
  lisboa: {
    cartao: "lisboa",
    titulo: "CNT - API Open Finance LI / Banco Caixa Econômica",
    descricao: "Contas e cartão da Padaria Lisboa, pelo Meu Pluggy",
    idTela: "extrato-lisboa-view",
  },
};

export function montarExtratoTnp() {
  const telas: Partial<Record<Fonte, { view: HTMLElement; raiz: Root; ativar(): void }>> = {};
  let abertura = 0;

  function abrir(fonte: Fonte) {
    const U = site().CicluzComprasUI;
    if (!U) return;
    if (U.ICONES && !U.ICONES["extratoTnp"]) U.ICONES["extratoTnp"] = ICONE;
    const f = FONTES[fonte];
    // Trocou de empresa: começa do zero (conta, filtros e dados são de cada uma); a mesma empresa continua de onde estava.
    if (estado.fonte !== fonte) trocarFonte(fonte);
    let t = telas[fonte];
    if (!t) {
      const tela = U.criarTela({
        id: f.idTela,
        titulo: f.titulo,
        caminho: "Transferências · Contas / Locais / API / " + f.titulo,
        icone: "extratoTnp",
        voltar: () => abrirSecaoDeTransferencias("API", COR),
        cor: COR,
        corTexto: COR_TEXTO,
        classe: "extrato-tnp-view",
      });
      t = { view: tela.view, raiz: createRoot(tela.body), ativar: () => tela.ativar() };
      telas[fonte] = t;
    }
    // A tela de outra empresa fica sem corpo (o estado é um só): nada dela continua lendo nem mostra dado velho.
    (Object.keys(telas) as Fonte[]).forEach((outra) => {
      if (outra !== fonte) flushSync(() => telas[outra]!.raiz.render(null));
    });
    t.ativar();
    abertura += 1;
    const view = t.view;
    flushSync(() => t.raiz.render(<ExtratoTela key={abertura} fonte={fonte} view={view} />));
  }

  const ponte: ExtratoTnpDoSite = {
    cards: () =>
      (Object.keys(FONTES) as Fonte[]).map((k) => [
        FONTES[k].titulo,
        FONTES[k].descricao,
        "extrato-tnp:" + FONTES[k].cartao,
      ]),
    abrir: (cartao: string) => {
      const fonte = (Object.keys(FONTES) as Fonte[]).find((k) => FONTES[k].cartao === cartao);
      if (fonte) abrir(fonte);
    },
  };
  siteVendasCaixa().CicluzExtratoTnp = ponte;
}
