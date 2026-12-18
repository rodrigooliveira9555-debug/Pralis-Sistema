// Devolução no desligamento (0076, P-91) no DES - Demissão / Desligamento (React): crachá, chave e EPI fora do Uniformes. A API é FINGIDA,
// com o contrato de servidor/api/src/dp/admissao.controller.ts (regras e banco em servidor/tests/integracao/dp-devolucoes.test.ts).
// Confere: lançar, registrar devolução (data) e não devolvido (motivo) com a versão, retirar o lançado por engano, o item do checklist e o
// Resumo seguem a lista, 4 larguras e sem erro de JavaScript. Dados fictícios. Uso: node tests/devolucao-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const br = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const agora = () => new Date().toISOString();
const desligamento = { id: 'd1', situacao: 'andamento', iniciadoEm: '2026-12-01T10:00:00.000Z', dataDesligamento: null, observacoes: '', exameId: null, concluidoEm: null, canceladoEm: null, versao: 1 };
const colaboradores = [{
  id: 'c1', nome: 'Gabi Ficticia', situacao: 'ativo', turno: 'Manhã', versao: 3, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.444.777-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento },
}];
const devolucoes = [];
const pedidos = [];
let seq = 0;
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });
const checklist = () => ({ itens: [], responsaveis: [{ id: 'u1', nome: 'Dora DP' }], devolucoes });
const erro = (status, code, title) => [status, { title, status, code }];

