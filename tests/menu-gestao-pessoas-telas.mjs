// Menu Gestão de Pessoas (21/12/2026): as seções e os cartões no lugar novo, nada do DP repetido em Saídas · Despesas, cada cartão abre a
// sua tela e o Voltar traz à seção dele, e o endereço antigo (link, favorito, tarefa da Agenda) abre a mesma tela.
// Uso: node tests/menu-gestao-pessoas-telas.mjs [pasta dos prints]
import { chromium } from 'playwright';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const prints = process.argv[2];
let falhas = 0;
const ok = (c, m) => { if (!c) falhas++; console.log((c ? '✓ ' : '✗ ') + m); };
const site = await iniciar();
const navegador = await chromium.launch();

const SECOES = ['Cadastros', 'Colaboradores', 'Lançamentos', 'Ponto Eletrônico', 'Processos', 'Avaliações', 'Pastas e Documentações', 'Relatórios'];
const ANTIGOS = [
  ['#/saidas-despesas/lancamentos-colaboradores/trial', '#/gestao-de-pessoas/lancamentos/trial', 'trial-view'],
  ['#/saidas-despesas/cadastros-geral-colaboradores/pgr', '#/gestao-de-pessoas/cadastros/pgr', 'pgr-riscos'],
  ['#/saidas-despesas/lancamentos-colaboradores/admission', '#/gestao-de-pessoas/processos/admission', 'admission-view'],
  ['#/avaliacoes/avaliacao-em-equipe', '#/gestao-de-pessoas/avaliacoes/avaliacao-em-equipe', 'avaliacoes-view'],
];

