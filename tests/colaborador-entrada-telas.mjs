// O cadastro de pessoas do DP: as listas de entrada do DES - Simples Colaborador e do DES - Completo Colaborador C/Dependente, o Cancelar
// e o Voltar, a leitura da foto do documento, o vínculo e o link do Completo, e o que window.CicluzPeople responde às outras telas (etapas,
// prazos e gravações). A API é FINGIDA, com o contrato de servidor/api/src/dp. Dados fictícios; CPFs de teste, de ninguém.
// Uso: node tests/colaborador-entrada-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const diaMais = (n) => new Date(Date.now() - new Date().getTimezoneOffset() * 60000 + n * 864e5).toISOString().slice(0, 10);
const br = (iso) => iso.split('-').reverse().join('/');
const HOJE = diaMais(0);
const CPF = { c1: '52998224725', c2: '39053344705', c3: '11144477735', c4: '12345678909', c5: '98765432100', c6: '86288366757' };
const mascara = (cpf) => '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••';
const periodo = (inicio, fim, decisao = null) => ({ inicio, fim, dias: 6, cancelado: false, observacoes: '', decisao, decididoEm: decisao ? HOJE + 'T12:00:00Z' : null, versao: 3, criadoEm: '2026-12-02T10:00:00Z', atualizadoEm: '2026-12-02T10:00:00Z' });
const ADMISSAO = { periodoTeste: null, completoEm: null, ativadoEm: null, desligamento: null, experiencia: null };
const pessoa = (id, nome, situacao, admissao = {}, hora = '10') => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: `2026-12-0${id[1]}T${hora}:00:00Z`, posto: null,
  contato: { cpfMascarado: mascara(CPF[id]), whatsapp: '32999990001', email: 'pessoa@exemplo.com', nascimento: '1990-05-10' }, cpf: CPF[id], admissao: { ...ADMISSAO, ...admissao },
});
const colaboradores = [
  pessoa('c1', 'Ana Teste', 'candidato'),
  pessoa('c2', 'Bia Teste', 'candidato', { periodoTeste: periodo(diaMais(-2), diaMais(3)) }),
  pessoa('c3', 'Caio Teste', 'candidato', { periodoTeste: periodo('2026-11-01', '2026-11-30', 'aprovado') }),
  pessoa('c4', 'Davi Teste', 'ativo', {
    completoEm: '2026-12-05T15:00:00Z', ativadoEm: '2026-12-06T15:00:00Z',
    desligamento: { id: 'd1', situacao: 'andamento', iniciadoEm: '2026-12-10T12:00:00Z', dataDesligamento: null, observacoes: '', exameId: null, concluidoEm: null, canceladoEm: null, versao: 7 },
  }),
  pessoa('c5', 'Eva Teste', 'inativo'),
  pessoa('c6', 'Fabio Teste', 'ativo'),
];
const dadosExame = {
  empresa: { nome: 'Empresa Fictícia', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' },
  mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null,
};
const exame = (id, colaboradorId, tipo, resultado) => ({ id, colaboradorId, tipo, agenda: 'realizado', data: '2026-12-11', hora: '08:00', resultado, resultadoEm: null, venceEm: null, versao: 2, criadoEm: '2026-12-11T10:00:00Z', atualizadoEm: '2026-12-11T10:00:00Z', dados: dadosExame });
const exames = [exame('e2', 'c2', 'admissional', 'apto'), exame('e3', 'c3', 'admissional', 'apto'), exame('e4', 'c4', 'demissional', 'apto')];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, avisoExperienciaDias: 12, colaboradores });
const pedidos = [];
const organograma = { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } };
// Só nos casos de rede lenta e de posto recusado: segura a resposta do PUT até soltar.
let segurar = null;
let recusarPosto = false;

