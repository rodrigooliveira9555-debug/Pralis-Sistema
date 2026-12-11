// O "?" de ajuda das telas do DP (servidor/telas-site/src/ajuda/), no navegador. Confere, numa amostra de telas React (na moldura do
// site e na de compras/ui.js) e antigas em JavaScript: o botão no cabeçalho com nome acessível, a janela com as quatro partes, o
// foco no texto ao abrir, Esc fecha e devolve o foco ao "?", o link de "Telas ligadas" abre a outra tela, a view dividida (Uniformes)
// mostra a ajuda certa, o menu não ganha "?", o "Ajuda" de Mais atalhos abre o mesmo painel e nada rola de lado em 1440/1024/768/390,
// claro e escuro. Sem API (as telas mostram o aviso de servidor fora do ar: o cabeçalho é o mesmo).
// Uso: node tests/ajuda-telas.mjs [pasta-para-prints]
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const prints = process.argv[2] || '';
let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

// [submenu de Saídas · Despesas, cartão, view esperada, trecho do nome da ajuda]
const AMOSTRA = [
  ['Cadastros Geral Colaboradores', 'DES - PGR / Riscos', 'pgr-riscos', 'DES - PGR / Riscos'],
  ['Cadastros Geral Colaboradores', 'DES - Área / Setor', 'sector-view', 'DES - Área / Setor'],
  ['Cadastros Geral Colaboradores', 'DES - Tipos de Uniforme', 'uniform-types-view', 'DES - Tipos de Uniforme'],
  ['Lançamentos Colaboradores', 'DES - Período de Teste', 'trial-view', 'DES - Período de Teste'],
  ['Lançamentos Colaboradores', 'DES - Ocorrências', 'occurrences-view', 'DES - Ocorrências'],
  ['Lançamentos Colaboradores', 'DES - Uniformes Entrega (-) Recebimento (+)', 'uniforms-view', 'DES - Uniformes Entrega'],
  ['Estoque', 'DES - Uniformes', 'uniforms-view', 'DES - Uniformes (estoque)'],
  ['Relatórios', 'DES - Quadro de Lotação', 'quadro-lotacao', 'DES - Quadro de Lotação'],
];

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await p.goto(site.url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzAjudaTela && window.showPgr && typeof menuBack === 'function');
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

  const abrirCartao = async (grupo, nome) => {
    await p.evaluate((g) => menuBack(2, g)(), grupo);
    await p.evaluate((n) => [...document.querySelectorAll('#sector-view button.section-card')].find((b) => b.querySelector('b')?.textContent === n)?.click(), nome);
    await p.waitForTimeout(500);
  };
  const botao = () => p.locator('.view.show > .panel > .head > .ajuda-tela > .ajuda-tela-botao');
  const janela = () => p.locator('dialog.ajuda-tela-janela[open]');

  // O menu (a grade de cartões, na mesma view da Área / Setor) não tem ajuda.
  await p.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  await p.waitForTimeout(300);
  ok((await botao().count()) === 0, 'o menu Cadastros Geral Colaboradores não ganha "?"');

  for (const [grupo, nome, view, ajuda] of AMOSTRA) {
    await abrirCartao(grupo, nome);
    ok((await p.evaluate(() => document.querySelector('.view.show')?.id)) === view, `${nome}: abriu a view ${view}`);
    ok((await botao().count()) === 1, `${nome}: um "?" no cabeçalho`);
    const rotulo = (await botao().getAttribute('aria-label')) || '';
    ok(rotulo.includes(ajuda), `${nome}: nome acessível "${rotulo}"`);
    await botao().focus();
    await p.keyboard.press('Enter');
    await janela().waitFor();
    await p.waitForTimeout(250);
    const partes = await janela().locator('.compras-secao-cab h3').allTextContents();
    ok(['Para que serve', 'Como usar', 'Dicas e regras importantes'].every((t) => partes.includes(t)), `${nome}: as partes da ajuda (${partes.join(' · ')})`);
    ok((await janela().locator('ol.ajuda-tela-passos > li').count()) >= 2, `${nome}: passos numerados`);
    ok(await p.evaluate(() => !!document.activeElement?.closest('.ajuda-tela-corpo')), `${nome}: o foco começa no texto da ajuda`);
    const titulo = await janela().evaluate((d) => document.getElementById(d.getAttribute('aria-labelledby') || '')?.textContent || '');
    ok(titulo.includes(ajuda), `${nome}: a janela tem nome ("${titulo}")`);
    await p.keyboard.press('Escape');
    await janela().waitFor({ state: 'detached' });
    ok(await p.evaluate(() => document.activeElement?.classList.contains('ajuda-tela-botao')), `${nome}: Esc fecha e o foco volta ao "?"`);
  }

  // Telas ligadas: o link leva à outra tela (pelo endereço do menu).
  await abrirCartao('Cadastros Geral Colaboradores', 'DES - PGR / Riscos');
  await botao().click();
  await janela().waitFor();
  const link = janela().locator('a.ajuda-tela-ligada', { hasText: 'DES - Ficha de Cargos' });
  ok((await link.getAttribute('href')) === '#/saidas-despesas/cadastros-geral-colaboradores/job-profiles', 'PGR: link para a Ficha de Cargos com o endereço');
  await link.click();
  await p.waitForFunction(() => document.querySelector('.view.show')?.id === 'job-profiles-view', null, { timeout: 8000 }).catch(() => {});
  ok((await p.evaluate(() => document.querySelector('.view.show')?.id)) === 'job-profiles-view', 'o link abriu a Ficha de Cargos');
  ok((await janela().count()) === 0, 'a janela fechou ao seguir o link');
  ok((await botao().getAttribute('aria-label'))?.includes('DES - Ficha de Cargos'), 'a Ficha de Cargos tem o seu "?"');

  // O "Ajuda" de Mais atalhos (barra de baixo) abre o mesmo painel.
  await abrirCartao('Lançamentos Colaboradores', 'DES - Período de Teste');
  // Todo atalho da barra começa desligado (o Rodrigo liga tela por tela): aqui o "Ajuda" é ligado só para tocar nele.
  await p.evaluate(() => {
    const b = document.querySelector('.view.show .people-bottom-header button[aria-label="Ajuda"]');
    if (b) { b.disabled = false; b.click(); }
  });
  await janela().waitFor({ timeout: 3000 }).catch(() => {});
  ok((await janela().count()) === 1, 'o "Ajuda" de Mais atalhos abre a mesma janela');
  if (await janela().count()) {
    ok((await janela().locator('h2').first().textContent()).includes('DES - Período de Teste'), '... com a ajuda da tela aberta');
    await p.keyboard.press('Escape');
    await janela().waitFor({ state: 'detached' });
  }

  // Larguras e temas, com a janela aberta e fechada: nada rola de lado e o "?" fica dentro do cabeçalho.
  for (const tema of ['claro', 'escuro']) {
    await p.evaluate((t) => document.body.classList.toggle('dark-theme', t === 'escuro'), tema);
    for (const largura of [1440, 1024, 768, 390]) {
      await p.setViewportSize({ width: largura, height: 860 });
      await abrirCartao('Cadastros Geral Colaboradores', 'DES - PGR / Riscos');
      const caixa = await botao().boundingBox();
      const cab = await p.locator('.view.show > .panel > .head').boundingBox();
      ok(!!caixa && !!cab && caixa.x >= cab.x && caixa.x + caixa.width <= cab.x + cab.width + 0.5 && caixa.width >= 24, `${tema} ${largura}: "?" dentro do cabeçalho, 24 px ou mais`);
      await botao().click();
      await janela().waitFor();
      await p.waitForTimeout(250);
      const lado = await p.evaluate(() => {
        const d = document.querySelector('dialog.ajuda-tela-janela[open]');
        return { pagina: document.documentElement.scrollWidth - innerWidth, janela: d ? d.scrollWidth - d.clientWidth : -1 };
      });
      ok(lado.pagina <= 0 && lado.janela <= 0, `${tema} ${largura}: sem rolagem lateral com a ajuda aberta (${JSON.stringify(lado)})`);
      if (prints) await p.screenshot({ path: `${prints}/ajuda-${tema}-${largura}.png` });
      await p.keyboard.press('Escape');
      await janela().waitFor({ state: 'detached' });
    }
  }
  if (prints) {
    await p.setViewportSize({ width: 390, height: 860 });
    await abrirCartao('Lançamentos Colaboradores', 'DES - Ocorrências');
    await p.screenshot({ path: `${prints}/ajuda-botao-390.png` });
  }
  ok(erros.length === 0, 'nenhum erro de página' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.fechar?.();
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