try {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((x) => { try { sessionStorage.setItem('cicluz-sync-aba', x); } catch { /* about:blank */ } }, JSON.stringify({ ...SESSAO_LOCAL, perfil: { ...SESSAO_LOCAL.perfil, papel: 'administrador' } }));
  const s = await ctx.newPage();
  const erros = [];
  s.on('pageerror', (e) => erros.push(e.message));
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzRotas && typeof window.showPgr === 'function');

  // Menu lateral
  const lateral = await s.evaluate(() => [...document.querySelectorAll('.nav-tree details[data-menu-name]')].map((d) => ({ nome: d.dataset.menuName, quadro: d.closest('.menu-quadro')?.dataset.quadro, secoes: [...d.querySelectorAll('.children>button')].map((b) => b.dataset.secao || b.textContent.trim()) })));
  const gp = lateral.find((x) => x.nome === 'Gestão de Pessoas');
  ok(gp && gp.quadro === 'management', 'Gestão de Pessoas está no quadro Gestão');
  ok(JSON.stringify(gp?.secoes) === JSON.stringify(SECOES), 'as oito seções, na ordem da especificação: ' + gp?.secoes.join(' · '));
  ok(!lateral.some((x) => x.nome === 'Avaliações'), 'Avaliações não aparece mais no quadro Agenda');
  const despesas = lateral.find((x) => x.nome.startsWith('Saídas · Despesas'));
  ok(!despesas.secoes.some((x) => /Colaboradores/.test(x)), 'Saídas · Despesas sem as seções de colaboradores: ' + despesas.secoes.join(' · '));

  // Nenhum cartão em dois lugares (o mesmo alvo ou o mesmo nome em Despesas e em Gestão de Pessoas)
  const repetidos = await s.evaluate(() => {
    const M = window.CicluzMenu, vistos = new Map(), rep = [];
    M.sections.forEach(([, secs], i) => secs.forEach((sec) => (M.cards(i, sec, 'tree') || []).forEach(([nome, , alvo]) => { if (vistos.has(alvo)) rep.push(nome + ' em ' + vistos.get(alvo) + ' e ' + sec); vistos.set(alvo, sec); })));
    return rep;
  });
  ok(repetidos.length === 0, 'nenhum cartão repetido no menu' + (repetidos.length ? ': ' + repetidos.join(' | ') : ''));

  // Cada cartão abre uma tela, o endereço é o do menu novo e o Voltar traz à seção
  for (const [n, secao] of SECOES.entries()) {
    const abrirSecao = () => s.evaluate((x) => { const d = [...document.querySelectorAll('.nav-tree details[data-menu-name]')].find((y) => y.dataset.menuName === 'Gestão de Pessoas'); d.open = true; [...d.querySelectorAll('.children>button')].find((b) => b.dataset.secao === x).click(); }, secao);
    await abrirSecao();
    if (prints) await s.screenshot({ path: `${prints}/secao-${n + 1}.png` });
    const cartoes = await s.evaluate(() => [...document.querySelectorAll('#sector-content .section-card')].map((c) => ({ alvo: c.dataset.target, nome: c.querySelector('b').textContent, icone: Boolean(c.querySelector('.card-inherited-icon')?.innerHTML.trim()) })));
    ok(cartoes.length > 0 && cartoes.every((c) => c.icone), `${secao}: ${cartoes.length} cartões com ícone`);
    for (const c of cartoes) {
      await abrirSecao();
      await s.evaluate((a) => document.querySelector('#sector-content .section-card[data-target="' + a + '"]').click(), c.alvo);
      await s.waitForTimeout(60);
      const r = await s.evaluate(() => ({ view: document.querySelector('.view.show')?.id, hash: location.hash, trilha: document.getElementById('crumb').textContent }));
      const certo = r.hash.startsWith('#/gestao-de-pessoas/') && /^Gestão de Pessoas/.test(r.trilha);
      if (!certo) ok(false, `${c.nome}: ${JSON.stringify(r)}`);
      // Contratos Colaboradores abre dentro da pasta: o primeiro Voltar vai à lista de documentos e o segundo, ao menu.
      const voltou = await s.evaluate((a) => { for (let i = 0; i < (a.endsWith('contratos-colaboradores') ? 2 : 1); i++) document.querySelector('.view.show .head [aria-label="Voltar"]')?.click(); return { view: document.querySelector('.view.show')?.id, trilha: document.getElementById('sector-path')?.textContent }; }, c.alvo);
      const esperado = 'Gestão de Pessoas / ' + (secao === 'Lançamentos' ? 'Criar / Lançar' : secao);
      if (voltou.view !== 'sector-view' || !String(voltou.trilha).startsWith(esperado)) ok(false, `${c.nome}: o Voltar foi para ${JSON.stringify(voltou)}, esperava ${esperado}`);
      await s.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    }
  }

  // Contrato de Trabalho tem entrada
  await s.evaluate(() => { menuBack(MENU_PESSOAS, 'Lançamentos')(); document.querySelector('#sector-content [data-target="contracts"]').click(); });
  ok(await s.evaluate(() => document.querySelector('.view.show h2')?.textContent === 'DES - Contrato de Trabalho'), 'o cartão DES - Contrato de Trabalho abre a tela');

  // Endereço antigo
  for (const [antigo, novo, view] of ANTIGOS) {
    await s.goto('about:blank');
    await s.goto(site.url + antigo, { waitUntil: 'load' });
    await s.waitForFunction((v) => document.querySelector('.view.show')?.id === v, view, { timeout: 8000 }).catch(() => {});
    const r = await s.evaluate(() => ({ view: document.querySelector('.view.show')?.id, hash: location.hash }));
    ok(r.view === view && r.hash === novo, `${antigo} abre ${view} em ${r.hash}` + (r.view === view ? '' : ' (abriu ' + r.view + ')'));
  }

  // Quatro larguras, sem rolagem lateral
  for (const largura of [1440, 1024, 768, 390]) {
    await s.setViewportSize({ width: largura, height: 900 });
    await s.goto('about:blank');
    await s.goto(site.url + '#/gestao-de-pessoas/processos', { waitUntil: 'load' });
    await s.waitForFunction(() => document.querySelectorAll('#sector-content .section-card').length === 3, null, { timeout: 8000 }).catch(() => {});
    const r = await s.evaluate(() => ({ sobra: document.documentElement.scrollWidth - innerWidth, n: document.querySelectorAll('#sector-content .section-card').length }));
    ok(r.sobra <= 0 && r.n === 3, `${largura} px: Processos com 3 cartões, sem rolagem lateral (${r.sobra})`);
    if (prints) await s.screenshot({ path: `${prints}/processos-${largura}.png` });
  }

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
