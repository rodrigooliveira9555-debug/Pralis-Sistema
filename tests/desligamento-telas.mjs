// Desligamento no servidor e checklist da demissão (DP bloco 05c) no cartão DES - Demissão / Desligamento (React: servidor/telas-site). A API é
// FINGIDA, com o contrato de servidor/api/src/dp/admissao.controller.ts (regras e banco em servidor/tests/integracao/dp-desligamento.test.ts).
// Confere: iniciar, concluir (avisa exame e checklist em aberto e exige a ciência) e cancelar vão ao servidor com a versão; a situação dos
// itens vem da fonte (exame demissional, uniformes, desligamento); a ficha de DES - Cadastro Colaborador e Exames não têm mais os atos;
// 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/desligamento-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

// Dia local, como o site (U.today()); em UTC, depois das 21h de Brasília o teste já estaria no dia seguinte.
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const br = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const agora = () => new Date().toISOString();
const desligamento = (id, situacao, extra = {}) => ({
  id, situacao, iniciadoEm: '2026-12-01T10:00:00.000Z', dataDesligamento: null, observacoes: '', exameId: null,
  concluidoEm: null, canceladoEm: null, versao: 1, ...extra,
});
const pessoa = (id, nome, situacao, cpf, deslig) => ({
  id, nome, situacao, turno: 'Manhã', versao: 3, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: deslig },
});
const colaboradores = [
  pessoa('c1', 'Carla Teste', 'ativo', '52998224725', null),
  pessoa('c2', 'Davi Teste', 'ativo', '11144477735', desligamento('d2', 'andamento')),
  pessoa('c3', 'Eva Teste', 'inativo', '39053344705', desligamento('d3', 'concluido', { dataDesligamento: '2026-12-03', concluidoEm: '2026-12-03T12:00:00Z', versao: 2 })),
];
const dadosExame = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exames = [{ id: 'ex2', colaboradorId: 'c2', tipo: 'demissional', agenda: 'agendado', data: '2026-12-08', hora: '08:00', resultado: 'aguardando', resultadoEm: null, versao: 1, criadoEm: '2026-12-02T10:00:00.000Z', atualizadoEm: agora(), dados: dadosExame }];
const responsaveis = [{ id: 'u1', nome: 'Dora DP' }];
const itens = [];
const pedidos = [];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });
const erro = (status, code, title) => [status, { title, status, code }];
const daPessoa = (id) => colaboradores.find((c) => c.id === id);

