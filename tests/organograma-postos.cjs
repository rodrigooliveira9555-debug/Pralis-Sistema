/* Organograma Multifuncional real (PROJECT_BRAIN/11, P-62, 29/11/2026): postos no cadastro Área / Setor / Local (dist/location-tree.js).
   Confere a conversão única (cargoIds → postos sem horário, cópia antes, área fica com os seus), que ela não roda duas vezes,
   definirPostos (cargoIds refeito), a área sem posto, definirCargosDaArea no setor e tirar / mostrar do organograma. Roda o arquivo
   de verdade num contexto com localStorage de mentira. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
/** Compara pelo JSON: o que vem do contexto do vm tem outros protótipos de Array e Object. */
const igual = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);

const codigo = fs.readFileSync(path.join(__dirname, '..', 'dist', 'location-tree.js'), 'utf8');
function carregar(armazem) {
  const localStorage = { getItem: (k) => (k in armazem ? armazem[k] : null), setItem: (k, v) => { armazem[k] = String(v); }, removeItem: (k) => { delete armazem[k]; } };
  const ctx = { localStorage, window: {}, crypto: globalThis.crypto, Intl, structuredClone, alert: () => {}, console,
    icons: { groups: '', overview: '', team: '', records: '', settings: '' }, jobIcons: {}, CicluzIconLibrary: { custom: [] }, showConfig: () => {} };
  vm.createContext(ctx); vm.runInContext(codigo, ctx);
  return ctx.window.CicluzLocationTree;
}
const arvore = () => ({ tree: [
  { id: 'a1', name: 'Operação de Loja', color: '#2563eb', cargoIds: ['ref:0'], children: [
    { id: 's1', name: 'Caixa', cargoIds: ['ref:3', 'ref:5'], children: [{ id: 'l1', name: 'Principal', cargoIds: ['ref:3'], children: [{ id: 'u1', name: 'Gaveta', children: [] }] }] },
    { id: 's2', name: 'Limpeza', children: [] }] }], history: [{ level: 1, sourceId: 'x' }] });
let grupos = 0;

{ // conversão única
  const armazem = { 'cicluz-location-tree-v1': JSON.stringify(arvore()) };
  const LT = carregar(armazem);
  const flag = JSON.parse(armazem['cicluz-organograma-real-v1']);
  assert.strictEqual(flag.postos, 3); assert.strictEqual(flag.cargosNaArea, 1);
  assert.strictEqual(armazem['cicluz-location-tree-v1-copia-antes-organograma-real'], JSON.stringify(arvore()), 'cópia inteira antes');
  const L = LT.lugares(); const por = (id) => L.find((x) => x.id === id);
  igual(por('a1').postos, []); igual(por('a1').cargoIds, ['ref:0'], 'a área fica com os seus');
  igual(por('s1').postos.map((p) => [p.cargoId, p.horarioId]), [['ref:3', ''], ['ref:5', '']]);
  igual(por('l1').postos.map((p) => p.cargoId), ['ref:3']);
  igual(L.map((x) => [x.id, x.nivel]), [['a1', 1], ['s1', 2], ['l1', 3], ['u1', 4], ['s2', 2]], 'quatro níveis, Sublocal incluso');
  igual(JSON.parse(armazem['cicluz-location-tree-v1']).history, [{ level: 1, sourceId: 'x' }], 'histórico de transferências mantido');
  grupos++;

  // segunda carga: não converte de novo (postos com horário não voltam a ser sem horário)
  assert.ok(LT.definirPostos('s1', [{ ...LT.postosDe('s1')[0], horarioId: 'hr-1' }]));
  const LT2 = carregar(armazem);
  igual(LT2.postosDe('s1').map((p) => [p.cargoId, p.horarioId]), [['ref:3', 'hr-1']]);
  igual(LT2.lugares().find((x) => x.id === 's1').cargoIds, ['ref:3'], 'cargoIds refeito dos postos');
  grupos++;

  // a área não recebe posto
  assert.strictEqual(LT2.definirPostos('a1', [{ cargoId: 'ref:9' }]), false);
  // definirCargosDaArea no setor: cargo novo vira posto sem horário, o antigo fica com o horário
  assert.ok(LT2.definirCargosDaArea('s1', ['ref:3', 'ref:7']));
  igual(LT2.postosDe('s1').map((p) => [p.cargoId, p.horarioId]), [['ref:3', 'hr-1'], ['ref:7', '']]);
  // na área continua sendo a lista simples
  assert.ok(LT2.definirCargosDaArea('a1', []));
  igual(LT2.cargosDaArea('a1'), []);
  grupos++;

  // tirar e mostrar no organograma: só a marca, o resto do lugar não muda
  assert.ok(LT2.definirNoOrganograma('l1', false));
  assert.strictEqual(LT2.lugares().find((x) => x.id === 'l1').fora, true);
  igual(LT2.postosDe('l1').map((p) => p.cargoId), ['ref:3']);
  assert.ok(LT2.definirNoOrganograma('l1', true));
  assert.strictEqual(LT2.lugares().find((x) => x.id === 'l1').fora, false);
  assert.ok(!JSON.parse(armazem['cicluz-location-tree-v1']).tree[0].children[0].children[0].hasOwnProperty('foraDoOrganograma'));
  grupos++;
}
{ // aparelho sem árvore salva: nada quebra, marca gravada
  const armazem = {};
  const LT = carregar(armazem);
  igual(LT.lugares(), []);
  assert.ok(armazem['cicluz-organograma-real-v1']);
  grupos++;
}
{ // vagas previstas do posto (DP bloco 03b): de 0 a 99; gravado antes ou fora da faixa conta 1
  const armazem = { 'cicluz-location-tree-v1': JSON.stringify(arvore()) };
  const LT = carregar(armazem);
  const [p1, p2] = LT.postosDe('s1');
  assert.ok(LT.definirPostos('s1', [{ ...p1, vagas: 4 }, { ...p2, vagas: 0 }]));
  igual(LT.postosDe('s1').map((p) => p.vagas), [4, 0], 'grava 4 e 0');
  assert.ok(LT.definirPostos('s1', [{ ...p1, vagas: 150 }, { ...p2, vagas: '3' }]));
  igual(LT.postosDe('s1').map((p) => p.vagas), [1, 1], 'fora da faixa ou texto vira 1');
  const salvo = JSON.parse(armazem['cicluz-location-tree-v1']).tree[0].children[0].postos;
  igual(salvo.map((p) => p.vagas), [1, 1], 'vai para o documento sincronizado');
  grupos++;
}
console.log('organograma-postos: ' + grupos + ' grupos de verificação ok');
