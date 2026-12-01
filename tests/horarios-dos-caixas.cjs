// Horário de funcionamento dos caixas PDV: regras puras (dist/compras/horarios-dos-caixas.js).
const assert = require('node:assert/strict');
const C = require('../dist/compras/horarios-dos-caixas.js');
const H = require('../dist/acessos/horarios-empresa-dominio.js');
let n = 0; const ok = (f) => { f(); n++; };

const quadro = (porDia) => { const d = H.vazio(); Object.entries(porDia).forEach(([k, v]) => { Object.assign(d.dias[k], v); }); return d; };
const M = { abre: '06:00', fecha: '13:59' }; const T = { abre: '13:59', fecha: '22:00' };

ok(() => { // turno, nome e id do horário de cada caixa
  assert.equal(C.turnoDe('1M'), 'm'); assert.equal(C.turnoDe('4t'), 't'); assert.equal(C.turnoDe(' 2T '), 't');
  ['', 'EMPRESAS', 'IFOOD', '10M', 'MM', '1X', null, undefined].forEach((x) => assert.equal(C.turnoDe(x), '', String(x)));
  assert.equal(C.nomeDoHorario('1m'), 'Caixa 1M');
  assert.equal(C.idDoHorario('3T'), 'hf-caixa-3t'); // id fixo: rodar de novo (ou em outro aparelho sincronizado) não duplica
});
ok(() => { // as três faixas: segunda a sexta (juntas), sábado e feriado, do turno do caixa
  const doc = quadro({ '1': { m: M, t: T }, '2': { m: M, t: T }, '3': { m: M, t: T }, '4': { m: M, t: T }, '5': { m: M, t: T }, '6': { m: { abre: '06:00', fecha: '12:00' }, t: { abre: '12:00', fecha: '18:00' } }, '0': { m: { abre: '07:00', fecha: '12:00' }, t: { abre: '', fecha: '' } }, feriado: { m: { abre: '07:00', fecha: '12:00' }, t: { abre: '08:00', fecha: '14:00' } } });
  assert.deepEqual(C.faixasDoCaixa(doc, 'm'), [{ nome: 'Normal', dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '13:59' }, { nome: 'Sábado', dias: ['6'], abre: '06:00', fecha: '12:00' }, { nome: 'Feriado', dias: ['feriado'], abre: '07:00', fecha: '12:00' }]);
  assert.deepEqual(C.faixasDoCaixa(doc, 'T'), [{ nome: 'Normal', dias: ['1', '2', '3', '4', '5'], abre: '13:59', fecha: '22:00' }, { nome: 'Sábado', dias: ['6'], abre: '12:00', fecha: '18:00' }, { nome: 'Feriado', dias: ['feriado'], abre: '08:00', fecha: '14:00' }]);
  // domingo não entra, mesmo cadastrado
  assert.equal(C.faixasDoCaixa(doc, 'm').some((f) => f.dias.includes('0')), false);
});
ok(() => { // segunda a sexta que não são iguais: cada grupo de dias com a mesma faixa vira uma faixa (nada é inventado)
  const doc = quadro({ '1': { m: M }, '2': { m: M }, '3': { m: M }, '4': { m: M }, '5': { m: { abre: '06:00', fecha: '15:00' } } });
  assert.deepEqual(C.faixasDoCaixa(doc, 'm'), [{ nome: 'Normal', dias: ['1', '2', '3', '4'], abre: '06:00', fecha: '13:59' }, { nome: 'Normal 2', dias: ['5'], abre: '06:00', fecha: '15:00' }]);
});
ok(() => { // dia sem faixa válida não entra; sem nada, lista vazia; turno inválido, vazia
  const so = quadro({ '6': { t: T } });
  assert.deepEqual(C.faixasDoCaixa(so, 't'), [{ nome: 'Sábado', dias: ['6'], abre: '13:59', fecha: '22:00' }]);
  assert.deepEqual(C.faixasDoCaixa(so, 'm'), []);
  assert.deepEqual(C.faixasDoCaixa(H.vazio(), 'm'), []);
  assert.deepEqual(C.faixasDoCaixa(quadro({ '1': { m: { abre: '06:00', fecha: '' } } }), 'm'), []); // só abrir preenchido não vale
  assert.deepEqual(C.faixasDoCaixa(quadro({ '1': { m: { abre: '06:00', fecha: '06:00' } } }), 'm'), []); // abrir e fechar na mesma hora não é horário
  assert.deepEqual(C.faixasDoCaixa(null, 'm'), []); assert.deepEqual(C.faixasDoCaixa(quadro({ '1': { m: M } }), 'x'), []);
});
ok(() => { // fechar depois da meia-noite (hora do dia seguinte) continua válido
  assert.deepEqual(C.faixasDoCaixa(quadro({ '6': { t: { abre: '18:00', fecha: '02:00' } } }), 't'), [{ nome: 'Sábado', dias: ['6'], abre: '18:00', fecha: '02:00' }]);
});
ok(() => { // só roda com as três faixas completas: segunda a sexta (os cinco dias), sábado e feriado
  const cheio = quadro({ '1': { m: M }, '2': { m: M }, '3': { m: M }, '4': { m: M }, '5': { m: M }, '6': { m: M }, feriado: { m: M } });
  assert.equal(C.completo(C.faixasDoCaixa(cheio, 'm')), true);
  assert.equal(C.completo(C.faixasDoCaixa(cheio, 't')), false); // a Tarde está vazia
  assert.equal(C.completo(C.faixasDoCaixa(quadro({ '2': { m: M }, feriado: { m: M } }), 'm')), false); // só terça e feriado
  assert.equal(C.completo(C.faixasDoCaixa(quadro({ '1': { m: M }, '2': { m: M }, '3': { m: M }, '4': { m: M }, '6': { m: M }, feriado: { m: M } }), 'm')), false); // falta a sexta
  assert.equal(C.completo([]), false); assert.equal(C.completo(null), false);
});
ok(() => { // nome da faixa pelos dias (para dar nome aos horários já criados sem nome)
  assert.equal(C.nomeDaFaixa({ dias: ['1', '2', '3', '4', '5'] }), 'Normal');
  assert.equal(C.nomeDaFaixa({ dias: ['6'] }), 'Sábado');
  assert.equal(C.nomeDaFaixa({ dias: ['feriado'] }), 'Feriado');
});
console.log('horarios-dos-caixas: ' + n + ' grupos de verificação ok');
