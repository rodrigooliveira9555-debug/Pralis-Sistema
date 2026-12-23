// Admissão no servidor (DP bloco 05a) nas telas de sempre do site: DES - Exames Ocupacionais (exams.js, exam-aso.js) e
// DES - Período de Teste (trial.js), gravando pela API. A API é FINGIDA, com o contrato de servidor/api/src/dp/admissao.controller.ts
// (as regras e o banco estão em servidor/tests/integracao/dp-admissao.test.ts). Confere: nada de exame no aparelho, encaminhamento →
// resultado APTO → período de teste → decisão do DP, exclusão, versão antiga, 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/admissao-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

// Dia local, como o site (U.today()); em UTC, depois das 21h de Brasília o teste já estaria no dia seguinte.
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diaMais = (n) => { const d = new Date(HOJE + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const br = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const agora = () => new Date().toISOString();
const semEtapas = () => ({ periodoTeste: null, completoEm: null, ativadoEm: null });
const pessoa = (id, nome, situacao, cpf) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: semEtapas(),
});
const colaboradores = [pessoa('c1', 'Ana Teste', 'candidato', '52998224725'), pessoa('c2', 'Bruno Teste', 'ativo', '11144477735')];
const exames = [];
const pedidos = [];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });
const erro = (status, code, title) => [status, { title, status, code }];

