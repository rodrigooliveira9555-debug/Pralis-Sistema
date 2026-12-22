// MER - Pedidos a Receber (tela nova em React, migração entrega 16, 21/12/2026) no navegador, com a API de verdade (Playwright + Chromium +
// Postgres limpo, dados fictícios): o cartão abre a tela nova; as abas e o filtro; o detalhe (etapas, itens, histórico); conferir o
// recebimento (as recusas, receber em outra unidade, a devolução com motivo, parcial e "Recebi tudo"), o saldo e o extrato; cancelar;
// larguras 320/390/1024 claro e escuro, campos de 16 px.
// Rodar: npm run test:telas-api  (ou node tests/pedidos-receber-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const REFRI = 'REFRIGERANTE COLA TESTE 2 LT';
const AGUA = 'AGUA MINERAL TESTE 500 ML';
const FORN = 'DISTRIBUIDORA UM TESTE';
const ONTEM = new Date(Date.now() - 86400000).toISOString();
const item = (id, produtoId, pedida, custo, x = {}) => ({ id, produtoId, solicitada: pedida, pedida, recebida: 0, devolvida: 0, pendente: pedida, custo, modo: 'manual', ...x });
const pedido = (id, numero, itens) => ({ id, numero, tipo: 'rodada', origem: 'agendamento', rodadaId: 'rod-teste', fornecedorId: 'f-um-teste', status: 'confirmado', itens, eventos: [{ em: ONTEM, status: 'confirmado', quem: 'Cotação', obs: '' }], criadoEm: ONTEM });
const LISTAS = ['agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'conferenciaAgendas', 'conferencias', 'catalogo', 'precosBase', 'historico', 'movimentos'];
const COMPRAS = {
  versao: 1,
  ...Object.fromEntries(LISTAS.map((c) => [c, []])),
  empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }],
  unidades: [{ id: 'un-un', sigla: 'UN', nome: 'Unidade', ativa: true }, { id: 'un-fd', sigla: 'FD', nome: 'Fardo', ativa: true }],
  fornecedores: [{ id: 'f-um-teste', nome: FORN, situacao: 'ativo', whatsapp: '(11) 90000-0001' }],
  // Os ids não são os dos produtos de exemplo do site antigo (p-agua, p-coca2l…), que não vão para o servidor. O refrigerante é comprado em
  // fardo com 6 (a embalagem do Como se compra), estoque em UN.
  produtos: [
    { id: 'p-refri-teste', descricao: REFRI, status: 'ativo', liberadoCompra: true, unidade: 'UN', embalagem: 'FD', qtdEmbalagem: 6, medidaCompra: 'UN', grupoId: 'g3', estoqueMin: 20, estoqueMax: 60, saldo: 18 },
    { id: 'p-agua-teste', descricao: AGUA, status: 'ativo', liberadoCompra: true, unidade: 'UN', grupoId: 'g3', saldo: 5 },
  ],
  pedidos: [
    pedido('ped-teste-41', 41, [item('pi-1', 'p-refri-teste', 18, 7.5, { compraEm: 'FD' }), item('pi-2', 'p-agua-teste', 10, 2)]),
    pedido('ped-teste-42', 42, [item('pi-3', 'p-agua-teste', 6, 2)]),
    pedido('ped-teste-43', 43, [item('pi-4', 'p-refri-teste', 12, 7.5, { compraEm: 'FD' })]),
  ],
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS });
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
const docCompras = async () => JSON.parse((await chamar('GET', '/documentos?chaves=cicluz-compras-v1')).documentos[0].valor);
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const mensagem = (t) => p.getByText(t, { exact: false }).first().waitFor({ timeout: 20000 });
const lista = p.getByRole('list', { name: 'Pedidos a receber' });
const abrirPedido = async (n) => { await lista.getByRole('button', { name: `Abrir o pedido nº ${n} de ${FORN}` }).click(); await p.getByRole('table', { name: 'Itens do pedido' }).waitFor({ timeout: 15000 }); };

