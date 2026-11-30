// Caixa — Gerente responsável pelo fechamento: regras puras (dist/caixa/gerente-regras.js), P-66 (fecha o item 7 do P-61).
const assert = require('node:assert/strict');
const R = require('../dist/caixa/gerente-regras.js');
let n = 0; const ok = (f) => { f(); n++; };

const pessoas = [
  { id: 'p1', name: 'Rodrigo', jobName: 'Caixa', jobKey: 'ref:1', areaIds: ['a1'], active: true },
  { id: 'p2', name: 'Patrícia', jobName: 'Gerência Loja', jobKey: 'ref:9', areaIds: ['a1'], active: true },
  { id: 'p3', name: 'Marcos', jobName: 'Gerência Loja', jobKey: 'ref:9', areaIds: ['a2'], active: true },
  { id: 'p4', name: 'Antiga', jobName: 'Gerência Loja', jobKey: 'ref:9', areaIds: ['a1'], active: false },
  { id: 'p5', name: 'Sem cargo', jobName: '', jobKey: '', areaIds: [], active: true },
];
const lideres = { 'ref:1': 'ref:9', 'ref:2': '' };
const base = { pessoas, liderDoCargo: (id) => lideres[id] || '', nomeDoCargo: (id) => ({ 'ref:1': 'Caixa', 'ref:9': 'Gerência Loja' }[id] || '') };

ok(() => { // o líder direto do cargo do operador, na mesma área, entra sozinho (a inativa e quem é de outra área ficam de fora)
  const r = R.gerentesDoOperador({ ...base, colaboradorId: 'p1' });
  assert.equal(r.situacao, 'ok');
  assert.deepEqual(r.candidatos, [{ id: 'p2', name: 'Patrícia' }]);
});
ok(() => { // id vem como número ou texto: compara como texto
  assert.equal(R.gerentesDoOperador({ ...base, colaboradorId: 'p1', pessoas: pessoas.map((p) => ({ ...p, id: p.id })) }).situacao, 'ok');
  const num = [{ id: 1, name: 'Op', jobKey: 'c1', areaIds: [1], active: true }, { id: 2, name: 'Chefe', jobKey: 'c2', areaIds: [1], active: true }];
  assert.equal(R.gerentesDoOperador({ colaboradorId: '1', pessoas: num, liderDoCargo: () => 'c2' }).candidatos[0].name, 'Chefe');
});
ok(() => { // sem ninguém na mesma área, valem todos os que ocupam o cargo líder; havendo mais de um, o operador escolhe (varios)
  const so = pessoas.filter((p) => p.id !== 'p2' && p.id !== 'p4');
  const r = R.gerentesDoOperador({ ...base, pessoas: so, colaboradorId: 'p1' });
  assert.equal(r.situacao, 'ok');
  assert.deepEqual(r.candidatos, [{ id: 'p3', name: 'Marcos' }]);
  const dois = [...pessoas, { id: 'p6', name: 'Júlia', jobName: 'Gerência Loja', jobKey: 'ref:9', areaIds: ['a1'], active: true }];
  const v = R.gerentesDoOperador({ ...base, pessoas: dois, colaboradorId: 'p1' });
  assert.equal(v.situacao, 'varios');
  assert.deepEqual(v.candidatos.map((c) => c.name), ['Patrícia', 'Júlia']);
});
ok(() => { // cada elo que falta devolve a situação e o motivo (nada de texto livre para fugir)
  const f = (o) => R.gerentesDoOperador({ ...base, ...o });
  assert.equal(f({ colaboradorId: '' }).situacao, 'sem-colaborador');
  assert.equal(f({ colaboradorId: null }).situacao, 'sem-colaborador');
  assert.equal(f({ colaboradorId: undefined }).situacao, 'sem-colaborador');
  assert.equal(f({ colaboradorId: 'nao-existe' }).situacao, 'colaborador-nao-encontrado');
  assert.equal(f({ colaboradorId: 'p5' }).situacao, 'sem-cargo');
  assert.equal(f({ colaboradorId: 'p5' }).candidatos.length, 0);
  const semLider = f({ colaboradorId: 'p1', liderDoCargo: () => '' });
  assert.equal(semLider.situacao, 'sem-lider');
  assert.match(semLider.motivo, /Líder direto/);
  assert.match(semLider.motivo, /Caixa/);
  const semPessoa = f({ colaboradorId: 'p1', pessoas: pessoas.filter((p) => !['p2', 'p3'].includes(p.id)) });
  assert.equal(semPessoa.situacao, 'sem-pessoa');
  assert.match(semPessoa.motivo, /Gerência Loja/);
});
ok(() => { // o próprio operador nunca é o gerente dele, mesmo ocupando o cargo líder
  const mesmo = [{ id: 'x', name: 'Eu', jobKey: 'c', areaIds: [], active: true }];
  assert.equal(R.gerentesDoOperador({ colaboradorId: 'x', pessoas: mesmo, liderDoCargo: () => 'c' }).situacao, 'sem-pessoa');
});
ok(() => { // entrada suja não quebra
  assert.equal(R.gerentesDoOperador({ colaboradorId: 'p1', pessoas: undefined, liderDoCargo: undefined }).situacao, 'colaborador-nao-encontrado');
});
console.log('caixa-gerente-regras: ' + n + ' grupos de verificação ok');
