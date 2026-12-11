// DES - Horário / Escala (10/12/2026, pedido do Marco: telas do DP mais ricas): o passo a passo, o Resumo e a semana visual de cada
// horário (Seg a Dom, a régua das 24 horas com o trabalho, a folga vazia, o dia com horário próprio, o 12x36 como plantão e o turno
// que passa da meia-noite em dois trechos). Mesmos dados e mesma conta da barra do organograma (trabalhoNoDia). Dados fictícios.
// Uso: node tests/horario-escala-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const modelo = (id, nome, m, ativo = true) => ({
  id, name: nome, type: 'Dias fixos da semana', active: ativo, notes: '', unitIds: [], createdAt: '2026-11-28T10:00:00.000Z', history: [],
  padrao: { start: m.entrada, end: m.saida }, dias: {},
  modelo: { nome, sigla: 'T', porDia: {}, intervaloInicio: '', intervaloMin: 0, ...m },
});
const JORNADAS = [
  // Seg a Sex 08–17 com almoço; sábado com horário próprio (08–12); domingo folga.
  modelo('hr-1', 'Manhã Teste', { escala: '5x2', dias: ['1', '2', '3', '4', '5', '6'], entrada: '08:00', saida: '17:00', intervaloInicio: '12:00', intervaloMin: 60, cargaSemanal: 44, porDia: { 6: { entrada: '08:00', saida: '12:00', intervaloInicio: '', intervaloMin: 0 } } }),
  modelo('hr-2', 'Plantão Teste', { escala: '12x36', dias: [], entrada: '07:00', saida: '19:00', intervaloInicio: '12:00', intervaloMin: 60, cargaSemanal: 38.5 }),
  // Passa da meia-noite: 22h às 6h, sem intervalo.
  modelo('hr-3', 'Noite Teste', { escala: '5x2', dias: ['1', '2', '3', '4', '5'], entrada: '22:00', saida: '06:00', cargaSemanal: 40 }),
];
const PESSOAS = {
  version: 1, shifts: [], scales: [], jornadas: JORNADAS, exceptions: [], sets: [], holidays: [], dayLog: [], days: {},
  links: [{ id: 'l-1', personId: 'p-1', kind: 'jornada', modelId: 'hr-1', from: '2026-12-01', to: null }],
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript(([s, pessoas]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!sessionStorage.getItem('semeado')) {
      localStorage.setItem('cicluz-horario-novo-migrado-v1', '2026-11-28T10:00:00.000Z');
      localStorage.setItem('cicluz-jornadas-v1', pessoas);
      sessionStorage.setItem('semeado', '1');
    }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify(PESSOAS)]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof window.showJornada === 'function' && window.CicluzOrganogramaMultifuncional && window.CicluzJornada);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showJornada('shifts'); });
  const tela = s.locator('#jornada-shifts-view');
  await tela.locator('.org-semana').first().waitFor();

  const titulos = (await tela.locator('.compras-secao-cab h3').allTextContents()).map((t) => t.trim());
  ok(titulos[0] === 'Como funciona' && titulos[1] === 'Resumo', 'passo a passo e resumo antes da lista: ' + titulos.join('|'));

  // Passo a passo: com horários cadastrados vem fechado; o botão abre e fecha (aria-expanded).
  const ver = tela.getByRole('button', { name: 'Ver o passo a passo' });
  ok((await ver.getAttribute('aria-expanded')) === 'false' && (await tela.locator('#horario-como-funciona').isHidden()), 'passo a passo fechado com horários');
  await ver.click();
  ok(await tela.getByText('1. Cadastre o horário / escala').isVisible(), 'abre o passo a passo');
  const esconder = tela.getByRole('button', { name: 'Esconder o passo a passo' });
  ok((await esconder.getAttribute('aria-expanded')) === 'true' && (await esconder.evaluate((b) => b === document.activeElement)), 'o botão novo fica com o foco');
  await esconder.press('Enter');
  ok(await tela.locator('#horario-como-funciona').isHidden(), 'Enter no botão fecha de novo (teclado)');

  // Resumo.
  const resumo = tela.locator('.compras-secao', { has: s.locator('h3', { hasText: 'Resumo' }) });
  const numero = async (t) => (await resumo.locator('.compras-linha', { has: s.locator('.compras-linha-texto > b', { hasText: new RegExp('^' + t + '$') }) }).locator('.compras-linha-direita').innerText()).trim();
  ok((await numero('Horários ativos')) === '3' && /5x2 2 · 12x36 1/.test(await resumo.innerText()), 'resumo: 3 ativos, por escala');
  ok((await numero('Colaboradores vinculados')) === '1' && /Sem ninguém: /.test(await resumo.innerText()), 'resumo: 1 vinculado e os horários sem ninguém');

  // A semana de cada horário.
  const semana = (nome) => tela.getByRole('list', { name: 'Semana de ' + nome }).getByRole('listitem');
  const manha = semana('Manhã Teste');
  ok((await manha.count()) === 7, 'Manhã: Seg a Dom');
  ok((await manha.nth(0).getAttribute('aria-label')) === 'Segunda-feira: 08:00 às 17:00, intervalo 12:00 às 13:00', 'segunda com o intervalo');
  ok((await manha.nth(0).locator('.org-semana-trecho').count()) === 2, 'o almoço é o vão: dois trechos');
  ok(/horário próprio/.test(await manha.nth(5).getAttribute('aria-label')) && /is-proprio/.test(await manha.nth(5).getAttribute('class')), 'sábado com horário próprio');
  ok((await manha.nth(6).getAttribute('aria-label')) === 'Domingo: folga' && (await manha.nth(6).locator('.org-semana-trecho').count()) === 0, 'domingo folga, régua vazia');
  const plantao = semana('Plantão Teste');
  ok((await plantao.count()) === 1 && /Plantão 07:00–19:00, um dia sim, um dia não/.test(await plantao.innerText()), '12x36: um plantão só');
  const noite = semana('Noite Teste');
  ok((await noite.nth(0).locator('.org-semana-trecho').count()) === 2, 'noite 22h–6h: dois trechos (antes e depois da meia-noite)');

  // Larguras e tema escuro: sem rolagem para o lado.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 800 });
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${escuro ? 'escuro' : 'claro'}: sem rolagem para o lado (${sobra})`);
    }
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
