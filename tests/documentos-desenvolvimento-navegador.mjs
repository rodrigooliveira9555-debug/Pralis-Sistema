// Desenvolvimento do Sistema › documentos (telas novas em React, migração frente 2, entrega 24, 22/12/2026) no navegador, com a API de
// verdade (Playwright + Chromium + Postgres limpo): os dois cartões abrem as telas novas com o Voltar para os cartões do grupo; o texto
// é o de antes (título, fonte, seções, tabela e código); a tela de leitura antiga saiu do site; larguras 320/390/1024 claro e escuro
// sem rolagem lateral (a tabela e o código rolam dentro da caixa).
// Rodar: node tests/documentos-desenvolvimento-navegador.mjs  (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, {});
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());

const DEV = '#/desenvolvimento-do-sistema';
const DOCS = [
  {
    rota: 'arquitetura-software',
    grupo: DEV + '/arquitetura-de-software-stack-tecnologica',
    cartao: '/desenvolvimento-arquiteturasoftware',
    titulo: 'Padrão Técnico de Arquitetura de Software',
    subtitulo: 'Desenvolvimento do Sistema · Arquitetura de Software / Stack Tecnológica',
    doc: 'Arquitetura de Software e Stack Tecnológica — Padrão Técnico do S2 e da Cicluz',
    secao: 'Controle do documento',
    frase: 'É proibido criar telas novas em JavaScript puro ou em Vue.',
  },
  {
    rota: 'padrao-cadastro-cliente',
    grupo: DEV + '/arquitetura-de-design-design-system',
    cartao: '/acessos-ds-grupo-componentes/desenvolvimento-designsystem',
    titulo: 'Padrão do Cadastro de Cliente',
    subtitulo: 'Desenvolvimento do Sistema · Componentes de Tela',
    doc: 'Design System — Padrão do Cadastro de Cliente',
    secao: null,
    frase: 'Formato na tela: DD/MM/AA',
  },
];

for (const d of DOCS) {
  await p.goto(api.url + '/index.html' + d.grupo + d.cartao, { waitUntil: 'load' });
  await p.waitForURL(new RegExp('/novo/' + d.rota + '\\?volta='), { timeout: 60000 });
  ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + d.grupo, `O cartão ${d.titulo} abre a tela nova e o Voltar aponta para os cartões do grupo`);
  await p.getByRole('heading', { level: 1, name: d.titulo }).waitFor({ timeout: 30000 });
  ok((await p.locator('.tela-topo p').textContent()) === d.subtitulo, `${d.titulo}: o caminho de antes no cabeçalho`);
  ok(await p.locator('.tela-selo svg').count() === 1, `${d.titulo}: o desenho do cartão no selo`);
  ok((await p.locator('.doc .doc-titulo').textContent()) === d.doc, `${d.titulo}: o título do documento`);
  ok((await p.locator('.doc').textContent()).includes(d.frase), `${d.titulo}: o texto de antes ("${d.frase}")`);
  if (d.secao) ok(await p.locator('.doc h2', { hasText: d.secao }).count() === 1, `${d.titulo}: a seção "${d.secao}"`);
  ok(await p.locator('.doc table').count() > 0, `${d.titulo}: as tabelas`);
}
await p.goto(api.url + '/novo/arquitetura-software', { waitUntil: 'load' });
await p.locator('.doc').waitFor({ timeout: 30000 });
ok(await p.locator('.doc .doc-codigo pre').count() >= 12, 'Arquitetura de Software: os blocos de código (do documento e do Anexo A)');
ok(await p.locator('.doc h3', { hasText: /^A\.1 / }).count() === 1, 'Arquitetura de Software: o Anexo A com as seções A.n');

await p.goto(api.url + '/index.html', { waitUntil: 'load' });
ok(await p.evaluate(() => !('CicluzDocs' in window) && !document.getElementById('documentacao-view') && ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('documentacao/'))), 'A tela de leitura antiga (dist/documentacao/) saiu do site');

for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    for (const d of DOCS) {
      await p.goto(api.url + '/novo/' + d.rota, { waitUntil: 'load' });
      await p.locator('.doc').waitFor({ timeout: 30000 });
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const temaDaPagina = await p.evaluate(() => document.documentElement.dataset.tema || 'luz');
      ok(sobra <= 0 && temaDaPagina === tema, `Sem rolagem lateral: ${d.rota} ${largura}px ${tema} (${sobra})`);
    }
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos documentos do Desenvolvimento do Sistema passaram.`);
