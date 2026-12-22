// Menu rápido: os quadrados de lançamento e de relatório abrem as telas que já existem.
// DES/MER/RET abrem a tela nova (/novo/, React desde 22/12/2026) e o Voltar dela traz para a tela atual; CNT abre a janela por cima; CAR/PDV/CMD vão ao relatório pelo endereço do menu;
// VND e RES, ainda sem tela, só avisam. Todos começam desligados (decisão do Rodrigo, 05/11/2026).
// Site local (tests/servidor.mjs), sessão de revisão local, sem servidor real nem dado real.
// Rodar: node tests/menu-rapido-atalhos-navegador.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { iniciar } from './servidor.mjs';

const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const navegador = await chromium.launch();
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };
const CAIXA = '#/entradas-vendas/lancamentos/caixa-vendas-g0';

const ESPERADO = {
  vnd: ['VND', 'Lançar vendas', 'rgb(234, 179, 8)'],
  cnt: ['CNT', 'Lançar transferências', 'rgb(249, 115, 22)'],
  des: ['DES', 'Lançar despesas', 'rgb(239, 68, 68)'],
  mer: ['MER', 'Lançar mercadorias', 'rgb(34, 197, 94)'],
  ret: ['RET', 'Lançar retiradas', 'rgb(37, 99, 235)'],
  car: ['CAR', 'Relatório de cartões', 'rgb(124, 58, 237)'],
  pdv: ['PDV', 'Relatório de vendas do PDV', 'rgb(124, 58, 237)'],
  cmd: ['CMD', 'Relatório de comandas', 'rgb(124, 58, 237)'],
  res: ['RES', 'Lançar resultado', 'rgb(124, 58, 237)'],
  fch: ['FCH', 'Fechamento de caixa', 'rgb(234, 179, 8)'],
};
const JANELA = { cnt: 'Nova Transferência' };
const TELA_NOVA = { des: '/novo/lancamentos?categoria=despesas', mer: '/novo/lancamentos?categoria=mercadorias', ret: '/novo/lancamentos?categoria=retiradas' };
const ENDERECO = {
  car: '#/entradas-vendas/api/cartao-api-tnp',
  pdv: '#/entradas-vendas/api/vendas-pdv-relatorio',
  cmd: '#/entradas-vendas/api/comandas-creare-painel',
};

