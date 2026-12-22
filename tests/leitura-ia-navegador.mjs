// Configurações › Diversos › Leitura por IA (tela nova em React, migração entrega 22, 21/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo): o cartão abre a tela nova; a situação Desligada e os campos travados de antes (nada se digita,
// nada é guardado); o caminho antigo saiu; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/leitura-ia-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, {});
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());

const GRUPO = '#/configuracoes/diversos';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-ia-leitura', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/leitura-ia\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Leitura por IA abre a tela nova e o Voltar aponta para os cartões de Diversos');
await p.getByRole('region', { name: 'Situação' }).waitFor({ timeout: 30000 });
ok((await texto(p.getByRole('region', { name: 'Situação' }))).includes('Desligada'), 'A leitura aparece Desligada');
const campos = p.locator('main input');
ok(await campos.count() === 5 && (await campos.evaluateAll((xs) => xs.every((x) => x.disabled && x.readOnly && x.value === ''))), 'Os cinco campos de antes, travados e vazios');
ok(await p.getByLabel('Chave de acesso', { exact: true }).getAttribute('placeholder') === 'Guardada só no servidor', 'A chave: "Guardada só no servidor"');
ok((await texto(p.getByRole('region', { name: 'Onde a IA lê' }))).includes('Relatório de cada maquininhaEtapa 2 do Fechamento'), 'Onde a IA lê: as duas etapas do Fechamento');

await p.goto(api.url + '/index.html', { waitUntil: 'load' });
ok(await p.evaluate(() => ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('acessos/ia-leitura.js')) && !document.getElementById('acessos-ia-leitura')), 'A tela antiga (acessos/ia-leitura.js) saiu do site');

for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/leitura-ia', { waitUntil: 'load' });
    await p.getByRole('region', { name: 'Situação' }).waitFor({ timeout: 30000 });
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok(sobra <= 0 && fonte >= 16, `Sem rolagem lateral e campos de 16 px: leitura por IA ${largura}px ${tema} (${sobra}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Leitura por IA passaram.`);