function atender(metodo, url, corpo) {
  const partes = url.pathname.split('/').filter(Boolean); // api, dp, colaboradores|exames|checklist, id, desligamento|checklist, ato|processo, item
  if (partes[2] === 'colaboradores' && !partes[3] && metodo === 'GET') return [200, { ok: true, data: lista() }];
  // Seção Capacitação da pasta (GET /api/dp/colaboradores/:id/treinamentos): ninguém fez treinamento.
  if (partes[2] === 'colaboradores' && partes[4] === 'treinamentos' && metodo === 'GET') return [200, { ok: true, data: { registros: [] } }];
  if (partes[2] === 'exames' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, exames } }];
  if (partes[2] === 'checklist' && metodo === 'GET') return [200, { ok: true, data: { itens: itens.filter((i) => i.processo === url.searchParams.get('processo')), responsaveis } }];
  // Outra leitura não fingida responde 404 (a tela mostra o aviso), nunca a lista no formato errado.
  if (metodo === 'GET') return erro(404, 'NOT_FOUND', 'Rota não fingida.');
  pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (partes[4] === 'desligamento' && metodo === 'POST') {
    const c = daPessoa(partes[3]), d = c.admissao.desligamento, ato = partes[5];
    if (!ato) {
      if (d && d.situacao === 'andamento') return erro(409, 'DESLIGAMENTO_EM_ANDAMENTO', 'Já há desligamento em andamento.');
      c.admissao.desligamento = desligamento('n' + c.id, 'andamento', { iniciadoEm: agora() });
    } else {
      if (!d || d.situacao !== 'andamento') return erro(400, 'DESLIGAMENTO_SEM_ANDAMENTO', 'Sem desligamento em andamento.');
      if (d.versao !== corpo.versao) return erro(409, 'DESLIGAMENTO_VERSAO', 'Versão antiga.');
      if (ato === 'concluir') {
        if (!corpo.ciente) return erro(400, 'DESLIGAMENTO_CIENCIA', 'Confirme a ciência.');
        Object.assign(d, { situacao: 'concluido', dataDesligamento: corpo.dataDesligamento, observacoes: corpo.observacoes, concluidoEm: agora(), versao: d.versao + 1 });
        c.situacao = 'inativo';
      } else Object.assign(d, { situacao: 'cancelado', canceladoEm: agora(), versao: d.versao + 1 });
    }
    return [200, { ok: true, data: lista() }];
  }
  if (partes[4] === 'checklist' && metodo === 'PUT') {
    const [, , , id, , processo, item] = partes;
    const antes = itens.find((i) => i.colaboradorId === id && i.processo === processo && i.item === item);
    if ((antes ? antes.versao : null) !== corpo.versao) return erro(409, 'CHECKLIST_VERSAO', 'Versão antiga.');
    const { versao, ...campos } = corpo;
    const novo = { colaboradorId: id, processo, item, ...campos, versao: (versao || 0) + 1, atualizadoEm: agora() };
    if (antes) itens[itens.indexOf(antes)] = novo; else itens.push(novo);
    return [200, { ok: true, data: { itens: itens.filter((i) => i.processo === processo), responsaveis } }];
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
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route(/\/api\/dp\/(colaboradores|exames|checklist)/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && window.showDismissal && window.CicluzPeople.get().people.some((x) => x.name === 'Eva Teste'));
  await s.waitForFunction(() => window.CicluzPeople.get().exams.length === 1);

  ok(await s.evaluate(() => !/vz\('DES - Demissão \/ Desligamento'/.test(document.documentElement.innerHTML)), 'o cartão DES - Demissão / Desligamento não é mais vazio');
  ok(await s.evaluate(() => window.CicluzDismissal === undefined), 'não sobra o atalho antigo de concluir (CicluzDismissal)');
  ok(await s.evaluate(() => window.CicluzPeople.byId('c2').dismissal?.status === 'andamento' && window.CicluzPeople.byId('c1').dismissal === undefined), 'o desligamento vem do servidor');

  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showDismissal(); });
  const tela = s.locator('#dismissal-view');
  await tela.locator('h3', { hasText: 'Desligamentos em aberto' }).waitFor();
  await s.waitForFunction(() => !document.querySelector('#dismissal-view [role=status]').textContent);
  const abertas = await tela.locator('table').last().locator('tbody tr').allInnerTexts();
  ok(abertas.length === 2 && abertas.some((t) => /Davi Teste/.test(t)) && abertas.some((t) => /Eva Teste/.test(t)), 'em aberto: Davi (em andamento) e Eva (concluído com itens abertos): ' + JSON.stringify(abertas));

  // Davi: situação de cada item vem da fonte.
  await tela.locator('tbody tr', { hasText: 'Davi Teste' }).getByRole('button', { name: 'Ver checklist de Davi Teste' }).click();
  const ficha = tela.locator('table').first();
  const linhas = await ficha.locator('tbody tr:not(.dp-grupo)').allInnerTexts();
  const linha = (nome) => linhas.find((t) => t.startsWith(nome)) || '';
  ok(linhas.length === 7, '7 itens no checklist da demissão (com Crachá, chave e EPI)');
  ok(/Agendado/.test(linha('Exame Demissional')), 'exame demissional vem de Exames: ' + linha('Exame Demissional'));
  ok(/Nenhuma peça com o colaborador/.test(linha('Uniformes devolvidos')), 'uniformes vêm dos lançamentos de uniforme');
  ok(/Em andamento/.test(linha('Desligamento concluído')), 'conclusão vem do desligamento');
  ok(/Pendente/.test(linha('Patrimônio devolvido')), 'item manual começa pendente');

  // Patrimônio feito: grava no processo demissao.
  await ficha.getByRole('button', { name: 'Editar Patrimônio devolvido' }).click();
  const pat = s.locator('dialog[open]', { hasText: 'Patrimônio devolvido — Davi Teste' });
  await pat.getByLabel('Situação').selectOption('entregue');
  await pat.getByLabel('Data em que foi feito').fill(br(HOJE));
  await pat.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await tela.getByText('Patrimônio devolvido de Davi Teste salvo.').waitFor();
  ok(pedidos.at(-1).caminho === '/api/dp/colaboradores/c2/checklist/demissao/patrimonio' && pedidos.at(-1).corpo.situacao === 'entregue', 'PUT do patrimônio no processo demissao');

  // Concluir: avisa exame pendente e checklist em aberto; sem a ciência não grava.
  await tela.getByRole('button', { name: 'Concluir desligamento', exact: true }).click();
  const con = s.locator('dialog[open]', { hasText: 'Concluir desligamento — Davi Teste' });
  const aviso = await con.locator('.people-alert').innerText();
  ok(/ainda está pendente/.test(aviso) && /Checklist em aberto: Crachá, chave e EPI devolvidos, Lançamentos conferidos, Dados da rescisão ao contador\./.test(aviso), 'avisa o exame pendente e os itens em aberto: ' + aviso.replace(/\s+/g, ' '));
  const antes = pedidos.length;
  await con.getByRole('button', { name: 'Concluir Desligamento', exact: true }).first().click();
  await con.getByText('Marque que o DP analisou a situação antes de concluir.').waitFor();
  ok(pedidos.length === antes, 'sem a ciência, nada vai ao servidor');
  await con.getByLabel('Ciente das pendências').check();
  await con.getByLabel('Observações').fill('Pedido de demissão');
  await con.getByRole('button', { name: 'Concluir Desligamento', exact: true }).first().click();
  await tela.getByText('Desligamento de Davi Teste concluído: colaborador inativo.').waitFor();
  const fim = pedidos.at(-1);
  ok(fim.caminho === '/api/dp/colaboradores/c2/desligamento/concluir' && fim.corpo.versao === 1 && fim.corpo.dataDesligamento === HOJE
    && fim.corpo.observacoes === 'Pedido de demissão' && fim.corpo.ciente === true, 'POST concluir com versão, data, observação e ciência: ' + JSON.stringify(fim.corpo));
  ok(await s.evaluate(() => window.CicluzPeople.byId('c2').status === 'INATIVO'), 'Davi fica inativo (relido do servidor)');

  // Carla: iniciar e cancelar.
  await s.evaluate(() => { window.showDismissal({ personId: 'c1' }); });
  await s.waitForFunction(() => !document.querySelector('#dismissal-view [role=status]').textContent);
  ok((await ficha.getByRole('button', { name: /^Editar / }).count()) === 0, 'sem desligamento, o checklist não se edita');
  await tela.getByRole('button', { name: 'Iniciar desligamento', exact: true }).click();
  await s.locator('dialog[open]', { hasText: 'Iniciar desligamento?' }).getByRole('button', { name: 'Iniciar Desligamento', exact: true }).first().click();
  await tela.getByText('Desligamento de Carla Teste iniciado.').waitFor();
  ok(pedidos.at(-1).caminho === '/api/dp/colaboradores/c1/desligamento', 'POST iniciar');
  await tela.getByRole('button', { name: 'Cancelar desligamento', exact: true }).click();
  await s.locator('dialog[open]', { hasText: 'Cancelar desligamento?' }).getByRole('button', { name: 'Cancelar desligamento', exact: true }).first().click();
  await tela.getByText('Desligamento de Carla Teste cancelado.').waitFor();
  ok(pedidos.at(-1).caminho === '/api/dp/colaboradores/c1/desligamento/cancelar' && pedidos.at(-1).corpo.versao === 1, 'POST cancelar com versão');
  ok(await s.evaluate(() => window.CicluzPeople.byId('c1').status === 'ATIVO' && window.CicluzPeople.byId('c1').dismissal === undefined), 'cancelado não conta: Carla segue ativa, sem desligamento');

  // A ficha de DES - Cadastro Colaborador só leva ao cartão.
  await s.evaluate(() => window.showCollaborators({ personId: 'c1' }));
  const fichaCol = s.locator('#collaborators-view, .view.show').first();
  ok((await s.getByRole('button', { name: /Concluir Desligamento|Cancelar desligamento|Iniciar desligamento/ }).filter({ visible: true }).count()) === 0, 'a ficha não tem mais os atos do desligamento');
  await fichaCol.getByText('Nenhum treinamento registrado.').waitFor();
  ok(true, 'a seção Capacitação da ficha abre (lida do servidor) sem derrubar a tela');
  await fichaCol.getByRole('button', { name: 'Desligar colaborador', exact: true }).click();
  await s.waitForFunction(() => document.getElementById('dismissal-view').classList.contains('show') && document.querySelector('#dismissal-view select').value === 'c1');
  ok(true, '"Desligar colaborador" abre o cartão Demissão com a pessoa escolhida');

  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px: sem rolagem para o lado (${sobra})`);
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