/* ---------- 1) O cartão abre a tela nova ---------- */
const GRUPO = '#/saidas-mercadorias/lancamentos';
await p.goto(api.url + '/index.html' + GRUPO + '/compras-pedidos', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/pedidos-receber\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão dos Pedidos a Receber abre a tela nova e o Voltar aponta para os cartões de Lançamentos');
await lista.waitFor({ timeout: 30000 });
ok(await p.getByRole('radio', { name: 'A caminho (3)' }).isChecked() && await lista.getByRole('listitem').count() === 3, 'A caminho (3): os três pedidos comprados');
ok((await texto(lista)).includes(`${FORN} · nº 41`) && (await texto(lista)).includes('2 item(ns) · Agendamento · comprado em') && (await texto(lista)).includes('Comprado'), 'A linha: fornecedor, número, itens, origem, quando foi comprado e a situação');

/* ---------- 2) O detalhe ---------- */
await abrirPedido(41);
const itens = p.getByRole('table', { name: 'Itens do pedido' });
ok((await texto(itens)).includes('R$ 7,50') && (await texto(itens)).includes(REFRI), 'O detalhe mostra os itens com o custo');
ok((await texto(p.getByRole('list', { name: 'Situação do pedido' }).locator('[aria-current=step]'))).includes('Comprado'), 'As etapas: Comprado é a atual');
ok((await texto(p.getByRole('list', { name: 'Histórico do pedido' }))).includes('Comprado · Cotação'), 'O histórico do pedido');

/* ---------- 3) Conferir o recebimento ---------- */
await botao('Conferir recebimento').click();
const conferir = p.getByRole('table', { name: 'Itens para conferir' });
await conferir.waitFor({ timeout: 15000 });
ok((await texto(conferir)).includes('Pedido 3 FD (18 UN) · já recebido 0'), 'Cada item com o que foi pedido, na referência de compra');
await botao('Confirmar recebimento').click();
await mensagem('Informe ao menos uma quantidade recebida ou devolvida.');
ok(true, 'Sem nada digitado: recusa');
await p.getByLabel('Devolvido de ' + AGUA).fill('1');
await botao('Confirmar recebimento').click();
await mensagem('Informe o motivo da devolução.');
ok(true, 'Devolução sem motivo: recusa');
await p.getByLabel('Motivo da devolução de ' + AGUA).fill('Avariado');
await p.getByLabel('Recebido de ' + AGUA).fill('9');
await p.getByLabel('Unidade do recebimento de ' + REFRI).selectOption('FD');
await p.getByLabel('Recebido de ' + REFRI).fill('2');
ok(await p.getByText('= 12 UN no estoque').count() === 1 && (await texto(p.locator('main'))).includes('+21 no estoque'), 'Receber em fardo mostra quanto entra no estoque (2 FD = 12 UN) e o total que entra');
await botao('Confirmar recebimento').click();
await mensagem('Recebimento parcial registrado.');
let doc = await docCompras();
const saldo = (id) => doc.produtos.find((x) => x.id === id).saldo;
const p41 = doc.pedidos.find((x) => x.id === 'ped-teste-41');
ok(saldo('p-refri-teste') === 30 && saldo('p-agua-teste') === 14, 'O que entrou vai para o saldo (refrigerante 18 + 12, água 5 + 9)');
ok(p41.status === 'recebido_parcial' && p41.itens[0].pendente === 6 && p41.itens[1].pendente === 0 && p41.itens[1].devolucoes[0].motivo === 'Avariado', 'Parcial: falta 6 do refrigerante; a devolução fecha o item da água, com o motivo');
const movs = doc.movimentos.filter((m) => m.pedidoId === 'ped-teste-41');
ok(movs.length === 2 && movs.every((m) => m.tipo === 'recebimento_compra' && m.conferente === 'Administrador de Teste') && movs.find((m) => m.produtoId === 'p-refri-teste').unidadeRecebida === 'FD' && movs.find((m) => m.produtoId === 'p-refri-teste').quantidadeRecebida === 2, 'Um movimento por item no extrato, com quem conferiu e como chegou (2 FD)');
const extrato = await chamar('GET', '/compras/estoque/extrato?produtoId=p-refri-teste');
ok((extrato.movimentos ?? extrato).some((m) => m.origem === 'pedido nº 41' && m.entrada === 12), 'O extrato do MER - Grupo Mercadorias mostra a entrada do pedido nº 41');

await abrirPedido(41);
ok((await texto(p.getByRole('list', { name: 'Situação do pedido' }).locator('[aria-current=step]'))).includes('Recebido parcialmente') && (await texto(p.getByRole('table', { name: 'Itens do pedido' }))).includes('Devolvido'), 'Depois do parcial: a etapa atual e a coluna Devolvido');
await botao('Conferir recebimento').click();
await conferir.waitFor({ timeout: 15000 });
ok(await conferir.getByRole('row').count() === 2, 'Só o que ainda falta volta para conferir');
await botao('Recebi tudo').click();
ok(await p.getByLabel('Recebido de ' + REFRI).inputValue() === '6', '"Recebi tudo" preenche o que falta, na unidade do estoque');
await p.getByLabel('Observação da conferência').fill('Chegou o resto');
await botao('Confirmar recebimento').click();
await mensagem('Pedido recebido. Estoque atualizado.');
doc = await docCompras();
ok(doc.pedidos.find((x) => x.id === 'ped-teste-41').status === 'recebido' && saldo('p-refri-teste') === 36 && doc.pedidos.find((x) => x.id === 'ped-teste-41').eventos.at(-1).obs === 'Chegou o resto', 'Recebido: o estoque sobe o resto e a observação vai para o histórico');

/* ---------- 4) Cancelar ---------- */
await abrirPedido(42);
await botao('Cancelar pedido').click();
ok((await texto(p.locator('main'))).includes('O que já foi recebido continua no estoque.'), 'Cancelar pede o segundo toque e explica');
await p.getByRole('button', { name: 'Cancelar pedido', exact: true }).last().click();
await mensagem('Pedido cancelado.');
ok((await docCompras()).pedidos.find((x) => x.id === 'ped-teste-42').status === 'cancelado', 'O pedido cancelado sai de "A caminho"');
ok(await p.getByRole('radio', { name: 'A caminho (1)' }).count() === 1 && await p.getByRole('radio', { name: 'Recebidos (1)' }).count() === 1 && await p.getByRole('radio', { name: 'Cancelados (1)' }).count() === 1, 'As abas contam cada situação');
await p.getByRole('radio', { name: 'Cancelados (1)' }).click();
ok((await texto(lista)).includes('nº 42') && (await texto(lista)).includes('Cancelado'), 'Cancelados mostra o pedido cancelado');

/* ---------- 5) Larguras e temas: sem rolagem para o lado ---------- */
const medir = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
// Campos de digitar e escolher (16 px evita o zoom do iPhone); caixinhas de marcar e opções não entram.
const fonte = () => p.evaluate(() => Math.min(...[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), select, textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/pedidos-receber', { waitUntil: 'load' });
    await lista.waitFor({ timeout: 30000 });
    const naLista = await medir();
    const f1 = await fonte();
    await abrirPedido(43);
    const noDetalhe = await medir();
    await botao('Conferir recebimento').click();
    await conferir.waitFor({ timeout: 15000 });
    const naConferencia = await medir();
    const f = Math.min(f1, await fonte());
    ok([naLista, noDetalhe, naConferencia].every((x) => x <= 0) && f >= 16, `Sem rolagem lateral e campos com 16 px: pedidos a receber ${largura}px ${tema} (${naLista}/${noDetalhe}/${naConferencia}, fonte ${f})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Pedidos a Receber passaram.`);
