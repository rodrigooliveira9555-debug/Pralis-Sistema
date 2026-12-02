// Armazém da Produção/Patrimônio (dist/producao/dados.js) com a coleção EXTERNA (bens no servidor): o documento guarda o resto,
// os bens antigos ficam como estavam e a mudança de outra coleção (ex.: tipos) é salva. Sem navegador: localStorage em memória.
// Rodar: node tests/producao-armazem.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function ambiente(docInicial) {
  const guardado = new Map();
  if (docInicial) guardado.set('cicluz-patrimonio-v1', JSON.stringify(docInicial));
  const eventos = [];
  const gravados = [];
  let servidor = [{ id: 'bem-1', nome: 'FORNO' }];
  const externo = {
    colecao: 'bens',
    ativo: (d) => Boolean(d && d.bensNoServidor),
    lista: () => JSON.parse(JSON.stringify(servidor)),
    podeGravar: () => true,
    motivo: '',
    gravar: (antes, depois) => { gravados.push({ antes, depois }); servidor = JSON.parse(JSON.stringify(depois)); },
    ligar: () => {},
  };
  const window = {
    CicluzPatrimonioApi: { externo },
    addEventListener: () => {},
    CicluzComprasDados: { novoId: (p) => p + '-x', hojeIso: () => '2026-12-02' },
  };
  const ctx = {
    window,
    document: { dispatchEvent: (e) => eventos.push(e.type) },
    localStorage: { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) },
    CustomEvent: class { constructor(type, opt) { this.type = type; this.detail = opt && opt.detail; } },
    structuredClone,
    console: { ...console, warn: () => {} }, // o erro de propósito do teste avisa no console
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'dist', 'producao', 'dados.js'), 'utf8'), ctx);
  return { S: window.CicluzProducaoDados, guardado, gravados, eventos };
}

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1) Modo servidor: as telas veem os bens do servidor; os bens antigos do documento ficam guardados como estavam.
{
  const { S, guardado, gravados } = ambiente({ versao: 1, bensNoServidor: '2026-12-02', bens: [{ id: 'bem-velho', nome: 'ANTIGO' }], tipos: [{ id: 't1', nome: 'Forno' }], tiposIniciais: true });
  ok(S.patrimonio.noServidor, 'com a marca, o armazém está no modo servidor');
  ok(JSON.stringify(S.patrimonio.dados.bens.map((b) => b.id)) === '["bem-1"]', 'as telas veem os bens do servidor');

  // Tipo novo (mesmo caminho de salvarTipoDoBem: push em d.tipos com tiposIniciais já marcado) é SALVO no documento.
  ok(S.patrimonio.transacao((d) => { d.tipos.push({ id: 't2', nome: 'Masseira' }); d.tiposIniciais = true; }), 'a transação do tipo novo deu certo');
  const doc = JSON.parse(guardado.get('cicluz-patrimonio-v1'));
  ok(doc.tipos.some((t) => t.id === 't2'), 'o tipo novo foi salvo no documento (antes do 02/12 ele se perdia no modo servidor)');
  ok(JSON.stringify(doc.bens) === '[{"id":"bem-velho","nome":"ANTIGO"}]', 'os bens antigos do documento ficaram como estavam');
  ok(gravados.length === 0, 'mudar só os tipos não manda nada de bens para o servidor');

  // Mudar um bem: vai para o servidor (gravar) e NÃO para o documento.
  ok(S.patrimonio.transacao((d) => { d.bens[0].nome = 'FORNO TURBO'; }), 'a transação do bem deu certo');
  ok(gravados.length === 1 && gravados[0].depois[0].nome === 'FORNO TURBO' && gravados[0].antes[0].nome === 'FORNO', 'o bem mudado foi entregue ao servidor com o antes e o depois');
  ok(JSON.parse(guardado.get('cicluz-patrimonio-v1')).bens[0].nome === 'ANTIGO', 'o documento não recebeu o bem do servidor');

  // Erro no meio da mudança: volta tudo, inclusive o que mudou nos tipos antes do erro, e nada vai para o servidor.
  const antesDoErro = guardado.get('cicluz-patrimonio-v1');
  ok(S.patrimonio.transacao((d) => { d.tipos.push({ id: 't3', nome: 'X' }); throw new Error('falhou'); }) === false, 'mudança com erro devolve false');
  ok(guardado.get('cicluz-patrimonio-v1') === antesDoErro && !S.patrimonio.dados.tipos.some((t) => t.id === 't3'), 'o erro não deixou o tipo pela metade nem no documento nem na tela');
  ok(gravados.length === 1, 'o erro não mandou nada para o servidor');
}

// 2) Sem a marca, tudo como era: os bens moram no documento.
{
  const { S, guardado, gravados } = ambiente({ versao: 1, bens: [{ id: 'bem-velho', nome: 'ANTIGO' }], tipos: [] });
  ok(!S.patrimonio.noServidor && S.patrimonio.dados.bens[0].id === 'bem-velho', 'sem a marca, os bens vêm do documento');
  S.patrimonio.transacao((d) => { d.bens[0].nome = 'MUDOU'; });
  ok(JSON.parse(guardado.get('cicluz-patrimonio-v1')).bens[0].nome === 'MUDOU' && gravados.length === 0, 'sem a marca, a mudança vai para o documento e nada para o servidor');
}

console.log('producao-armazem: ' + n + ' verificações ok');
