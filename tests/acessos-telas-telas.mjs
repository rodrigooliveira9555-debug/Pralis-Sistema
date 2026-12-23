// Configurações › Permissões › Acesso por Tela em React (servidor/telas-site/src/telas/acessos/telas; DP/Acessos, 22/12/2026; antes
// dist/acessos/telas.js e telas-dados.js). Sem API: a configuração fica no aparelho (cicluz-acessos-telas-v1, pelo base/acessos/hierarquia.ts).
// Confere: a coluna da área começa com tudo ligado; desligar grava; o cargo e o colaborador só se escolhem dentro da área e partem da
// configuração de cima; as ações especiais pelo "!"; remover pede confirmação e apaga; reabrir traz as colunas guardadas; o toque responde
// rápido com o menu inteiro aberto; 320/390/1024 claro e escuro sem rolagem lateral da página; sem erro de JavaScript. Dados fictícios.
// Uso: node tests/acessos-telas-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; };

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzAcessos && window.CicluzHierarquia && window.CicluzMenu && window.CicluzAcessosTelas);
  ok(!(await s.evaluate(() => [...document.scripts].some((x) => /acessos\/telas(-dados)?\.js/.test(x.src)))), 'os arquivos antigos acessos/telas.js e telas-dados.js não carregam mais');
  // Um cargo com uma pessoa na primeira área (fictícios).
  const area = await s.evaluate(() => {
    const H = window.CicluzHierarquia;
    const orig = H.arvore;
    const a0 = orig()[0];
    H.arvore = () => { const a = orig(); a[0].cargos = [{ id: 'ref:0', nome: 'Faxineiro', pessoas: [{ id: 'p1', nome: 'Ana Teste' }] }]; return a; };
    H.pessoas = () => [{ id: 'p1', name: 'Ana Teste', jobName: 'Faxineiro', jobKey: 'ref:0', areaIds: [a0.id], active: true }];
    return { id: a0.id, nome: a0.nome };
  });
  const v = s.locator('#acessos-telas-view');
  const configs = () => s.evaluate(() => JSON.parse(localStorage.getItem('cicluz-acessos-telas-v1') || 'null')?.configs || {});
  const abrir = async () => {
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzAcessos.abrir('telas'); });
    await v.locator('.acessos-matriz').waitFor();
  };
  await abrir();
  ok(await v.getByRole('button', { name: 'Escolha primeiro a área.' }).count() === 2, 'cargo e colaborador: pedem a área primeiro');

  // 1) Área: começa com tudo ligado, menos o "!".
  await v.getByRole('button', { name: 'Abrir uma coluna de área' }).click();
  await v.locator('.acessos-telas-opcoes [role=radio]').filter({ hasText: area.nome }).first().click();
  const chaveArea = 'area:' + area.id;
  let c = await configs();
  const telasArea = Object.values(c[chaveArea]?.telas || {});
  ok(telasArea.length > 50 && telasArea.every((x) => x.length === 7 && !x.includes('esp')), `área: ${telasArea.length} telas com as sete permissões ligadas e o "!" desligado`);
  await v.locator('.acessos-expandir-tudo').first().click();
  const primeira = v.locator('.acessos-tl-tela').first();
  const chaveTela = await primeira.getAttribute('data-chave');
  const t0 = Date.now();
  await primeira.locator('.acessos-marca').first().click();
  await s.waitForFunction((k) => !JSON.parse(localStorage.getItem('cicluz-acessos-telas-v1')).configs[k].telas[document.querySelector('.acessos-tl-tela').dataset.chave].includes('lan'), chaveArea);
  const ms1 = Date.now() - t0;
  ok(await primeira.locator('.acessos-marca').first().getAttribute('aria-checked') === 'false', 'desligar: o interruptor fica desligado');
  c = await configs();
  ok(!c[chaveArea].telas[chaveTela].includes('lan'), 'desligar: grava no aparelho');

  // 2) Cargo dentro da área: parte da configuração da área (com o desligado) e é própria.
  await v.getByRole('button', { name: 'Abrir uma coluna de cargo' }).click();
  await v.locator('.acessos-telas-opcoes [role=radio]').filter({ hasText: 'Faxineiro' }).first().click();
  c = await configs();
  const chaveCargo = 'cargo:' + area.id + '|ref:0';
  ok(c[chaveCargo] && !c[chaveCargo].telas[chaveTela].includes('lan') && c[chaveCargo].telas[chaveTela].includes('dis'), 'cargo: começa como cópia da área');
  ok(await v.locator('.acessos-bloco-resumo').filter({ hasText: 'própria' }).count() === 1, 'cargo: o resumo diz que a configuração é própria');
  await v.getByRole('button', { name: 'Abrir uma coluna de colaborador' }).click();
  await v.locator('.acessos-telas-opcoes [role=radio]').filter({ hasText: 'Ana Teste' }).first().click();
  ok(Boolean((await configs())['pessoa:p1']), 'colaborador: ganha a configuração dele');

  // 3) Tempo de um toque com o menu inteiro aberto e três colunas, medido dentro da página (o toque redesenha só a linha e os resumos).
  const tempos = await s.evaluate(() => {
    const r = [];
    for (let i = 0; i < 5; i++) {
      const b = document.querySelectorAll('.acessos-tl-tela')[3 + i].querySelectorAll('.acessos-marca')[2];
      const t = performance.now();
      b.click();
      r.push(Math.round(performance.now() - t));
    }
    return r;
  });
  ok(Math.max(...tempos) < 200, `um toque com o menu inteiro aberto e 3 colunas responde rápido (${tempos.join(', ')} ms; o primeiro, com 1 coluna, ${ms1} ms pelo Playwright)`);
  ok(await v.locator('.acessos-tl-tela').nth(3).locator('.acessos-marca').nth(2).getAttribute('aria-checked') === 'false', 'o toque desliga o interruptor tocado');

  // 4) Ações especiais: o "!" da coluna da área; liga uma ação e volta.
  await v.locator('.acessos-tl-cab-btn').first().click();
  await v.getByRole('button', { name: 'Voltar às telas' }).waitFor();
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label')) === 'Voltar às telas', 'ações especiais: o foco vai para "Voltar às telas"');
  ok(await v.locator('.acessos-bloco-resumo').first().textContent() === '0 de 16 ações liberadas', 'ações especiais: começam todas desligadas');
  await v.getByRole('checkbox', { name: /^Fazer sangria/ }).click();
  ok((await configs())[chaveArea].acoes.includes('caixa_sangria'), 'ações especiais: ligar grava');
  ok(await v.locator('.acessos-bloco-resumo').first().textContent() === '1 de 16 ações liberadas', 'ações especiais: o resumo conta');
  await v.getByRole('button', { name: 'Voltar às telas' }).click();
  await v.locator('.acessos-quem-row').first().waitFor();
  ok(await s.evaluate(() => document.activeElement?.classList.contains('acessos-tl-cab-btn')), 'voltar: o foco volta ao "!" de onde se saiu');

  // 5) Larguras e temas: a matriz rola por dentro, a página não.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s.setViewportSize({ width: largura, height: 800 });
      await abrir();
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: sem rolagem lateral da página (${sobra})`);
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // 6) Remover o colaborador: confirma e apaga; reabrir traz só as colunas guardadas.
  await v.getByRole('button', { name: 'Remover a coluna de Ana Teste' }).click();
  await s.locator('dialog[open]').getByRole('button', { name: 'Remover' }).click();
  await s.waitForFunction(() => !document.querySelector('dialog[open]'));
  ok(!(await configs())['pessoa:p1'], 'remover: apaga a configuração do colaborador');
  await s.reload({ waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzAcessosTelas && window.CicluzHierarquia);
  await abrir();
  ok(await v.locator('.acessos-telas-trocar').count() === 2, 'reabrir: as colunas guardadas (área e cargo) voltam');

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
