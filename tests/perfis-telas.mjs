// Verificação de navegador da tela Perfis Comportamentais (0019, P-67) com a API de verdade (Playwright + Postgres limpo).
// Rodar: node tests/perfis-telas.mjs [pasta-das-fotos]. Matriz 320, 390 e 1024 px, claro e escuro: a lista e as duas janelas
// (traço e pessoa) sem erro e sem rolagem lateral; as formas dos seis traços aparecem. Dados fictícios.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { iniciarApi } from './servidor-api.mjs';

const fotos = process.argv[2] || '';
const api = await iniciarApi();
const navegador = await chromium.launch();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };

try {
  const contexto = await navegador.newContext();
  await api.entrar(contexto, {});
  // Características fictícias pela API (a tela começa vazia).
  const r = await contexto.request.put(api.url + '/api/perfis/caracteristicas', { headers: { origin: api.url }, data: { caracteristicas: [
    { id: 'car-1', traco: 'execucao', nome: 'Foco no resultado', descricao: 'Termina o que começa' },
    { id: 'car-2', traco: 'execucao', nome: 'Mantém o ritmo mesmo nos dias de muito movimento' },
    { id: 'car-3', traco: 'comunicacao', nome: 'Explica com clareza' },
  ] } });
  ok(r.ok(), 'Características de teste gravadas (' + r.status() + ')');

  for (const largura of [320, 390, 1024]) {
    for (const escuro of [false, true]) {
      const rotulo = largura + 'px ' + (escuro ? 'escuro' : 'claro');
      const p = await contexto.newPage();
      p.on('pageerror', (e) => erros.push(rotulo + ': ' + e.message));
      await p.setViewportSize({ width: largura, height: 800 });
      await p.route('https://fonts.googleapis.com/**', (x) => x.abort());
      await p.route('https://fonts.gstatic.com/**', (x) => x.abort());
      await p.goto(api.url + '/index.html', { waitUntil: 'load' });
      await p.waitForFunction(() => window.CicluzAcessos && window.CicluzPerfis, null, { timeout: 60000 });
      await p.evaluate((e) => { document.body.classList.toggle('dark-theme', e); document.dispatchEvent(new Event('cicluz-close-menu')); CicluzAcessos.abrir('perfis'); return null; }, escuro);
      await p.locator('#acessos-perfis .compras-linha', { hasText: 'Execução' }).first().waitFor({ timeout: 15000 });
      const lateral = () => p.evaluate(() => { const d = document.querySelector('dialog[open]'); return Math.max(document.documentElement.scrollWidth - innerWidth, d ? d.scrollWidth - d.clientWidth : 0); });
      ok(await p.locator('#acessos-perfis .compras-linha > .perfil-forma svg').count() === 6, 'Seis formas na lista: ' + rotulo);
      ok(await lateral() <= 0, 'Lista sem rolagem lateral: ' + rotulo);
      if (fotos) await p.screenshot({ path: fotos + '/perfis-lista-' + largura + (escuro ? '-escuro' : '') + '.png', fullPage: true });
      await p.locator('#acessos-perfis .compras-linha', { hasText: 'Execução' }).first().click();
      await p.locator('dialog[open] .perfis-traco-cab').waitFor();
      ok(await lateral() <= 0, 'Janela do traço sem rolagem lateral: ' + rotulo);
      if (fotos) await p.screenshot({ path: fotos + '/perfis-traco-' + largura + (escuro ? '-escuro' : '') + '.png' });
      await p.locator('dialog[open]').last().evaluate((d) => d.close());
      await p.locator('#acessos-perfis .compras-lista').nth(1).locator('.compras-linha').first().click();
      await p.locator('dialog[open]').last().getByRole('group', { name: 'Nível em Execução' }).waitFor();
      ok(await lateral() <= 0, 'Janela da pessoa sem rolagem lateral: ' + rotulo);
      if (fotos) await p.screenshot({ path: fotos + '/perfis-pessoa-' + largura + (escuro ? '-escuro' : '') + '.png' });
      await p.close();
    }
  }
  ok(!erros.length, 'Sem erro de página: ' + erros.join(' | '));
  console.log(verificacoes + ' verificações da tela Perfis Comportamentais passaram (3 larguras × 2 temas)');
} finally {
  await navegador.close();
  api.parar();
}