try {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
  // O servidor deste teste não tem /novo: o 204 guarda o endereço pedido e o navegador continua na página.
  const idas = [];
  await p.route('**/novo/**', (r) => { const u = new URL(r.request().url()); idas.push({ url: u.pathname + u.search, volta: u.searchParams.get('volta') || '' }); return r.fulfill({ status: 204, body: '' }); });
  await p.goto(base + 'local.html');
  await p.waitForURL('**/index.html*');
  await p.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith('-footer-buttons-v1')).forEach((k) => localStorage.removeItem(k)));

  async function abrirCaixa() {
    // Não devolve a promessa da navegação (a página troca de tela e o Playwright a perde).
    await p.evaluate((h) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); if (location.hash !== h) window.CicluzRotas.abrir(h); }, CAIXA);
    await p.waitForFunction((h) => location.hash === h && [...document.querySelectorAll('.app-screen-shell')].some((v) => v.offsetParent && v.querySelector('.people-toolbar-more')), CAIXA);
  }
  // Abre o painel Configurar menu rápido da tela visível e devolve as linhas dos quadrados.
  async function painel() {
    return p.evaluate(async () => {
      const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
      const view = [...document.querySelectorAll('.app-screen-shell')].find((v) => v.offsetParent && v.querySelector('.people-toolbar-more'));
      const ch = view.querySelector('.people-toolbar-options');
      if (ch.hidden) view.querySelector('.people-toolbar-more').click();
      await pausa(100);
      if (ch.classList.contains('people-options-compact')) ch.querySelector('.people-options-resize').click();
      await pausa(100);
      return [...ch.querySelectorAll('[data-choice-key^="launch-"]')].map((r) => {
        const s = r.querySelector('.people-option-symbol');
        return { key: r.dataset.choiceKey.slice(7), code: s.textContent, label: r.querySelector('.people-option-name').textContent, cor: getComputedStyle(s).backgroundColor, desligado: r.classList.contains('people-option-disabled') };
      });
    });
  }

  await abrirCaixa();
  const linhas = await painel();
  // A lista do painel rola (de 25/11 a 09/12 uma regra com overflow:hidden travou a rolagem e os quadrados, no fim, ficaram inalcançáveis).
  const caixa = (await p.locator('.people-toolbar-options:not([hidden]) .people-options-inner').boundingBox());
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await p.mouse.wheel(0, 3000);
  // Espera a rolagem acontecer (até 3 s) em vez de uma pausa fixa: numa máquina carregada 300 ms podem não bastar.
  await p.waitForFunction(() => [...document.querySelectorAll('.people-options-inner')].find((i) => i.offsetParent)?.scrollTop > 0, null, { timeout: 3000 }).catch(() => {});
  const rolagem = await p.evaluate(() => {
    const inner = [...document.querySelectorAll('.people-options-inner')].find((i) => i.offsetParent);
    const ultimo = inner.querySelector('[data-choice-key="launch-fch"]').getBoundingClientRect(), r = inner.getBoundingClientRect();
    return { topo: inner.scrollTop, cabe: inner.scrollHeight > inner.clientHeight, fimVisivel: ultimo.bottom <= r.bottom + 1 && ultimo.top >= r.top - 1 };
  });
  ok(rolagem.cabe && rolagem.topo > 0, `a lista do painel rola com a rodinha (${rolagem.topo})`);
  ok(rolagem.fimVisivel, 'rolando até o fim, o último quadrado fica à vista');
  ok(linhas.length === Object.keys(ESPERADO).length, 'dez quadrados no painel: ' + linhas.map((l) => l.code).join(','));
  for (const l of linhas) {
    const [code, label, cor] = ESPERADO[l.key] || [];
    ok(l.code === code && l.label === label, `${l.key}: ${l.code} ${l.label}`);
    ok(l.cor === cor, `${l.key}: cor ${l.cor} (esperado ${cor})`);
    ok(l.desligado, `${l.key} começa desligado`);
  }

  // Liga cada quadrado no menu rápido e toca nele, voltando à tela do Caixa entre um e outro.
  for (const key of ['cnt', 'des', 'mer', 'ret', 'car', 'pdv', 'cmd', 'vnd']) {
    await abrirCaixa();
    await painel();
    const res = await p.evaluate(async (key) => {
      const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
      const view = [...document.querySelectorAll('.app-screen-shell')].find((v) => v.offsetParent && v.querySelector('.people-toolbar-more'));
      const linha = () => view.querySelector(`[data-choice-key="launch-${key}"]`);
      const pin = linha().querySelector('.people-toolbar-pin');
      if (pin.getAttribute('aria-pressed') !== 'true') pin.click();
      await pausa(100);
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      const home = view.querySelector('.people-bottom-header [aria-label*="menu rápido"]');
      if (home && home.getAttribute('aria-expanded') !== 'true') home.click();
      await pausa(100);
      const botao = view.querySelector(`.people-bottom-tools [data-control-key="launch-${key}"]`);
      const visivel = !!botao && !botao.hidden && !!botao.offsetParent;
      botao.click();
      await pausa(1500);
      const status = [...view.querySelectorAll('[role=status]')].map((s) => s.textContent).join(' ');
      const janelas = [...document.querySelectorAll('dialog[open]')].map((d) => d.textContent);
      return { visivel, hash: location.hash, janelas, status, largura: document.documentElement.scrollWidth };
    }, key);
    ok(res.visivel, `${key}: aparece no menu rápido ao fixar`);
    ok(res.largura <= 390, `${key}: sem rolagem horizontal em 390 px (${res.largura})`);
    if (TELA_NOVA[key]) {
      const ida = idas.at(-1);
      ok(ida && ida.url.startsWith(TELA_NOVA[key]), `${key}: abre ${TELA_NOVA[key]} (foi a ${ida && ida.url})`);
      ok(ida.volta.endsWith(CAIXA), `${key}: o Voltar da tela nova traz para a tela do Caixa (${ida.volta})`);
    } else if (JANELA[key]) {
      ok(res.janelas.some((t) => t.includes(JANELA[key])), `${key}: abre ${JANELA[key]} (${res.janelas.map((t) => t.slice(0, 40)).join(' | ')})`);
      ok(res.hash === CAIXA, `${key}: continua na tela do Caixa por baixo da janela`);
    } else if (ENDERECO[key]) {
      ok(res.hash === ENDERECO[key], `${key}: vai a ${ENDERECO[key]} (foi a ${res.hash})`);
    } else {
      ok(res.hash === CAIXA && res.janelas.length === 0, `${key}: sem tela, não sai do lugar`);
      ok(/ainda não disponível/.test(res.status), `${key}: avisa que a tela ainda não existe`);
    }
  }

  // Ligar um quadrado fica guardado neste aparelho, na escolha da própria tela (uma chave por tela).
  const guardado = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith('-footer-buttons-v1')).map((k) => JSON.parse(localStorage.getItem(k) || '{}')));
  ok(guardado.some((g) => g['launch-des'] === true && g['launch-cmd'] === true), 'quadrados fixados ficam guardados na escolha da tela');
  await ctx.close();
  console.log(`${verificacoes} verificações do menu rápido passaram.`);
} finally {
  await navegador.close();
  servidor.close();
}
