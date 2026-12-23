// Saídas · Despesas › API › DES - API Dados Contábeis TNP / Contabilidade Conplus. Vira dist/react/base-conplus.js
// (servidor/scripts/gerar-telas-dp.mjs), no lugar de dist/conplus/tela.js (23/12/2026).
// A tela é do S2 (cabeçalho com o caminho, barra de baixo, Voltar para Saídas › API), igual às outras telas de API (Marco, 04/12/2026: "a
// tela certa é assim", apontando VND - API Cartões HORA / Stone). O conteúdo é a área ConPlus em React (servidor/telas/src/paginas/conplus),
// com os dados no servidor: o S2 importa /novo/embutida/conplus.js e monta a área no corpo da tela, numa sombra (Shadow DOM) que separa os
// dois estilos.
import type { UI } from "./ui/index.ts";
import type { Tela } from "./ui/telas.ts";

declare const sections: [string, ...unknown[]][];
declare const openSection: (menu: string, setor: string, tipo: string, cor: string) => void;

const TITULO = "DES - API Dados Contábeis TNP / Contabilidade Conplus";
const COR = "#ef4444";
const COR_TEXTO = "#9c1c1c";
const MODULO = "/novo/embutida/conplus.js";

type ModuloConplus = { montar(caixa: HTMLElement): () => void };

function ligarConplus(U: typeof UI) {
  const { el } = U;
  U.ICONES["conplus"] =
    '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/><path d="M3 9h4M3 13h4M3 17h4"/>';
  let tela: Tela | null = null;
  let desmontar: (() => void) | null = null;

  function falhou(corpo: HTMLElement) {
    const aviso = el("div", "compras-vazio");
    aviso.setAttribute("role", "alert");
    aviso.append(
      el("b", null, "Não foi possível abrir a área ConPlus"),
      el("span", null, "Confira a internet e tente de novo."),
    );
    aviso.append(U.botao("Tentar de novo", () => void montar(corpo)));
    corpo.replaceChildren(aviso);
  }

  async function montar(corpo: HTMLElement) {
    desmontar?.();
    desmontar = null;
    const carregando = el("p", "compras-vazio", "Carregando…");
    carregando.setAttribute("role", "status");
    corpo.replaceChildren(carregando);
    try {
      const modulo = (await import(/* @vite-ignore */ MODULO)) as ModuloConplus;
      const caixa = el("div", "conplus-embutida");
      corpo.replaceChildren(caixa);
      desmontar = modulo.montar(caixa);
    } catch (e) {
      console.error("ConPlus:", e);
      falhou(corpo);
    }
  }

  function abrir() {
    tela ??= U.criarTela({
      id: "conplus-view",
      titulo: TITULO,
      caminho: "Saídas · Despesas / Custos / API / " + TITULO,
      icone: "conplus",
      voltar: () => openSection(sections[2]![0], "API", "tree", COR),
      cor: COR,
      corTexto: COR_TEXTO,
      classe: "conplus-view",
    });
    tela.ativar();
    // Monta de novo a cada abertura: códigos, contratos e eventos vêm frescos do servidor.
    void montar(tela.body);
  }

  Object.assign(window, {
    CicluzConplus: {
      cards: () => [
        [
          TITULO,
          "Troca com o DP da ConPlus por arquivo: admissão, eventos do mês, códigos, colaboradores e retorno",
          "conplus:area",
        ],
      ],
      abrir,
    },
  });
}

const pecas = (window as { CicluzComprasUI?: unknown }).CicluzComprasUI as typeof UI | undefined;
if (pecas) ligarConplus(pecas);