// O mesmo comportamento do servidor para o que as telas usam (versão, admissional só de candidato, um APTO, resultado só com Realizado).
function atender(metodo, url, corpo) {
  const partes = url.pathname.split('/').filter(Boolean); // api, dp, exames|colaboradores, id?, acao?, acao2?
  if (partes[2] === 'colaboradores' && metodo === 'GET') return [200, { ok: true, data: lista() }];
  if (partes[2] === 'exames' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, exames } }];
  pedidos.push({ metodo, caminho: url.pathname + url.search, corpo });
  if (partes[2] === 'exames') {
    const id = partes[3];
    const antes = id ? exames.find((x) => x.id === id) : null;
    if (id && !antes) return erro(404, 'EXAME_NAO_ENCONTRADO', 'Exame não encontrado. Recarregue a lista.');
    if (metodo === 'DELETE') {
      if (Number(url.searchParams.get('versao')) !== antes.versao) return erro(409, 'EXAME_VERSAO', 'Versão antiga.');
      exames.splice(exames.indexOf(antes), 1);
      return [200, { ok: true, data: { hoje: HOJE, exames } }];
    }
    if ((antes ? antes.versao : null) !== corpo.versao) return erro(409, 'EXAME_VERSAO', 'Versão antiga.');
    const p = colaboradores.find((x) => x.id === corpo.colaboradorId);
    if (corpo.tipo === 'admissional' && p.situacao !== 'candidato') return erro(400, 'EXAME_ADMISSIONAL_SO_CANDIDATO', 'Exame ADMISSIONAL é para candidatos em admissão.');
    if (corpo.resultado !== 'aguardando' && corpo.agenda !== 'realizado') return erro(400, 'VALIDATION', 'Para registrar APTO ou NÃO APTO, o status do agendamento deve ser Realizado.');
    const { versao, ...campos } = corpo;
    const novo = { ...(antes || { id: 'ex' + (exames.length + 1) + '-' + Date.now(), criadoEm: agora() }), ...campos, versao: (versao || 0) + 1, resultadoEm: null, atualizadoEm: agora() };
    if (antes) exames[exames.indexOf(antes)] = novo; else exames.push(novo);
    return [antes ? 200 : 201, { ok: true, data: { id: novo.id, hoje: HOJE, exames } }];
  }
  const c = colaboradores.find((x) => x.id === partes[3]);
  if (partes[4] === 'periodo-teste' && partes[5] === 'decisao') {
    const pt = c.admissao.periodoTeste;
    if (pt.versao !== corpo.versao) return erro(409, 'PERIODO_VERSAO', 'Versão antiga.');
    Object.assign(pt, { decisao: corpo.decisao, decididoEm: agora(), versao: pt.versao + 1 });
    return [200, { ok: true, data: lista() }];
  }
  if (partes[4] === 'periodo-teste') {
    const pt = c.admissao.periodoTeste;
    if ((pt ? pt.versao : null) !== corpo.versao) return erro(409, 'PERIODO_VERSAO', 'Versão antiga.');
    if (!pt && !exames.some((x) => x.colaboradorId === c.id && x.tipo === 'admissional' && x.resultado === 'apto')) return erro(400, 'PERIODO_SEM_APTO', 'Somente candidatos com exame admissional APTO podem iniciar o Período de Teste.');
    const dias = Math.round((Date.parse(corpo.fim) - Date.parse(corpo.inicio)) / 864e5) + 1;
    c.admissao.periodoTeste = { decisao: null, decididoEm: null, criadoEm: agora(), ...(pt || {}), inicio: corpo.inicio, fim: corpo.fim, dias, cancelado: corpo.cancelado, observacoes: corpo.observacoes, versao: (pt ? pt.versao : 0) + 1, atualizadoEm: agora() };
    return [200, { ok: true, data: { primeiro: !pt, ...lista() } }];
  }
  return erro(404, 'NOT_FOUND', 'Rota não fingida.');
}

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  // O que o aparelho tinha antes do 05a: um exame com CPF e um período de teste só aqui. Os dois têm de sumir.
  await ctx.addInitScript((v) => { if (!localStorage.getItem('cicluz-pessoas-v1')) localStorage.setItem('cicluz-pessoas-v1', v); }, JSON.stringify({
    version: 1,
    people: [{ id: 'c1', name: 'Ana Teste', status: 'CANDIDATO', flow: 2, trial: { start: '2026-11-01', end: '2026-11-30', decision: 'aprovado' } }],
    exams: [{ id: 'velho', personId: 'c1', type: 'ADMISSIONAL', result: 'APTO', scheduleStatus: 'Realizado', snapshot: { cpf: '52998224725' } }],
    companies: [],
  }));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route(/\/api\/dp\/(colaboradores|exames)/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && window.showExams && window.showTrial && window.CicluzAdmissaoApi);
  await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Bruno Teste'));

  // Nada de exame nem de período de teste vindo do aparelho; o que fica guardado não tem exame.
  const inicio = await s.evaluate(() => ({ exames: window.CicluzPeople.get().exams.length, trial: !!window.CicluzPeople.byId('c1').trial, guardado: JSON.parse(localStorage.getItem('cicluz-pessoas-v1')).exams.length }));
  ok(inicio.exames === 0 && !inicio.trial && inicio.guardado === 0, 'exame e período só do servidor; o aparelho não guarda exame: ' + JSON.stringify(inicio));

  // Encaminhamento do admissional (a tela de sempre, aberta como o Acompanhamento abre).
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showExams({ personId: 'c1', type: 'ADMISSIONAL' }); });
  const janela = s.locator('#exams-view dialog[open]');
  await janela.waitFor();
  // A guia é em etapas (15/12/2026): pessoa e tipo já vêm preenchidos; Empresa passa; a clínica e o horário ficam na etapa 3.
  const avancar = () => janela.getByRole('button', { name: 'Avançar' }).click();
  await avancar();
  await avancar();
  await janela.getByLabel('Prestador', { exact: true }).selectOption({ index: 1 });
  await janela.getByLabel('Endereço de atendimento', { exact: true }).selectOption({ index: 1 });
  await janela.getByLabel('Agendado para — Dia').fill(br(diaMais(2)));
  await janela.getByLabel('Hora', { exact: true }).fill('08:30');
  await avancar();
  await avancar();
  await janela.locator('form button[type=submit]', { hasText: 'Salvar' }).first().click();
  const tela = s.locator('.view.show'); // Emissão da Guia ou Resultado de Exames, a que está aberta
  const linhas = tela.locator('.exames-lista > .compras-linha');
  // Cada exame é uma linha que abre o exame com as ações dele.
  const abrirExame = async (nome) => {
    await tela.getByRole('button', { name: new RegExp('^Abrir exame de ' + nome) }).first().click();
    const j = s.locator('dialog[open]', { hasText: 'Exame — ' + nome });
    await j.waitFor();
    return j;
  };
  await tela.getByText(/Exame registrado: ADMISSIONAL · Ana Teste · Agendado/).waitFor();
  const criar = pedidos.at(-1);
  ok(criar.metodo === 'POST' && criar.caminho === '/api/dp/exames' && criar.corpo.versao === null && criar.corpo.colaboradorId === 'c1' && criar.corpo.tipo === 'admissional'
    && criar.corpo.agenda === 'agendado' && criar.corpo.data === diaMais(2) && criar.corpo.hora === '08:30' && criar.corpo.resultado === 'aguardando'
    && criar.corpo.dados.pessoa.cpf === '52998224725' && criar.corpo.dados.unidade !== '', 'POST do encaminhamento, sem id do aparelho: ' + JSON.stringify({ ...criar.corpo, dados: undefined }));
  ok((await linhas.count()) === 1 && /Ana Teste/.test(await linhas.innerText()), 'o histórico mostra o exame lido do servidor');

  // Resultado APTO: da guia, Registrar resultado leva a Resultado de Exames; PUT com a versão lida.
  await (await abrirExame('Ana Teste')).getByRole('button', { name: 'Registrar resultado' }).click();
  const dlg = s.locator('dialog[open]', { hasText: 'Registrar resultado — Ana Teste' });
  await dlg.getByLabel('Status do agendamento').selectOption('Realizado');
  await dlg.getByLabel('Resultado do exame').selectOption('APTO');
  await dlg.getByRole('button', { name: 'Registrar Resultado' }).click();
  await tela.getByText(/Resultado registrado: Ana Teste · APTO/).waitFor();
  const res = pedidos.at(-1);
  ok(res.metodo === 'PUT' && res.caminho === '/api/dp/exames/' + exames[0].id && res.corpo.versao === 1 && res.corpo.agenda === 'realizado' && res.corpo.resultado === 'apto', 'PUT do resultado com a versão: ' + JSON.stringify({ caminho: res.caminho, versao: res.corpo.versao, resultado: res.corpo.resultado }));
  ok(await s.evaluate(() => window.CicluzPeople.isApto(window.CicluzPeople.byId('c1'))), 'APTO vindo do servidor libera a etapa');
  const exameAna = await abrirExame('Ana Teste');
  ok((await exameAna.getByRole('button', { name: 'Dar Continuidade — Período de Teste' }).count()) === 1, 'aparece "Dar Continuidade — Período de Teste"');
  // O botão fica abaixo da dobra: rola e espera a pílula de rolagem (que passa por cima dele por 2 s) apagar, como a pessoa faz.
