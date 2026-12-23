// DES - Lançamento de Horário / Escala e DES - Escala Individual: o vínculo de vários colaboradores, o intervalo individual, o histórico, a
// escala por semana, mês e ano, os horários alternativos, os feriados da escala, a seção da ficha do colaborador e o documento ilegível.
// Os dois documentos moram no aparelho (cicluz-jornadas-v1) e no servidor (cicluz-horarios-v1). Dados fictícios.
// Uso: node tests/horarios-lancamento-telas.mjs [arquivo.json]  (com o arquivo, grava os documentos finais, para comparar duas versões da tela)
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const KEY = 'cicluz-jornadas-v1', MODELOS = 'cicluz-horarios-v1';
const agora = '2026-12-08T10:00:00.000Z';
const pessoa = (id, nome, situacao) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null, cpf: null, admissao: { periodoTeste: null, completoEm: null, ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
  contato: { cpfMascarado: '', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
});
const PESSOAS = { hoje: '2026-12-08', podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores: [pessoa('c1', 'Ana Teste', 'ativo'), pessoa('c2', 'Bruno Teste', 'ativo'), pessoa('c3', 'Carla Teste', 'ativo'), pessoa('c4', 'Davi Teste', 'inativo')] };
const DIA = { start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' }, CURTO = { start: '08:00', end: '12:00', breakStart: '', breakEnd: '' }, TARDE = { start: '13:00', end: '22:00', breakStart: '17:00', breakEnd: '18:00' };
const jornada = (id, name, padrao, dias, extra = {}) => ({ id, name, type: 'Dias fixos da semana', active: true, notes: '', unitIds: [], createdAt: agora, history: [], padrao, dias, modelo: { nome: name, sigla: 'T', escala: '5x2', dias: Object.keys(dias), entrada: padrao.start, saida: padrao.end, porDia: {}, cargaSemanal: 40 }, ...extra });
const DOC_MODELOS = {
  version: 1,
  jornadas: [jornada('hr-m', 'Manhã Teste', DIA, { 1: DIA, 2: DIA, 3: DIA, 4: DIA, 5: DIA, 6: CURTO }), jornada('hr-t', 'Tarde da Loja', TARDE, { 0: TARDE, 2: TARDE, 3: TARDE, 4: TARDE, 5: TARDE, 6: TARDE }, { unitIds: ['lugar-1'] }), jornada('hr-x', 'Desativado', DIA, { 1: DIA }, { active: false })],
  shifts: [{ id: 'tu-1', name: 'Turno antigo', start: '06:00', end: '14:00', breakStart: '10:00', breakEnd: '10:30', active: true }],
  scales: [{ id: 'es-1', name: 'Escala antiga', type: 'Dias fixos da semana', days: [1, 2, 3, 4, 5, 6], active: true }],
};
const DOC_PESSOAS = {
  version: 1, shifts: [], scales: [], jornadas: [], sets: [], days: {}, dayLog: [], extra: 'campo que a tela não conhece',
  links: [
    { id: 'l1', personId: 'c2', kind: 'shift', modelId: 'tu-1', from: '2026-11-02', breakStart: '', breakEnd: '', snapshot: { name: 'Turno antigo', start: '06:00', end: '14:00', breakStart: '10:00', breakEnd: '10:30' }, createdAt: agora },
    { id: 'l2', personId: 'c2', kind: 'scale', modelId: 'es-1', from: '2026-11-02', breakStart: '', breakEnd: '', snapshot: { name: 'Escala antiga', type: 'Dias fixos da semana', days: [1, 2, 3, 4, 5, 6] }, createdAt: agora },
  ],
  exceptions: [{ id: 'x1', personId: 'c2', date: '2026-11-20', kind: 'Folga', scaleId: 'es-1', note: 'Troca', createdAt: agora }],
  holidays: [{ id: 'f1', date: '2026-12-25', name: 'Natal', createdAt: agora }],
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
async function abrirSite(pessoas, modelos = JSON.stringify(DOC_MODELOS), largura = 1024) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: 1400 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
  await ctx.addInitScript(([s, p, m, KEY, MODELOS]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (sessionStorage.getItem('semeado')) return;
    localStorage.setItem('cicluz-horario-novo-migrado-v1', '2026-11-28T10:00:00.000Z'); localStorage.setItem(KEY, p); localStorage.setItem(MODELOS, m); sessionStorage.setItem('semeado', '1');
    localStorage.setItem('cicluz-feriados-separados-v1', '2026-12-01T10:00:00.000Z');
  }, [JSON.stringify(SESSAO_LOCAL), pessoas, modelos, KEY, MODELOS]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(30000);
  await p.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.route(/\/api\/dp\//, (r) => (new URL(r.request().url()).pathname === '/api/dp/colaboradores'
    ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: PESSOAS }) })
    : r.fulfill({ status: 404, contentType: 'application/json', body: '{"title":"Não fingida","status":404}' })));
  await p.goto(site.url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.showJornada && window.CicluzJornada && window.CicluzPeople?.get().people.some((x) => x.name === 'Carla Teste'));
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return p;
}
const abrir = (p, ...args) => p.evaluate((a) => window.showJornada(...a), args);
const doc = (p, k) => p.evaluate((x) => JSON.parse(localStorage.getItem(x)), k);

