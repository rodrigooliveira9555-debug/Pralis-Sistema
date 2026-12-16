// DES - Ficha de Cargos (React no site desde 09/12/2026), no navegador. Os dados ficam no aparelho (cicluz-job-profiles-v1).
// Confere o que os prints não pegam, o salvar: nova área (e a repetida), exigência (e a repetida), vincular cargo, marcar no quadro e
// na Matriz, preencher a ficha, duplicar como modelo, a busca do quadro depois de abrir um cargo (no antigo ela parava),
// CicluzJobCards para as outras telas e nenhum erro de JavaScript. Dados fictícios.
// Uso: node tests/fichas-cargos-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = (() => {
  let n = 0;
  const no = (name, filhos = []) => ({ id: 'o' + ++n, identityMode: 'text', sigla: name.slice(0, 3), name, color: '#2563eb', children: filhos });
  return [no('Operação de Loja', [no('Caixa', [no('Principal')]), no('Limpeza')]), no('Gestão de Pessoas', [no('RH')])];
})();
const CHAVE = 'cicluz-job-profiles-v1';
const igual = (a, b) => String(a || '').toLocaleLowerCase('pt-BR') === String(b).toLocaleLowerCase('pt-BR');
const VAZIO = { areas: [], roles: [], requirements: [], cards: {} };

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const prints = process.argv[2] || '';
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([s, o, f]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!localStorage.getItem('cicluz-org-seed-v1')) {
      localStorage.setItem('cicluz-location-tree-v1', o);
      localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'teste', added: 0 }));
      localStorage.setItem('cicluz-job-profiles-v1', f);
    }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify({ tree: ARVORE, history: [] }), JSON.stringify(VAZIO)]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.CicluzJobCards && window.CicluzComprasUI);
  const dados = () => s.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), CHAVE);
  const tela = s.locator('#job-profiles-view');
  const janela = s.locator('dialog[open]');
  const salvar = async () => { await janela.locator('button.footer-save-accent').click(); await s.waitForTimeout(200); };
  const fechar = async () => { await janela.locator('button.footer-cancel-accent').click(); await janela.waitFor({ state: 'detached' }).catch(() => {}); };
  // A ficha do cargo em etapas (16/12/2026): o anel, uma etapa à vista; ir a uma etapa pelo número do anel.
  const etapaDaFicha = async (n) => { await janela.locator(`.stepper-anel button[aria-label^="Etapa ${n}"]`).click(); };
  const botao = (nome) => tela.locator('button').filter({ hasText: new RegExp('^\\s*' + nome + '\\s*$') }).first();

  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showJobProfiles(); });
  await tela.locator('.profiles-controls').waitFor();
  ok((await tela.locator('.head h2').innerText()) === 'DES - Ficha de Cargos', 'título DES - Ficha de Cargos');
  const semente = await dados();
  const caixa = semente.roles.find((r) => r.jobName === 'Operador de Caixa');
  ok(!!caixa && !!semente.cards[caixa.sourceId], 'FICHA Caixa semeada na Operação de Loja, com a ficha');

  // Nova área, e a mesma de novo.
  await botao('Nova área').click();
  await janela.getByLabel('Nome da área').fill('Eventos');
  await salvar();
  let d = await dados();
  ok(d.areas.some((a) => a.name === 'Eventos'), 'nova área gravada');
  ok((await tela.locator('select[aria-label="Área do quadro"] option:checked').innerText()) === 'Eventos', 'o quadro passa para a área nova');
  await botao('Nova área').click();
  await janela.getByLabel('Nome da área').fill('eventos');
  await salvar();
  ok(/já está cadastrada/.test(await janela.innerText()), 'área repetida: avisa e não grava');
  await fechar();

  // Exigência na área nova, e a mesma de novo.
  await botao('Adicionar exigência').click();
  await janela.getByLabel('Grupo').selectOption('technical');
  await janela.getByLabel('Exigência ou entrega').fill('Montar o salão');
  await salvar();
  d = await dados();
  const q = d.requirements.find((x) => igual(x.text, 'Montar o salão'));
  ok(!!q && q.group === 'technical', 'exigência gravada no grupo escolhido' + (q ? '' : ': ' + JSON.stringify(d.requirements)));
  await botao('Adicionar exigência').click();
  await janela.getByLabel('Exigência ou entrega').fill('montar o salao');
  await salvar();
  ok(/já existe neste grupo/.test(await janela.innerText()), 'exigência repetida: avisa e não grava');
  await fechar();

  // Vincular cargo: a busca filtra e o CBO acompanha o cargo.
  await botao('Vincular cargo').click();
  const sel = janela.getByLabel('Cargo', { exact: true });
  const total = await sel.locator('option').count();
  await janela.getByRole('button', { name: 'Abrir busca: Buscar cargo por nome reduzido ou CBO' }).click();
  await janela.getByLabel('Buscar cargo por nome reduzido ou CBO', { exact: true }).fill('faxineiro');
  ok((await sel.locator('option').count()) < total, 'a busca filtra os cargos');
  const opcao = sel.locator('option').nth(1);
  const nome = (await opcao.innerText()).split(' · ')[0];
  await sel.selectOption(await opcao.getAttribute('value'));
  await janela.getByLabel('Principal função do cargo').fill('Organizar o salão');
  const contador = await janela.locator('small.profiles-note').allInnerTexts();
  ok(contador.some((x) => /^17\/240/.test(x)), 'contador da função acompanha o texto: ' + contador.join(' | '));
  await salvar();
  d = await dados();
  const v = d.roles.find((r) => r.jobName === nome);
  ok(!!v && igual(v.mission, 'Organizar o salão') && d.areas.some((a) => a.id === v.areaId), 'cargo vinculado à área com a função' + (v ? '' : ': ' + nome + ' ' + JSON.stringify(d.roles.map((r) => r.jobName))));

  // Marcar no quadro.
  await tela.locator(`input[type=checkbox][aria-label="${q.text} — ${nome}"]`).check();
  await s.waitForTimeout(150);
  ok((await dados()).roles.find((r) => r.id === v.id).required.includes(q.id), 'marcação no quadro gravada');

  // Preencher a ficha do cargo.
  await botao(nome).click();
  await botao('Preencher ficha do cargo').click();
  const etapasDaFicha = janela.locator('.compras-etapa[role=group]');
  ok((await etapasDaFicha.count()) === 7 && (await janela.locator('.stepper-anel').count()) === 1, 'ficha do cargo em 7 etapas com o anel');
  ok((await janela.getByRole('button', { name: 'Avançar' }).isVisible()) && !(await janela.getByRole('button', { name: 'Salvar ficha' }).isVisible()), 'ficha nova: Avançar, e o Salvar só no fim');
  await janela.getByRole('button', { name: 'Avançar' }).click();
  await janela.getByLabel('Tipo de contratação').selectOption('CLT - MÊS');
  await janela.getByRole('button', { name: 'Avançar' }).click();
  await janela.getByLabel('Atividades primárias (uma por linha)').fill('Montar o salão\n\nDesmontar o salão');
  await etapaDaFicha(7);
  const rev = await etapasDaFicha.nth(6).innerText();
  ok(/CLT - MÊS/.test(rev) && /Montar o salão · Desmontar o salão/.test(rev), 'a revisão mostra o que foi preenchido: ' + rev.replace(/\s+/g, ' ').slice(0, 160));
  await etapasDaFicha.nth(6).getByRole('button', { name: 'Editar Atividades' }).click();
  ok(await janela.getByLabel('Atividades primárias (uma por linha)').isVisible(), 'Editar volta à etapa');
  await etapaDaFicha(7);
  await janela.getByRole('button', { name: 'Salvar ficha' }).click();
  await s.waitForTimeout(200);
  d = await dados();
  const c = d.cards[v.sourceId];
  ok(!!c && c.contractType === 'CLT - MÊS' && c.primary?.length === 2, 'ficha gravada (contratação e atividades)');
  ok(await tela.getByText('Editar ficha do cargo').count() > 0, 'perfil mostra a ficha preenchida');

  // Índice da ficha (10/12/2026): um botão por seção com "falta N" ou "✓ completo"; o botão leva o foco até a seção.
  const indice = tela.getByRole('navigation', { name: 'Seções da ficha' });
  ok((await indice.getByRole('button').count()) >= 3, 'índice com as seções da ficha');
  const irFicha = indice.getByRole('button', { name: /Ficha do cargo/ });
  ok(/falta \d+/.test(await irFicha.innerText()), 'ficha com contratação e atividades: ainda diz quanto falta');
  ok(/O que falta preencher/.test(await tela.locator('.ficha-indice').innerText()), 'lista do que falta preencher');
  await irFicha.click();
  ok(await s.evaluate(() => document.activeElement?.id === 'ficha-sec-ficha'), 'o índice leva o foco à seção da ficha');

  // Editar a ficha guarda a versão anterior no histórico.
  await botao('Editar ficha do cargo').click();
  ok(await janela.getByRole('button', { name: 'Salvar ficha' }).isVisible(), 'editando, o Salvar aparece já na primeira etapa');
  // As etapas da ficha nas quatro larguras, no claro e no escuro: sem rolagem para o lado (e os prints, com a pasta).
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 900 });
      for (const [n, nome] of [[1, 'identificacao'], [2, 'contratacao'], [3, 'atividades'], [6, 'salario'], [7, 'revisao']]) {
        await etapaDaFicha(n);
        await s.waitForTimeout(80);
        const sobra = await janela.evaluate((d) => d.scrollWidth - d.clientWidth);
        if (sobra > 0) ok(false, `ficha ${nome} ${largura}px ${escuro ? 'escuro' : 'claro'} sem rolagem para o lado (${sobra})`);
        if (prints) await janela.screenshot({ path: `${prints}/ficha-${nome}-${largura}-${escuro ? 'escuro' : 'claro'}.png` });
        if (prints) {
          // O fim da etapa (Voltar · Cancelar · Avançar acima da barra de baixo): a janela rola por dentro.
          await janela.evaluate((d) => { let n = d.querySelector('.compras-etapas-nav'); while (n && n !== d && !(n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n || d).scrollTo({ top: 1e6 }); });
          await s.waitForTimeout(60);
          await janela.screenshot({ path: `${prints}/ficha-${nome}-${largura}-${escuro ? 'escuro' : 'claro'}-fim.png` });
        }
      }
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });
  await etapaDaFicha(2);
  await janela.getByLabel('Tipo de contratação').selectOption('CLT - HORA');
  await janela.getByRole('button', { name: 'Salvar ficha' }).click();
  await s.waitForTimeout(200);
  d = await dados();
  ok(d.cards[v.sourceId].contractType === 'CLT - HORA' && d.cards[v.sourceId].history?.length === 1 && !('history' in d.cards[v.sourceId].history[0].before), 'histórico com a versão anterior');

  // Duplicar como modelo de um cargo sem ficha.
  await botao('Duplicar como novo modelo').click();
  const destino = janela.getByLabel('Cargo que recebe a cópia');
  const alvo = await destino.locator('option').nth(1).getAttribute('value');
  await destino.selectOption(alvo);
  await salvar();
  d = await dados();
  ok(d.cards[alvo]?.copiedFrom === v.sourceId && d.cards[alvo].salaryRef === '' && d.cards[alvo].history.length === 0, 'cópia da ficha sem salário e sem histórico');

  // A busca do quadro continua funcionando depois de abrir um cargo.
  await s.evaluate(() => window.showJobProfiles());
  await tela.locator('.profiles-controls').waitFor();
  await tela.locator('button.people-search-toggle').click();
  const busca = s.locator('input[aria-label="Buscar exigência na área"]');
  ok(await busca.isVisible(), 'busca do quadro abre depois de visitar um cargo');
  await busca.fill('salão');
  await s.waitForTimeout(200);
  const linhas = await tela.locator('.profiles-matrix tbody th').allInnerTexts();
  ok(linhas.some((x) => igual(x.trim(), q.text)) && linhas.length < 4, 'busca filtra as exigências: ' + linhas.join(' | ') + ' / ' + (await s.locator('input[aria-label="Buscar exigência na área"]').count()) + ' campo(s)');

  // Matriz e Ranking.
  await s.evaluate(() => window.CicluzJobCards.showGlobal('matrix'));
  await tela.locator('.profiles-global-table').waitFor();
  const m = tela.locator(`.profiles-global-table input[type=checkbox][aria-label="${q.text} — ${nome}"]`);
  ok(await m.isChecked(), 'Matriz mostra a marcação do quadro');
  await m.uncheck();
  await s.waitForTimeout(150);
  ok(!(await dados()).roles.find((r) => r.id === v.id).required.includes(q.id), 'desmarcar na Matriz grava');
  await botao('Ranking').click();
  ok((await tela.locator('table.profiles-ranking tbody tr').count()) >= 2, 'Ranking lista os cargos');

  // O que as outras telas leem.
  const jc = await s.evaluate((n) => { const r = window.CicluzJobCards.forJobName(n); return r && { tem: !!r.card, grupos: window.CicluzJobCards.requirementsOf(r.sourceId).length }; }, nome);
  ok(!!jc && jc.tem && jc.grupos === 8, 'CicluzJobCards.forJobName e requirementsOf');
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
