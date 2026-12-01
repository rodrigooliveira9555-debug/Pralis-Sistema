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
{ // moverLugar (01/12/2026): arrastar para outra linha muda o pai no cadastro, com tudo o que está embaixo, mesmo id
  const armazem = { 'cicluz-location-tree-v1': JSON.stringify(arvore()) };
  const LT = carregar(armazem);
  const L = () => LT.lugares(); const por = (id) => L().find((x) => x.id === id);
  const gravado = () => armazem['cicluz-location-tree-v1'];
  const antes = gravado();
  // recusas: nada gravado
  assert.strictEqual(LT.moverLugar('s1', 's2').ok, false, 'Caixa › Principal › Gaveta dentro de Limpeza passaria de 4 níveis');
  assert.strictEqual(LT.moverLugar('s1', 'l1').ok, false, 'dentro de quem está embaixo dele');
  assert.strictEqual(LT.moverLugar('s1', 's1').ok, false, 'dentro dele mesmo');
  assert.strictEqual(LT.moverLugar('s1', null).ok, false, 'setor com cargo não vira área');
  assert.strictEqual(LT.moverLugar('zz', null).ok, false, 'lugar fora do cadastro');
  assert.strictEqual(gravado(), antes, 'recusado: nada gravado');
  // Principal (com Gaveta embaixo e o cargo) passa para dentro de Limpeza: subsetor dela, Gaveta junto, mesmo posto
  const postoAntes = por('l1').postos;
  assert.ok(LT.moverLugar('l1', 's2').ok);
  igual([por('l1').paiId, por('l1').nivel, por('u1').paiId, por('u1').nivel], ['s2', 3, 'l1', 4]);
  igual(por('l1').postos, postoAntes, 'cargo vai junto, mesmo id de posto');
  // Gaveta sobe para setor de Operação de Loja, antes de Caixa
  assert.ok(LT.moverLugar('u1', 'a1', 's1').ok);
  igual(L().filter((x) => x.paiId === 'a1').map((x) => x.id), ['u1', 's1', 's2']);
  assert.strictEqual(por('u1').nivel, 2);
  // Limpeza (sem cargo próprio, com Principal embaixo) vira área, antes de Operação de Loja
  assert.ok(LT.moverLugar('s2', null, 'a1').ok);
  igual(L().filter((x) => x.nivel === 1).map((x) => x.id), ['s2', 'a1']);
  igual([por('l1').nivel, por('l1').cor], [2, por('s2').cor], 'Principal sobe para setor e pega a cor da área nova');
  // a área Operação de Loja (cargo antigo ref:0) vira setor de Limpeza: o cargo antigo vira cargo sem horário
  assert.ok(LT.moverLugar('a1', 's2').ok);
  igual(por('a1').postos.map((p) => [p.cargoId, p.horarioId]), [['ref:0', '']]);
  igual(por('a1').cargoIds, ['ref:0']);
  igual(L().map((x) => [x.id, x.nivel]), [['s2', 1], ['l1', 2], ['a1', 2], ['u1', 3], ['s1', 3]]);
  grupos++;
}
{ // moverLugar sem espaço no aparelho: volta tudo como estava
  const salvo = JSON.stringify(arvore()); let atual = salvo;
  const armazem = {}; Object.defineProperty(armazem, 'cicluz-location-tree-v1', { enumerable: true, configurable: true, get: () => atual, set: (v) => { atual = v; } });
  const LT = carregar(armazem);
  const depoisDaCarga = atual;
  Object.defineProperty(armazem, 'cicluz-location-tree-v1', { enumerable: true, configurable: true, get: () => atual, set: () => { throw new Error('cheio'); } });
  const r = LT.moverLugar('s2', 's1');
  assert.strictEqual(r.ok, false); assert.ok(/Nada foi alterado/.test(r.motivo));
  assert.strictEqual(atual, depoisDaCarga, 'nada gravado');
  igual(LT.lugares().find((x) => x.id === 's2').paiId, 'a1', 'na memória também voltou');
  grupos++;
}
{ // aparelho sem árvore salva: nada quebra, marca gravada
  const armazem = {};
  const LT = carregar(armazem);
  igual(LT.lugares(), []);
  assert.ok(armazem['cicluz-organograma-real-v1']);
  grupos++;
}
console.log('organograma-postos: ' + grupos + ' grupos de verificação ok');
