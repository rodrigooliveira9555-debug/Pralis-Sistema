// Desenvolvimento do Sistema › Design System › Catálogo de Elementos HTML (tela nova em React, migração entrega 23, 21/12/2026) no navegador,
// com a API de verdade (Playwright + Chromium + Postgres limpo): o cartão abre a tela nova; o quadro mostra a página de referência no tema
// do sistema e troca junto com o tema do cabeçalho; o caminho antigo saiu; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/catalogo-elementos-navegador.mjs; precisa do Postgres de teste)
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
const quadro = p.locator('iframe.ds-referencia-quadro');
const dentro = () => p.frameLocator('iframe.ds-referencia-quadro');
const temaDoQuadro = async () => {
  await dentro().getByRole('heading', { name: 'Design System · Elementos HTML', exact: true }).waitFor({ timeout: 20000 });
  return dentro().locator('html').getAttribute('data-theme');
};

// O cartão mora em Desenvolvimento do Sistema › Arquitetura de Design / Design System › Componentes de Tela; o Voltar leva ao Design System.
const GRUPO = '#/desenvolvimento-do-sistema/arquitetura-de-design-design-system';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-ds-grupo-componentes/acessos-ds-referencia', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/catalogo-elementos\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Catálogo de Elementos HTML abre a tela nova e o Voltar aponta para o Design System');
await quadro.waitFor({ timeout: 30000 });
ok(await quadro.getAttribute('title') === 'Design System Referência: catálogo visual dos elementos HTML', 'O quadro com o nome de antes');
ok(await temaDoQuadro() === 'light', 'O quadro mostra a página de referência (srcdoc) e, no tema claro, abre claro');
await p.getByRole('button', { name: 'Mais opções' }).click();
await p.getByRole('button', { name: 'Ativar tema escuro (Sombra)', exact: true }).click();
await p.waitForFunction(() => document.querySelector('iframe.ds-referencia-quadro')?.dataset.tema === 'dark', null, { timeout: 15000 });
ok(await temaDoQuadro() === 'dark', 'Trocar o tema no cabeçalho recarrega o quadro escuro');

await p.goto(api.url + '/index.html', { waitUntil: 'load' });
ok(await p.evaluate(() => !('CicluzDesignSystemReferencia' in window) && ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('acessos/ds-referencia.js'))), 'A tela antiga (acessos/ds-referencia.js) saiu do site');

for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/catalogo-elementos', { waitUntil: 'load' });
    await quadro.waitFor({ timeout: 30000 });
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(sobra <= 0 && (await temaDoQuadro()) === (tema === 'sombra' ? 'dark' : 'light'), `Sem rolagem lateral e o quadro no tema do sistema: catálogo ${largura}px ${tema} (${sobra})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do Catálogo de Elementos HTML passaram.`);
