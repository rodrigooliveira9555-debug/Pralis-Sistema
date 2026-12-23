// DES - Organograma Multifuncional: o mapa (abrir nível por nível, arrastar, zoom, tirar e mostrar), os vínculos (cargo, pessoa, patrimônio
// e produto), a visão Barra e a janela do Horário / Escala, com o que fica gravado no aparelho. Escrito na tela antiga (23/12/2026,
// dist/compras/organograma-multifuncional.js) para a mudança para React manter o comportamento. Dados fictícios.
// Uso: node tests/organograma-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const falhas = [];
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas.push(msg);
};
const igual = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + (JSON.stringify(a) === JSON.stringify(b) ? '' : `\n     veio ${JSON.stringify(a)}\n     era  ${JSON.stringify(b)}`));

const ARVORE = [
  { id: 'a1', identityMode: 'text', sigla: 'OPE', name: 'Operação de Loja', color: '#2563eb', children: [
    { id: 's1', identityMode: 'text', sigla: 'CAI', name: 'Caixa Teste', children: [] },
    { id: 's2', identityMode: 'text', sigla: 'SAL', name: 'Salão Teste', children: [] },
  ] },
  { id: 'a2', identityMode: 'text', sigla: 'ESC', name: 'Escritório Teste', color: '#fde047', children: [] },
];
const horario = (id, nome, m) => ({
  id, name: nome, type: 'Dias fixos da semana', active: true, notes: '', unitIds: [], createdAt: '2026-11-28T10:00:00.000Z', history: [],
  padrao: { start: m.entrada, end: m.saida }, dias: {}, modelo: { nome, sigla: 'T', porDia: {}, intervaloInicio: '', intervaloMin: 0, ...m },
});
const JORNADAS = {
  version: 1, shifts: [], scales: [], exceptions: [], sets: [], holidays: [], dayLog: [], days: {}, links: [],
  jornadas: [
    horario('hr-1', 'Manhã Teste', { escala: '5x2', dias: ['1', '2', '3', '4', '5'], entrada: '08:00', saida: '17:00', intervaloInicio: '12:00', intervaloMin: 60, cargaSemanal: 40 }),
    horario('hr-2', 'Longo Teste', { escala: '6x1', dias: ['1', '2', '3', '4', '5', '6'], entrada: '08:00', saida: '17:00', intervaloInicio: '12:00', intervaloMin: 60, cargaSemanal: 48 }),
  ],
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([s, arvore, jornadas]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!sessionStorage.getItem('semeado')) {
      localStorage.setItem('cicluz-location-tree-v1', arvore);
      localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'teste', added: 0 }));
      localStorage.setItem('cicluz-horario-novo-migrado-v1', '2026-11-28T10:00:00.000Z');
      localStorage.setItem('cicluz-jornadas-v1', jornadas);
      sessionStorage.setItem('semeado', '1');
    }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify(ARVORE), JSON.stringify(JORNADAS)]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzOrganogramaMultifuncional && window.CicluzLocationTree && window.CicluzProducaoDados && window.CicluzComprasDados && typeof jobsCurrent === 'function');
  // Pessoas, bens e produtos fictícios no lugar do que viria do servidor; o posto da pessoa é gravado num registro da página.
  await s.evaluate(() => {
    const pessoa = (id, name) => ({ id, name, jobName: '', jobKey: '', orgUnitIds: [], postoId: '', active: true, status: 'ATIVO' });
    window.gente = [pessoa('p-1', 'Ana Teste'), pessoa('p-2', 'Bia Teste')];
    window.CicluzPeople.selectable = () => window.gente;
    window.postosGravados = [];
    window.CicluzPeople.vincularPosto = async (id, postoId) => { window.postosGravados.push([id, postoId]); window.gente.find((p) => p.id === id).postoId = postoId || ''; return window.erroDoPosto || ''; };
    const patrimonio = window.CicluzProducaoDados.patrimonio;
    patrimonio.dados.bens.splice(0, Infinity, { id: 'b-1', nome: 'Balança Teste', numeroPatrimonio: '0042', ativo: true, localId: 's2' });
    patrimonio.transacao = (f) => { f(patrimonio.dados); return true; };
    window.CicluzComprasDados.dados.produtos.splice(0, Infinity, { id: 'm-1', descricao: 'Pão Teste', codigoInterno: '7', status: 'ativo', lugarIds: [] });
    if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click();
    window.CicluzCompras.abrir('organograma-multifuncional');
  });
  const tela = s.locator('#des-organograma-multifuncional');
  const no = (id) => tela.locator(`.org-mapa-no[data-id="${id}"]`);
  const nos = () => tela.locator('.org-mapa-no').evaluateAll((l) => l.map((n) => n.dataset.id));
  const guardado = (chave) => s.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), chave);
  const janela = s.locator('dialog[open]');
  const salvar = async (j = janela.last()) => { await j.locator('button[type=submit]', { hasText: 'Salvar' }).click(); };
  const visivel = (l) => l.waitFor({ timeout: 5000 }).then(() => true, () => false);
  const espera = (f, arg) => s.waitForFunction(f, arg, { timeout: 5000 }).then(() => true, () => false);
  const tocar = async (id) => { await no(id).locator('.org-mapa-caixa').click(); await s.waitForTimeout(320); };
  await no('raiz').waitFor();

  // O desenho: só os lugares; a dica, o título e a faixa do tópico.
  igual([...(await nos())].sort(), ['l:a1', 'l:a2', 'l:s1', 'l:s2', 'raiz'], 'só os lugares aparecem ao abrir');
  ok((await no('l:a1').getAttribute('aria-label')) === 'Operação de Loja, Área · 2 setores' && (await no('raiz').getAttribute('aria-label')) === 'Loja, 2 áreas', 'o nome e o resumo de cada bloco');
  ok(await tela.getByRole('note').getByText(/Tudo vem dos cadastros/).isVisible(), 'a explicação dentro do quadro');
  ok((await tela.locator('.org-mapa-topico-nome').innerText()).includes('Loja'), 'a loja selecionada ao abrir');

  // Tocar abre um nível (os grupos) e, com tudo aberto, recolhe.
  await tocar('l:s1');
  igual((await nos()).filter((x) => x.startsWith('g:')), ['g:s1:cargos', 'g:s1:patrimonio', 'g:s1:produtos'], 'o setor abre Cargos, Patrimônio e Produtos');
  ok((await no('l:s1').getAttribute('aria-expanded')) === 'true' && /selecionado/.test(await no('l:s1').getAttribute('class')), 'setor aberto e selecionado');
  igual(await tela.locator('.org-mapa-topico button').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label'))), ['Editar setor', 'Vincular cargo', 'Vincular patrimônio', 'Vincular produto'], 'o que dá para fazer com o setor');
  await tocar('l:s1');
  ok(!(await nos()).some((x) => x.startsWith('g:')), 'o segundo toque recolhe');
  await tocar('l:a1');
  ok(await tela.getByText('Na área entram setores; cargo, patrimônio e produto entram no setor ou subsetor.').isVisible(), 'a área explica o que entra nela');

  // Cada toque na área abre mais um nível: primeiro os cargos que estavam ligados nela, depois os setores. Tocar no setor aberto recolhe só ele,
  // e o Enter faz o mesmo que o toque.
  ok((await nos()).includes('g:a1:mover'), 'a área mostra os cargos a mover para um setor');
  await tocar('l:a1');
  const gruposDe = async (id) => (await nos()).filter((x) => x.startsWith('g:' + id + ':')).length;
  ok((await gruposDe('s1')) === 3 && (await gruposDe('s2')) === 3, 'o toque na área abre um nível em todos os setores dela: ' + (await nos()).join(' '));
  await tocar('l:s1');
  ok((await gruposDe('s1')) === 0 && (await gruposDe('s2')) === 3, 'o toque no setor aberto recolhe só ele: ' + (await nos()).join(' '));
  await tela.locator('.org-mapa-area').press('Enter');
  ok((await gruposDe('s1')) === 3, 'Enter abre de novo o setor selecionado: ' + (await nos()).join(' '));
  await tocar('g:a1:mover');

  // Zoom: guardado na preferência deste aparelho.
  await tela.getByRole('button', { name: 'Diminuir o organograma' }).click();
  ok((await tela.locator('.org-mapa-zoom-valor').innerText()) === '90%' && (await guardado('cicluz-organograma-visao')).zoom === 0.9, 'zoom 90% guardado');
  await tela.getByRole('button', { name: 'Aumentar o organograma' }).click();

  // Vincular cargo: as contas de horas e os avisos de cada contratação; grava o posto.
  await tocar('l:s1');
  await tela.getByRole('button', { name: 'Vincular cargo' }).click();
  let j = janela.last();
  await j.waitFor();
  await salvar(j);
  ok(await visivel(j.getByText('Escolha o cargo.')), 'sem cargo: avisa');
  await j.getByRole('button', { name: 'Cargo', exact: true }).click();
  const primeiro = j.getByRole('radio').first();
  const cargo = (await primeiro.innerText()).split('\n')[0].trim();
  await primeiro.click();
  ok(await j.getByText('Marque o horário / escala para ver as horas.').isVisible(), 'sem horário: pede para marcar');
  await salvar(j);
  ok(await visivel(j.getByText('Escolha o horário / escala do cargo.')), 'sem horário: não grava');
  await j.getByRole('checkbox', { name: /Longo Teste/ }).check();
  ok(await j.getByText('Longo Teste: 48h por semana × 5 = 240h por mês').isVisible() && (await j.getByText('Longo Teste: 48h por semana passa do limite de 44h da CLT.').isVisible()), 'mensalista: a conta do mês e o aviso das 44h');
  await j.getByRole('button', { name: 'Tempo parcial' }).click();
  ok(await j.getByText('Longo Teste: tempo parcial vai até 30h por semana (CLT, art. 58-A); este horário tem 48h.').isVisible(), 'tempo parcial: aviso das 30h');
  await j.getByRole('button', { name: 'Prestador de serviço' }).click();
  ok(await j.getByText('Longo Teste: 8h por dia · 48h por semana').isVisible() && (await j.getByText(/podem caracterizar vínculo de emprego/).isVisible()), 'prestador: a conta e o cuidado com o vínculo');
  await j.getByRole('button', { name: 'Colaborador (CLT)' }).click();
  await j.getByRole('checkbox', { name: /Manhã Teste/ }).check();
  ok(!(await j.getByRole('checkbox', { name: /Longo Teste/ }).isChecked()), 'um horário só por cargo');
  await j.getByRole('button', { name: 'Horista' }).click();
  await salvar(j);
  await j.waitFor({ state: 'detached' }).catch(() => {});
  const postos = () => s.evaluate(() => window.CicluzLocationTree.postosDe('s1').map(({ id, cargoId, ...p }) => p));
  igual(await postos(), [{ horarioId: 'hr-1', contratacao: 'clt', pagamento: 'horista', vagas: 1 }], 'o posto gravado no cadastro Área / Setor');
  const postoId = await s.evaluate(() => window.CicluzLocationTree.postosDe('s1')[0].id);
  ok((await no('p:' + postoId).getAttribute('aria-label')) === cargo + ', 0 de 1 vaga · Horista (CLT)', 'o cargo no mapa: ' + (await no('p:' + postoId).getAttribute('aria-label')));
  // O mesmo cargo com o mesmo horário não entra de novo.
  await no('l:s1').locator('.org-mapa-caixa').click();
  await s.waitForTimeout(320);
  await tela.getByRole('button', { name: 'Vincular cargo' }).click();
  j = janela.last();
  await j.getByRole('button', { name: 'Cargo', exact: true }).click();
  await j.getByRole('radio').first().click();
  await j.getByRole('checkbox', { name: /Manhã Teste/ }).check();
  await salvar(j);
  ok(await visivel(j.getByText(cargo + ' com este horário já está em Caixa Teste.')), 'cargo e horário repetidos: recusa');
  await j.getByRole('button', { name: 'Cancelar' }).click();

  // Pessoa no cargo.
  const abrirCargo = async () => {
    for (let i = 0; i < 6 && !(await no('p:' + postoId).count()); i++) await tocar('l:s1');
    for (let i = 0; i < 3 && !(await nos()).some((x) => x === 'h:' + postoId); i++) await tocar('p:' + postoId);
    if (!/selecionado/.test(await no('p:' + postoId).getAttribute('class'))) { await tocar('p:' + postoId); await tocar('p:' + postoId); }
  };
  await abrirCargo();
  igual((await nos()).filter((x) => /^[hvu]:/.test(x)), ['h:' + postoId, 'v:' + postoId], 'o cargo aberto: o horário e "Sem pessoa"');
  await tela.getByRole('button', { name: 'Vincular pessoa' }).click();
  await janela.last().getByRole('checkbox', { name: 'Selecionar Ana Teste' }).check();
  await salvar();
  ok(await visivel(no('u:' + postoId + ':p-1')), 'a pessoa aparece no cargo');
  igual(await s.evaluate(() => window.postosGravados), [['p-1', postoId]], 'gravou o posto da pessoa');
  igual(await s.evaluate(() => window.CicluzJornada.get().links.map((l) => [l.personId, l.modelId])), [['p-1', 'hr-1']], 'e deu a ela o horário do cargo');

  // Barra: o horário de cada pessoa no dia.
  await tela.getByRole('button', { name: 'Barra', exact: true }).click();
  await tela.getByRole('button', { name: 'Seg', exact: true }).click();
  const linha = tela.locator('.org-barras-linha:not(.org-barras-escala)');
  ok((await linha.count()) === 1 && (await linha.getAttribute('aria-label')) === 'Ana Teste — ' + cargo + ' — 08:00 às 17:00, almoço 12:00 às 13:00', 'segunda: ' + (await linha.first().getAttribute('aria-label')));
  ok((await linha.locator('.org-barras-barra').count()) === 2 && (await linha.locator('.org-barras-almoco').count()) === 1, 'duas barras e o almoço no meio');
  await tela.getByRole('button', { name: 'Dom', exact: true }).click();
  ok(/— folga$/.test(await linha.getAttribute('aria-label')) && (await linha.locator('.org-barras-vazia').innerText()) === 'Folga', 'domingo: folga');
  igual((({ visao, dia }) => ({ visao, dia }))(await guardado('cicluz-organograma-visao')), { visao: 'barra', dia: '0' }, 'a visão e o dia ficam guardados');
  await linha.press('Enter');
  ok(await visivel(no('p:' + postoId)) && /selecionado/.test(await no('p:' + postoId).getAttribute('class')), 'Enter na linha volta ao mapa, no cargo');

  // Tirar a pessoa.
  if (!(await no('u:' + postoId + ':p-1').count())) await tocar('p:' + postoId);
  await tocar('u:' + postoId + ':p-1');
  await tela.getByRole('button', { name: 'Tirar Ana Teste deste lugar' }).click();
  await salvar();
  ok(await espera(() => window.postosGravados.length === 2), 'tirou a pessoa do posto');
  igual(await s.evaluate(() => window.postosGravados[1]), ['p-1', null], 'o posto da pessoa ficou vazio');
  // O servidor recusou: o motivo aparece.
  await s.evaluate(() => { window.erroDoPosto = 'Recusado no teste.'; });
  await abrirCargo();
  await tela.getByRole('button', { name: 'Vincular pessoa' }).click();
  await janela.last().getByRole('checkbox', { name: 'Selecionar Bia Teste' }).check();
  await salvar();
  ok(await espera(() => document.getElementById('compras-aviso')?.textContent === 'Recusado no teste.'), 'recusa do servidor: mostra o motivo');

  // Patrimônio: o bem tem um lugar só; pergunta antes de mudar.
  await tocar('l:s1');
  await tela.getByRole('button', { name: 'Vincular patrimônio' }).click();
  await janela.last().getByRole('checkbox', { name: 'Selecionar Balança Teste' }).check();
  await salvar();
  ok(await visivel(janela.last().getByText('O bem tem um lugar só: Balança Teste sai de Salão Teste.')), 'pergunta antes de mudar o bem de lugar');
  await salvar();
  ok(await espera(() => window.CicluzProducaoDados.patrimonio.dados.bens[0].localId === 's1'), 'o bem mudou de lugar');
  ok(await visivel(no('b:b-1')) && (await no('b:b-1').getAttribute('aria-label')) === 'Balança Teste, Patrimônio 0042', 'o bem no mapa');

  // Produto: sem o servidor, não grava e diz por quê.
  await tocar('l:s1');
  await tela.getByRole('button', { name: 'Vincular produto' }).click();
  await janela.last().getByRole('checkbox', { name: 'Selecionar Pão Teste' }).check();
  await salvar();
  ok(await espera(() => /^\s*Não gravou: /.test(document.getElementById('compras-aviso')?.textContent || '')), 'produto sem servidor: diz que não gravou');

  // Arrastar: na linha dos irmãos troca a ordem; para fora da linha, muda a posição no desenho. "Arrumar sozinho" desfaz.
  await s.evaluate(() => { document.querySelector('#des-organograma-multifuncional .org-mapa-area').scrollLeft = 0; });
  for (const x of ['s1', 's2']) for (let i = 0; i < 6 && (await gruposDe(x)); i++) await tocar('l:' + x);
  const centro = async (id) => { const b = await no(id).locator('.org-mapa-caixa').boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width }; };
  const arrastar = async (de, ate) => {
    await s.mouse.move(de.x - 20, de.y);
    await s.mouse.down();
    await s.mouse.move((de.x + ate.x) / 2, (de.y + ate.y) / 2, { steps: 6 });
    await s.mouse.move(ate.x, ate.y, { steps: 6 });
    await s.mouse.up();
    await s.waitForTimeout(320);
  };
  let a = await centro('l:s1'), b = await centro('l:s2');
  await arrastar(b, { x: a.x - a.w, y: a.y });
  igual(await guardado('cicluz-organograma-ordem-v1'), { 'l:a1': ['l:s2', 'l:s1'] }, 'arrastar na linha troca a ordem');
  a = await centro('l:s1'); b = await centro('l:s2');
  ok(b.x < a.x, 'o Salão ficou antes do Caixa no desenho');
  await arrastar(a, { x: a.x - 20, y: a.y + 160 });
  const pos = await guardado('cicluz-organograma-posicoes-v1');
  ok(pos && Array.isArray(pos['l:s1']) && pos['l:s1'][1] > 100, 'arrastar para fora da linha guarda a posição: ' + JSON.stringify(pos));
  await tela.getByRole('button', { name: /^Arrumar sozinho/ }).click();
  await salvar();
  ok(await espera(() => !localStorage.getItem('cicluz-organograma-ordem-v1') && !localStorage.getItem('cicluz-organograma-posicoes-v1')), 'Arrumar sozinho apaga a ordem e a posição');
  ok(!(await tela.getByRole('button', { name: /^Arrumar sozinho/ }).count()), 'e o botão some');

  // Tirar do organograma (tecla −) e mostrar de volta; o cadastro não muda.
  await tocar('l:s2');
  await tela.locator('.org-mapa-area').press('-');
  await salvar();
  ok(await espera(() => !document.querySelector('.org-mapa-no[data-id="l:s2"]')), 'o setor saiu do desenho');
  ok(await s.evaluate(() => window.CicluzLocationTree.lugares().some((l) => l.id === 's2' && l.fora)), 'e continua no cadastro');
  await tela.getByRole('button', { name: 'Mostrar setor escondido' }).click();
  await janela.last().getByRole('checkbox', { name: 'Selecionar Salão Teste' }).check();
  await salvar();
  ok(await visivel(no('l:s2')), 'Mostrar traz de volta');

  // Criar um lugar pelo + e abrir o cadastro com dois toques.
  await no('l:a1').hover();
  await no('l:a1').getByRole('button', { name: 'Novo setor dentro de Operação de Loja' }).click();
  ok(await visivel(janela.last()), 'o + abre o cadastro de um setor novo');
  await s.keyboard.press('Escape');
  await janela.waitFor({ state: 'detached' }).catch(() => {});

  // Horário / Escala: cria, com a saída e o nome calculados, e grava nos dois formatos.
  await s.evaluate(() => window.showJornada('shifts'));
  const lista = s.locator('#jornada-shifts-view');
  await lista.getByRole('button', { name: 'Criar horário / escala' }).click();
  j = janela.last();
  await j.waitFor();
  await j.getByRole('textbox', { name: 'Entrada', exact: true }).fill('08:00');
  ok((await j.locator('.org-nome-montado').evaluate((n) => n.value)) === '5x2 · 08:00 às 17:24 (almoço 12:00 às 13:00) · Seg, Ter, Qua, Qui, Sex · 42h', 'o nome montado: ' + (await j.locator('.org-nome-montado').evaluate((n) => n.value)));
  ok(await j.getByText('Horas de trabalho por dia: 8h24 (42h ÷ 5 dias).').isVisible(), 'a conta das horas do dia');
  ok(await j.getByText(/Seg a Sex: 8h24 de trabalho no dia passa das 8h/).isVisible(), 'o aviso da CLT, com os dias juntos');
  await salvar(j);
  ok(await visivel(j.getByText('Diga se trabalha nos feriados.')), 'feriado sem resposta: não grava');
  await j.getByRole('group', { name: 'Trabalha nos feriados' }).getByRole('button', { name: 'Não', exact: true }).click();
  await j.getByRole('button', { name: 'Adicionar dia diferente' }).click();
  const quadro = j.locator('.org-excecao');
  ok((await quadro.locator('legend').innerText()).toLowerCase() === 'horário diferente 1: sex', 'o dia diferente sugere a sexta');
  await quadro.getByRole('textbox', { name: 'Horas de trabalho no dia — horário diferente', exact: true }).fill('06:00');
  await quadro.getByRole('button', { name: 'Sem intervalo' }).click();
  ok(await j.getByText('Horas de trabalho por dia: 9h (42h − 6h dos dias diferentes ÷ 4 dias).').isVisible(), 'a carga se divide pelos outros dias');
  await salvar(j);
  await j.waitFor({ state: 'detached' }).catch(() => {});
  const criado = await s.evaluate(() => { const x = window.CicluzJornada.get().jornadas.at(-1); const { sigla, ...modelo } = x.modelo; return { name: x.name, type: x.type, padrao: x.padrao, sexta: x.dias['5'], dias: Object.keys(x.dias), modelo }; });
  igual(criado, {
    name: '5x2 · 08:00 às 18:00 (almoço 12:00 às 13:00) · Seg, Ter, Qua, Qui, Sex · Sex diferente · 42h', type: 'Dias fixos da semana',
    padrao: { start: '08:00', end: '18:00', breakStart: '12:00', breakEnd: '13:00' }, sexta: { start: '08:00', end: '14:00', breakStart: '', breakEnd: '' }, dias: ['1', '2', '3', '4', '5'],
    modelo: {
      nome: '5x2 · 08:00 às 18:00 (almoço 12:00 às 13:00) · Seg, Ter, Qua, Qui, Sex · Sex diferente · 42h', nomeModo: 'montado', escala: '5x2', dias: ['1', '2', '3', '4', '5'],
      entrada: '08:00', saida: '18:00', intervaloInicio: '12:00', intervaloMin: 60, porDia: { 5: { entrada: '08:00', saida: '14:00', intervaloInicio: '', intervaloMin: 0 } },
      domingo: null, feriado: { trabalha: false, compensado: null }, cargaModo: 'semana', cargaSemanal: 42,
    },
  }, 'o horário gravado');
  ok(await visivel(lista.getByRole('list', { name: /^Semana de 5x2 · 08:00 às 18:00/ })), 'e a lista mostra o horário novo');
  // Editar o que veio da 6x1: o aviso da escala e a troca; a situação.
  const longo = lista.locator('.compras-linha.com-acoes', { hasText: 'Longo Teste' });
  await longo.click();
  j = janela.last();
  ok(await visivel(j.getByText('A escala 6x1 não vale mais (nova lei trabalhista): escolha outra escala.').first()), 'a 6x1 pede outra escala');
  await j.getByRole('button', { name: 'Cancelar' }).click();
  await longo.locator('.account-action-toggle').click();
  await longo.getByRole('button', { name: 'Desativar Longo Teste' }).click();
  await salvar();
  ok(await espera(() => window.CicluzJornada.get().jornadas.find((x) => x.id === 'hr-2').active === false), 'desativado, sem apagar');
  ok(await visivel(lista.locator('.compras-linha.inativo', { hasText: 'Longo Teste' })), 'a lista mostra Inativo');

  // As quatro larguras, sem rolagem para o lado da página.
  await s.evaluate(() => window.CicluzCompras.abrir('organograma-multifuncional'));
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px: sem rolagem para o lado (${sobra})`);
  }
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} catch (e) {
  ok(false, 'o teste parou: ' + (e.stack || e.message));
} finally {
  await navegador.close();
  site.servidor.close();
}
// As falhas de novo no fim: o registro do GitHub só guarda o final da saída.
console.log(falhas.length ? `${falhas.length} falha(s):\n- ${falhas.join('\n- ')}` : 'Tudo certo.');
process.exit(falhas.length ? 1 : 0);