try {
  const p = await abrirSite(JSON.stringify(DOC_PESSOAS));

  // ---------- Lançamento ----------
  await abrir(p, 'links');
  const L = p.locator('#jornada-links-view'), erro = L.locator('.uniforms-form [role=alert]'), aviso = L.locator('.uniforms-form [role=status]');
  const modelo = L.getByRole('combobox', { name: 'Horário / Escala' }), vincular = L.getByRole('button', { name: 'Vincular aos selecionados' });
  const marcar = (nome) => L.locator('.jornada-person', { hasText: nome }).locator('input');
  ok((await L.getByLabel('Data de início').inputValue()) === '08/12/2026', 'a data de início vem com hoje');
  ok((await modelo.locator('option').allTextContents()).join('|') === 'Selecione o horário / escala|Manhã Teste · Seg a Sáb · 08:00 às 17:00 (muda em Sáb)|Tarde da Loja · Dom, Ter a Sáb · 13:00 às 22:00', 'só os horários ativos, em ordem');
  ok((await L.locator('.jornada-person > span').allTextContents()).join() === 'Ana Teste,Bruno Teste,Carla Teste', 'só colaborador ativo para vincular');
  await vincular.click();
  ok((await erro.textContent()) === 'Selecione o horário / escala.', 'sem horário não grava');
  await modelo.selectOption('hr-m');
  ok((await L.locator('.uniforms-form [aria-live=polite]').textContent()) === 'Trabalho: Seg a Sáb · 08:00 às 17:00 (muda em Sáb) · Folga: Dom · 44h00 na semana', 'prévia do horário escolhido');
  await vincular.click();
  ok((await erro.textContent()) === 'Selecione ao menos um colaborador.', 'sem colaborador não grava');
  await marcar('Ana').check(); await marcar('Carla').check();
  ok((await L.locator('.jornada-people-tools > .profiles-note').textContent()) === '2 selecionado(s)', 'conta os selecionados');
  await L.getByLabel('Intervalo individual: início').fill('12:00');
  await vincular.click();
  ok((await erro.textContent()) === 'Segunda-feira: Informe início e fim do intervalo, ou deixe os dois em branco.', 'intervalo pela metade não grava');
  await L.getByLabel('Intervalo individual: fim').fill('12:30');
  await vincular.click();
  ok((await erro.textContent()) === 'Sábado: O intervalo individual precisa ficar entre a entrada e a saída.', 'o intervalo precisa caber em cada dia de trabalho');
  await L.getByLabel('Intervalo individual: início').fill('10:00'); await L.getByLabel('Intervalo individual: fim').fill('10:30');
  await vincular.click();
  ok((await aviso.textContent()) === '2 colaborador(es) vinculado(s) a "Manhã Teste" a partir de 08/12/2026.' && (await erro.textContent()) === '', 'vincula os dois e avisa');
  ok((await modelo.inputValue()) === '' && !(await marcar('Ana').isChecked()) && (await L.getByLabel('Intervalo individual: início').inputValue()) === '', 'o formulário volta limpo');
  const linha = (nome) => L.locator('table').first().locator('tbody tr', { hasText: nome });
  ok(/Manhã Teste.*10:00 às 10:30 \(0h30\)Individual.*08\/12\/2026/.test(await linha('Ana').textContent()), 'a linha mostra o horário, o intervalo individual e a data');
  ok(/Turno antigo \+ Escala antigaCadastro antigo/.test(await linha('Bruno').textContent()), 'quem está no cadastro antigo continua aparecendo');
  await modelo.selectOption('hr-m'); await marcar('Ana').check();
  await L.getByLabel('Intervalo individual: início').fill('10:00'); await L.getByLabel('Intervalo individual: fim').fill('10:30');
  await vincular.click();
  ok(/1 já tinha\(m\) este vínculo nesta data/.test(await aviso.textContent()), 'vínculo repetido avisa e fica no histórico');

  // Vínculo programado para depois.
  await modelo.selectOption('hr-m'); await marcar('Bruno').check(); await L.getByLabel('Data de início').fill('21/12/2026'); await vincular.click();
  ok(/Muda em 21\/12\/2026: Manhã Teste/.test(await linha('Bruno').textContent()), 'vínculo com data futura fica programado');

  // Filtro pelo setor: ninguém é do lugar marcado no horário.
  await marcar('Ana').check(); await modelo.selectOption('hr-t');
  ok((await L.locator('.jornada-person').count()) === 0 && /3 colaborador\(es\) de outro setor/.test(await L.locator('.jornada-people').textContent()), 'horário de um setor só oferece quem é dele');
  await modelo.selectOption('hr-m');
  ok(!(await marcar('Ana').isChecked()), 'quem saiu da lista pelo setor perde a marca');
  await L.getByRole('button', { name: /^Abrir busca: Buscar colaborador/ }).click();
  await L.getByRole('searchbox', { name: 'Buscar colaborador' }).fill('carla');
  ok((await L.locator('.jornada-person > span').allTextContents()).join() === 'Carla Teste', 'busca pelo nome');
  await L.getByRole('button', { name: 'Marcar todos da lista' }).click();
  ok(await marcar('Carla').isChecked(), 'marcar todos marca a lista à vista');
  await L.getByRole('button', { name: 'Cancelar', exact: true }).click();
  ok((await aviso.textContent()) === 'Seleção descartada. Nada foi salvo.' && (await L.locator('.jornada-person').count()) === 3, 'cancelar limpa a seleção e a busca');

  // Histórico e intervalo individual.
  await L.getByRole('button', { name: 'Histórico de horário / escala de Bruno Teste' }).click();
  let d = p.locator('dialog[open]');
  ok((await d.locator('tbody tr').allTextContents()).map((x) => x.replace(/.*(Programado|Vigente|Encerrado)$/, '$1')).join() === 'Programado,Vigente,Vigente', 'histórico: do mais novo ao mais antigo, com a situação');
  await d.getByRole('button', { name: 'Fechar' }).first().click();
  await p.locator('dialog[open]').waitFor({ state: 'detached' });
  await L.getByRole('button', { name: 'Intervalo individual de Ana Teste' }).click();
  d = p.locator('dialog[open]');
  const salvarJanela = d.locator('form.account-editor button[type=submit]');
  ok((await d.getByLabel('Início do intervalo').inputValue()) === '10:00', 'a janela abre com o intervalo de hoje');
  await d.getByLabel('A partir de').fill('01/12/2026'); await salvarJanela.click();
  ok((await d.locator('form.account-editor [role=alert]').textContent()) === 'A data não pode ser anterior ao início do vínculo atual (08/12/2026).', 'data antes do vínculo não vale');
  await d.getByLabel('A partir de').fill('08/12/2026');
  await d.getByRole('checkbox').check();
  ok(await d.getByLabel('Início do intervalo').isDisabled(), 'voltar ao intervalo do cadastro desliga os campos');
  await salvarJanela.click();
  await p.locator('dialog[open]').waitFor({ state: 'detached' });
  ok((await aviso.textContent()) === 'Intervalo de Ana Teste atualizado. O cadastro "Manhã Teste" não foi alterado.' && /12:00 às 13:00 \(1h00\)08\/12/.test(await linha('Ana').textContent()), 'o intervalo volta ao do cadastro');

  // Exceção antiga: cancelar não apaga.
  await L.getByRole('button', { name: 'Cancelar registro de Folga' }).click();
  await p.locator('dialog[open] form.account-editor button[type=submit]').click();
  await p.locator('dialog[open]').waitFor({ state: 'detached' });
  ok(await L.getByRole('heading', { name: 'Folgas e exceções anteriores' }).isHidden(), 'exceção cancelada sai da tela');
  ok((await doc(p, KEY)).exceptions[0].cancelledAt === '2026-12-08T16:00:00.000Z', 'a exceção fica guardada como cancelada');

  // ---------- Escala individual ----------
  await abrir(p, 'calendar');
  const E = p.locator('#jornada-calendar-view'), quem = E.getByRole('combobox', { name: 'Colaborador' });
  ok(await E.getByText('Selecione o colaborador para ver e editar a escala.').isVisible(), 'sem colaborador, pede para escolher');
  await quem.selectOption('c1');
  const dia = (n) => E.locator('tbody').first().locator('tr').nth(n);
  ok((await E.locator('h3').first().textContent()) === 'Semana de 07/12/2026 a 13/12/2026', 'semana de segunda a domingo');
  ok((await dia(0).locator('select').first().inputValue()) === '' && (await dia(1).locator('select').first().inputValue()) === '1', 'antes do vínculo o dia fica por escolher');
  ok(/Total da semana: 36h00 · 5 dia\(s\) de trabalho, 1 folga\(s\)\./.test(await E.textContent()), 'total da semana');
  await E.getByRole('button', { name: 'Salvar semana' }).click();
  ok(/07\/12\/2026: escolha Trabalha ou Folga\./.test(await E.locator('[role=alert]').first().textContent()), 'dia por escolher não deixa salvar');
  await dia(0).locator('select').first().selectOption('0'); await dia(2).locator('select').first().selectOption('0'); await dia(2).locator('input').fill('  Consulta  ');
  ok(await dia(2).locator('select').nth(1).isDisabled(), 'folga desliga o horário');
  await E.getByRole('button', { name: 'Salvar semana' }).click();
  ok(/Semana salva \(7 dia\(s\) registrado\(s\)\)\./.test(await E.textContent()), 'salva a semana inteira');
  await E.getByRole('button', { name: 'Salvar semana' }).click();
  ok(/Nada mudou nesta semana\./.test(await E.textContent()), 'salvar de novo não repete registros');
  await E.getByRole('button', { name: 'Histórico de alterações' }).click();
  d = p.locator('dialog[open]');
  ok((await d.locator('tbody tr').count()) === 7 && /Folga · Consulta/.test(await d.textContent()) && /Padrão do modelo: Trabalha \(Horário principal\)/.test(await d.textContent()), 'histórico com o antes e o depois');
  await d.getByRole('button', { name: 'Fechar' }).first().click();
  await p.locator('dialog[open]').waitFor({ state: 'detached' });
  await E.getByRole('button', { name: 'Próximo' }).click();
  ok((await dia(0).locator('select').first().inputValue()) === '1', 'a semana seguinte segue o modelo');
  await E.getByRole('button', { name: 'Copiar semana anterior' }).click();
  ok((await dia(0).locator('select').first().inputValue()) === '0' && (await dia(2).locator('input').inputValue()) === 'Consulta' && /nada foi gravado ainda/.test(await E.textContent()), 'copia a semana anterior para o formulário, sem gravar');
  ok(!(await doc(p, KEY)).days.c1['2026-12-14'], 'copiar não gravou');

  // Horários alternativos.
  await E.getByRole('combobox', { name: 'Horário de domingo' }).selectOption('hr-t');
  await E.getByRole('button', { name: 'Salvar horários' }).click();
  ok(/Horários salvos a partir de 08\/12\/2026\./.test(await E.textContent()) && (await E.getByRole('heading', { name: 'Histórico dos horários' }).isVisible()), 'horários alternativos salvos, com histórico');
  await dia(6).locator('select').first().selectOption('1');
  ok((await dia(6).locator('select').nth(1).inputValue()) === 'sunday' && (await dia(6).locator('td').last().textContent()) === '8h00', 'o domingo passa a usar o horário de domingo');
  await E.getByRole('button', { name: 'Salvar horários' }).click();
  ok(/Nada mudou nos horários\./.test(await E.textContent()), 'horários iguais não repetem registro');

  // Feriados da escala.
  await E.getByRole('button', { name: 'Cadastrar feriado' }).click();
  ok(/Informe a data \(DD\/MM\/AAAA\)\. Informe o nome do feriado\./.test(await E.textContent()), 'feriado pede data e nome');
  const feriados = E.locator('form[data-quadro=Feriados]');
  await feriados.getByLabel('Data', { exact: true }).fill('25/12/2026'); await feriados.getByLabel('Nome do feriado').fill('Outro'); await E.getByRole('button', { name: 'Cadastrar feriado' }).click();
  ok(/Já existe um feriado cadastrado nesta data\./.test(await E.textContent()), 'um feriado por data');
  await feriados.getByLabel('Data', { exact: true }).fill('15/12/2026'); await E.getByRole('button', { name: 'Cadastrar feriado' }).click();
  ok(/Feriado: Outro/.test(await dia(1).textContent()), 'o feriado novo aparece no dia');
  await E.getByRole('button', { name: 'Cancelar feriado Natal' }).click();
  await p.locator('dialog[open] form.account-editor button[type=submit]').click();
  await p.locator('dialog[open]').waitFor({ state: 'detached' });
  ok((await E.getByRole('button', { name: 'Cancelar feriado Natal' }).count()) === 0 && (await doc(p, KEY)).holidays.find((h) => h.id === 'f1').cancelledAt, 'feriado cancelado sai da lista e fica guardado');

  // Mês e ano.
  await E.getByRole('button', { name: 'Mensal' }).click();
  ok((await E.locator('h3').first().textContent()) === 'Dezembro de 2026' && (await E.getByRole('button', { name: 'Mensal' }).getAttribute('aria-pressed')) === 'true', 'visão do mês');
  ok(/Dias de trabalho: 20 · Folgas: 5 · Sem escala: 6/.test(await E.textContent()), 'conta do mês: ' + (await E.textContent()).match(/Dias de trabalho:[^.]*/)?.[0]);
  await E.getByRole('button', { name: 'Abrir a semana de 16/12/2026' }).click();
  ok((await E.locator('h3').first().textContent()) === 'Semana de 14/12/2026 a 20/12/2026', 'tocar no dia abre a semana dele');
  await E.getByRole('button', { name: 'Anual' }).click();
  ok((await E.locator('h3').first().textContent()) === 'Ano 2026' && (await E.locator('tbody').first().locator('tr').count()) === 13, 'visão do ano, com o total');
  await E.getByRole('button', { name: 'Próximo' }).click();
  await E.getByRole('button', { name: 'Fevereiro' }).click();
  ok((await E.locator('h3').first().textContent()) === 'Fevereiro de 2027', 'tocar no mês abre o mês');
  await E.getByRole('button', { name: 'Hoje' }).click();
  ok((await E.locator('h3').first().textContent()) === 'Dezembro de 2026', 'Hoje volta para a data de hoje');

  // ---------- Ficha do colaborador ----------
  await p.evaluate(() => window.showCollaborators({ personId: 'c1' }));
  const F = p.locator('#collaborators-view .jornada-file-section');
  ok(/Horário \/ EscalaManhã Teste.*FolgaDom.*Jornada da semana44h00.*Desde08\/12\/2026/.test(await F.textContent()), 'a ficha mostra o horário e escala');
  await F.getByRole('button', { name: 'Escala individual' }).click();
  ok((await E.isVisible()) && (await quem.inputValue()) === 'c1', 'da ficha à escala da pessoa');
  await abrir(p, 'shift-links');
  ok(await L.isVisible(), 'a chave antiga da tela ainda abre o lançamento');

  const final = { pessoas: await doc(p, KEY), modelos: await doc(p, MODELOS) };
  ok(final.pessoas.extra === 'campo que a tela não conhece' && final.pessoas.links.length === 7 && JSON.stringify(final.modelos) === JSON.stringify(DOC_MODELOS), 'os vínculos ficam no documento do aparelho e os modelos não mudam');
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(final, null, 1).replace(/"id": "[^"]{20,}"/g, '"id": "novo"'));
  // ---------- Cadastro: a lista do organograma dentro da tela, aberta mais de uma vez e redesenhada ao mudar a situação ----------
  const H = p.locator('#jornada-shifts-view'), linhas = H.locator('.compras-lista .account-list-state');
  await abrir(p, 'shifts');
  ok((await linhas.count()) === 3, 'DES - Horário / Escala lista os três horários');
  await abrir(p, 'links'); await abrir(p, 'scales');
  ok((await linhas.count()) === 3 && (await H.locator('.compras-secao').count()) > 0, 'a lista continua lá na segunda abertura (e pela chave antiga)');
  await H.locator('[aria-label="Reativar Desativado"]').dispatchEvent('click'); // fica na gaveta recolhida da linha
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('cicluz-horarios-v1')).jornadas.find((j) => j.id === 'hr-x').active);
  ok((await linhas.allTextContents()).join() === 'Ativo,Ativo,Ativo', 'reativar um horário redesenha a lista');
  await p.context().close();

  // ---------- Documento ilegível: avisa e não grava por cima ----------
  const q = await abrirSite('{"version":9}');
  await abrir(q, 'links');
  ok(await q.locator('#jornada-links-view').getByText('Não foi possível ler os horários e escalas salvos neste navegador.').isVisible(), 'documento ilegível: a tela avisa');
  await abrir(q, 'calendar', { personId: 'c1' });
  await q.locator('#jornada-calendar-view').getByLabel('Data', { exact: true }).fill('15/12/2026'); await q.locator('#jornada-calendar-view').getByLabel('Nome do feriado').fill('Teste'); await q.locator('#jornada-calendar-view').getByRole('button', { name: 'Cadastrar feriado' }).click();
  ok(/Não foi possível salvar neste navegador\./.test(await q.locator('#jornada-calendar-view').textContent()) && (await q.evaluate((k) => localStorage.getItem(k), KEY)) === '{"version":9}', 'e nada é gravado por cima');
  await q.context().close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
