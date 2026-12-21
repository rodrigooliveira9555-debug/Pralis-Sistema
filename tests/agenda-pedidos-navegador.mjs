// MER - Agenda de Pedidos (tela nova em React, migração entrega 14, 21/12/2026) no navegador, com a API de verdade (Playwright + Chromium +
// Postgres limpo, dados fictícios): o cartão abre a tela nova; agendar (grupo na árvore, produtos marcados, repetição, responsável);
// mudar e excluir só uma data; gerar o pedido agora (a ocorrência e a tarefa na Agenda do responsável); o site antigo (MER - Pedido de
// Compra) vê o pedido gerado e roda o agendador do servidor ao abrir; editar e excluir todas as futuras; o caminho antigo saiu; larguras
// 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/agenda-pedidos-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const dia = (n) => new Date(Date.parse(HOJE + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const curta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4);
const REFRI = 'REFRIGERANTE COLA TESTE 2 LT';
const AGUA = 'AGUA MINERAL TESTE 500 ML';
const TITULO = 'BEBIDAS › REFRIGERANTES';
const GRUPOS = {
  mercadorias: [
    { id: 'g3', name: 'BEBIDAS', active: true, icon: 0, children: [{ id: 'g3s0', name: 'REFRIGERANTES', active: true, children: [] }] },
    { id: 'g1', name: 'PADARIA', active: true, icon: 0, children: [] },
  ],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [],
};
const LISTAS = ['agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'conferenciaAgendas', 'conferencias', 'catalogo', 'precosBase', 'historico', 'movimentos'];
const COMPRAS = {
  versao: 1,
  ...Object.fromEntries(LISTAS.map((c) => [c, []])),
  empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }],
  unidades: [{ id: 'un-un', sigla: 'UN', nome: 'Unidade', ativa: true }],
  fornecedores: [],
  // Os ids não são os dos produtos de exemplo do site antigo (p-agua, p-coca2l…), que não vão para o servidor.
  produtos: [
    { id: 'p-refri-teste', descricao: REFRI, status: 'ativo', liberadoCompra: true, unidade: 'UN', grupoId: 'g3', subgrupoId: 'g3s0', setorEstoque: 'BEBIDAS', localVenda1: 'Geladeira', estoqueMin: 20, estoqueMax: 40, saldo: 18 },
    { id: 'p-agua-teste', descricao: AGUA, status: 'ativo', liberadoCompra: true, unidade: 'UN', grupoId: 'g3', subgrupoId: 'g3s0', setorEstoque: 'BEBIDAS', localVenda1: 'Geladeira', saldo: 5 },
    { id: 'p-bloq-teste', descricao: 'SUCO BLOQUEADO TESTE', status: 'ativo', liberadoCompra: false, unidade: 'UN', grupoId: 'g3', subgrupoId: 'g3s0', saldo: 3 },
    { id: 'p-pao-teste', descricao: 'PAO FRANCES TESTE', status: 'ativo', liberadoCompra: true, unidade: 'UN', grupoId: 'g1', localVenda1: 'Balcão', saldo: 30 },
  ],
  pedidos: [],
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS, 'cicluz-financial-hierarchy-v1': GRUPOS });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/novo/', { waitUntil: 'load' });
const chamar = (metodo, caminho, corpo) => p.evaluate(async ([m, c, b]) => {
  const r = await fetch('/api' + c, { method: m, credentials: 'same-origin', headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(m + ' ' + c + ': ' + j.title + ' ' + JSON.stringify(j.details || ''));
  return j.data;
}, [metodo, caminho, corpo]);
const ADMIN = (await chamar('GET', '/agenda/pessoas')).pessoas.find((x) => x.nome === 'Administrador de Teste').id;
// A Agenda da empresa vai para o servidor (a transferência): só então a tarefa do pedido agendado entra nela.
await chamar('POST', '/agenda/transferencia', { documentoVersao: null, gestorSemCriador: ADMIN });
const docCompras = async () => JSON.parse((await chamar('GET', '/documentos?chaves=cicluz-compras-v1')).documentos[0].valor);
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const mensagem = (t) => p.getByText(t, { exact: true }).waitFor({ timeout: 20000 });
const escolherGrupo = async (nome) => {
  await p.getByRole('button', { name: 'Grupo', exact: true }).click();
  const janela = p.locator('dialog.janela[open]');
  await janela.getByRole('searchbox', { name: 'Buscar' }).fill(nome.split(' › ').at(-1));
  await janela.locator('label.arvore-item', { hasText: nome }).first().click();
};
const dataDaAgenda = (iso, hora) => p.getByRole('button', { name: `A data ${curta(iso)} ${hora} de ${TITULO}` });

/* ---------- 1) O cartão abre a tela nova ---------- */
const GRUPO = '#/saidas-mercadorias/lancamentos';
await p.goto(api.url + '/index.html' + GRUPO + '/compras-agendamento', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/agenda-pedidos\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão da Agenda de Pedidos abre a tela nova e o Voltar aponta para os cartões de Lançamentos');
await p.getByText('Nenhum agendamento.', { exact: false }).waitFor({ timeout: 30000 });

/* ---------- 2) Agendar ---------- */
await botao('Novo agendamento').click();
await botao('Salvar').click();
await mensagem('Escolha o grupo.');
ok(await p.getByText('Escolha o grupo para ver os produtos.').count() === 1, 'Sem grupo, a lista de produtos pede o grupo');
await escolherGrupo(TITULO);
const tabela = p.getByRole('table', { name: 'Produtos do agendamento' });
await tabela.waitFor({ timeout: 15000 });
const nomes = (await tabela.locator('tbody tr strong').allTextContents()).join('|');
ok(nomes === AGUA + '|' + REFRI, 'Só os produtos do grupo liberados para compra (o bloqueado e o pão ficam fora): ' + nomes);
await botao('Salvar').click();
await mensagem('Marque ao menos um produto na lista.');
await p.getByLabel('Buscar produto pelo nome ou pelo código').fill('refri');
ok(await tabela.locator('tbody tr').count() === 1, 'A busca filtra a lista');
await botao('Marcar os listados').click();
await p.getByLabel('Buscar produto pelo nome ou pelo código').fill('');
await p.getByRole('checkbox', { name: 'Marcar ' + AGUA }).check();
ok((await p.getByText('2 produto(s) marcado(s) na lista abaixo').count()) === 1, 'O contador mostra os 2 marcados');
await p.getByRole('switch', { name: 'Só os marcados' }).click();
ok(await tabela.locator('tbody tr').count() === 2, '"Só os marcados" mostra os 2');
ok(await p.getByLabel('Primeiro pedido em *').inputValue() === dia(1) && await p.getByLabel('Hora *').inputValue() === '08:00', 'O primeiro pedido começa amanhã às 08:00');
await p.getByLabel('Repetir').selectOption({ label: 'Todo dia' });
await botao('Salvar').click();
await mensagem('Escolha o responsável por executar.');
await p.getByLabel('Responsável por executar *').selectOption(ADMIN);
await p.getByRole('radio', { name: /^2 dias/ }).check();
await p.getByLabel('Recebemos das').fill('07:00');
await botao('Salvar').click();
await mensagem('Preencha os dois horários de recebimento ou nenhum.');
await p.getByLabel('Até', { exact: true }).fill('11:00');
await botao('Salvar').click();
await mensagem('Agendamento salvo.');
const lista = p.getByRole('list', { name: 'Agendamentos de pedido' });
const linha = await texto(lista);
ok(linha.includes(TITULO) && linha.includes('Todo dia às 08:00 · Administrador de Teste · 2 produto(s)') && linha.includes(curta(dia(1)) + ' 08:00'), 'O agendamento mostra o grupo, a repetição, o responsável, os produtos e as próximas datas DD/MM/AA: ' + linha);
let doc = await docCompras();
const ag = doc.agendas[0];
ok(doc.agendas.length === 1 && ag.grupoId === 'g3' && ag.subgrupoId === 'g3s0' && ag.produtoIds.join() === 'p-refri-teste,p-agua-teste' && ag.responsavelId === ADMIN && ag.prazoHoras === 48 && ag.recebimentoInicio === '07:00' && ag.recebimentoFim === '11:00' && ag.regra.tipo === 'diaria' && ag.status === 'ativa', 'O servidor gravou o agendamento no documento do Compras, no formato de sempre (ids do grupo e dos produtos)');

/* ---------- 3) Mudar e excluir só uma data; gerar o pedido agora ---------- */
await dataDaAgenda(dia(1), '08:00').click();
await p.getByLabel('Nova hora').fill('09:30');
await botao('Salvar só esta').click();
await mensagem('Data alterada.');
ok((await texto(lista)).includes(curta(dia(1)) + ' 09:30 (movida)'), 'A data mudada aparece com a hora nova, marcada como movida');
await dataDaAgenda(dia(2), '08:00').click();
await botao('Excluir só esta data').click();
await mensagem('Data excluída.');
ok(!(await texto(lista)).includes(curta(dia(2)) + ' 08:00') && (await texto(lista)).includes(curta(dia(3)) + ' 08:00'), 'A data excluída sai; as demais continuam');
await dataDaAgenda(dia(1), '09:30').click();
await botao('Gerar o pedido agora (simulação)').click();
await mensagem('Pedido gerado: veja em MER - Pedido de Compra.');
doc = await docCompras();
ok(doc.ocorrencias.length === 1 && doc.ocorrencias[0].data === dia(1) && doc.ocorrencias[0].hora === '09:30' && doc.ocorrencias[0].situacao === 'aguardando_conferencia' && doc.solicitacoes.length === 1 && doc.solicitacoes[0].status === 'rascunho', 'O pedido gerado entra no documento: a ocorrência esperando envio e a solicitação sem quantidade');
const tarefa = (await chamar('GET', '/agenda')).compromissos.find((c) => c.vinculoRef === 'compras:oc:' + doc.ocorrencias[0].id);
ok(tarefa && tarefa.titulo === 'Fazer o pedido de compra: BEBIDAS' && tarefa.vinculoTela === '#/saidas-mercadorias/lancamentos/compras-solicitacao', 'A tarefa vai para a Agenda do responsável (com o nome do grupo, como antes) e leva ao MER - Pedido de Compra');
ok(!(await texto(lista)).includes(curta(dia(1)) + ' 09:30'), 'A data que virou pedido sai das próximas');

/* ---------- 4) O site antigo: o Pedido de Compra vê o pedido e roda o agendador do servidor ---------- */
const PEDIDO = '/index.html' + GRUPO + '/compras-solicitacao';
await p.goto(api.url + PEDIDO, { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.ocorrencias, null, { timeout: 60000 });
const fazer = p.locator('#compras-solicitacao button', { hasText: 'Fazer o pedido' });
if (await p.evaluate(() => CicluzComprasDados.dados.ocorrencias.length) === 0) {
  // Este aparelho tinha o documento de antes. O site confere as versões a cada minuto e quando a aba volta a ficar visível: simula a volta.
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.getByRole('button', { name: 'Atualizar', exact: true }).click({ timeout: 30000 });
  await p.waitForURL(/\/index\.html/, { timeout: 60000 });
  await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.ocorrencias, null, { timeout: 60000 });
}
await p.evaluate(() => CicluzCompras.abrir('solicitacao'));
await fazer.first().waitFor({ timeout: 30000 });
ok(await fazer.count() === 1, 'MER - Pedido de Compra (site antigo) mostra o pedido gerado pelo servidor em "Para enviar"');
// Uma agenda que já venceu (hoje às 00:00): ao abrir o Pedido de Compra, o servidor cria o pedido e a página traz o documento novo.
await chamar('POST', '/compras/agendas-pedidos', { grupoId: 'g1', subgrupoId: '', produtoIds: ['p-pao-teste'], inicio: HOJE, hora: '00:00', regra: { tipo: 'nunca' }, termino: { tipo: 'nunca' }, responsavelId: ADMIN, prazoHoras: 24, recebimentoInicio: '', recebimentoFim: '', margemPct: 10 });
await p.goto(api.url + PEDIDO, { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.ocorrencias, null, { timeout: 60000 });
ok(await p.evaluate(() => CicluzComprasDados.dados.ocorrencias.length) === 1, 'Antes de abrir o Pedido de Compra, este aparelho só tem o pedido de antes');
// Abrir a tela pergunta ao servidor; nasceu um pedido, então a página passa pela entrada e volta (a navegação derruba a avaliação).
await Promise.all([p.waitForURL(/entrar\.html/, { timeout: 30000 }), p.evaluate(() => CicluzCompras.abrir('solicitacao')).catch(() => null)]);
await p.waitForURL((u) => u.pathname === '/index.html', { timeout: 60000 });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.ocorrencias && CicluzComprasDados.dados.ocorrencias.length === 2, null, { timeout: 60000 });
await p.evaluate(() => CicluzCompras.abrir('solicitacao'));
await p.waitForFunction(() => document.querySelectorAll('#compras-solicitacao button').length && [...document.querySelectorAll('#compras-solicitacao button')].filter((b) => b.textContent.includes('Fazer o pedido')).length === 2, null, { timeout: 30000 });
ok(new URL(p.url()).pathname === '/index.html' && (await docCompras()).ocorrencias.length === 2, 'Ao abrir o Pedido de Compra, o agendador do servidor cria o pedido vencido e a página volta com ele (2 para enviar)');
await fazer.first().click();
const janelaPedido = p.locator('dialog.compras-dialog[open]');
await janelaPedido.waitFor({ timeout: 15000 });
ok(await janelaPedido.getByLabel('Quantidade de ' + REFRI).count() + await janelaPedido.getByLabel('Quantidade de PAO FRANCES TESTE').count() === 1, 'Fazer o pedido abre com os produtos do agendamento');
await janelaPedido.evaluate((d) => d.close());
ok(await p.evaluate(() => {
  const S = window.CicluzComprasServico;
  return !S.salvarAgenda && !S.processarAgendas && !S.moverData && !S.cancelarData && !S.encerrarAgenda && typeof S.proximasDatas === 'function' && !window.CicluzComprasPedido && !window.CicluzAgendaRotina.tarefaDoPedidoDeCompra && !document.getElementById('compras-agendamento');
}), 'A tela antiga, o agendador do aparelho e o caminho antigo de gravar saíram (um caminho só)');

/* ---------- 5) Editar e excluir todas as futuras ---------- */
await p.goto(api.url + '/novo/agenda-pedidos', { waitUntil: 'load' });
await p.getByRole('list', { name: 'Agendamentos de pedido' }).waitFor({ timeout: 30000 });
await p.getByRole('button', { name: 'Editar o agendamento ' + TITULO }).click();
ok(await p.getByLabel('Mudanças valem a partir de').count() === 1, 'Editar mostra "Mudanças valem a partir de"');
await p.getByRole('checkbox', { name: 'Marcar ' + AGUA }).uncheck();
await botao('Salvar').click();
await mensagem('Agendamento salvo.');
doc = await docCompras();
ok(doc.agendas.find((a) => a.id === ag.id).produtoIds.join() === 'p-refri-teste', 'A edição grava os produtos novos');
await p.getByRole('button', { name: 'Excluir todas as futuras de ' + TITULO }).click();
await botao('Excluir').click();
await mensagem('Agendamento encerrado.');
ok((await docCompras()).agendas.find((a) => a.id === ag.id).status === 'encerrada' && !(await texto(p.getByRole('list', { name: 'Agendamentos de pedido' }))).includes(TITULO), 'Excluir todas as futuras encerra a série; os pedidos já gerados continuam');

/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
// Um agendamento para a lista e a data (o de antes foi encerrado).
await chamar('POST', '/compras/agendas-pedidos', { grupoId: 'g3', subgrupoId: 'g3s0', produtoIds: ['p-refri-teste'], inicio: dia(1), hora: '08:00', regra: { tipo: 'diaria' }, termino: { tipo: 'nunca' }, responsavelId: ADMIN, prazoHoras: 24, recebimentoInicio: '', recebimentoFim: '', margemPct: 10 });
const medir = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
// Campos de digitar e escolher (16 px evita o zoom do iPhone); caixinhas de marcar e opções não entram.
const fonte = () => p.evaluate(() => Math.min(...[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), select, textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/agenda-pedidos', { waitUntil: 'load' });
    await p.getByRole('list', { name: 'Agendamentos de pedido' }).waitFor({ timeout: 30000 });
    const naLista = await medir();
    await dataDaAgenda(dia(1), '08:00').click();
    await p.getByLabel('Nova data').waitFor();
    const naData = await medir();
    const fonteData = await fonte();
    await botao('Cancelar').click();
    await botao('Novo agendamento').click();
    await escolherGrupo(TITULO);
    await p.getByRole('table', { name: 'Produtos do agendamento' }).waitFor({ timeout: 15000 });
    const noForm = await medir();
    const f = Math.min(fonteData, await fonte());
    ok([naLista, naData, noForm].every((x) => x <= 0) && f >= 16, `Sem rolagem lateral e campos com 16 px: agenda de pedidos ${largura}px ${tema} (${naLista}/${naData}/${noForm}, fonte ${f})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Agenda de Pedidos passaram.`);
