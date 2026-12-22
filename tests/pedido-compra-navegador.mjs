// MER - Pedido de Compra (tela nova em React, migração entrega 15, parte 1, 21/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; abrir a tela roda o agendador do servidor (o pedido vencido
// aparece em "Para enviar"); fazer o pedido (quantidade, "Comprar em" com a conversão, "Vai para", o fornecedor escolhido na hora e as
// recusas: sem quantidade, passa do máximo, sem fornecedor); enviar abre a cotação com um convite por fornecedor e conclui a tarefa da
// Agenda; a página do fornecedor mostra o que pedimos; larguras 320/390/1024 claro e escuro, campos de 16 px.
// Rodar: npm run test:telas-api  (ou node tests/pedido-compra-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const curta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4);
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const REFRI = 'REFRIGERANTE COLA TESTE 2 LT';
const AGUA = 'AGUA MINERAL TESTE 500 ML';
const TITULO = 'BEBIDAS › REFRIGERANTES';
const GRUPOS = {
  mercadorias: [{ id: 'g3', name: 'BEBIDAS', active: true, icon: 0, children: [{ id: 'g3s0', name: 'REFRIGERANTES', active: true, children: [] }] }],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [],
};
const LISTAS = ['agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'conferenciaAgendas', 'conferencias', 'historico', 'movimentos'];
const COMPRAS = {
  versao: 1,
  ...Object.fromEntries(LISTAS.map((c) => [c, []])),
  empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }],
  unidades: [{ id: 'un-un', sigla: 'UN', nome: 'Unidade', ativa: true }, { id: 'un-fd', sigla: 'FD', nome: 'Fardo', ativa: true }],
  // Fornecedores fictícios (os WhatsApp são de faixa de teste).
  fornecedores: [
    { id: 'f-um-teste', nome: 'DISTRIBUIDORA UM TESTE', situacao: 'ativo', whatsapp: '(11) 90000-0001' },
    { id: 'f-dois-teste', nome: 'DISTRIBUIDORA DOIS TESTE', situacao: 'ativo', whatsapp: '(11) 90000-0002' },
    { id: 'f-inativo-teste', nome: 'FORNECEDOR INATIVO TESTE', situacao: 'inativo', whatsapp: '(11) 90000-0003' },
  ],
  catalogo: [
    { id: 'v-1', fornecedorId: 'f-um-teste', produtoId: 'p-refri-teste', origem: 'compras', status: 'aprovado', precoOfertado: null },
    { id: 'v-2', fornecedorId: 'f-inativo-teste', produtoId: 'p-agua-teste', origem: 'compras', status: 'aprovado', precoOfertado: null },
  ],
  precosBase: [{ id: 'pb-1', produtoId: 'p-refri-teste', valor: 7.5, origem: 'manual', desde: '2026-12-01', ate: null }],
  // Os ids não são os dos produtos de exemplo do site antigo (p-agua, p-coca2l…), que não vão para o servidor. O refrigerante é "de antes":
  // compra em fardo com 6 (a embalagem do Como se compra), estoque em UN.
  produtos: [
    { id: 'p-refri-teste', descricao: REFRI, status: 'ativo', liberadoCompra: true, unidade: 'UN', embalagem: 'FD', qtdEmbalagem: 6, medidaCompra: 'UN', grupoId: 'g3', subgrupoId: 'g3s0', estoqueMin: 20, estoqueMax: 40, saldo: 18 },
    { id: 'p-agua-teste', descricao: AGUA, status: 'ativo', liberadoCompra: true, unidade: 'UN', grupoId: 'g3', subgrupoId: 'g3s0', saldo: 5 },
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
const mensagem = (t) => p.getByText(t, { exact: false }).first().waitFor({ timeout: 20000 });
// Um agendamento que já venceu (hoje às 00:00): o pedido nasce quando alguém abre o Pedido de Compra.
const agendar = () => chamar('POST', '/compras/agendas-pedidos', { grupoId: 'g3', subgrupoId: 'g3s0', produtoIds: ['p-refri-teste', 'p-agua-teste'], inicio: HOJE, hora: '00:00', regra: { tipo: 'nunca' }, termino: { tipo: 'nunca' }, responsavelId: ADMIN, prazoHoras: 24, recebimentoInicio: '07:00', recebimentoFim: '11:00', margemPct: 10 });
await agendar();
ok((await docCompras()).ocorrencias.length === 0, 'Antes de abrir o Pedido de Compra, o pedido vencido ainda não existe');

/* ---------- 1) O cartão abre a tela nova, e abrir roda o agendador ---------- */
const GRUPO = '#/saidas-mercadorias/lancamentos';
await p.goto(api.url + '/index.html' + GRUPO + '/compras-solicitacao', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/pedido-compra\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão do Pedido de Compra abre a tela nova e o Voltar aponta para os cartões de Lançamentos');
const paraEnviar = p.getByRole('list', { name: 'Pedidos para enviar' });
await paraEnviar.waitFor({ timeout: 30000 });
const fazer = paraEnviar.getByRole('button', { name: `Fazer o pedido de ${TITULO} de ${curta(HOJE)} 00:00` });
ok(await fazer.count() === 1, 'Abrir a tela cria o pedido vencido e ele aparece em "Para enviar"');
ok((await texto(paraEnviar)).includes(`Pedido de ${curta(HOJE)} 00:00 · 2 produto(s) · Administrador de Teste`), 'A linha mostra a data, os produtos e o responsável');
let doc = await docCompras();
const oc = doc.ocorrencias[0];
const tarefa = () => chamar('GET', '/agenda').then((a) => a.compromissos.find((c) => c.vinculoRef === 'compras:oc:' + oc.id));
ok(doc.ocorrencias.length === 1 && oc.situacao === 'aguardando_conferencia' && (await tarefa()) && !(await tarefa()).concluida, 'O pedido esperando envio e a tarefa aberta na Agenda do responsável');

/* ---------- 2) Fazer o pedido ---------- */
await fazer.click();
const tabela = p.getByRole('table', { name: 'Produtos do pedido' });
await tabela.waitFor({ timeout: 15000 });
const meta = await texto(p.locator('.pedido-meta'));
ok(meta.includes('Resposta em 24 h') && meta.includes('Variação aceita 10%') && meta.includes('Recebemos das 07:00 às 11:00'), 'O pedido mostra o prazo, a variação e o horário de recebimento');
ok((await texto(tabela)).includes('Estoque 18 · máx. 40 UN') && (await texto(tabela)).includes('DISTRIBUIDORA UM TESTE'), 'Cada produto com o estoque, o máximo e para quem vai');
ok((await texto(tabela)).includes('Indisponível: FORNECEDOR INATIVO TESTE (Fornecedor inativo)'), 'Sem fornecedor convidável: a escolha e o motivo dos indisponíveis');
ok(await p.getByLabel('Fornecedor de ' + AGUA).locator('option[value="f-inativo-teste"]').isDisabled(), 'O fornecedor que não pode receber cotação fica desabilitado na escolha');
await botao('Enviar aos fornecedores').click();
await mensagem('Ponha a quantidade de ao menos um produto.');
ok(true, 'Sem quantidade: recusa');
const comprarEm = p.getByLabel('Comprar em: ' + REFRI);
ok(await comprarEm.inputValue() === 'UN', 'Comprar em: o produto de antes vem na unidade de estoque');
await comprarEm.selectOption('FD');
await p.getByLabel('Quantidade de ' + REFRI).fill('5');
ok(await p.getByText('= 30 UN no estoque').count() === 1, 'Comprar em fardo: a tela mostra quanto dá no estoque (5 FD = 30 UN)');
await botao('Enviar aos fornecedores').click();
await mensagem('passa do máximo 40');
ok(true, 'Passa do estoque máximo (18 + 30 > 40): recusa');
await p.getByLabel('Quantidade de ' + REFRI).fill('3');
await p.getByLabel('Quantidade de ' + AGUA).fill('10');
await botao('Enviar aos fornecedores').click();
await mensagem('Escolha o fornecedor de: ' + AGUA);
ok(true, 'Produto sem fornecedor: pede para escolher');
await p.getByLabel('Fornecedor de ' + AGUA).selectOption('f-dois-teste');
await botao('Enviar aos fornecedores').click();

/* ---------- 3) Enviado aos fornecedores ---------- */
const enviados = p.getByRole('list', { name: 'Fornecedores da cotação' });
await enviados.waitFor({ timeout: 20000 });
ok(await p.getByText('Enviado aos fornecedores', { exact: true }).count() === 1 && (await texto(p.locator('main'))).includes('Cotação nº 1 · prazo até'), 'Enviar abre a cotação nº 1 e mostra para quem foi');
ok(await enviados.getByRole('listitem').count() === 2 && (await texto(enviados)).includes('1 item(ns) · (11) 90000-0001') && (await texto(enviados)).includes('Sem resposta'), 'Um convite por fornecedor, com os itens e o WhatsApp');
doc = await docCompras();
const rod = doc.rodadas[0];
const sol = doc.solicitacoes.find((s) => s.id === oc.solicitacaoId);
ok(doc.ocorrencias[0].situacao === 'enviada' && sol.status === 'em_cotacao' && JSON.stringify(sol.itens) === JSON.stringify([{ produtoId: 'p-refri-teste', quantidade: 18, compraEm: 'FD' }, { produtoId: 'p-agua-teste', quantidade: 10 }]), 'A solicitação guarda a quantidade em unidade de estoque e a referência pedida (3 FD = 18 UN)');
ok(rod.status === 'aberta' && rod.prazoHoras === 24 && rod.margemPct === 10 && rod.recebimentoInicio === '07:00' && rod.itens[0].referencia === 7.5 && rod.itens[1].referencia === null, 'A cotação com o prazo, a variação, o recebimento e o preço-base congelado');
ok(doc.convites.length === 2 && doc.convites.every((c) => c.rodadaId === rod.id && /^tk-[\w-]{20,}$/.test(c.token)) && doc.convites.find((c) => c.fornecedorId === 'f-dois-teste').itens.join() === 'p-agua-teste', 'Os convites (link imprevisível) com os produtos de cada fornecedor');
ok(doc.catalogo.some((v) => v.fornecedorId === 'f-dois-teste' && v.produtoId === 'p-agua-teste' && v.status === 'aprovado'), 'O fornecedor escolhido na hora entra no catálogo como aprovado');
ok((await tarefa()).concluida === true, 'Enviar o pedido conclui a tarefa da Agenda');
const link = await enviados.getByRole('link', { name: 'Abrir como fornecedor: DISTRIBUIDORA UM TESTE' }).getAttribute('href');
const token = doc.convites.find((c) => c.fornecedorId === 'f-um-teste').token;
ok(link === api.url + '/novo/cotacao-fornecedor#' + token, '"Abrir como fornecedor" leva à página do fornecedor, com o token depois do #');
ok((await enviados.getByRole('link', { name: 'Enviar pelo WhatsApp: DISTRIBUIDORA UM TESTE' }).getAttribute('href')).startsWith('https://wa.me/5511900000001?text='), '"Enviar pelo WhatsApp" abre a conversa com o link');
await p.setViewportSize({ width: 320, height: 800 });
ok(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'Enviado aos fornecedores cabe em 320 px');
await p.setViewportSize({ width: 1024, height: 900 });

// A página do fornecedor mostra o que pedimos, na referência em que foi pedido.
const forn = await contexto.newPage();
forn.on('pageerror', (e) => erros.push('fornecedor: ' + e.message));
await forn.goto(link, { waitUntil: 'load' });
await forn.getByText(/Pedimos 3 FD \(18 UN\)/).waitFor({ timeout: 30000 });
ok(true, 'A página do fornecedor mostra "Pedimos 3 FD (18 UN)"');
await forn.close();
await botao('Concluir').click();
await p.getByText('Nada esperando você agora.', { exact: false }).waitFor({ timeout: 15000 });
ok((await texto(p.getByRole('list', { name: 'Agendados' }))).includes(TITULO + '2 produto(s) · Uma vez · Administrador de Teste') || (await texto(p.getByRole('list', { name: 'Agendados' }))).includes('Sem próximas datas'), 'Depois de enviar, nada esperando; o agendamento sem repetição fica em Agendados, sem próximas datas');

/* ---------- 4) Enviar de novo o mesmo pedido: recusa ---------- */
let recusa = '';
await chamar('POST', `/compras/pedidos-compra/${encodeURIComponent(oc.id)}/enviar`, { itens: [{ produtoId: 'p-refri-teste', quantidade: 6 }] }).catch((e) => { recusa = e.message; });
ok(recusa.includes('Este pedido não está mais esperando envio.'), 'O pedido já enviado não é enviado de novo');

/* ---------- 5) Larguras e temas: sem rolagem para o lado ---------- */
await agendar();
const medir = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
// Campos de digitar e escolher (16 px evita o zoom do iPhone); caixinhas de marcar e opções não entram.
const fonte = () => p.evaluate(() => Math.min(...[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), select, textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/pedido-compra', { waitUntil: 'load' });
    await paraEnviar.waitFor({ timeout: 30000 });
    const naLista = await medir();
    await paraEnviar.getByRole('button', { name: /^Fazer o pedido de / }).first().click();
    await tabela.waitFor({ timeout: 15000 });
    const noPedido = await medir();
    const f = await fonte();
    ok([naLista, noPedido].every((x) => x <= 0) && f >= 16, `Sem rolagem lateral e campos com 16 px: pedido de compra ${largura}px ${tema} (${naLista}/${noPedido}, fonte ${f})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do Pedido de Compra passaram.`);
