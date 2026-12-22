// Configurações → Diversos → Salário Mínimo Vigente: regras puras (dist/acessos/salario-minimo-dominio.js, gerado de
// servidor/shared/src/salario-minimo.ts). Eram as de compras/dominio.js (os mesmos casos que estavam em tests/compras-dominio.cjs).
const assert = require('node:assert/strict');
const d = require('../dist/acessos/salario-minimo-dominio.js');
let n = 0; const ok = (f) => { f(); n++; };

// Salário mínimo vigente e conversão percentual × valor (18/11/2026)
ok(() => {
  const lista = [{ id: 'a', valorCentavos: 100000, inicio: '2026-01-01' }, { id: 'b', valorCentavos: 120000, inicio: '2027-01-01' }, { id: 'c', valorCentavos: 90000, inicio: '2025-01-01' }];
  assert.equal(d.vigente(lista, '2026-11-18').id, 'a');
  assert.equal(d.vigente(lista, '2027-01-01').id, 'b'); // vale a partir do próprio dia de início
  assert.equal(d.vigente(lista, '2025-06-01').id, 'c');
  assert.equal(d.vigente(lista, '2024-12-31'), null);
  assert.equal(d.vigente([], '2026-11-18'), null);
  assert.equal(d.vigente([{ id: 'x', valorCentavos: 0, inicio: '2026-01-01' }, { id: 'y', valorCentavos: 100, inicio: 'ontem' }], '2026-11-18'), null);
  // percentual → valor (centavos, arredondado ao centavo)
  assert.equal(d.valorDoPercentual(100000, 50), 50000);
  assert.equal(d.valorDoPercentual(100000, 150), 150000);
  assert.equal(d.valorDoPercentual(151800, 33.33), 50595); // 505,9494 → 505,95
  assert.equal(d.valorDoPercentual(100001, 50), 50001); // 500,005 → 500,01
  assert.equal(d.valorDoPercentual(null, 50), null);
  assert.equal(d.valorDoPercentual(100000, 0), null);
  assert.equal(d.valorDoPercentual(100000, NaN), null);
  // valor → percentual (duas casas)
  assert.equal(d.percentualDoValor(50000, 100000), 50);
  assert.equal(d.percentualDoValor(50595, 151800), 33.33);
  assert.equal(d.percentualDoValor(151800, 151800), 100);
  assert.equal(d.percentualDoValor(0, 100000), null);
  assert.equal(d.percentualDoValor(50000, 0), null);
  // cadastro do valor
  assert.equal(d.validar({ id: 'n', valorCentavos: 100000, inicio: '2026-06-01' }, lista), '');
  assert.match(d.validar({ id: 'n', valorCentavos: 0, inicio: '2026-06-01' }, lista), /valor/);
  assert.match(d.validar({ id: 'n', valorCentavos: 100000, inicio: '2026-02-30' }, lista), /início/);
  assert.match(d.validar({ id: 'n', valorCentavos: 100000, inicio: '2026-01-01' }, lista), /Já existe/);
  assert.equal(d.validar({ id: 'a', valorCentavos: 110000, inicio: '2026-01-01' }, lista), ''); // editar o próprio
  // ano de referência e fim da vigência (19/11/2026)
  assert.equal(d.validar({ id: 'n', valorCentavos: 100000, inicio: '2026-06-01', ano: 2026, fim: '2026-12-31' }, lista), '');
  assert.match(d.validar({ id: 'n', valorCentavos: 100000, inicio: '2026-06-01', ano: 26 }, lista), /ano de referência/);
  assert.match(d.validar({ id: 'n', valorCentavos: 100000, inicio: '2026-06-01', ano: 2026, fim: '2026-05-31' }, lista), /antes do início/);
  assert.match(d.validar({ id: 'n', valorCentavos: 100000, inicio: '2026-06-01', ano: 2030 }, [{ id: 'z', valorCentavos: 1, inicio: '2030-01-01', ano: 2030 }]), /Já existe um valor para o ano/);
  // alerta: só depois do fim previsto e sem valor mais novo; o vigente continua sendo o anterior
  const comFim = [{ id: 'p', valorCentavos: 100000, inicio: '2025-01-01', fim: '2025-12-31', ano: 2025 }];
  assert.equal(d.alerta(comFim, '2025-12-31'), '');
  assert.match(d.alerta(comFim, '2026-01-01'), /terminou em 31\/12\/2025/);
  assert.equal(d.vigente(comFim, '2026-03-01').id, 'p');
  assert.equal(d.alerta([...comFim, { id: 'q', valorCentavos: 110000, inicio: '2026-01-01', ano: 2026 }], '2026-03-01'), '');
  assert.equal(d.alerta([{ id: 's', valorCentavos: 100000, inicio: '2025-01-01' }], '2030-01-01'), ''); // sem fim informado, sem alerta
});

ok(() => { // hoje no fuso do negócio e a situação de cada valor
  assert.equal(d.hojeNoNegocio(new Date('2026-12-23T02:30:00Z')), '2026-12-22'); // 23h30 em São Paulo ainda é dia 22
  const lista = [{ id: 'a', valorCentavos: 100000, inicio: '2026-01-01' }, { id: 'b', valorCentavos: 120000, inicio: '2027-01-01' }];
  const v = d.vigente(lista, '2026-12-22');
  assert.deepEqual(lista.map((x) => d.situacao(x, v, '2026-12-22')), ['Vigente', 'Futuro']);
  assert.equal(d.contador(1), '1 valor cadastrado');
  assert.equal(d.contador(2), '2 valores cadastrados');
});

console.log('salario-minimo-dominio: ' + n + ' grupos de verificações passaram');