function atender(metodo, url, corpo) {
  const partes = url.pathname.split('/').filter(Boolean); // api, dp, colaboradores, id, devolucoes, item, retirar
  if (partes[2] === 'colaboradores' && metodo === 'GET') return [200, { ok: true, data: lista() }];
  if (partes[2] === 'exames' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, exames: [] } }];
  if (partes[2] === 'checklist' && metodo === 'GET') return [200, { ok: true, data: checklist() }];
  pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (partes[4] !== 'devolucoes') return erro(404, 'NOT_FOUND', 'Rota não fingida.');
  if (metodo === 'POST' && !partes[5]) {
    devolucoes.push({ id: 'i' + ++seq, colaboradorId: partes[3], ...corpo, situacao: 'pendente', devolvidoEm: null, observacao: '', versao: 1, atualizadoEm: agora() });
    return [200, { ok: true, data: checklist() }];
  }
  const i = devolucoes.find((x) => x.id === partes[5]);
  if (!i) return erro(404, 'DEVOLUCAO_NAO_ENCONTRADA', 'Item não encontrado.');
  if (i.versao !== corpo.versao) return erro(409, 'DEVOLUCAO_VERSAO', 'Versão antiga.');
  if (partes[6] === 'retirar') {
    if (i.situacao !== 'pendente') return erro(400, 'DEVOLUCAO_REGISTRADA', 'Item com devolução registrada não sai da lista.');
    devolucoes.splice(devolucoes.indexOf(i), 1);
  } else {
    const { versao, ...campos } = corpo;
    Object.assign(i, campos, { versao: versao + 1, atualizadoEm: agora() });
  }
  return [200, { ok: true, data: checklist() }];
}

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; };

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
  await s.waitForFunction(() => window.CicluzPeople && window.showDismissal && window.CicluzPeople.get().people.some((x) => x.name === 'Gabi Ficticia'));

  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showDismissal({ personId: 'c1' }); });
  const tela = s.locator('#dismissal-view');
  const secao = tela.locator('section.compras-secao', { has: s.locator('h3', { hasText: 'Crachá, chave e EPI' }) });
  await secao.waitFor();
  const itemChecklist = () => tela.locator('.dp-checklist .compras-linha', { hasText: 'Crachá, chave e EPI devolvidos' }).first().innerText();
  ok(/Nada lançado/.test(await secao.innerText()), 'sem nada lançado, a seção explica o não aplicável');
  ok(/Lance o que a pessoa tem a devolver/.test(await itemChecklist()), 'o item do checklist pede o lançamento: ' + (await itemChecklist()).replace(/\s+/g, ' '));
  ok(/Patrimônio devolvido/.test(await tela.innerText()) && !/Patrimônio e crachá/.test(await tela.innerText()), 'o crachá saiu do item de patrimônio');

  // Lançar crachá e chave.
  const lancar = async (tipo, item, ident) => {
    await secao.getByRole('button', { name: 'Lançar item a devolver' }).click();
    const dlg = s.locator('dialog[open]', { hasText: 'Lançar item a devolver' });
    await dlg.getByLabel('Tipo').selectOption(tipo);
    await dlg.getByLabel('Item', { exact: true }).fill(item);
    await dlg.getByLabel('Identificação').fill(ident);
    await dlg.getByRole('button', { name: 'Salvar', exact: true }).first().click();
    await tela.getByText(item + ' lançado para Gabi Ficticia.').waitFor();
  };
  await lancar('cracha', 'Crachá de acesso', '0042');
  ok(pedidos.at(-1).metodo === 'POST' && pedidos.at(-1).caminho === '/api/dp/colaboradores/c1/devolucoes' && pedidos.at(-1).corpo.tipo === 'cracha' && pedidos.at(-1).corpo.identificacao === '0042', 'POST do lançamento: ' + JSON.stringify(pedidos.at(-1).corpo));
  await lancar('chave', 'Chave do depósito', '');
  await lancar('epi', 'Luva térmica', 'CA 12345');
  ok((await secao.locator('.dp-devolucao-lista > .compras-linha').count()) === 3 && /3 itens a devolver/.test(await itemChecklist()), 'três itens a devolver, o checklist conta');

  // Retirar o lançado por engano.
  await secao.getByRole('button', { name: 'Registrar a devolução de Luva térmica' }).click();
  await s.locator('dialog[open]', { hasText: 'Devolução — Gabi Ficticia' }).getByRole('button', { name: 'Retirar Luva térmica da lista' }).click();
  await s.locator('dialog[open]', { hasText: 'Retirar item da lista?' }).getByRole('button', { name: 'Retirar item' }).click();
  await tela.getByText('Luva térmica saiu da lista de Gabi Ficticia.').waitFor();
  ok(pedidos.at(-1).caminho === '/api/dp/colaboradores/c1/devolucoes/i3/retirar' && pedidos.at(-1).corpo.versao === 1, 'retirada com a versão');

  // Devolução do crachá: pede a data.
  await secao.getByRole('button', { name: 'Registrar a devolução de Crachá de acesso' }).click();
  let dlg = s.locator('dialog[open]', { hasText: 'Devolução — Gabi Ficticia' });
  await dlg.getByLabel('Situação').selectOption('devolvido');
  await dlg.getByLabel('Data da devolução', { exact: true }).fill(br(HOJE));
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await tela.getByText('Crachá de acesso de Gabi Ficticia: devolvido.').waitFor();
  ok(pedidos.at(-1).metodo === 'PUT' && pedidos.at(-1).corpo.situacao === 'devolvido' && pedidos.at(-1).corpo.devolvidoEm === HOJE && pedidos.at(-1).corpo.versao === 1, 'PUT da devolução com data e versão');

  // Chave não devolvida: sem motivo, a janela recusa.
  await secao.getByRole('button', { name: 'Registrar a devolução de Chave do depósito' }).click();
  dlg = s.locator('dialog[open]', { hasText: 'Devolução — Gabi Ficticia' });
  await dlg.getByLabel('Situação').selectOption('nao_devolvido');
  const antes = pedidos.length;
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await dlg.getByText('Diga na observação por que não foi devolvido.').waitFor();
  ok(pedidos.length === antes, 'não devolvido sem motivo não vai ao servidor');
  await dlg.getByLabel('Observação').fill('Perdeu a chave; DP avisado');
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await tela.getByText('Chave do depósito de Gabi Ficticia: não devolvido.').waitFor();
  ok(/1 devolvido · 1 não devolvido/.test(await itemChecklist()), 'tudo resolvido: o checklist fica feito e conta o que não voltou');
  await secao.getByRole('button', { name: 'Registrar a devolução de Crachá de acesso' }).click();
  dlg = s.locator('dialog[open]', { hasText: 'Devolução — Gabi Ficticia' });
  ok(!(await dlg.getByRole('button', { name: /^Retirar/ }).count()), 'item com devolução registrada não pode sair da lista');
  await dlg.getByRole('button', { name: 'Cancelar' }).click();

  // Larguras.
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `Demissão ${largura}px: sem rolagem para o lado (${sobra})`);
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
