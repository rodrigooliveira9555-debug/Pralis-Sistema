// Configurações → Empresa → Feriados: regras puras (servidor/shared/src/feriados.ts).
const assert = require('node:assert/strict');
const F = require('../servidor/shared/src/feriados.ts');
const C = require('../servidor/telas-site/src/base/agenda/feriados-carga.ts');
// Cálculo só deste teste (saiu do arquivo do site em 23/12/2026): confere as datas móveis da carga.
/** Domingo de Páscoa (calendário gregoriano, algoritmo de Meeus/Jones/Butcher) como { mes (1-12), dia }. Só para conferir as datas móveis. */
function pascoa(ano) {
  const a = ano % 19; const b = Math.floor(ano / 100); const c = ano % 100;
  const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25); const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30; const i = Math.floor(c / 4); const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31); const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return { mes, dia };
}
/** 'AAAA-MM-DD' da Páscoa somada de "dias" (negativo volta). Conta em UTC para o horário de verão não mexer no dia. */
function aPartirDaPascoa(ano, dias) {
  const p = pascoa(ano); const t = new Date(Date.UTC(ano, p.mes - 1, p.dia + dias));
  return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0');
}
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
ok(() => { // carga 2026 a 2030: 12 por ano, 60 no total, sem data repetida, em ordem cronológica
  assert.equal(C.LOTE.length, 60);
  C.ANOS.forEach((a) => assert.equal(C.LOTE.filter((x) => x.date.startsWith(a + '-')).length, 12, 'ano ' + a));
  assert.equal(new Set(C.LOTE.map((x) => x.date)).size, 60);
  assert.deepEqual(C.LOTE.map((x) => x.date), C.LOTE.map((x) => x.date).slice().sort());
  C.LOTE.forEach((x) => { assert.equal(F.dataValida(x.date), true, x.date); assert.equal(F.validar(x, []), '', x.date + ' ' + x.name); });
});
ok(() => { // as datas móveis conferem com a Páscoa: Sexta-feira Santa = Páscoa - 2; Corpus Christi = Páscoa + 60
  assert.deepEqual(pascoa(2026), { mes: 4, dia: 5 });
  assert.deepEqual(pascoa(2028), { mes: 4, dia: 16 });
  const dosNomes = (nome) => C.LOTE.filter((x) => x.name === nome);
  assert.equal(dosNomes('Sexta-feira Santa').length, 5);
  dosNomes('Sexta-feira Santa').forEach((x) => assert.equal(x.date, aPartirDaPascoa(Number(x.date.slice(0, 4)), -2), x.date));
  dosNomes('Corpus Christi').forEach((x) => assert.equal(x.date, aPartirDaPascoa(Number(x.date.slice(0, 4)), 60), x.date));
  // as referências de ponto facultativo do pedido também conferem (Carnaval = Páscoa - 48 e - 47; Cinzas = - 46)
  assert.equal(aPartirDaPascoa(2028, -47), '2028-02-29');
  assert.equal(aPartirDaPascoa(2030, -48), '2030-03-04');
  assert.equal(aPartirDaPascoa(2029, -46), '2029-02-14');
});
ok(() => { // fora da carga: pontos facultativos e datas sem fundamento legal
  const datas = new Set(C.LOTE.map((x) => x.date.slice(5)));
  ['02-16', '02-17', '02-18', '10-28', '12-24', '12-31', '07-16', '08-15'].forEach((md) => assert.equal(datas.has(md), false, md));
  // 31/05 só aparece quando o Corpus Christi (móvel) cai nele: em 2029. Nunca como aniversário da cidade.
  assert.deepEqual(C.LOTE.filter((x) => x.date.slice(5) === '05-31').map((x) => x.date + ' ' + x.name), ['2029-05-31 Corpus Christi']);
  const nomes = C.LOTE.map((x) => x.name.toLowerCase()).join('|');
  ['carnaval', 'cinzas', 'servidor', 'véspera', 'páscoa', 'aniversário', 'assunção'].forEach((p) => assert.equal(nomes.includes(p), false, p));
});
ok(() => { // faltantes: só o que não tem registro na data (ativo ou cancelado); rodar de novo não acrescenta nada
  assert.equal(C.faltantes([]).length, 60);
  assert.equal(C.faltantes(undefined).length, 60);
  const existentes = [
    { id: 'a', date: '2026-12-25', name: 'Natal da casa' }, // outro nome na mesma data: não é sobrescrito
    { id: 'b', date: '2026-01-01', name: 'Confraternização Universal', cancelledAt: '2026-11-01T00:00:00Z' }, // cancelado: não volta
    { id: 'c', date: '2026-07-07', name: 'Inauguração da loja' }, // fora da carga: preservado, não interfere
  ];
  const falta = C.faltantes(existentes);
  assert.equal(falta.length, 58);
  assert.equal(falta.some((x) => x.date === '2026-12-25' || x.date === '2026-01-01'), false);
  const depois = existentes.concat(falta.map((x, i) => ({ id: 'n' + i, ...x })));
  assert.equal(C.faltantes(depois).length, 0); // idempotente
  assert.equal(depois.length, 61);
  assert.equal(F.ordenados(depois).filter((h) => !h.cancelledAt).length, 60); // 61 menos o cancelado
});
ok(() => { // separação das listas: copia para a empresa o que falta; tira do DES só a carga de 2026 a 2030; nada se perde
  const doDes = [
    { id: 'c1', date: '2026-01-01', name: 'Confraternização Universal', origem: 'carga-2026-2030' },
    { id: 'c2', date: '2026-12-25', name: 'Natal', origem: 'carga-2026-2030' },
    { id: 'm1', date: '2026-07-07', name: 'Inauguração da loja' }, // manual do DES: continua no DES e vai à empresa
    { id: 'm2', date: '2026-12-25', name: 'Natal da casa' }, // manual na mesma data de um da carga: não duplica data ativa na empresa
    { id: 'x1', date: '2026-05-05', name: 'Cancelado antigo', cancelledAt: '2026-06-01T00:00:00Z' },
  ];
  const p = F.planoDeSeparacao(doDes, []);
  assert.deepEqual(p.copiar.map((h) => h.id), ['c1', 'c2', 'm1', 'x1']); // m2 repete a data de c2
  assert.deepEqual(p.retirarIds, ['c1', 'c2']); // só a carga sai das escalas
  assert.equal(doDes.length, 5); // o plano não mexe na lista de origem
  // já copiado antes (mesmo id): não copia de novo, e rodar de novo não acrescenta nada
  const empresa = p.copiar;
  const p2 = F.planoDeSeparacao(doDes, empresa);
  assert.deepEqual(p2.copiar, []);
  // a empresa já tem a data ativa com outro registro: não repete a data
  assert.deepEqual(F.planoDeSeparacao([{ id: 'n1', date: '2026-01-01', name: 'Outro' }], [{ id: 'e1', date: '2026-01-01', name: 'Ano Novo' }]).copiar, []);
  // cancelado na empresa não bloqueia a data de outro registro ativo
  assert.deepEqual(F.planoDeSeparacao([{ id: 'n2', date: '2026-01-01', name: 'Outro' }], [{ id: 'e2', date: '2026-01-01', name: 'Ano Novo', cancelledAt: 'x' }]).copiar.map((h) => h.id), ['n2']);
  // entradas ruins não quebram
  assert.deepEqual(F.planoDeSeparacao(undefined, undefined), { copiar: [], retirarIds: [] });
  assert.deepEqual(F.planoDeSeparacao([null, {}, { id: 'z' }], null), { copiar: [], retirarIds: [] });
});
console.log('feriados-dominio: ' + n + ' grupos de verificação ok');
