// Checklist de admissão (DP bloco 05b) no cartão DES - Admissão / Contratação (React: servidor/telas-site). A API é FINGIDA, com o contrato de
// servidor/api/src/dp/admissao.controller.ts (regras e banco em servidor/tests/integracao/dp-checklist.test.ts). Confere: a situação
// de cada item vem da fonte (etapas do servidor, Documentos, Uniformes), pendência sem responsável aparece, Capacitação feita e
// uniforme "não aplicável" gravam no servidor com a versão, versão antiga avisa, 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/checklist-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

// Dia local, como o site (U.today()); em UTC, depois das 21h de Brasília o teste já estaria no dia seguinte.
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const br = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const agora = () => new Date().toISOString();
const pessoa = (id, nome, situacao, cpf, admissao) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao,
});
const aprovado = { inicio: '2026-11-01', fim: '2026-11-15', dias: 15, cancelado: false, observacoes: '', decisao: 'aprovado', decididoEm: '2026-11-16T10:00:00Z', versao: 2, criadoEm: agora(), atualizadoEm: agora() };
const colaboradores = [
  pessoa('c1', 'Ana Teste', 'candidato', '52998224725', { periodoTeste: aprovado, completoEm: '2026-11-20T10:00:00Z', ativadoEm: null }),
  pessoa('c2', 'Bruno Teste', 'candidato', '11144477735', { periodoTeste: null, completoEm: null, ativadoEm: null }),
];
const dadosExame = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exames = [{ id: 'ex1', colaboradorId: 'c1', tipo: 'admissional', agenda: 'realizado', data: '2026-10-30', hora: '08:00', resultado: 'apto', resultadoEm: agora(), versao: 2, criadoEm: agora(), atualizadoEm: agora(), dados: dadosExame }];
const responsaveis = [{ id: 'u1', nome: 'Dora DP' }, { id: 'u2', nome: 'Edu Gerente' }];
const itens = [];
const pedidos = [];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });
const erro = (status, code, title) => [status, { title, status, code }];

