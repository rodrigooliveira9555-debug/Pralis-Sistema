// Caixa — Monitor de comandas: regras puras (dist/caixa/comandas-regras.js), Especificação do Módulo de Vendas item 4.5 (P-66).
const assert = require('node:assert/strict');
const R = require('../dist/caixa/comandas-regras.js');
let n = 0; const ok = (f) => { f(); n++; };

const c = (numero, inicio, fim, pdv = 'P1') => ({ numero, pdv, inicio, fim });

ok(() => { // tempo da comanda: do primeiro produto até o pagamento; aberta conta até agora
  assert.equal(R.minutosDe(c(1, 10, 25), 100), 15);
  assert.equal(R.minutosDe(c(2, 90, null), 100), 10);
  assert.equal(R.minutosDe(c(3, 50, 40), 100), 0); // nunca negativo
});
ok(() => { // o tempo médio é só das comandas pagas; sem nenhuma paga não há média
  assert.equal(R.tempoMedio([c(1, 0, 10), c(2, 0, 20), c(3, 5, null)]), 15);
  assert.equal(R.tempoMedio([c(3, 5, null)]), null);
  assert.equal(R.tempoMedio([]), null);
  assert.equal(R.tempoMedio(undefined), null);
});
ok(() => { // alerta = acima da média; igual à média não alerta; aberta que passou da média alerta; sem média, nada
  const l = [c(1, 0, 10), c(2, 0, 20), c(3, 0, 15), c(4, 70, null), c(5, 99, null)]; // média das pagas = 15; agora = 100
  assert.deepEqual(R.excedidas(l, 100).map((x) => x.numero), [2, 4]); // 20 min e 30 min (aberta); 15 = média não alerta; 1 min não alerta
  assert.deepEqual(R.excedidas([c(9, 0, null)], 100), []); // sem comanda paga não há média
  assert.deepEqual(R.excedidas(l, 100, 40), []); // média informada de fora também vale
});
ok(() => { // textos do alerta: "Comanda N com mais de T minutos" e "X comandas com tempo excedido"
  assert.equal(R.textoAlerta(c(214, 0, 30), 12.33), 'Comanda 214 com mais de 12 minutos');
  assert.equal(R.textoAlerta(c(7, 0, 5), 1.4), 'Comanda 7 com mais de 1 minuto');
  assert.equal(R.textoAlerta(c(7, 0, 5), 0.4), 'Comanda 7 com mais de 1 minuto'); // piso de 1 minuto
  assert.equal(R.textoResumo(1), '1 comanda com tempo excedido');
  assert.equal(R.textoResumo(3), '3 comandas com tempo excedido');
});
console.log('caixa-comandas-regras: ' + n + ' grupos de verificação ok');
