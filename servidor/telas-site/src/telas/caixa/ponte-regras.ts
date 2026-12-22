import * as AberturaRegras from "@cicluz/shared/caixa/abertura-regras.ts";
import * as ComandasRegras from "@cicluz/shared/caixa/comandas-regras.ts";
import * as GerenteRegras from "@cicluz/shared/caixa/gerente-regras.ts";
import * as PrimeiraVendaRegras from "@cicluz/shared/caixa/primeira-venda-regras.ts";
import * as TotaisPdvRegras from "@cicluz/shared/caixa/totais-pdv-regras.ts";

// Caixa/Vendas — as regras puras do Caixa, que saíram de dist/caixa/*-regras.js para servidor/shared/src/caixa/ (22/12/2026). Enquanto as
// telas do Caixa ainda estão em JavaScript (dist/caixa/), este bundle publica as mesmas regras com os mesmos nomes de antes. O bundle
// carrega antes dos scripts do Caixa (dist/index.html), então inicio-vendas.js, dados.js, abertura.js e os outros já as encontram ao
// carregar. Cada tela do Caixa que virar React importa do shared direto; a última a sair apaga esta ponte.

type JanelaDoCaixa = Window & {
  CicluzCaixaAberturaRegras?: typeof AberturaRegras;
  CicluzCaixaPrimeiraVendaRegras?: typeof PrimeiraVendaRegras;
  CicluzCaixaTotaisPdvRegras?: typeof TotaisPdvRegras;
  CicluzCaixaComandasRegras?: typeof ComandasRegras;
  CicluzCaixaGerenteRegras?: typeof GerenteRegras;
};

export function publicarRegrasDoCaixa() {
  const w = window as JanelaDoCaixa;
  w.CicluzCaixaAberturaRegras = { ...AberturaRegras };
  w.CicluzCaixaPrimeiraVendaRegras = { ...PrimeiraVendaRegras };
  w.CicluzCaixaTotaisPdvRegras = { ...TotaisPdvRegras };
  w.CicluzCaixaComandasRegras = { ...ComandasRegras };
  w.CicluzCaixaGerenteRegras = { ...GerenteRegras };
}
