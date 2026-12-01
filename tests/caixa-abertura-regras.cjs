// Caixa — Abertura: regras puras (dist/caixa/abertura-regras.js).
const assert = require('node:assert/strict');
const R = require('../dist/caixa/abertura-regras.js');
let n = 0; const ok = (f) => { f(); n++; };

ok(() => { // o subgrupo de PDV aponta para a conta de posto (Caixa 1M … 4T); outros nomes não são posto
  assert.deepEqual(R.postoDoSubgrupo('1M'), { numero: 1, letra: 'M', turno: 'Manhã', contaId: 'cx-1m' });
  assert.deepEqual(R.postoDoSubgrupo(' 4t '), { numero: 4, letra: 'T', turno: 'Tarde', contaId: 'cx-4t' });
  assert.equal(R.postoDoSubgrupo('2m').contaId, 'cx-2m');
  ['EMPRESAS', 'IFOOD', '1X', 'M1', '', null, undefined, '1MT', 'Caixa 1M'].forEach((x) => assert.equal(R.postoDoSubgrupo(x), null, String(x)));
});
ok(() => { // sufixo do código: só letras e números, maiúsculas, sem acento
  assert.equal(R.sufixoDoSubgrupo('1m'), '1M');
  assert.equal(R.sufixoDoSubgrupo('Vendas Externas'), 'VENDASEXTERNAS');
  assert.equal(R.sufixoDoSubgrupo('Atacadão'), 'ATACADAO');
  assert.equal(R.sufixoDoSubgrupo('  '), 'SG');
  assert.equal(R.sufixoDoSubgrupo(null), 'SG');
});
ok(() => { // identificador: CX-AAAAMMDD-<subgrupo>-NNN, único por dia e subgrupo
  const d = new Date(2026, 10, 27, 5, 55);
  assert.equal(R.codigoDoCaixa({ data: d, subgrupo: '1M' }), 'CX-20261127-1M-001');
  assert.equal(R.codigoDoCaixa({ data: '2026-11-27', subgrupo: '1m', existentes: [] }), 'CX-20261127-1M-001');
  assert.equal(R.codigoDoCaixa({ data: d, subgrupo: '1M', existentes: ['CX-20261127-1M-001'] }), 'CX-20261127-1M-002');
  assert.equal(R.codigoDoCaixa({ data: d, subgrupo: '1M', existentes: ['CX-20261127-1M-001', 'CX-20261127-1M-007', 'CX-20261127-1M-003'] }), 'CX-20261127-1M-008');
  // outro subgrupo, outro dia e códigos que não seguem o formato não contam
  assert.equal(R.codigoDoCaixa({ data: d, subgrupo: '1T', existentes: ['CX-20261127-1M-005'] }), 'CX-20261127-1T-001');
  assert.equal(R.codigoDoCaixa({ data: d, subgrupo: '1M', existentes: ['CX-20261126-1M-004', 'cx-90', undefined, 'CX-20261127-1M-abc'] }), 'CX-20261127-1M-001');
  assert.equal(R.codigoDoCaixa({ data: d, subgrupo: '1M', existentes: ['CX-20261127-1M-999'] }), 'CX-20261127-1M-1000');
});
ok(() => { // horário de referência: só com os dois horários válidos; fechar antes de abrir = dia seguinte
  assert.equal(R.horarioDeReferencia('06:00', '14:00'), '06:00 às 14:00');
  assert.equal(R.horarioDeReferencia('22:00', '06:00'), '22:00 às 06:00 (dia seguinte)');
  ['', undefined, null].forEach((x) => assert.equal(R.horarioDeReferencia(x, '14:00'), ''));
  assert.equal(R.horarioDeReferencia('06:00', ''), '');
  assert.equal(R.horarioDeReferencia('6:00', '14:00'), '');
  assert.equal(R.horarioDeReferencia('25:00', '14:00'), '');
});
ok(() => { // horário cadastrado para o dia da semana e o turno (Horários Empresa: dias × m/t/f; 0 = domingo)
  const doc = { dias: {
    '1': { m: { abre: '06:00', fecha: '13:51' }, t: { abre: '13:51', fecha: '22:00' }, f: { abre: '06:00', fecha: '22:00' } },
    '0': { m: { abre: '06:00', fecha: '12:30' }, t: { abre: '', fecha: '' }, f: { abre: '', fecha: '' } },
  } };
  const segunda = new Date(2026, 10, 23); // 23/11/2026 é segunda-feira
  const domingo = new Date(2026, 10, 29);
  assert.equal(segunda.getDay(), 1); assert.equal(domingo.getDay(), 0);
  assert.deepEqual(R.faixaDoDia(doc, segunda, 'M'), { abre: '06:00', fecha: '13:51' });
  assert.deepEqual(R.faixaDoDia(doc, segunda, 't'), { abre: '13:51', fecha: '22:00' });
  assert.deepEqual(R.faixaDoDia(doc, domingo, 'M'), { abre: '06:00', fecha: '12:30' });
  assert.equal(R.faixaDoDia(doc, domingo, 'T'), null); // tarde de domingo sem horário
  assert.equal(R.faixaDoDia(doc, new Date(2026, 10, 24), 'M'), null); // terça não cadastrada
  assert.equal(R.faixaDoDia(doc, segunda, 'F'), null); // só turno M ou T
  assert.equal(R.faixaDoDia(doc, segunda, ''), null);
  assert.equal(R.faixaDoDia(null, segunda, 'M'), null);
  assert.equal(R.faixaDoDia({}, segunda, 'M'), null);
  assert.deepEqual(R.faixaDoDia(doc, '1', 'M'), { abre: '06:00', fecha: '13:51' }); // o dia também pode vir como chave
  assert.equal(R.faixaDoDia({ dias: { '1': { m: { abre: '6:00', fecha: '13:51' } } } }, segunda, 'M'), null); // hora fora do formato
});
ok(() => { // feriado cadastrado: primeiro se olha o dia; sendo feriado, vale SÓ a faixa Feriado, nos dois turnos, sem cair no dia da semana (Washington, 01/12/2026, dúvida 6)
  const terca = new Date(2026, 11, 1);
  const doc = { dias: { '2': { m: { abre: '06:00', fecha: '13:51' }, t: { abre: '13:51', fecha: '22:00' } }, feriado: { m: { abre: '07:00', fecha: '12:00' }, t: { abre: '', fecha: '' } } } };
  assert.deepEqual(R.faixaDoDia(doc, terca, 'M', true), { abre: '07:00', fecha: '12:00', doFeriado: true });
  assert.deepEqual(R.faixaDoDia(doc, terca, 'M', false), { abre: '06:00', fecha: '13:51' });
  assert.deepEqual(R.faixaDoDia(doc, terca, 'M'), { abre: '06:00', fecha: '13:51' }); // sem o quarto argumento: dia da semana
  assert.equal(R.faixaDoDia(doc, terca, 'T', true), null); // feriado sem faixa de tarde: não cai no dia da semana (a linha Feriado sempre tem os dois turnos)
  const docFer = { dias: { '2': { m: { abre: '06:00', fecha: '13:51' }, t: { abre: '13:51', fecha: '22:00' } }, feriado: { m: { abre: '07:00', fecha: '12:00' }, t: { abre: '08:00', fecha: '14:00' } } } };
  assert.deepEqual(R.faixaDoDia(docFer, terca, 'M', true), { abre: '07:00', fecha: '12:00', doFeriado: true }); // os dois turnos do feriado
  assert.deepEqual(R.faixaDoDia(docFer, terca, 'T', true), { abre: '08:00', fecha: '14:00', doFeriado: true });
  assert.equal(R.faixaDoDia({ dias: { feriado: { m: { abre: '07:00', fecha: '12:00' } } } }, terca, 'M', true).doFeriado, true);
  const h = { ativo: true, faixas: [{ dias: ['2'], abre: '06:00', fecha: '20:00' }, { dias: ['feriado'], abre: '08:00', fecha: '14:00' }] };
  assert.deepEqual(R.faixaDoHorario(h, terca, true), { abre: '08:00', fecha: '14:00', doFeriado: true });
  assert.deepEqual(R.faixaDoHorario(h, terca, false), { abre: '06:00', fecha: '20:00' });
  assert.equal(R.faixaDoHorario({ ativo: true, faixas: [{ dias: ['2'], abre: '06:00', fecha: '20:00' }] }, terca, true), null); // horário próprio sem faixa de feriado: null (aí vale a linha Feriado de Horários Empresa)
});
ok(() => { // faixaDoPosto: a MESMA regra da Abertura e da Vendas dos PDVs — horário do próprio caixa; sem faixa no dia, Horários Empresa do turno; feriado vale só a linha Feriado
  const terca = new Date(2026, 11, 1); const domingo = new Date(2026, 11, 6);
  const caixa = { ativo: true, faixas: [{ dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '13:59' }, { dias: ['6'], abre: '06:00', fecha: '12:30' }, { dias: ['feriado'], abre: '06:00', fecha: '12:30' }] };
  const doc = { dias: { '0': { m: { abre: '07:00', fecha: '12:00' }, t: { abre: '', fecha: '' } }, '2': { m: { abre: '05:00', fecha: '13:00' } }, feriado: { m: { abre: '08:00', fecha: '11:00' }, t: { abre: '08:00', fecha: '11:00' } } } };
  assert.deepEqual(R.faixaDoPosto({ horario: caixa, doc, letra: 'M', data: terca, feriado: false }), { abre: '06:00', fecha: '13:59' }); // o do caixa vence o da empresa
  assert.deepEqual(R.faixaDoPosto({ horario: caixa, doc, letra: 'M', data: domingo, feriado: false }), { abre: '07:00', fecha: '12:00' }); // domingo não está no caixa: vale Horários Empresa
  assert.equal(R.faixaDoPosto({ horario: caixa, doc, letra: 'T', data: domingo, feriado: false }), null); // sem faixa nenhuma
  assert.deepEqual(R.faixaDoPosto({ horario: caixa, doc, letra: 'M', data: terca, feriado: true }), { abre: '06:00', fecha: '12:30', doFeriado: true }); // feriado: a faixa Feriado do caixa
  assert.deepEqual(R.faixaDoPosto({ horario: null, doc, letra: 'T', data: terca, feriado: true }), { abre: '08:00', fecha: '11:00', doFeriado: true }); // sem horário no caixa: a linha Feriado da empresa, nos dois turnos
  assert.deepEqual(R.faixaDoPosto({ horario: null, doc, letra: 'M', data: terca, feriado: false }), { abre: '05:00', fecha: '13:00' });
  assert.equal(R.faixaDoPosto({ horario: null, doc: null, letra: 'M', data: terca, feriado: false }), null);
});
ok(() => { // a linha de horário da Abertura, separada do hardware
  const faixa = { abre: '06:00', fecha: '13:51' };
  assert.equal(R.textoDoHorarioDoDia('Segunda-feira', faixa), 'Segunda-feira: 06:00 às 13:51');
  assert.equal(R.textoDoHorarioDoDia('Sábado', { abre: '22:00', fecha: '02:00' }), 'Sábado: 22:00 às 02:00 (dia seguinte)');
  assert.equal(R.textoDoHorarioDoDia('Domingo', null), 'Domingo: sem horário cadastrado');
  assert.equal(R.textoDoHorarioDoDia('', faixa), 'Hoje: 06:00 às 13:51');
  assert.equal(R.rotuloDoHardware, undefined); // o nome sai sozinho, sem horário nem turno
});
ok(() => { // horário PRÓPRIO do subgrupo (VND - Horário de Funcionamento): vale o do dia da semana; sem faixa no dia, desativado ou vazio, null (aí vale Horários Empresa)
  const segunda = new Date(2026, 10, 30); // segunda-feira
  const domingo = new Date(2026, 11, 6);
  const h = { ativo: true, faixas: [{ dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '20:00' }, { dias: ['6', '0'], abre: '07:00', fecha: '13:00' }] };
  assert.deepEqual(R.faixaDoHorario(h, segunda), { abre: '06:00', fecha: '20:00' });
  assert.deepEqual(R.faixaDoHorario(h, domingo), { abre: '07:00', fecha: '13:00' });
  assert.deepEqual(R.faixaDoHorario(h, '3'), { abre: '06:00', fecha: '20:00' }); // o dia pode vir como texto
  const almoco = { ativo: true, faixas: [{ dias: ['1'], abre: '14:00', fecha: '20:00' }, { dias: ['1'], abre: '06:00', fecha: '12:00' }] };
  assert.deepEqual(R.faixaDoHorario(almoco, segunda), { abre: '06:00', fecha: '20:00' }); // abre na mais cedo, fecha na última
  assert.equal(R.faixaDoHorario({ ativo: true, faixas: [{ dias: ['2'], abre: '06:00', fecha: '20:00' }] }, segunda), null);
  assert.equal(R.faixaDoHorario({ ...h, ativo: false }, segunda), null);
  assert.equal(R.faixaDoHorario({ ativo: true, faixas: [{ dias: ['1'], abre: '6h', fecha: '20:00' }] }, segunda), null);
  [null, undefined, {}, { faixas: null }].forEach((x) => assert.equal(R.faixaDoHorario(x, segunda), null));
});
console.log('caixa-abertura-regras: ' + n + ' grupos de verificação ok');
