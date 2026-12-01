// Caixa — Hora de abertura = primeira venda do PDV: regras puras (dist/caixa/primeira-venda-regras.js), P-66 item 1.
const assert = require('node:assert/strict');
const R = require('../dist/caixa/primeira-venda-regras.js');
let n = 0; const ok = (f) => { f(); n++; };

ok(() => { // horas: validação (com ou sem segundos) e conversões
  assert.equal(R.horaValida('06:00'), true);
  assert.equal(R.horaValida('06:19:25'), true);
  ['6:00', '24:00', '09:60', '09:30:60', '', null, 'abc'].forEach((x) => assert.equal(R.horaValida(x), false, String(x)));
  assert.equal(R.min('09:30'), 570);
  assert.equal(R.min('09:30:45'), 570); // minutos ignoram os segundos
  assert.equal(R.seg('09:30:45'), 34245);
  assert.equal(R.seg('09:30'), 34200);
  assert.equal(R.hhmm(570), '09:30');
  assert.equal(R.hhmmss(34245), '09:30:45');
  assert.equal(R.hhmmss(-5), '00:00:00');
});
ok(() => { // instante da API (com fuso) vira hora de Brasília em HH:MM:SS, como no relatório da API
  assert.equal(R.horaDeInstante('2026-11-30T09:12:30-03:00'), '09:12:30');
  assert.equal(R.horaDeInstante('2026-11-30T12:12:05Z'), '09:12:05');
  assert.equal(R.horaDeInstante('2026-11-30T00:05:00-03:00'), '00:05:00');
  assert.equal(R.horaDeInstante('lixo'), '');
  assert.equal(R.horaDeInstante(null), '');
});
ok(() => { // a primeira venda do PDV é a hora de abertura, sem teto de 60 min (abertura às 9h, primeira venda às 6h vale 6h)
  assert.equal(R.horaDeAbertura({ primeira: '06:19:25', agora: '14:42:10' }), '06:19:25');
  assert.equal(R.horaDeAbertura({ primeira: '06:00', agora: '09:00:00' }), '06:00:00');
  assert.equal(R.horaDeAbertura({ primeira: '08:59:59', agora: '09:00:00' }), '08:59:59');
});
ok(() => { // sem venda do PDV na API, vale a hora atual (sempre com segundos)
  assert.equal(R.horaDeAbertura({ primeira: '', agora: '09:00:07' }), '09:00:07');
  assert.equal(R.horaDeAbertura({ primeira: null, agora: '09:00:07' }), '09:00:07');
  assert.equal(R.horaDeAbertura({ primeira: 'lixo', agora: '09:00:07' }), '09:00:07');
  assert.equal(R.horaDeAbertura({ primeira: '', agora: '09:00' }), '09:00:00');
});
ok(() => { // nunca depois de agora
  assert.equal(R.horaDeAbertura({ primeira: '09:30:00', agora: '09:00:00' }), '09:00:00');
});
ok(() => { // piso: nunca antes do minuto seguinte ao fechamento do caixa anterior do mesmo PDV
  const sete = R.min('07:00');
  assert.equal(R.horaDeAbertura({ primeira: '06:30:10', agora: '09:00:00', piso: sete }), '07:01:00');
  assert.equal(R.horaDeAbertura({ primeira: '07:00:59', agora: '09:00:00', piso: sete }), '07:01:00'); // no mesmo minuto também recua para o seguinte
  assert.equal(R.horaDeAbertura({ primeira: '07:01:00', agora: '09:00:00', piso: sete }), '07:01:00');
  assert.equal(R.horaDeAbertura({ primeira: '08:00:30', agora: '09:00:00', piso: sete }), '08:00:30');
  assert.equal(R.horaDeAbertura({ primeira: '06:30:00', agora: '07:00:30', piso: sete }), '07:00:30'); // o piso passaria de agora: vale agora
});
ok(() => { // a partir de quando pedir à API
  assert.equal(R.apartirDe(R.min('07:00')), '07:01');
  assert.equal(R.apartirDe(null), '');
  assert.equal(R.apartirDe(undefined), '');
});
ok(() => { // janela da Vendas dos PDVs: início = primeira venda do PDV (se existe); fim = fecha do horário do caixa
  assert.deepEqual(R.janelaDoTurno({ abre: '06:00', fecha: '13:59', primeira: '06:13:48' }), { inicio: '06:13', fim: '13:59', daPrimeiraVenda: true });
  assert.deepEqual(R.janelaDoTurno({ abre: '06:00', fecha: '13:59', primeira: '05:50:02' }), { inicio: '05:50', fim: '13:59', daPrimeiraVenda: true }); // antes do abre: vale a primeira venda
  assert.deepEqual(R.janelaDoTurno({ abre: '06:00', fecha: '13:59', primeira: '' }), { inicio: '06:00', fim: '13:59', daPrimeiraVenda: false }); // sem venda: o horário do caixa
  assert.deepEqual(R.janelaDoTurno({ abre: '06:00', fecha: '13:59', primeira: null }), { inicio: '06:00', fim: '13:59', daPrimeiraVenda: false });
  assert.deepEqual(R.janelaDoTurno({ abre: '06:00', fecha: '13:59', primeira: 'lixo' }), { inicio: '06:00', fim: '13:59', daPrimeiraVenda: false });
  assert.deepEqual(R.janelaDoTurno({ abre: '06:00', fecha: '13:59', primeira: '14:10:00' }), { inicio: '06:00', fim: '13:59', daPrimeiraVenda: false }); // primeira venda depois do fecha: o PDV não vendeu no turno
  assert.deepEqual(R.janelaDoTurno({ abre: '13:59', fecha: '22:00', primeira: '14:02:30' }), { inicio: '14:02', fim: '22:00', daPrimeiraVenda: true }); // turno da tarde
});
console.log('caixa-primeira-venda-regras: ' + n + ' grupos de verificação ok');