let falhas = 0;
const reprovados = [];
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) { falhas++; reprovados.push(msg); }
};
const igual = (veio, esperado, msg) => {
  const [a, b] = [JSON.stringify(veio), JSON.stringify(esperado)];
  ok(a === b, msg + (a === b ? '' : `\n   veio     ${a}\n   esperado ${b}`));
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.setDefaultTimeout(15000);
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route(/\/api\/dp\//, async (r) => {
    const req = r.request();
    const u = new URL(req.url());
    const json = (data, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status < 400 ? { ok: true, data } : data) });
    const caminho = u.pathname.replace('/api/dp/', '');
    if (req.method() === 'GET') {
      if (caminho === 'colaboradores') return json(lista());
      if (caminho === 'exames') return json({ hoje: HOJE, exames });
      if (caminho === 'postos') return json(organograma);
      if (/^colaboradores\/c\d\/completo$/.test(caminho)) return json({ completo: null });
      return json({ title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }, 404);
    }
    pedidos.push([req.method(), caminho + u.search, req.postDataJSON()]);
    if (caminho === 'exames') return json({ id: 'e9' }, 201);
    if (recusarPosto && caminho.endsWith('/posto')) return json({ title: 'Posto recusado no teste.', status: 400, code: 'TESTE' }, 400);
    if (req.method() === 'PUT' && /^colaboradores\/c\d$/.test(caminho)) {
      if (segurar) await segurar;
      const c = colaboradores.find((x) => x.id === caminho.slice(-2));
      c.contato = { ...c.contato, whatsapp: req.postDataJSON().whatsapp };
      c.versao++;
    }
    if (caminho.endsWith('/periodo-teste')) return json({ primeiro: true });
    if (caminho.endsWith('/decisao')) return json({ title: 'Versão antiga.', status: 409, code: 'PERIODO_VERSAO' }, 409);
    return json(lista());
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople?.get().people.length === 6 && window.CicluzPeople.get().exams.length === 3 && window.CicluzSimpleForm);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  const abrirCartao = async (nome) => {
    await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
    await s.locator('#sector-content .section-card', { hasText: nome }).click();
  };
  const dlg = s.locator('dialog[open]');

  // ---------- O que as outras telas leem ----------
  const etapas = await s.evaluate(() => Object.fromEntries(window.CicluzPeople.get().people.map((p) => [p.id, window.CicluzPeople.stages(p).map((x) => x.state + ': ' + x.text)])));
  const pronto = 'done: Cadastro OK';
  igual(etapas.c1, [pronto, 'pending: Pendente: agendar exame', 'blocked: Bloqueada: exame admissional sem resultado APTO', 'blocked: Bloqueada: exame admissional sem resultado APTO', 'blocked: Ainda não ativado'], 'etapas de quem não fez o exame');
  igual(etapas.c2, [pronto, 'done: APTO', 'progress: Em andamento · 3 dias restantes', 'blocked: Bloqueada: Período de Teste sem aprovação', 'blocked: Ainda não ativado'], 'etapas de quem está no período de teste');
  igual(etapas.c3, [pronto, 'done: APTO', 'done: Aprovado para continuidade', 'pending: Pendente: gerar link', 'blocked: Ainda não ativado'], 'etapas de quem foi aprovado');
  igual(etapas.c4.at(-1), 'done: Ativo desde 06/12/2026', 'última etapa de quem está ativo');
  const respostas = await s.evaluate(() => {
    const P = window.CicluzPeople, p = (id) => P.byId(id);
    return {
      proximos: ['c1', 'c2', 'c3'].map((id) => P.nextStep(p(id))),
      apto: ['c1', 'c2'].map((id) => P.isApto(p(id))), completo: ['c2', 'c3'].map((id) => P.completeReady(p(id))), teste: ['c1', 'c2'].map((id) => P.trialReady(p(id))),
      admissao: P.get().people.filter(P.inAdmission).map((x) => x.id), escolhas: P.selectable().map((x) => x.id + x.active), saindo: P.get().people.filter(P.inDismissal).map((x) => x.id),
      demissional: P.dismissalExams(p('c4')).map((x) => x.id + x.result), mascara: [P.maskCpf('52998224725'), P.maskCpf(''), P.maskCpf('•••.982.247-••')], dias: [P.trialDays('2026-12-01', '2026-12-05'), P.trialDays('2026-12-05', '2026-12-01')],
      aviso: P.avisoExperiencia(), pode: [P.podeEditar(), P.podeVerSaude()], alertas: P.trialAlerts().length, desligamento: p('c4').dismissal,
      ativar: P.activate('c3'), iniciar: P.startDismissal('c1'), semDesligar: P.concludeDismissal('c6', { date: '2026-12-20', notes: '' }), link: P.generateLink('c1'),
    };
  });
  igual(respostas.proximos, ['Agende o Exame Admissional.', 'Acompanhe o Período de Teste e registre a decisão do DP ao final.', 'Gere o link do Cadastro Completo.'], 'próximo passo de cada um');
  igual([respostas.apto, respostas.completo, respostas.teste, respostas.admissao], [[false, true], [false, true], [false, true], ['c1', 'c2', 'c3']], 'quem está apto, pronto e em admissão');
  igual([respostas.escolhas, respostas.saindo, respostas.demissional], [['c4true', 'c5false', 'c6true'], ['c4'], ['e4APTO']], 'escolhas, desligamento em andamento e exame demissional');
  igual([respostas.mascara, respostas.dias, respostas.aviso, respostas.pode, respostas.alertas], [['•••.982.247-••', '—', '•••.982.247-••'], [5, null], 12, [true, true], 0], 'CPF mascarado, dias, aviso e permissões');
  igual([respostas.desligamento.status, respostas.desligamento.startedDay, respostas.desligamento.versao], ['andamento', '2026-12-10', 7], 'o desligamento vem do servidor');
  igual([respostas.ativar, respostas.iniciar, respostas.semDesligar, respostas.link], ['Para ativar, o exame admissional deve estar APTO, o Período de Teste aprovado e o Cadastro Completo concluído.', 'Somente colaboradores ativos podem iniciar o desligamento.', 'Este colaborador não tem desligamento em andamento.', null], 'o que não pode ser feito diz o porquê');

  // ---------- O que as outras telas gravam ----------
  const gravado = await s.evaluate(async () => {
    const P = window.CicluzPeople;
    return [
      await P.startDismissal('c6'), await P.cancelDismissal('c4'), await P.concludeDismissal('c4', { date: '2026-12-20', notes: 'fim', ciente: true }), await P.setInactive('c6', true),
      await P.salvarPeriodo('c1', { inicio: '2026-12-01', fim: '2026-12-05', cancelado: false, observacoes: '', versao: null }), await P.decidirPeriodo('c2', true),
      await P.salvarExperiencia('c6', { start: '2026-12-01', stage1Days: 45, stage2Days: 45, notes: '', versao: null }),
      await P.salvarExame({ personId: 'c1', type: 'ADMISSIONAL', scheduleStatus: 'Agendado', result: 'Aguardando resultado', date: '2026-12-20', time: '08:00', company: { name: 'Empresa Fictícia', cnpj: '11.222.333/0001-81' }, snapshot: { cpf: '529.982.247-25' }, whatsapp: '(32) 99999-0001' }),
      await P.excluirExame({ id: 'e2', versao: 2 }),
    ];
  });
  igual(gravado, [null, null, null, null, { primeiro: true }, 'Outro aparelho mudou este período de teste agora. Feche e abra de novo antes de gravar.', {}, { id: 'e9' }, null], 'as gravações devolvem o erro ou o que a tela precisa');
  igual(pedidos.splice(0), [
    ['POST', 'colaboradores/c6/desligamento', {}], ['POST', 'colaboradores/c4/desligamento/cancelar', { versao: 7 }],
    ['POST', 'colaboradores/c4/desligamento/concluir', { versao: 7, dataDesligamento: '2026-12-20', observacoes: 'fim', ciente: true }], ['POST', 'colaboradores/c6/situacao', { situacao: 'inativo', versao: 1 }],
    ['PUT', 'colaboradores/c1/periodo-teste', { inicio: '2026-12-01', fim: '2026-12-05', cancelado: false, observacoes: '', versao: null }], ['POST', 'colaboradores/c2/periodo-teste/decisao', { decisao: 'aprovado', versao: 3 }],
    ['PUT', 'colaboradores/c6/experiencia', { inicio: '2026-12-01', primeiraEtapaDias: 45, prorrogacaoDias: 45, observacoes: '', versao: null }],
    ['POST', 'exames', { colaboradorId: 'c1', tipo: 'admissional', agenda: 'agendado', resultado: 'aguardando', data: '2026-12-20', hora: '08:00', versao: null, dados: { ...dadosExame, empresa: { ...dadosExame.empresa, cnpj: '11222333000181' }, pessoa: { ...dadosExame.pessoa, cpf: '52998224725' }, whatsapp: '32999990001' } }],
    ['DELETE', 'exames/e2?versao=2', null],
  ], 'as gravações mandam o mesmo corpo de sempre');
  const historico = await s.evaluate(() => window.CicluzPeople.byId('c4').history.map((h) => h.text));
  igual(historico, ['Desligamento cancelado pelo DP; colaborador segue ativo.', 'Desligamento concluído pelo DP em 20/12/2026; colaborador marcado como inativo. Exame demissional: APTO (Realizado).'], 'o histórico do aparelho anota');
  ok(!(await s.evaluate(() => localStorage.getItem('cicluz-pessoas-v1'))).includes('e4'), 'exame não fica guardado no aparelho');

  // ---------- DES - Simples Colaborador: a lista ----------
  await abrirCartao('DES - Simples Colaborador');
  const simples = s.locator('#cadastro-simples');
  const linhas = simples.locator('.gp-entrada .gp-linha');
  await linhas.first().waitFor();
  const celulas = await linhas.evaluateAll((l) => l.map((r) => [r.getAttribute('aria-label'), ...['c-nome', 'c-cpf', 'c-funcao', 'c-turno', 'account-list-state'].map((c) => r.querySelector('.' + c).textContent)]));
  igual(celulas, [
    ['Abrir Caio Teste', 'Caio Teste', mascara(CPF.c3), '—', 'Manhã', 'Cadastro Completo: Pendente: gerar link'],
    ['Abrir Bia Teste', 'Bia Teste', mascara(CPF.c2), '—', 'Manhã', 'Período de Teste: Em andamento · 3 dias restantes'],
    ['Abrir Ana Teste', 'Ana Teste', mascara(CPF.c1), '—', 'Manhã', 'Exame Admissional: Pendente: agendar exame'],
  ], 'Simples: os candidatos, do mais novo para o mais antigo');
  igual(await simples.locator('.gp-entrada .compras-linha-cabecalho .compras-coluna-titulo').allTextContents(), ['Colaborador', 'CPF', 'Função', 'Turno', 'Etapa atual'], 'Simples: as colunas');
  ok((await simples.locator('.gp-entrada .compras-contagem').getAttribute('aria-label')) === '3 candidatos em admissão', 'Simples: a contagem');
  const gaveta = (tela, nome) => tela.locator('.gp-linha', { hasText: nome }).locator('.account-row-actions button').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label') || b.title));
  const acoesDaAna = await gaveta(simples, 'Ana Teste');
  ok(acoesDaAna.length === 3 && /^Editar/.test(acoesDaAna[0]) && acoesDaAna.slice(1).join('|') === 'Exame Admissional Ana Teste|Ver acompanhamento Ana Teste', 'Simples: Ana, sem exame: Editar, Exame e Acompanhamento, sem Excluir: ' + acoesDaAna.join('|'));
  igual((await gaveta(simples, 'Bia Teste')).slice(1), ['Período de Teste Bia Teste', 'Ver acompanhamento Bia Teste'], 'Simples: Bia, já apta, vai ao Período de Teste');
  igual((await gaveta(simples, 'Caio Teste')).slice(1), ['Ver acompanhamento Caio Teste'], 'Simples: Caio, aprovado, só o acompanhamento');
  ok(!(await simples.locator('.gp-form').isVisible()), 'Simples: na lista, o formulário não aparece');

  // ---------- O formulário: conferência, Cancelar e Voltar ----------
  const novo = simples.locator('.gp-entrada .compras-secao-cab h3 button', { hasText: 'Novo Colaborador' });
  await novo.click();
  const nome = simples.getByRole('textbox', { name: 'Nome completo' });
  const erro = simples.locator('.profiles-error');
  const aviso = simples.locator('.gp-form > .profiles-note');
  const salvar = simples.getByRole('button', { name: 'Salvar Cadastro' });
  const cancelar = simples.locator('.people-simple-actions').getByRole('button', { name: 'Cancelar' });
  ok(await nome.isVisible() && !(await simples.locator('.gp-entrada').isVisible()), 'Novo Colaborador abre o formulário no lugar da lista');
  await salvar.click();
  igual((await erro.textContent()).trim(), 'Informe o nome completo. Informe o CPF. Informe o WhatsApp. Informe a data de nascimento. Selecione o turno.', 'em branco, diz tudo o que falta');
  await cancelar.click();
  igual((await aviso.textContent()).trim(), 'Nenhuma alteração pendente.', 'Cancelar sem mudar nada');
  await nome.fill('Pessoa Nova');
  await simples.getByLabel('CPF', { exact: true }).fill('11111111111');
  await simples.getByRole('textbox', { name: 'WhatsApp' }).fill('32');
  await simples.getByRole('textbox', { name: 'E-mail' }).fill('errado');
  await simples.getByRole('textbox', { name: 'Data de nascimento' }).fill(br(diaMais(5)));
  await simples.getByLabel('Turno', { exact: true }).selectOption('Integral');
  await salvar.click();
  igual([await simples.getByLabel('CPF', { exact: true }).getAttribute('aria-invalid'), (await erro.textContent()).trim()], ['true', ''], 'com CPF inválido, o site marca o campo e não deixa salvar');
  await simples.getByLabel('CPF', { exact: true }).fill('71428793860');
  await salvar.click();
  igual((await erro.textContent()).trim(), 'WhatsApp inválido. Use DDD + número, ex.: (32) 99999-9999. E-mail em formato inválido. A data de nascimento não pode ser futura.', 'com valores errados, diz cada um');
  await simples.getByLabel('CPF', { exact: true }).fill(CPF.c4);
  await simples.getByText('Já existe cadastro com este CPF: Davi Teste (colaborador ativo).').waitFor();
  ok(await simples.getByRole('button', { name: 'Ver em Colaboradores Cadastrados' }).isVisible(), 'CPF de quem já é colaborador leva a Colaboradores Cadastrados');
  await cancelar.click();
  await dlg.getByText('As alterações não salvas serão descartadas. Nenhum cadastro salvo é excluído e o status do candidato não muda.').waitFor();
  await dlg.getByRole('button', { name: 'Descartar alterações' }).click();
  igual([(await aviso.textContent()).trim(), await nome.inputValue(), await simples.locator('.people-alert').count()], ['Alterações descartadas.', '', 0], 'Cancelar com mudança pergunta e limpa');
  await nome.fill('Outra Pessoa');
  const voltar = () => s.evaluate(() => document.getElementById('back-simple').click());
  await voltar();
  await dlg.getByText('As alterações não salvas serão descartadas. Nenhum cadastro salvo é excluído.').waitFor();
  await dlg.getByRole('button', { name: 'Descartar', exact: true }).click();
  await linhas.first().waitFor({ state: 'visible' });
  ok(!(await simples.locator('.gp-form').isVisible()), 'Voltar com mudança pergunta e volta à lista');

  // Tocar na linha abre o cadastro da pessoa.
  await linhas.filter({ hasText: 'Ana Teste' }).locator('.c-nome').click();
  igual([await nome.inputValue(), await simples.getByLabel('CPF', { exact: true }).inputValue(), await simples.getByRole('textbox', { name: 'Data de nascimento' }).inputValue(), await simples.getByLabel('Turno', { exact: true }).inputValue(), (await aviso.textContent()).trim(), (await simples.locator('.gp-form > h3').textContent()).trim()], ['Ana Teste', '529.982.247-25', '10/05/1990', 'Manhã', 'Cadastro já marcado como OK; alterações salvas continuam válidas.', 'Cadastro simples de Ana Teste'], 'a linha abre o cadastro preenchido');
  await voltar();
  await linhas.first().waitFor({ state: 'visible' });

  // A foto do documento preenche nome, CPF e nascimento.
  await novo.click();
  await s.evaluate(() => {
    window.CicluzOccurrenceReader = { ...window.CicluzOccurrenceReader, read: async () => ({ text: 'NOME\nMARIA APARECIDA DA SILVA\nCPF 529.982.247-25\nDATA NASCIMENTO\n14/03/1990' }) };
    const block = document.querySelector('#cadastro-simples .doc-capture');
    block.dispatchEvent(new CustomEvent('doc-capture', { bubbles: true, detail: { file: new File(['x'], 'rg.jpg', { type: 'image/jpeg' }), block, side: 'unica' } }));
  });
  await simples.getByText('Preenchido: nome, CPF, data de nascimento. Confira antes de salvar.').waitFor();
  igual([await nome.inputValue(), await simples.getByLabel('CPF', { exact: true }).inputValue(), await simples.getByRole('textbox', { name: 'Data de nascimento' }).inputValue()], ['Maria Aparecida da Silva', '529.982.247-25', '14/03/1990'], 'a foto preenche os três campos');
  await simples.getByText(/Já existe cadastro com este CPF: Ana Teste \(candidato em admissão\)/).waitFor();
  await voltar();
  await dlg.getByRole('button', { name: 'Descartar', exact: true }).click();
  await linhas.first().waitFor({ state: 'visible' });
  // A foto do verso, noutro cadastro, não traz o nome e o CPF da pessoa anterior.
  const fotografar = (side) =>
    s.evaluate((side) => {
      const block = document.querySelector('#cadastro-simples .doc-capture');
      block.dispatchEvent(new CustomEvent('doc-capture', { bubbles: true, detail: { file: new File(['x'], 'rg.jpg', { type: 'image/jpeg' }), block, side } }));
    }, side);
  await novo.click();
  await s.evaluate(() => (window.CicluzOccurrenceReader = { ...window.CicluzOccurrenceReader, read: async () => ({ text: 'DATA NASCIMENTO\n20/08/1985' }) }));
  await fotografar('verso');
  await simples.getByText('Preenchido: data de nascimento. Confira antes de salvar.').waitFor();
  igual([await nome.inputValue(), await simples.getByLabel('CPF', { exact: true }).inputValue()], ['', ''], 'a foto de um cadastro não preenche o de outra pessoa');
  await voltar();
  await dlg.getByRole('button', { name: 'Descartar', exact: true }).click();
  await linhas.first().waitFor({ state: 'visible' });
  // Nem a leitura que termina depois de trocar de cadastro.
  await novo.click();
  await s.evaluate(() => (window.CicluzOccurrenceReader = { ...window.CicluzOccurrenceReader, read: () => new Promise((ok) => (window.terminarLeitura = () => ok({ text: 'NOME\nMARIA APARECIDA DA SILVA' }))) }));
  await fotografar('unica');
  await s.evaluate(() => window.CicluzPeople.editSimple('c2'));
  await s.evaluate(() => window.terminarLeitura());
  await s.waitForTimeout(100);
  igual(await nome.inputValue(), 'Bia Teste', 'a leitura atrasada não entra no cadastro de outra pessoa');
  await voltar();
  await abrirCartao('DES - Simples Colaborador');
  await linhas.first().waitFor({ state: 'visible' });

  // Rede lenta: a resposta de Ana não troca o formulário de Bia.
  let soltar;
  segurar = new Promise((ok) => (soltar = ok));
  await linhas.filter({ hasText: 'Ana Teste' }).locator('.c-nome').click();
  const whatsapp = simples.getByRole('textbox', { name: 'WhatsApp' });
  await whatsapp.fill('32999990002');
  await salvar.click();
  await voltar();
  await dlg.getByRole('button', { name: 'Descartar', exact: true }).click();
  await linhas.filter({ hasText: 'Bia Teste' }).locator('.c-nome').click();
  await simples.getByRole('textbox', { name: 'E-mail' }).fill('digitando@exemplo.com');
  ok(await salvar.isDisabled(), 'enquanto Ana grava, o Salvar espera');
  soltar();
  segurar = null;
  await simples.getByText('Cadastro salvo: Ana Teste.').waitFor();
  igual([await nome.inputValue(), await simples.getByRole('textbox', { name: 'E-mail' }).inputValue(), await salvar.isDisabled()], ['Bia Teste', 'digitando@exemplo.com', false], 'a resposta de Ana não mexe no que se digita em Bia');
  await voltar();
  await dlg.getByRole('button', { name: 'Descartar', exact: true }).click();

  // Dados gravados e posto recusado: a tela diz as duas coisas, e o Salvar seguinte manda só o posto, com a versão nova.
  organograma.lugares.push({ id: 'l1', paiId: null, nome: 'Produção' });
  organograma.postos.push({ id: 'v1', cargoNome: 'Padeiro', horarioNome: 'Cedo', localId: 'l1' });
  recusarPosto = true;
  await abrirCartao('DES - Simples Colaborador');
  await linhas.filter({ hasText: 'Ana Teste' }).locator('.c-nome').click();
  await whatsapp.fill('32999990003');
  await simples.locator('select', { has: s.locator('option[value="v1"]') }).selectOption('v1');
  pedidos.splice(0);
  await salvar.click();
  await simples.getByText('Os dados foram gravados, mas o posto não mudou. Posto recusado no teste.').waitFor();
  await salvar.click();
  for (let i = 0; i < 100 && pedidos.length < 3; i++) await s.waitForTimeout(50);
  await s.waitForFunction(() => !document.querySelector('#cadastro-simples .people-simple-actions button:last-child').disabled);
  igual(pedidos.map(([m, c, corpo]) => [m, c, corpo.versao]), [['PUT', 'colaboradores/c1', 2], ['POST', 'colaboradores/c1/posto', 3], ['POST', 'colaboradores/c1/posto', 3]], 'o Salvar seguinte manda só o posto, com a versão nova');
  recusarPosto = false;
  await voltar();
  await dlg.getByRole('button', { name: 'Descartar', exact: true }).click();
  await linhas.first().waitFor({ state: 'visible' });

  // Aberto por outra tela, o Voltar sai do cadastro (não passa pela lista).
  await s.evaluate(() => window.CicluzPeople.editSimple('c2'));
  igual([await nome.inputValue(), await s.evaluate(() => document.getElementById('crumb').textContent.endsWith('DES - Simples Colaborador'))], ['Bia Teste', true], 'outra tela abre o cadastro da pessoa');
  await voltar();
  ok(await s.locator('#sector-view').evaluate((v) => v.classList.contains('show')), 'e o Voltar volta aos cartões');

  // ---------- DES - Completo Colaborador C/Dependente ----------
  await abrirCartao('DES - Completo Colaborador');
  const completo = s.locator('#cadastro-completo');
  const linhasC = completo.locator('.gp-entrada .gp-linha');
  await linhasC.first().waitFor();
  igual(await linhasC.evaluateAll((l) => l.map((r) => [r.querySelector('.c-nome').textContent, r.querySelector('.c-cpf').textContent, r.querySelector('.account-list-state').textContent])), [['Caio Teste', mascara(CPF.c3), 'Pendente'], ['Davi Teste', mascara(CPF.c4), 'Concluído']], 'Completo: quem está pronto e quem concluiu, por nome');
  igual((await gaveta(completo, 'Caio Teste')).slice(1), ['Ver acompanhamento Caio Teste'], 'Completo: as ações da linha');
  const faixa = completo.locator('.people-complete-banner');
  const escolha = completo.locator('.people-complete-pick select');
  const situacao = completo.locator('.registration-status');
  await completo.locator('.gp-entrada .compras-secao-cab h3 button', { hasText: 'Novo Colaborador' }).click();
  ok(/^Sem candidato vinculado\. Para vincular, gere o link/.test(await faixa.textContent()), 'Completo: sem pessoa, a faixa explica como vincular');
  igual(await escolha.locator('option').allTextContents(), ['Selecione o colaborador', 'Caio Teste · ' + mascara(CPF.c3)], 'Completo: só quem pode seguir aparece na escolha');
  await completo.locator('[name="pessoais.nomeCompleto"]').fill('Digitado Antes');
  await escolha.selectOption('c3');
  await dlg.getByText('Os dados já digitados neste formulário serão trocados pelos do Cadastro Simples.').waitFor();
  await dlg.getByRole('button', { name: 'Substituir' }).click();
  await completo.getByText('Dados já cadastrados de Caio Teste preenchidos. Complete as demais informações.').waitFor();
  igual([await completo.locator('[name="pessoais.nomeCompleto"]').inputValue(), await completo.locator('[name="pessoais.cpf"]').inputValue(), await completo.locator('[name="pessoais.nascimento"]').inputValue(), await completo.locator('[name="endereco.telefone"]').inputValue(), await completo.locator('[name="endereco.email"]').inputValue(), await escolha.inputValue()], ['Caio Teste', '111.444.777-35', '10/05/1990', '(32) 99999-0001', 'pessoa@exemplo.com', 'c3'], 'Completo: escolher a pessoa traz os dados do Simples');
  ok(/^Cadastro de Caio Teste · link demonstrativo.*Preencha as etapas e conclua\./.test(await faixa.textContent()), 'Completo: a faixa diz de quem é o cadastro');
  igual((await faixa.getByRole('button').allTextContents()).map((t) => t.trim()), ['Concluir Cadastro', 'Ver acompanhamento'], 'Completo: os botões da faixa');
  await escolha.selectOption('');
  ok(/^Sem candidato vinculado/.test(await faixa.textContent()), 'Completo: tirar a escolha desfaz o vínculo');
  await s.evaluate(() => document.getElementById('back-forms').click());
  await linhasC.first().waitFor({ state: 'visible' });

  // O link demonstrativo abre o formulário da pessoa; o que não existe avisa.
  const links = await s.evaluate(() => [window.CicluzPeople.generateLink('c3'), window.CicluzPeople.generateLink('c3'), window.CicluzPeople.byId('c3').complete.token, window.CicluzPeople.openComplete('c1')]);
  ok(links[0] === links[1] && links[0].endsWith('#cadastro-completo/' + links[2]) && links[3] === false, 'o link é um só por pessoa, sem CPF');
  await s.evaluate(() => { window.showCollaborators(); window.CicluzPeople.openComplete('c3'); });
  await completo.locator('.gp-form').waitFor({ state: 'visible' });
  ok(/^Cadastro de Caio Teste/.test(await faixa.textContent()) && s.url().includes('#cadastro-completo/'), 'o link abre o cadastro da pessoa');
  await s.evaluate(() => { location.hash = 'cadastro-completo/nao-existe'; });
  await completo.getByText('Links demonstrativos só existem no navegador em que foram gerados.').waitFor();
  ok(/^Link não encontrado neste navegador\./.test(await faixa.textContent()), 'link que não existe avisa');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} catch (e) {
  ok(false, 'o teste parou: ' + e.message);
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s):\n- ${reprovados.join('\n- ')}` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
