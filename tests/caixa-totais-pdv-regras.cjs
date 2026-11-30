// Caixa — Totais do PDV vindos da API de vendas: regras puras (dist/caixa/totais-pdv-regras.js), P-66.
const assert = require('node:assert/strict');
const R = require('../dist/caixa/totais-pdv-regras.js');
let n = 0; const ok = (f) => { f(); n++; };

ok(() => { // cada linha da API cai numa das cinco formas pela categoria ou pelo nome (sem acento, sem maiúscula)
  assert.equal(R.formaDaCasca({ categoriaFechamentoCaixa: 'dinheiro', formaPagamento: 'Dinheiro' }), 'dinheiro');
  assert.equal(R.formaDaCasca({ categoriaFechamentoCaixa: null, formaPagamento: 'CARTÃO DE CRÉDITO' }), 'credito');
  assert.equal(R.formaDaCasca({ categoriaFechamentoCaixa: null, formaPagamento: 'Cartão Débito' }), 'debito');
  assert.equal(R.formaDaCasca({ categoriaFechamentoCaixa: 'PIX', formaPagamento: 'Transferência' }), 'pix');
  assert.equal(R.formaDaCasca({ categoriaFechamentoCaixa: null, formaPagamento: 'Voucher refeição' }), 'voucher');
});
ok(() => { // o que não casa vai para "outros" (a tela mostra); linha vazia também não quebra
  assert.equal(R.formaDaCasca({ categoriaFechamentoCaixa: null, formaPagamento: 'Cliente (fiado)' }), 'outros');
  assert.equal(R.formaDaCasca({}), 'outros');
  assert.equal(R.formaDaCasca(null), 'outros');
});
ok(() => { // totais em centavos, somados por forma; o total inclui "outros"
  const t = R.totaisDaCasca([
    { formaPagamento: 'Dinheiro', categoriaFechamentoCaixa: 'dinheiro', total: 100.5, quantidade: 3 },
    { formaPagamento: 'Dinheiro', categoriaFechamentoCaixa: 'dinheiro', total: 20, quantidade: 1 },
    { formaPagamento: 'Cartão Crédito', categoriaFechamentoCaixa: null, total: 89.3, quantidade: 2 },
    { formaPagamento: 'Pix', categoriaFechamentoCaixa: 'pix', total: 54.8, quantidade: 3 },
    { formaPagamento: 'Cliente (fiado)', categoriaFechamentoCaixa: null, total: 10, quantidade: 1 },
  ]);
  assert.deepEqual(t, { dinheiro: 12050, credito: 8930, debito: 0, pix: 5480, voucher: 0, outros: 1000, total: 27460 });
});
ok(() => { // sem linhas: tudo zero; valor sujo vira zero; reais com centavos quebrados arredondam
  assert.deepEqual(R.totaisDaCasca([]), { dinheiro: 0, credito: 0, debito: 0, pix: 0, voucher: 0, outros: 0, total: 0 });
  assert.equal(R.totaisDaCasca(undefined).total, 0);
  assert.equal(R.totaisDaCasca([{ formaPagamento: 'Pix', total: 'lixo' }]).pix, 0);
  assert.equal(R.centavos(0.1 + 0.2), 30);
});
console.log('caixa-totais-pdv-regras: ' + n + ' grupos de verificação ok');