await exameAna.getByRole('button', { name: 'Fechar' }).first().scrollIntoViewIfNeeded();
await s.waitForSelector('.pilula-rolagem.mostra');
await s.waitForFunction(() => !document.querySelector('.pilula-rolagem.mostra'));
await exameAna.getByRole('button', { name: 'Fechar' }).first().click();

  // Outro aparelho mudou o exame: a tela avisa e não grava.
  exames[0].versao += 1;
  await (await abrirExame('Ana Teste')).getByRole('button', { name: 'Registrar resultado' }).click();
  await dlg.getByLabel('Resultado do exame').selectOption('NÃO APTO');
  await dlg.getByRole('button', { name: 'Registrar Resultado' }).click();
  await dlg.getByText('Outro aparelho mudou este exame agora. Feche e abra de novo antes de gravar.').waitFor();
  ok(exames[0].resultado === 'apto', 'versão antiga não grava e a mensagem aparece');
  await dlg.getByRole('button', { name: 'Cancelar' }).click();
  await s.evaluate(() => window.CicluzPeople.sincronizar());

  // Período de Teste (por etapas): o candidato já vem escolhido e o lançamento abre nas datas; grava no servidor; a decisão é do DP,
  // na janela do período (tocar na linha da lista).
  await (await abrirExame('Ana Teste')).getByRole('button', { name: 'Dar Continuidade — Período de Teste' }).click();
  const trial = s.locator('#trial-view');
  const tj = s.locator('#trial-view dialog[open]');
  await tj.waitFor();
  await tj.getByLabel('Data de início do teste').fill(br(HOJE));
  await tj.getByLabel('Data final do teste').fill(br(diaMais(14)));
  await tj.getByRole('button', { name: 'Avançar', exact: true }).click();
  await tj.locator('button[type=submit]', { hasText: 'Salvar' }).first().click();
  await trial.getByText(/Período de teste salvo: Ana Teste · 15 dias corridos/).waitFor();
  const per = pedidos.at(-1);
  ok(per.metodo === 'PUT' && per.caminho === '/api/dp/colaboradores/c1/periodo-teste' && per.corpo.inicio === HOJE && per.corpo.fim === diaMais(14) && per.corpo.cancelado === false && per.corpo.versao === null, 'PUT do período de teste: ' + JSON.stringify(per.corpo));
  ok(await s.evaluate(() => { const t = window.CicluzPeople.byId('c1').trial; return t.days === 15 && t.status === 'Em andamento' && t.versao === 1; }), 'o período vem do servidor (15 dias, em andamento)');
  await tj.waitFor({ state: 'detached' });
  await trial.getByRole('button', { name: /^Abrir período de teste de Ana Teste/ }).click();
  const jp = s.locator('dialog[open]', { hasText: 'Período de teste — Ana Teste' });
  await jp.getByRole('button', { name: 'Aprovar Continuidade', exact: true }).click();
  await s.locator('dialog[open]', { hasText: 'Aprovar continuidade?' }).getByRole('button', { name: 'Aprovar Continuidade' }).click();
  await trial.getByText(/Ana Teste aprovado\(a\) para continuidade/).waitFor();
  const dec = pedidos.at(-1);
  ok(dec.metodo === 'POST' && dec.caminho === '/api/dp/colaboradores/c1/periodo-teste/decisao' && dec.corpo.decisao === 'aprovado' && dec.corpo.versao === 1, 'POST da decisão com a versão: ' + JSON.stringify(dec.corpo));
  ok(await s.evaluate(() => window.CicluzPeople.byId('c1').trial.decision === 'aprovado' && window.CicluzPeople.completeReady(window.CicluzPeople.byId('c1'))), 'aprovado libera o Cadastro Completo');

  // Depois da decisão, a janela do período volta com o link do Cadastro Completo.
  const jl = s.locator('dialog[open]', { hasText: 'Período de teste — Ana Teste' });
  ok((await jl.getByRole('button', { name: 'Gerar Link de Cadastro Completo' }).count()) === 1, 'a janela do período traz o link do Cadastro Completo');
  await jl.getByRole('button', { name: 'Fechar', exact: true }).first().click();
  await jl.waitFor({ state: 'detached' });

  // Cadastro Completo e ativação vêm do servidor.
  const ana = colaboradores[0];
  ana.admissao.completoEm = agora(); ana.situacao = 'ativo'; ana.admissao.ativadoEm = '2026-12-06T13:00:00Z';
  await s.evaluate(() => window.CicluzPeople.sincronizar());
  const etapa = await s.evaluate(() => window.CicluzPeople.stages(window.CicluzPeople.byId('c1')).map((x) => x.state + ':' + x.text));
  ok(etapa.every((x) => x.startsWith('done')) && /Ativo desde 06\/12\/2026/.test(etapa[4]), 'as cinco etapas concluídas pelo servidor: ' + etapa.join(' | '));

  // Exclusão: o APTO que liberou etapas fica; o periódico lançado por engano sai (DELETE com a versão).
  await s.evaluate(() => window.showExamsResult());
  await (await abrirExame('Ana Teste')).getByRole('button', { name: 'Excluir exame' }).click();
  ok(await s.locator('dialog[open]', { hasText: 'Exclusão não permitida' }).isVisible(), 'o APTO que liberou etapas não sai');
  await s.locator('dialog[open]', { hasText: 'Exclusão não permitida' }).getByRole('button', { name: 'Fechar' }).first().click();
  exames.push({ id: 'ex-per', colaboradorId: 'c2', tipo: 'periodico', agenda: 'pendente', data: null, hora: null, resultado: 'aguardando', resultadoEm: null, versao: 3, criadoEm: agora(), atualizadoEm: agora(),
    dados: { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null } });
  await s.evaluate(() => { window.showExams(); return window.CicluzPeople.sincronizar(); });
  await linhas.filter({ hasText: 'Bruno Teste' }).waitFor();
  await (await abrirExame('Bruno Teste')).getByRole('button', { name: 'Excluir exame' }).click();
  await s.locator('dialog[open]', { hasText: 'Excluir exame?' }).getByRole('button', { name: 'Confirmar exclusão' }).click();
  await tela.getByText('Exame excluído.').waitFor();
  ok(pedidos.at(-1).metodo === 'DELETE' && pedidos.at(-1).caminho === '/api/dp/exames/ex-per?versao=3' && (await linhas.count()) === 0, 'DELETE com a versão e a linha sai: ' + pedidos.at(-1).caminho);

  // Larguras: sem rolagem para o lado nas duas telas.
  for (const abrir of ['showExams', 'showExamsResult', 'showTrial']) {
    await s.evaluate((f) => window[f](), abrir);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 800 });
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${abrir} ${largura}px: sem rolagem para o lado (${sobra})`);
    }
    await s.setViewportSize({ width: 1024, height: 900 });
  }
  ok(await s.evaluate(() => JSON.parse(localStorage.getItem('cicluz-pessoas-v1')).exams.length === 0), 'no fim, o aparelho continua sem exame guardado');
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
