// O DP no menu Saídas · Despesas (Marco, 22/12/2026): as seções de colaboradores no lugar, os três processos em Relatórios, nenhum cartão
// repetido, cada cartão abre a sua tela e o Voltar traz à seção dele, e o endereço do menu Gestão de Pessoas abre a mesma tela.
// Uso: node tests/menu-dp-saidas-telas.mjs [pasta dos prints]
import fs from 'node:fs';
import { chromium } from 'playwright';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const prints = process.argv[2];
let falhas = 0;
const ok = (c, m) => { if (!c) falhas++; console.log((c ? '✓ ' : '✗ ') + m); };
const site = await iniciar();
const navegador = await chromium.launch();

const MENU = 'Saídas · Despesas / Custos';
const SECOES = ['Lançamentos', 'Lançamentos Colaboradores', 'Relatórios', 'Cadastros Geral', 'Cadastros Geral Colaboradores', 'Estoque', 'Pastas Documentos', 'API'];
/** Os cartões do DP em cada seção, na ordem do menu. */
const DP = {
  'Lançamentos Colaboradores': ['despesas-colaboradores', 'exams', 'exams-result', 'uniforms', 'occurrences', 'contracts', 'ponto', 'folha-importacao', 'capacitacao'],
  'Relatórios': ['folha-custos', 'vz-rel-des-uniformes', 'vz-rel-des-ocorre-ncias', 'exams-report', 'collaborators', 'admission', 'trial', 'dismissal', 'quadro-lotacao', 'mapa-loja'],
  'Cadastros Geral Colaboradores': ['simple', 'form', 'config-area', 'jobs', 'salary-update', 'plano-cargos', 'job-profiles', 'compras:organograma-multifuncional', 'jornada-shifts', 'occurrence-catalog', 'quick-link', 'uniform-types', 'exam-types', 'pgr'],
  'Pastas Documentos': ['vz-doc-des-contratos-colaboradores', 'vz-doc-des-documentos-colaboradores'],
};
const ANTIGOS = [
  ['#/gestao-de-pessoas/processos/trial', '#/saidas-despesas/relatorios/trial', 'trial-view'],
  ['#/gestao-de-pessoas/cadastros/pgr', '#/saidas-despesas/cadastros-geral-colaboradores/pgr', 'pgr-riscos'],
  ['#/saidas-despesas/lancamentos-colaboradores/admission', '#/saidas-despesas/relatorios/admission', 'admission-view'],
  ['#/gestao-de-pessoas/avaliacoes/avaliacao-em-equipe', '#/avaliacoes/avaliacao-em-equipe', 'avaliacoes-view'],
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
  const despesas = lateral.find((x) => x.nome === MENU);
  ok(JSON.stringify(despesas?.secoes) === JSON.stringify(SECOES), 'as seções de Saídas · Despesas: ' + despesas?.secoes.join(' · '));
  ok(!lateral.some((x) => x.nome === 'Gestão de Pessoas'), 'o menu Gestão de Pessoas saiu');
  const avaliacoes = lateral.find((x) => x.nome === 'Avaliações');
  ok(avaliacoes?.quadro === 'agenda' && avaliacoes.secoes.length === 5, 'Avaliações no quadro Agenda, com 5 telas');

  // Nenhum cartão em dois lugares
  const repetidos = await s.evaluate(() => {
    const M = window.CicluzMenu, vistos = new Map(), rep = [];
    M.sections.forEach(([, secs], i) => secs.forEach((sec) => (M.cards(i, sec, 'tree') || []).forEach(([nome, , alvo]) => { if (vistos.has(alvo)) rep.push(nome + ' em ' + vistos.get(alvo) + ' e ' + sec); vistos.set(alvo, sec); })));
    return rep;
  });
  ok(repetidos.length === 0, 'nenhum cartão repetido no menu' + (repetidos.length ? ': ' + repetidos.join(' | ') : ''));

  // Cada cartão do DP está na seção certa, abre a tela dele e o Voltar traz à seção
  const rotulo = (x) => x.replace(/^Lançamentos/, 'Criar / Lançar');
  for (const [secao, alvos] of Object.entries(DP)) {
    const abrirSecao = () => s.evaluate(([m, x]) => { const d = [...document.querySelectorAll('.nav-tree details[data-menu-name]')].find((y) => y.dataset.menuName === m); d.open = true; [...d.querySelectorAll('.children>button')].find((b) => (b.dataset.secao || b.textContent.trim()) === x).click(); }, [MENU, secao]);
    await abrirSecao();
    if (prints) await s.screenshot({ path: `${prints}/${secao.normalize('NFD').replace(/[^a-z]/gi, '')}.png`, fullPage: true });
    const cartoes = await s.evaluate(() => [...document.querySelectorAll('#sector-content .section-card')].map((c) => ({ alvo: c.dataset.target, nome: c.querySelector('b').textContent, icone: Boolean(c.querySelector('.card-inherited-icon')?.innerHTML.trim()) })));
    const doDp = cartoes.filter((c) => alvos.includes(c.alvo));
    ok(JSON.stringify(doDp.map((c) => c.alvo)) === JSON.stringify(alvos) && cartoes.every((c) => c.icone), `${secao}: ${alvos.length} cartões do DP, na ordem e com ícone` + (doDp.length === alvos.length ? '' : ' (veio ' + cartoes.map((c) => c.alvo + (c.icone ? '' : ' SEM ÍCONE')).join(', ') + ')'));
    for (const c of doDp) {
      await abrirSecao();
      await s.evaluate((a) => document.querySelector('#sector-content .section-card[data-target="' + a + '"]').click(), c.alvo);
      await s.waitForTimeout(60);
      const r = await s.evaluate(() => ({ view: document.querySelector('.view.show')?.id, hash: location.hash, trilha: document.getElementById('crumb').textContent }));
      const esperado = 'Saídas · Despesas / Custos / ' + rotulo(secao);
      const lugar = rotulo(r.trilha.replace('Saídas · Despesas / ', '').replace('Custos / ', ''));
      if (!/^#\/saidas-despesas\/[^/]+\/[^/]+/.test(r.hash) || !lugar.startsWith(rotulo(secao))) ok(false, `${c.nome}: ${JSON.stringify(r)}`);
      // Contratos Colaboradores abre dentro da pasta: o primeiro Voltar vai à lista de documentos e o segundo, ao menu.
      const voltou = await s.evaluate((a) => { for (let i = 0; i < (a.endsWith('contratos-colaboradores') ? 2 : 1); i++) document.querySelector('.view.show .head [aria-label="Voltar"]')?.click(); return { view: document.querySelector('.view.show')?.id, trilha: document.getElementById('sector-path')?.textContent }; }, c.alvo);
      if (voltou.view !== 'sector-view' || voltou.trilha !== esperado) ok(false, `${c.nome}: o Voltar foi para ${JSON.stringify(voltou)}, esperava ${esperado}`);
      await s.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    }
  }

  // O Voltar das Avaliações (e das Entrevistas) sai da tela
  for (const [abrir, view] of [['showAvaliacoes', 'avaliacoes-view'], ['showAvaliacaoSetor', 'avaliacao-setor-view'], ['showEntrevistas', 'entrevistas-view']]) {
    const r = await s.evaluate(([f, v]) => { window[f](); const abriu = document.querySelector('.view.show')?.id === v; document.querySelector('#' + v + ' .head [aria-label="Voltar"]')?.click(); return { abriu, depois: document.querySelector('.view.show')?.id }; }, [abrir, view]);
    ok(r.abriu && r.depois && r.depois !== view, view + ': o Voltar sai da tela (foi para ' + r.depois + ')');
  }

  // A lista de telas da Agenda em React é gerada do menu: sem gerar de novo, a Agenda perde ou inventa telas
  const doMenu = (await s.evaluate(() => window.CicluzAgendaRotina.telasDoMenu().map((t) => t.endereco))).filter((e) => !e.startsWith('#/entradas-vendas/lancamentos/caixa-vendas-')).sort();
  const daAgenda = [...fs.readFileSync(new URL('../servidor/telas/src/paginas/agenda/telasDoSite.ts', import.meta.url), 'utf8').matchAll(/"endereco":"([^"]+)"/g)].map((m) => m[1]).sort();
  const falta = doMenu.filter((e) => !daAgenda.includes(e)), sobra = daAgenda.filter((e) => !doMenu.includes(e));
  ok(!falta.length && !sobra.length, 'a Agenda conhece as ' + doMenu.length + ' telas do menu' + (falta.length || sobra.length ? ': falta ' + falta.join(', ') + '; sobra ' + sobra.join(', ') + ' (rode servidor/scripts/gerar-telas-do-site.mjs)' : ''));

  // Contrato de Trabalho tem entrada
  await s.evaluate(() => { menuBack(2, 'Lançamentos Colaboradores')(); document.querySelector('#sector-content [data-target="contracts"]').click(); });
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
    await s.goto(site.url + '#/saidas-despesas/relatorios', { waitUntil: 'load' });
    await s.waitForFunction(() => document.querySelector('#sector-content [data-target="trial"]'), null, { timeout: 8000 }).catch(() => {});
    const r = await s.evaluate(() => ({ sobra: document.documentElement.scrollWidth - innerWidth, n: document.querySelectorAll('#sector-content .section-card').length }));
    ok(r.sobra <= 0 && r.n === 11, `${largura} px: Relatórios com 11 cartões, sem rolagem lateral (${r.sobra})`);
    if (prints) await s.screenshot({ path: `${prints}/relatorios-${largura}.png` });
  }

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
