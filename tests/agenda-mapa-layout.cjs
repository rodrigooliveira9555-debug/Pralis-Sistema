// Posição dos nós do mapa mental da Agenda (estruturas do tipo XMind). Rodar: node tests/agenda-mapa-layout.cjs
const assert = require('node:assert/strict');
const L = require('../dist/agenda/mapa-layout.js');
let checks = 0;
const ok = (fn) => { fn(); checks++; };

// Árvore de teste: raiz → 4 grupos → 0..5 compromissos → 0..3 subtarefas (tamanhos variados)
let n = 0;
const no = (w, h, filhos = []) => ({ id: 'n' + n++, w, h, filhos });
const raiz = no(160, 48, [0, 1, 2, 3].map((g) => no(140, 36, Array.from({ length: g + 2 }, (_, t) => no(120 + t * 10, 34 + (t % 2) * 18, Array.from({ length: t % 3 }, () => no(100, 26)))))));
const ids = [];
const andar = (x) => { ids.push(x.id); x.filhos.forEach(andar); };
andar(raiz);

const sobrepoe = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
for (const [estrutura] of L.ESTRUTURAS) {
  const r = L.calcular(raiz, estrutura);
  ok(() => assert.equal(r.nos.length, ids.length, estrutura + ': todos os nós posicionados'));
  ok(() => {
    for (let i = 0; i < r.nos.length; i++) for (let j = i + 1; j < r.nos.length; j++) assert.ok(!sobrepoe(r.nos[i], r.nos[j]), estrutura + ': ' + r.nos[i].id + ' encosta em ' + r.nos[j].id);
  });
  ok(() => assert.equal(r.ligacoes.length, ids.length - 1, estrutura + ': uma ligação por filho'));
  ok(() => assert.ok(r.caixa.w > 0 && r.caixa.h > 0));
}

// Direção dos ramos
const logico = L.calcular(raiz, 'logico');
ok(() => assert.ok(raiz.filhos.every((g) => logico.por.get(g.id).x > logico.por.get(raiz.id).x + raiz.w), 'lógico: filhos à direita'));
const org = L.calcular(raiz, 'organograma');
ok(() => assert.ok(raiz.filhos.every((g) => org.por.get(g.id).y > org.por.get(raiz.id).y + raiz.h), 'organograma: filhos embaixo'));
const mapa = L.calcular(raiz, 'mapa');
const lados = raiz.filhos.map((g) => mapa.por.get(g.id).lado);
ok(() => assert.ok(lados.includes(1) && lados.includes(-1), 'mapa: ramos dos dois lados'));
ok(() => assert.ok(raiz.filhos.filter((g) => mapa.por.get(g.id).lado === -1).every((g) => mapa.por.get(g.id).x + g.w < mapa.por.get(raiz.id).x), 'mapa: ramos da esquerda à esquerda da raiz'));
const linha = L.calcular(raiz, 'linha');
const xs = raiz.filhos.map((g) => linha.por.get(g.id).x);
ok(() => assert.deepEqual(xs, [...xs].sort((a, b) => a - b), 'linha do tempo: grupos em ordem da esquerda para a direita'));
ok(() => assert.equal(linha.ligacoes.filter((l) => l.eixo).length, raiz.filhos.length, 'linha do tempo: eixo liga os grupos'));

// Recolher
const recolhido = L.calcular(raiz, 'logico', { recolhidos: new Set([raiz.filhos[3].id]) });
ok(() => assert.equal(recolhido.nos.length, ids.length - (1 + 5 + [0, 1, 2, 0, 1].reduce((t, x) => t + x, 0)) + 1, 'recolher esconde os descendentes'));

