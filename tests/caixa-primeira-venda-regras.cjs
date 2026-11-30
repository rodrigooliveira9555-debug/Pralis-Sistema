// Caixa — Primeira venda do PDV e início das vendas: regras puras (dist/caixa/primeira-venda-regras.js), P-66 item 1.
const assert = require('node:assert/strict');
const R = require('../dist/caixa/primeira-venda-regras.js');
let n = 0; const ok = (f) => { f(); n++; };

ok(() => { // horas: validação e conversões
  assert.equal(R.horaValida('06:00'), true);
  ['6:00', '24:00', '09:60', '', null, 'abc'].forEach((x) => assert.equal(R.horaValida(x), false, String(x)));
  assert.equal(R.min('09:30'), 570);
  assert.equal(R.hhmm(570), '09:30');
  assert.equal(R.hhmm(-5), '00:00');
});
ok(() => { // instante da API (com fuso) vira hora de Brasília
  assert.equal(R.horaDeInstante('2026-11-30T09:12:30-03:00'), '09:12');
  assert.equal(R.horaDeInstante('2026-11-30T12:12:00Z'), '09:12');
  assert.equal(R.horaDeInstante('2026-11-30T00:05:00-03:00'), '00:05');
  assert.equal(R.horaDeInstante('lixo'), '');
  assert.equal(R.horaDeInstante(null), '');
});
ok(() => { // a primeira venda do PDV vale como início, sem teto de 60 min (abertura às 9h, primeira venda às 6h)
  assert.equal(R.inicioDasVendas({ primeira: '06:00', abertura: '09:00' }), '06:00');
  assert.equal(R.inicioDasVendas({ primeira: '08:59', abertura: '09:00' }), '08:59');
});
ok(() => { // sem venda antes da abertura (ou venda só depois dela): o início é a abertura
  assert.equal(R.inicioDasVendas({ primeira: '', abertura: '09:00' }), '09:00');
  assert.equal(R.inicioDasVendas({ primeira: null, abertura: '09:00' }), '09:00');
  assert.equal(R.inicioDasVendas({ primeira: '09:30', abertura: '09:00' }), '09:00');
});
ok(() => { // piso: nunca antes do minuto seguinte ao fechamento do caixa anterior do mesmo PDV
  const sete = R.min('07:00');
  assert.equal(R.inicioDasVendas({ primeira: '06:30', abertura: '09:00', piso: sete }), '07:01');
  assert.equal(R.inicioDasVendas({ primeira: '07:00', abertura: '09:00', piso: sete }), '07:01'); // no mesmo minuto também recua para o seguinte
  assert.equal(R.inicioDasVendas({ primeira: '08:00', abertura: '09:00', piso: sete }), '08:00');
  assert.equal(R.inicioDasVendas({ primeira: '06:30', abertura: '07:00', piso: sete }), '07:00'); // o piso passaria da abertura: vale a abertura
});
ok(() => { // a partir de quando pedir à API
  assert.equal(R.apartirDe(R.min('07:00')), '07:01');
  assert.equal(R.apartirDe(null), '');
  assert.equal(R.apartirDe(undefined), '');
});
console.log('caixa-primeira-venda-regras: ' + n + ' grupos de verificação ok');
