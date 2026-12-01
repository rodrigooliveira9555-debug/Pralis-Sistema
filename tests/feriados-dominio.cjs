// Configurações → Empresa → Feriados: regras puras (dist/acessos/feriados-dominio.js).
const assert = require('node:assert/strict');
const F = require('../dist/acessos/feriados-dominio.js');
let n = 0; const ok = (f) => { f(); n++; };

ok(() => { // data de calendário real
  assert.equal(F.dataValida('2026-12-25'), true);
  assert.equal(F.dataValida('2028-02-29'), true);
  assert.equal(F.dataValida('2026-02-29'), false);
  assert.equal(F.dataValida('2026-13-01'), false);
  assert.equal(F.dataValida('25/12/2026'), false);
  assert.equal(F.dataValida(''), false);
  assert.equal(F.dataValida(null), false);
});
ok(() => { // validar: data, nome, tamanho e data repetida (só entre os ativos; o próprio feriado em edição não conta)
  const lista = [{ id: 'a', date: '2026-12-25', name: 'Natal' }, { id: 'b', date: '2026-12-08', name: 'Velho', cancelledAt: '2026-11-01T00:00:00Z' }];
  assert.equal(F.validar({ date: '2026-12-26', name: 'Dia extra' }, lista), '');
  assert.match(F.validar({ date: '', name: 'X1' }, lista), /data/i);
  assert.match(F.validar({ date: '2026-12-26', name: ' ' }, lista), /nome/i);
  assert.match(F.validar({ date: '2026-12-26', name: 'x'.repeat(61) }, lista), /60/);
  assert.match(F.validar({ date: '2026-12-25', name: 'Outro' }, lista), /Natal/); // já existe nesta data
  assert.equal(F.validar({ date: '2026-12-25', name: 'Natal do Senhor' }, lista, 'a'), ''); // editando o próprio
  assert.equal(F.validar({ date: '2026-12-08', name: 'Imaculada' }, lista), ''); // a data do cancelado fica livre
});
ok(() => { // ativos, ordem e consulta do dia
  const lista = [{ id: 'a', date: '2026-12-25', name: 'Natal' }, { id: 'b', date: '2026-01-01', name: 'Ano Novo' }, { id: 'c', date: '2026-05-01', name: 'Trabalho', cancelledAt: 'x' }];
  assert.deepEqual(F.ordenados(lista).map((h) => h.id), ['b', 'a']);
  assert.equal(F.noDia(lista, '2026-12-25').name, 'Natal');
  assert.equal(F.noDia(lista, '2026-05-01'), null); // cancelado não vale
  assert.equal(F.noDia(lista, '2026-07-07'), null);
  assert.equal(F.noDia(null, '2026-12-25'), null);
  assert.deepEqual(F.ordenados(undefined), []);
});
ok(() => { // 'AAAA-MM-DD' da data local
  assert.equal(F.isoDe(new Date(2026, 11, 1, 23, 59)), '2026-12-01');
  assert.equal(F.isoDe(new Date(2026, 0, 5)), '2026-01-05');
});
console.log('feriados-dominio: ' + n + ' grupos de verificação ok');