// Organograma com forma por nó (01/12/2026): lado a lado = igual ao de antes; em lista = um embaixo do outro, linha entrando pela lateral
{
  const no = (id, filhos = []) => ({ id, w: 100, h: 40, filhos });
  const arv = () => no('r', [no('a', [no('a1'), no('a2')]), no('b')]);
  const antes = L.calcular(arv(), 'organograma');
  const lado = L.calcular(arv(), 'organograma', { forma: () => 'lado' });
  ok(() => assert.deepEqual(lado.nos.map((p) => [p.id, p.x, p.y]), antes.nos.map((p) => [p.id, p.x, p.y]), 'forma lado a lado = organograma de antes'));
  const esq = L.calcular(arv(), 'organograma', { forma: (n) => (n.id === 'a' ? 'lista-esq' : 'lado') });
  const p = (r, id) => r.por.get(id);
  ok(() => assert.equal(p(esq, 'a1').x, p(esq, 'a').x + 36, 'lista à esquerda: recuo de 36 para a direita do tronco'));
  ok(() => assert.equal(p(esq, 'a2').x, p(esq, 'a1').x, 'lista: mesmo x, um embaixo do outro'));
  ok(() => assert.ok(p(esq, 'a2').y > p(esq, 'a1').y + p(esq, 'a1').h, 'lista: o segundo vem depois do primeiro, sem encostar'));
  const lig = esq.ligacoes.find((l) => l.para === 'a2');
  ok(() => assert.deepEqual([lig.tipo, lig.lado, lig.x2, lig.y2], ['lista', 'esq', p(esq, 'a2').x, p(esq, 'a2').y + 20], 'lista à esquerda: a linha entra pela esquerda, no meio do bloco'));
  const dir = L.calcular(arv(), 'organograma', { forma: (n) => (n.id === 'a' ? 'lista-dir' : 'lado') });
  ok(() => assert.equal(p(dir, 'a1').x + 100, p(dir, 'a').x + 100 - 36, 'lista à direita: a borda direita recua 36 do tronco'));
  ok(() => assert.equal(dir.ligacoes.find((l) => l.para === 'a1').x2, p(dir, 'a1').x + 100, 'lista à direita: a linha entra pela direita'));
  const todos = [...dir.nos]; for (const x of todos) for (const y of todos) if (x !== y) ok(() => assert.ok(x.x + x.w <= y.x || y.x + y.w <= x.x || x.y + x.h <= y.y || y.y + y.h <= x.y, 'sem blocos um por cima do outro: ' + x.id + '/' + y.id));
  // Hierarquia na horizontal: para a direita / para a esquerda (os de baixo ao lado, um embaixo do outro, linha saindo da lateral)
  const hd = L.calcular(arv(), 'organograma', { forma: (n) => (n.id === 'a' ? 'direita' : 'lado') });
  ok(() => assert.equal(p(hd, 'a1').x, p(hd, 'a').x + 100 + 44, 'para a direita: os de baixo começam 44 depois da borda direita'));
  ok(() => assert.equal(p(hd, 'a2').x, p(hd, 'a1').x, 'para a direita: um embaixo do outro'));
  ok(() => assert.equal(p(hd, 'a').y + 20, (p(hd, 'a1').y + p(hd, 'a2').y + 40) / 2, 'para a direita: o de cima fica no meio dos de baixo'));
  const lh = hd.ligacoes.find((l) => l.para === 'a2');
  ok(() => assert.deepEqual([lh.tipo, lh.lado, lh.x1, lh.x2], ['horiz', 'dir', p(hd, 'a').x + 100, p(hd, 'a2').x], 'para a direita: sai da direita do de cima e entra pela esquerda'));
  const he = L.calcular(arv(), 'organograma', { forma: (n) => (n.id === 'a' ? 'esquerda' : 'lado') });
  ok(() => assert.equal(p(he, 'a1').x + 100, p(he, 'a').x - 44, 'para a esquerda: os de baixo terminam 44 antes da borda esquerda'));
  ok(() => assert.equal(he.ligacoes.find((l) => l.para === 'a1').x2, p(he, 'a1').x + 100, 'para a esquerda: entra pela direita dos de baixo'));
  const herda = L.calcular(arv(), 'organograma', { forma: () => 'direita' });
  ok(() => assert.ok(p(herda, 'a1').x > p(herda, 'a').x && p(herda, 'a').x > p(herda, 'r').x, 'tudo para a direita: cada nível mais à direita'));
  for (const r of [hd, he, herda]) { const t = [...r.nos]; for (const x of t) for (const y of t) if (x !== y) ok(() => assert.ok(x.x + x.w <= y.x || y.x + y.w <= x.x || x.y + x.h <= y.y || y.y + y.h <= x.y, 'horizontal sem blocos um por cima do outro: ' + x.id + '/' + y.id)); }
}

// Quebra de texto
const medir = (t) => t.length * 7;
ok(() => assert.deepEqual(L.quebrar('Conferir câmara fria da produção', 100, medir), ['Conferir', 'câmara fria da', 'produção']));
ok(() => assert.deepEqual(L.quebrar('uma duas três quatro cinco seis sete oito', 70, medir, 2), ['uma duas', 'três…']));
ok(() => assert.deepEqual(L.quebrar('Supercalifragilisticexpialidocious', 70, medir), ['Supercali…']));

console.log(checks + ' verificações da posição do mapa mental passaram');
