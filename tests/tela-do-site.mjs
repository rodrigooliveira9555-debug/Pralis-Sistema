// Ajuda dos testes de tela do DP: abre o site com a sessão local, os documentos do aparelho semeados uma vez, o relógio parado e a API
// fingida; e guarda retratos (imagem e HTML em 4 larguras) quando o teste recebe uma pasta, para comparar duas versões da mesma tela.
import fs from 'node:fs';
import path from 'node:path';
import { SESSAO_LOCAL } from './servidor.mjs';

export function contador() {
  let falhas = 0;
  return {
    ok(cond, msg) { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; },
    fim(erros) {
      this.ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
      console.log(falhas ? falhas + ' falha(s)' : 'Tudo certo');
      process.exitCode = falhas ? 1 : 0;
    },
  };
}

/**
 * docs: { chave: valor (objeto ou texto) } do aparelho; api(metodo, caminho, corpo): [status, corpo] ou nada (404); globais: nomes que
 * precisam existir em window; preparar(argumento): roda na página, para fingir as peças que a tela lê.
 */
export async function abrirSite({ navegador, url, erros, docs = {}, api, globais, preparar, argumento, agora = '2026-12-08T13:00:00-03:00' }) {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 1600 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
  await ctx.addInitScript(([sessao, itens]) => {
    sessionStorage.setItem('cicluz-sync-aba', sessao);
    if (sessionStorage.getItem('semeado')) return;
    sessionStorage.setItem('semeado', '1');
    for (const [k, v] of itens) localStorage.setItem(k, v);
  }, [JSON.stringify(SESSAO_LOCAL), Object.entries(docs).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.setDefaultNavigationTimeout(30000);
  await p.clock.setFixedTime(new Date(agora));
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.route(/\/api\//, async (r) => {
    const q = r.request();
    const [status, corpo] = api?.(q.method(), new URL(q.url()).pathname, q.postDataJSON?.() ?? null) || [404, { title: 'Não fingida', status: 404 }];
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction((g) => g.every((n) => window[n]), globais, { timeout: 30000 });
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  if (preparar) await p.evaluate(preparar, argumento);
  return { ctx, p, documento: (k) => p.evaluate((c) => JSON.parse(localStorage.getItem(c)), k) };
}

/** Guarda a tela (e a janela aberta, se houver) em 4 larguras. Sem pasta, não faz nada. */
export function retratista(pasta) {
  if (pasta) fs.mkdirSync(pasta, { recursive: true });
  return async (p, nome, onde) => {
    if (!pasta) return;
    for (const largura of [1440, 1024, 768, 390]) {
      await p.setViewportSize({ width: largura, height: 1600 });
      await p.evaluate(() => document.activeElement?.blur?.());
      await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(pasta, `${nome}-${largura}-luz.png`), animations: 'disabled', caret: 'hide' });
      fs.writeFileSync(path.join(pasta, `${nome}-${largura}-luz.html`), await onde.evaluate((d) => d.outerHTML));
    }
    await p.setViewportSize({ width: 1024, height: 1600 });
  };
}
/** Guarda o que ficou gravado, para comparar. */
export const guardar = (pasta, nome, valor) => pasta && fs.writeFileSync(path.join(pasta, nome), JSON.stringify(valor, null, 1));
/** Sobra para o lado, em px, na largura dada (0 = sem rolagem lateral). */
export async function sobra(p, largura) {
  await p.setViewportSize({ width: largura, height: 1600 });
  await p.waitForTimeout(150);
  return p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
