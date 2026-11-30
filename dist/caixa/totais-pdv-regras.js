/*
 * Caixa — Totais do PDV vindos da API de vendas: regras puras (30/11/2026, Washington, P-66, "cruzar a folha com a API de vendas, sem IA"). Sem DOM e sem armazenamento;
 * testado em tests/caixa-totais-pdv-regras.cjs.
 * A API (VND - API Vendas Geral TNP / CREARE) devolve os totais por forma de pagamento com o nome e a categoria de fechamento do S1. O Fechamento compara cinco formas
 * (Crédito, Débito, Dinheiro, Pix e Voucher): aqui cada linha da API é ligada a uma delas pelas palavras da categoria ou do nome; o que não casa vai para "Outras formas"
 * e a tela mostra (nada some). As palavras são uma LEITURA nossa: o S1 não documenta aqui os valores de categoriaFechamentoCaixa (P-66, a confirmar).
 * A API entrega reais; o Caixa trabalha em centavos.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CicluzCaixaTotaisPdvRegras = api;
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const PALAVRAS = [['dinheiro', ['dinheiro']], ['credito', ['credito']], ['debito', ['debito']], ['pix', ['pix']], ['voucher', ['voucher']]];

  /** A forma do Fechamento (dinheiro, credito, debito, pix, voucher) de uma linha da API; 'outros' se nenhuma palavra casar. */
  function formaDaCasca(linha) {
    const texto = semAcento(linha && linha.categoriaFechamentoCaixa) + ' ' + semAcento(linha && linha.formaPagamento);
    const achada = PALAVRAS.find(([, palavras]) => palavras.some((p) => texto.includes(p)));
    return achada ? achada[0] : 'outros';
  }

  const centavos = (reais) => Math.round((Number(reais) || 0) * 100);

  /** Totais por forma em centavos: { dinheiro, credito, debito, pix, voucher, outros, total }; o total é a soma de tudo (inclusive "outros"). */
  function totaisDaCasca(porFormaPagamento) {
    const t = { dinheiro: 0, credito: 0, debito: 0, pix: 0, voucher: 0, outros: 0 };
    (porFormaPagamento || []).forEach((l) => { t[formaDaCasca(l)] += centavos(l && l.total); });
    t.total = t.dinheiro + t.credito + t.debito + t.pix + t.voucher + t.outros;
    return t;
  }

  return { formaDaCasca, totaisDaCasca, centavos };
}));