function atender(metodo, url, corpo) {
  const partes = url.pathname.split('/').filter(Boolean); // api, dp, colaboradores|exames|checklist, id, checklist, processo, item
  if (partes[2] === 'colaboradores' && metodo === 'GET') return [200, { ok: true, data: lista() }];
  if (partes[2] === 'exames' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, exames } }];
  if (partes[2] === 'checklist' && metodo === 'GET') return [200, { ok: true, data: { itens, responsaveis } }];
  pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (partes[4] === 'checklist' && metodo === 'PUT') {
    const [, , , id, , processo, item] = partes;
    const antes = itens.find((i) => i.colaboradorId === id && i.processo === processo && i.item === item);
    if ((antes ? antes.versao : null) !== corpo.versao) return erro(409, 'CHECKLIST_VERSAO', 'Versão antiga.');
    const { versao, ...campos } = corpo;
    const novo = { colaboradorId: id, processo, item, ...campos, versao: (versao || 0) + 1, atualizadoEm: agora() };
    if (antes) itens[itens.indexOf(antes)] = novo; else itens.push(novo);
    return [200, { ok: true, data: { itens, responsaveis } }];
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
  await s.waitForFunction(() => window.CicluzPeople && window.showAdmission && window.CicluzPeople.get().people.some((x) => x.name === 'Bruno Teste'));
  await s.waitForFunction(() => window.CicluzPeople.get().exams.length === 1);

  // O cartão que estava vazio agora abre a tela.
  ok(await s.evaluate(() => !/vz\('DES - Admissão \/ Contratação'/.test(document.documentElement.innerHTML)), 'o cartão DES - Admissão / Contratação não é mais vazio');

  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showAdmission(); });
  const tela = s.locator('#admission-view');
  await tela.locator('h3', { hasText: 'Admissões em aberto' }).waitFor();
  await s.waitForFunction(() => !document.querySelector('#admission-view [role=status]').textContent);
  const abertas = await tela.locator('table').last().locator('tbody tr').allInnerTexts();
  ok(abertas.length === 2 && abertas.some((t) => /Ana Teste/.test(t) && /4 de 9/.test(t)), 'lista de admissões em aberto, Ana com 4 de 9 feitos: ' + JSON.stringify(abertas));

  // Ficha da Ana: situação lida de cada fonte.
  await tela.locator('tbody tr', { hasText: 'Ana Teste' }).getByRole('button', { name: 'Ver checklist de Ana Teste' }).click();
  const ficha = tela.locator('table').first();
  const linhas = await ficha.locator('tbody tr:not(.dp-grupo)').allInnerTexts();
  const linha = (nome) => linhas.find((t) => t.startsWith(nome)) || '';
  ok(linhas.length === 9, '9 itens no checklist');
  ok(/APTO/.test(linha('Exame Admissional APTO')) && /Aprovado/i.test(linha('Período de Teste aprovado')) && /Concluído/.test(linha('Cadastro Completo')), 'exame, período e Completo vêm das etapas do servidor');
  ok(/0 de 12 conferidos/.test(linha('Documentos assinados')) && /Pendente/.test(linha('Contrato de Trabalho assinado')), 'documentos e contrato vêm da tela de Documentos');
  ok(/Cargo sem referência de uniforme/.test(linha('Uniforme do cargo entregue')), 'uniforme vem da referência do cargo');
  ok(/Aguardando ativação pelo DP/.test(linha('Colaborador ativado')), 'ativação vem da etapa');
  ok((await ficha.getByText('Sem responsável').count()) === 5, '5 pendências sem responsável marcadas');

  // Capacitação feita: grava situação, data e responsável no servidor.
  await ficha.getByRole('button', { name: 'Editar Capacitação inicial' }).click();
  const jan = s.locator('dialog[open]', { hasText: 'Capacitação inicial — Ana Teste' });
  await jan.getByLabel('Situação').selectOption('entregue');
  await jan.getByLabel('Data em que foi feito').fill(br(HOJE));
  await jan.getByLabel('Responsável pela pendência').selectOption('u1');
  await jan.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await tela.getByText('Capacitação inicial de Ana Teste salvo.').waitFor();
  const cap = pedidos.at(-1);
  ok(cap.metodo === 'PUT' && cap.caminho === '/api/dp/colaboradores/c1/checklist/admissao/capacitacao' && cap.corpo.situacao === 'entregue' && cap.corpo.concluidoEm === HOJE
    && cap.corpo.responsavelId === 'u1' && cap.corpo.versao === null, 'PUT da capacitação: ' + JSON.stringify(cap.corpo));
  ok(new RegExp('Feito em ' + br(HOJE)).test(await ficha.locator('tbody tr', { hasText: 'Capacitação inicial' }).innerText()), 'a linha mostra a capacitação feita');

  // Uniforme não aplicável exige o motivo.
  await ficha.getByRole('button', { name: 'Editar Uniforme do cargo entregue' }).click();
  const uni = s.locator('dialog[open]', { hasText: 'Uniforme do cargo entregue — Ana Teste' });
  await uni.getByLabel('Situação').selectOption('nao_aplicavel');
  await uni.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await uni.getByText('Diga na observação por que não se aplica.').waitFor();
  ok(pedidos.at(-1) === cap, 'sem motivo, nada vai ao servidor');
  await uni.getByLabel('Observação').fill('Prestador sem uniforme');
  await uni.getByLabel('Prazo').fill(br(HOJE));
  await uni.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await tela.getByText('Uniforme do cargo entregue de Ana Teste salvo.').waitFor();
  ok(pedidos.at(-1).corpo.situacao === 'nao_aplicavel' && pedidos.at(-1).corpo.observacao === 'Prestador sem uniforme' && pedidos.at(-1).corpo.prazo === HOJE, 'PUT do uniforme não aplicável com motivo e prazo');
  ok(/Não aplicável/.test(await ficha.locator('tbody tr', { hasText: 'Uniforme do cargo entregue' }).innerText()), 'a linha do uniforme fica não aplicável');

  // Item da etapa: só responsável, prazo e observação (sem campo de situação).
  await ficha.getByRole('button', { name: 'Editar Colaborador ativado' }).click();
  const at = s.locator('dialog[open]', { hasText: 'Colaborador ativado — Ana Teste' });
  ok((await at.getByLabel('Situação').count()) === 0, 'item de etapa não tem situação manual');
  await at.getByLabel('Responsável pela pendência').selectOption('u2');
  await at.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await tela.getByText('Colaborador ativado de Ana Teste salvo.').waitFor();
  ok(pedidos.at(-1).corpo.situacao === null && pedidos.at(-1).corpo.responsavelId === 'u2', 'item de etapa grava só o responsável');
  ok(/Edu Gerente/.test(await ficha.locator('tbody tr', { hasText: 'Colaborador ativado' }).innerText()), 'o responsável aparece na linha');

  // Outro aparelho mudou o item: avisa e não grava.
  itens.find((i) => i.item === 'capacitacao').versao += 1;
  await ficha.getByRole('button', { name: 'Editar Capacitação inicial' }).click();
  await jan.getByLabel('Responsável pela pendência').selectOption('u2');
  await jan.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await jan.getByText('Outro aparelho mudou este item agora. Feche e abra de novo antes de gravar.').waitFor();
  ok(itens.find((i) => i.item === 'capacitacao').responsavelId === 'u1', 'versão antiga não grava e a mensagem aparece');
  await jan.getByRole('button', { name: 'Cancelar' }).click();

  // Larguras: sem rolagem para o lado.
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
