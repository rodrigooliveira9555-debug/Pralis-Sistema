// VND - API Cartões TNP / HORA / LI (Stone), Entradas › API, no navegador. Base da migração de dist/cartao-api/ (JavaScript puro) para
// servidor/telas-site/src/telas/cartao-api (React, 12/12/2026). A API é FINGIDA aqui, com o contrato de servidor/shared/src/cartoes.ts; os
// textos esperados são os da tela antiga (dados.js, filtros.js, paineis.js, detalhe.js e tela.js).
// Confere: os 3 cartões do menu e os endereços, as abas das maquininhas (com a série), Sincronizar, o resumo (aprovado, ticket médio,
// cancelamentos, recusadas, contestações, taxas e líquido só com a conciliação), as barras por maquininha / forma / bandeira (tocar filtra),
// Contestações e Alertas, a tabela (ordem, paginação, Exportar CSV), os filtros (atalhos do período, datas fora da regra, busca com pausa,
// Mais filtros com a quantidade, Limpar filtros), o popup de detalhe (o CicluzVendasPdvPopup) em cada situação, os estados carregando / não
// configurada / erro ao abrir / erro na leitura, a troca de negócio, a leitura a cada minuto (e que para fora da tela) e 320/390/1024 no
// claro e no escuro sem rolagem lateral nem erro de JavaScript.
// Dados fictícios. Uso: node tests/cartao-api-telas.mjs   (PRINTS_CARTAO=<pasta> guarda prints, o HTML da tela e do popup)
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

const ROTA = { tnp: '#/entradas-vendas/api/cartao-api-tnp', hora: '#/entradas-vendas/api/cartao-api-hora', lisboa: '#/entradas-vendas/api/cartao-api-lisboa' };
// "Agora" fixo: 12/12/2026 15:00 em São Paulo (sábado).
const AGORA = Date.parse('2026-12-12T18:00:00Z');
const HOJE = '2026-12-12';

let modo = 'ok'; // 'ok' | 'falha-ao-abrir' | 'proibido' | 'falha-na-lista'
let segurarSituacao = null; // promessa: a situação só responde quando ela termina (estado "Carregando…")
const pedidos = [];

const venda = (o) => ({
  id: 'v', serie: 'SN-0001', maquininha: 'PDV 1', situacao: 'aprovada', valor: 0, valorCancelado: 0, forma: 'credito', bandeira: 'Visa',
  parcelas: null, nsu: null, autorizacao: null, leitura: null, tipoCartao: null, motivoRecusa: null, pagoEm: '2026-12-12T17:30:05Z',
  estornadoEm: null, taxa: null, liquido: null, caiEm: [], ...o,
});
const VENDAS_TNP = [
  venda({ id: 'ch_v1', valor: 15000, parcelas: 3, nsu: '123456', autorizacao: 'A1B2C3', leitura: 'contactless_emv', tipoCartao: 'credit', taxa: 450, liquido: 14550, caiEm: ['2027-01-11', '2027-02-10'] }),
  venda({ id: 'ch_v2', serie: 'SN-0002', maquininha: 'PDV 2', valor: 5000, valorCancelado: 1000, forma: 'debito', bandeira: 'Mastercard', nsu: '223344', leitura: 'chip', tipoCartao: 'debit', pagoEm: '2026-12-12T16:00:00Z' }),
  venda({ id: 'ch_v3', situacao: 'cancelada', valor: 2500, forma: 'pix', bandeira: null, pagoEm: '2026-12-12T15:00:00Z', estornadoEm: '2026-12-12T15:10:00Z' }),
  venda({ id: 'ch_v4', serie: 'SN-0010', maquininha: 'Retaguarda', situacao: 'recusada', valor: 9990, parcelas: 1, bandeira: 'Elo', nsu: '445566', motivoRecusa: 'Saldo insuficiente', pagoEm: '2026-12-12T14:00:00Z' }),
  venda({ id: 'ch_v5', serie: 'SN-0002', maquininha: 'PDV 2', situacao: 'contestada', valor: 30000, nsu: '556677', pagoEm: '2026-12-12T13:00:00Z' }),
  venda({ id: 'ch_v6', serie: 'SN-9999', maquininha: 'SN-9999', valor: 1234, forma: 'voucher', bandeira: 'Alelo', leitura: 'ecommerce', tipoCartao: 'prepaid', pagoEm: '2026-12-12T12:00:00Z', taxa: 50, liquido: 1184, caiEm: ['2026-12-13'] }),
  venda({ id: 'ch_v7', situacao: 'recusada', valor: 700, forma: 'debito', leitura: 'magstripe', tipoCartao: 'xyz', pagoEm: '2026-12-12T11:00:00Z' }),
];
const MAQUININHAS_TNP = [{ serie: 'SN-0002', nome: 'PDV 2' }, { serie: 'SN-0010', nome: 'Retaguarda' }, { serie: 'SN-0001', nome: 'PDV 1' }];
const CONTESTACOES = [
  { id: 'dp_1', vendaId: 'ch_v5', valor: 30000, motivo: 'Não reconhece a compra', codigoMotivo: '4837', situacao: 'pending', prazo: '2026-12-20T00:00:00Z', atualizadaEm: '2026-12-12T13:30:00Z' },
  { id: 'dp_2', vendaId: 'ch_outra', valor: 500, motivo: null, codigoMotivo: null, situacao: 'situacao_nova', prazo: null, atualizadaEm: '2026-12-11T12:00:00Z' },
];
const ALERTAS = [
  { tipo: 'cancelamento_alto', mensagem: 'Cancelamento alto no PDV 1 (fictício)', criadoEm: '2026-12-12T15:10:00Z', vendaId: 'ch_v3' },
  { tipo: 'recusa', mensagem: 'Recusa seguida na Retaguarda (fictício)', criadoEm: '2026-12-12T16:00:00Z', vendaId: null },
];
// 7 dias: 55 vendas aprovadas de R$ 10,00 espalhadas na semana (paginação de 50).
const SEMANA = Array.from({ length: 55 }, (_, i) => venda({ id: 'ch_s' + i, valor: 1000, nsu: String(900000 + i), pagoEm: new Date(Date.parse('2026-12-06T12:00:00Z') + i * 2.5 * 3_600_000).toISOString() }));

function dados(fonte, desde, ate) {
  const base = { loja: fonte, desde, ate, contestacoes: [], alertas: [] };
  if (fonte === 'hora')
    return { ...base, financeiro: 'aguardando', maquininhas: [{ serie: 'H-1', nome: 'Caixa HORA' }], vendas: [venda({ id: 'ch_h1', serie: 'H-1', maquininha: 'Caixa HORA', valor: 2000, forma: 'debito' })] };
  if (desde === HOJE && ate === HOJE) return { ...base, financeiro: 'ok', maquininhas: MAQUININHAS_TNP, vendas: VENDAS_TNP, contestacoes: CONTESTACOES, alertas: ALERTAS };
  if (desde === '2026-12-06' && ate === HOJE) return { ...base, financeiro: 'ok', maquininhas: MAQUININHAS_TNP, vendas: SEMANA };
  return { ...base, financeiro: 'ok', maquininhas: MAQUININHAS_TNP, vendas: [] };
}

function atender(url) {
  const p = url.pathname;
  const q = url.searchParams;
  const ok = (data) => [200, { ok: true, data }];
  if (p === '/api/cartoes/situacao') {
    if (modo === 'falha-ao-abrir') return [500, { title: 'O servidor não respondeu.', status: 500, code: 'ERRO' }];
    if (modo === 'proibido') return [403, { title: 'Sem acesso.', status: 403, code: 'INSUFFICIENT_PERMISSION' }];
    return ok({ configurado: q.get('fonte') !== 'lisboa' });
  }
  if (p === '/api/cartoes') {
    if (modo === 'falha-na-lista') return [429, { title: 'Limite de leituras.', status: 429, code: 'LIMITE' }];
    return ok(dados(q.get('fonte'), q.get('desde'), q.get('ate')));
  }
  return [404, { title: 'Não encontrado.', status: 404, code: 'NAO_ENCONTRADO' }];
}

const limpo = (t) => t.replace(/\u00a0/g, ' ');
const linhaTexto = async (l) => limpo(await l.innerText()).replace(/\s+/g, ' ').trim();
let falhas = 0;
let verificacoes = 0;
const ok = (cond, msg) => {
  verificacoes++;
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const leituras = (fonte) => pedidos.filter((x) => x.caminho === '/api/cartoes' && (!fonte || x.busca.fonte === fonte));
const situacoes = (fonte) => pedidos.filter((x) => x.caminho === '/api/cartoes/situacao' && x.busca.fonte === fonte);
const ultima = () => leituras().at(-1).busca;

const navegador = await abrirNavegador();
const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const erros = [];
const pasta = process.env.PRINTS_CARTAO;
if (pasta) fs.mkdirSync(pasta, { recursive: true });

async function prepararPagina(ctx) {
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/cartoes**', async (r) => {
    const u = new URL(r.request().url());
    pedidos.push({ caminho: u.pathname, busca: Object.fromEntries(u.searchParams) });
    if (u.pathname === '/api/cartoes/situacao' && segurarSituacao) await segurarSituacao;
    const [status, resposta] = atender(u);
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  await s.goto(base + 'local.html');
  await s.waitForURL('**/index.html*');
  await s.waitForFunction(() => window.CicluzCartaoApi && window.CicluzRotas && window.CicluzVendasPdvPopup && window.CicluzComprasUI);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return s;
}
const abrir = (s, fonte = 'tnp') => s.evaluate((h) => { window.CicluzRotas.abrir(h); }, ROTA[fonte]);

try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await ctx.clock.install({ time: AGORA });
  const s = await prepararPagina(ctx);

  // Os cartões do menu (menuCardsOf lê cards(); openSection abre "cartao-api:<fonte>").
  const cartoes = await s.evaluate(() => window.CicluzCartaoApi.cards());
  ok(JSON.stringify(cartoes) === JSON.stringify([
    ['VND - API Cartões TNP / Stone', 'Vendas das maquininhas Stone da Padaria TNP, ao vivo, por PDV', 'cartao-api:tnp'],
    ['VND - API Cartões HORA / Stone', 'Vendas das maquininhas Stone do HORA Restaurante, ao vivo', 'cartao-api:hora'],
    ['VND - API Cartões LI / Stone', 'Vendas das maquininhas Stone da Padaria Lisboa, ao vivo', 'cartao-api:lisboa'],
  ]), 'os 3 cartões do menu (título, texto e cartao-api:<fonte>)');
  ok(await s.evaluate(() => { window.CicluzCartaoApi.abrir('outra'); return !document.querySelector('[id^="cartao-api-"][id$="-view"].show'); }), 'abrir com uma fonte que não existe não faz nada');

  // Abrir a TNP pelo endereço do menu (o mesmo do atalho CAR do menu rápido).
  await abrir(s);
  const tela = s.locator('#cartao-api-tnp-view');
  await tela.locator('.compras-tabela tbody tr').first().waitFor();
  await s.waitForFunction(() => /Atualizado às/.test(document.querySelector('#cartao-api-tnp-view .vendas-pdv-vivo-texto')?.textContent || ''));
  ok(await tela.evaluate((v) => v.classList.contains('show') && v.classList.contains('vendas-pdv-view') && v.classList.contains('cartao-api-view') && v.classList.contains('compras-view')), 'o endereço do menu abre a view cartao-api-tnp-view');
  ok((await tela.locator('.head h2').innerText().then(limpo)) === 'VND - API Cartões TNP / Stone', 'título da tela');
  ok(/API \/ VND - API Cartões TNP \/ Stone/.test(await tela.locator('.head p').innerText().then(limpo)), 'caminho da tela');
  ok(situacoes('tnp').length === 1 && leituras('tnp').length === 1, 'abre: a situação da ligação e uma leitura');
  let ult = ultima();
  ok(ult.fonte === 'tnp' && ult.desde === HOJE && ult.ate === HOJE && Object.keys(ult).length === 3, 'leitura: fonte, desde e até (hoje): ' + JSON.stringify(ult));
  let texto = limpo(await tela.innerText());

  // Topo: abas das maquininhas (o nome e a série pequena) e Sincronizar.
  const abasNomes = await tela.locator('.vendas-pdv-aba').evaluateAll((n) => n.map((b) => [b.querySelector('.cartao-api-aba-nome')?.textContent, b.querySelector('.cartao-api-aba-serie')?.textContent || '']));
  ok(JSON.stringify(abasNomes) === JSON.stringify([['Todas', ''], ['PDV 1', 'SN-0001'], ['PDV 2', 'SN-0002'], ['Retaguarda', 'SN-0010'], ['SN-9999', 'SN-9999']]), 'abas: Todas e as maquininhas em ordem de nome (a sem nome entra com a série): ' + JSON.stringify(abasNomes));
  ok((await tela.locator('.vendas-pdv-aba').nth(0).getAttribute('title')) === 'Todas as maquininhas' && (await tela.locator('.vendas-pdv-aba').nth(0).getAttribute('aria-label')) === 'Todas as maquininhas' && (await tela.locator('.vendas-pdv-aba').nth(1).getAttribute('title')) === 'Série SN-0001' && (await tela.locator('.vendas-pdv-aba').nth(1).getAttribute('aria-label')) === 'PDV 1, série SN-0001', 'dica e rótulo de cada aba');
  ok((await tela.locator('.vendas-pdv-aba.ativa').getAttribute('aria-selected')) === 'true' && (await tela.locator('.vendas-pdv-aba').nth(1).getAttribute('tabindex')) === '-1' && (await tela.locator('.vendas-pdv-aba.ativa').getAttribute('tabindex')) === '0', 'aba Todas marcada; as outras fora do Tab');
  ok((await tela.locator('.vendas-pdv-abas').getAttribute('role')) === 'tablist' && (await tela.locator('.vendas-pdv-abas').getAttribute('aria-label')) === 'Maquininha', 'abas com role tablist e rótulo Maquininha');
  ok(/^Atualizado às 15:00:\d\d$/.test(await tela.locator('.vendas-pdv-vivo-texto').innerText()) && (await tela.locator('.vendas-pdv-vivo-texto').getAttribute('aria-live')) === 'polite', 'hora da última leitura');
  ok((await tela.locator('.vendas-pdv-sincronizar').getAttribute('title')) === 'Ler agora as vendas do painel Stone' && (await tela.locator('.vendas-pdv-sincronizar svg').count()) === 1, 'Sincronizar com a dica e o ícone');

  // Resumo (centavos da API; as contas são as da tela antiga).
  ok(/Resumo\s*Total aprovado\s*R\$ 202,34\s*3 vendas\s*Ticket médio\s*R\$ 67,45\s*Cancelamentos\s*1\s*R\$ 35,00 fora do total\s*Recusadas\s*2\s*R\$ 106,90 não cobrados\s*Contestações\s*1\s*R\$ 300,00 em disputa\s*Taxas Stone\s*R\$ 5,00\s*de 2 vendas com taxa\s*Líquido\s*R\$ 157,34\s*o que cai na conta/.test(texto), 'resumo: aprovado (menos o cancelamento parcial), ticket, cancelamentos, recusadas, contestações, taxas e líquido');
  ok((await tela.locator('.vendas-pdv-numero.tom-negativo').count()) === 2, 'cancelamentos e contestações em vermelho');
  ok(!/API de Conciliação/.test(texto), 'com a conciliação liberada, sem a nota das taxas');
  // Barras.
  ok(/Por maquininha\s*PDV 1\s*SN-0001\s*R\$ 150,00\s*1 venda · 74,1%\s*PDV 2\s*SN-0002\s*R\$ 40,00\s*1 venda · 19,8%\s*SN-9999\s*SN-9999\s*R\$ 12,34\s*1 venda · 6,1%/.test(texto), 'Por maquininha: só aprovadas, do maior ao menor, com a série');
  ok(/Por forma de pagamento\s*Crédito\s*R\$ 150,00\s*1 venda · 74,1%\s*Débito\s*R\$ 40,00\s*1 venda · 19,8%\s*Voucher\s*R\$ 12,34\s*1 venda · 6,1%/.test(texto), 'Por forma de pagamento');
  ok(/Por bandeira\s*Visa\s*R\$ 150,00\s*1 venda · 74,1%\s*Mastercard\s*R\$ 40,00\s*1 venda · 19,8%\s*Alelo\s*R\$ 12,34\s*1 venda · 6,1%/.test(texto), 'Por bandeira');
  ok((await tela.locator('.cartao-api-analise').getAttribute('class')) === 'vendas-pdv-lado cartao-api-analise', 'três quadros de análise');
  ok((await tela.locator('.vendas-pdv-cheio').first().evaluate((n) => n.style.getPropertyValue('--parte'))) === '0.7413', 'barra cheia na parte certa');
  ok((await tela.locator('.vendas-pdv-barra').first().getAttribute('aria-pressed')) === 'false', 'barra com aria-pressed');
  // Contestações e Alertas.
  ok(/Contestações \(chargeback\)\s*2/.test(texto), 'Contestações com a contagem');
  const contest = tela.locator('.compras-secao').filter({ has: s.locator('h3', { hasText: 'Contestações (chargeback)' }) });
  ok(JSON.stringify(await contest.locator('th').allTextContents()) === JSON.stringify(['Atualizada', 'Valor', 'Motivo', 'Situação', 'Prazo para responder']), 'colunas das contestações');
  ok((await linhaTexto(contest.locator('tbody tr').nth(0))) === '12/12 10:30 R$ 300,00 4837 · Não reconhece a compra Aguardando resposta 20/12/2026', 'contestação 1: ' + await linhaTexto(contest.locator('tbody tr').nth(0)));
  ok((await linhaTexto(contest.locator('tbody tr').nth(1))) === '11/12 09:00 R$ 5,00 — situacao_nova —', 'contestação 2 (sem motivo nem prazo, situação desconhecida): ' + await linhaTexto(contest.locator('tbody tr').nth(1)));
  ok(/Alertas\s*2\s*12\/12 13:00\s*Recusa seguida na Retaguarda \(fictício\)\s*12\/12 12:10\s*Cancelamento alto no PDV 1 \(fictício\)/.test(texto), 'Alertas, do mais novo ao mais velho');
  // Vendas.
  ok(/Vendas\s*7\s*Exportar CSV/.test(texto), 'seção Vendas com o total e Exportar CSV');
  ok(JSON.stringify(await tela.locator('.compras-secao').last().locator('th').allTextContents()) === JSON.stringify(['Hora', 'Maquininha', 'Pagamento', 'Bandeira', 'Valor', 'NSU', 'Situação']), 'colunas das vendas');
  const linhas = tela.locator('.compras-secao').last().locator('.compras-tabela tbody tr');
  const esperado = [
    '14:30:05 PDV 1 Crédito 3x Visa R$ 150,00 123456 Aprovada Detalhes',
    '13:00:00 PDV 2 Débito Mastercard R$ 50,00 223344 Cancelada em parte Detalhes',
    '12:00:00 PDV 1 Pix — R$ 25,00 — Cancelada Detalhes',
    '11:00:00 Retaguarda Crédito à vista Elo R$ 99,90 445566 Recusada Detalhes',
    '10:00:00 PDV 2 Crédito à vista Visa R$ 300,00 556677 Contestada Detalhes',
    '09:00:00 SN-9999 Voucher Alelo R$ 12,34 — Aprovada Detalhes',
    '08:00:00 PDV 1 Débito Visa R$ 7,00 — Recusada Detalhes',
  ];
  const obtidas = [];
  for (let i = 0; i < (await linhas.count()); i++) obtidas.push(await linhaTexto(linhas.nth(i)));
  ok(JSON.stringify(obtidas) === JSON.stringify(esperado), 'linhas das vendas, da mais nova à mais velha: ' + JSON.stringify(obtidas));
  ok(JSON.stringify(await linhas.locator('.compras-situacao').evaluateAll((n) => n.map((x) => x.className.replace('compras-situacao tom-', '')))) === JSON.stringify(['positivo', 'atencao', 'negativo', 'neutro', 'atencao', 'positivo', 'neutro']), 'tons da situação');
  ok(JSON.stringify(await linhas.nth(0).locator('td').evaluateAll((n) => n.map((x) => x.className))) === JSON.stringify(['caixa-num vendas-pdv-hora', '', '', '', 'caixa-num', 'caixa-num cartao-api-nsu', '']), 'classes das colunas (hora, valor e NSU como números)');
  ok((await linhas.nth(0).getByRole('button', { name: 'Detalhes da venda das 14:30:05' }).count()) === 1, 'botão Detalhes com o rótulo da hora');
  ok((await tela.locator('.vendas-pdv-paginacao').count()) === 0, 'sem paginação com 7 vendas');
  if (pasta) fs.writeFileSync(`${pasta}/cartao-api-tela.html`, await tela.locator('.compras-content').innerHTML());

  // Exportar CSV.
  const [baixado] = await Promise.all([s.waitForEvent('download'), tela.getByRole('button', { name: 'Exportar CSV' }).click()]);
  const csv = fs.readFileSync(await baixado.path(), 'utf8');
  const csvLinhas = csv.split('\r\n');
  ok(baixado.suggestedFilename() === 'cartoes-tnp-2026-12-12-a-2026-12-12.csv', 'nome do CSV: ' + baixado.suggestedFilename());
  ok(csv.charCodeAt(0) === 0xfeff && csvLinhas[0] === '﻿Data;Hora;Maquininha;Série;Forma;Parcelas;Bandeira;Valor;Cancelado;Situação;NSU;Autorização;Taxa;Líquido;Cai em;Motivo da recusa', 'CSV: BOM e o cabeçalho');
  ok(csvLinhas.length === 8 && csvLinhas[1] === '12/12/2026;14:30:05;PDV 1;SN-0001;Crédito;3;Visa;150,00;0,00;Aprovada;123456;A1B2C3;4,50;145,50;11/01/2027 10/02/2027;', 'CSV: linha 1: ' + csvLinhas[1]);
  ok(csvLinhas[2] === '12/12/2026;13:00:00;PDV 2;SN-0002;Débito;;Mastercard;50,00;10,00;Aprovada;223344;;;;;' && csvLinhas[4] === '12/12/2026;11:00:00;Retaguarda;SN-0010;Crédito;1;Elo;99,90;0,00;Recusada;445566;;;;;Saldo insuficiente', 'CSV: parcial e recusada: ' + csvLinhas[2] + ' | ' + csvLinhas[4]);
  if (pasta) fs.writeFileSync(`${pasta}/cartao-api.csv`, csv);

  // Popup de detalhe (window.CicluzVendasPdvPopup), uma venda de cada situação.
  const pop = s.locator('.vendas-pdv-popup');
  const detalhe = async (i) => {
    await linhas.nth(i).getByRole('button', { name: 'Detalhes' }).click();
    await pop.waitFor();
    return limpo(await pop.innerText());
  };
  const fecharPop = async () => { await s.keyboard.press('Escape'); await pop.waitFor({ state: 'detached' }); };
  texto = await detalhe(0);
  ok(/^Detalhes da venda\s*12\/12\/2026 às 14:30:05/.test(texto), 'título e subtítulo do detalhe: ' + texto.slice(0, 60));
  ok(/Valor\s*R\$ 150,00\s*Aprovada\s*PDV 1 · série SN-0001\s*Pagamento\s*Forma\s*Crédito 3x\s*Bandeira\s*Visa\s*Tipo do cartão\s*Crédito\s*Leitura\s*Aproximação\s*Códigos da Stone\s*NSU\s*123456\s*Autorização\s*A1B2C3\s*Cobrança\s*ch_v1\s*Dinheiro\s*Taxa Stone\s*R\$ 4,50\s*Líquido\s*R\$ 145,50\s*Cai em\s*11\/01\/2027, 10\/02\/2027\s*$/i.test(texto), 'aprovada com taxa: topo, pagamento, códigos e dinheiro: ' + texto);
  ok((await pop.locator('.vendas-pdv-detalhe-linhas .forte').count()) === 1 && (await pop.locator('.vendas-pdv-detalhe-bloco h3').allTextContents()).join(',') === 'Pagamento,Códigos da Stone,Dinheiro', 'blocos e o Líquido forte');
  ok((await pop.evaluate((n) => n.style.getPropertyValue('--menu-accent') + ' ' + n.style.getPropertyValue('--panel-text'))) === '#eab308 #785600', 'popup na cor da tela');
  if (pasta) fs.writeFileSync(`${pasta}/cartao-api-popup.html`, await pop.evaluate((n) => n.outerHTML.replace(/vendas-pdv-popup-titulo-\d+/g, 'vendas-pdv-popup-titulo-N')));
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Fechar'), 'o foco vai para o Fechar');
  await s.keyboard.press('Tab');
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Fechar'), 'Tab fica preso no popup');
  await fecharPop();
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Detalhes da venda das 14:30:05'), 'Esc fecha e o foco volta ao Detalhes');
  texto = await detalhe(1);
  ok(/Valor\s*R\$ 50,00\s*Cancelada em parte\s*PDV 2 · série SN-0002\s*Pagamento\s*Forma\s*Débito\s*Bandeira\s*Mastercard\s*Tipo do cartão\s*Débito\s*Leitura\s*Chip\s*Códigos da Stone\s*NSU\s*223344\s*Cobrança\s*ch_v2\s*Dinheiro\s*Taxa, líquido e data em que o dinheiro cai chegam pela API de Conciliação da Stone \(D\+1\), ainda não liberada\.\s*Cancelamento parcial\s*Voltou ao cliente\s*R\$ 10,00\s*Ficou\s*R\$ 40,00\s*$/i.test(texto), 'cancelada em parte: sem taxa (a nota) e o cancelamento parcial: ' + texto);
  await s.mouse.click(5, 5);
  await pop.waitFor({ state: 'detached' });
  ok(true, 'tocar no fundo fecha o popup');
  texto = await detalhe(2);
  ok(/Valor\s*R\$ 25,00\s*Cancelada\s*PDV 1 · série SN-0001\s*Pagamento\s*Forma\s*Pix\s*Códigos da Stone\s*Cobrança\s*ch_v3\s*Dinheiro\s*Taxa, líquido.*\s*Cancelamento\s*Cancelada em\s*12\/12\/2026 às 12:10:00\s*$/i.test(texto), 'cancelada: só o que tem e quando foi cancelada: ' + texto);
  await fecharPop();
  texto = await detalhe(3);
  ok(/Recusada[\s\S]*Recusa\s*Saldo insuficiente\s*$/i.test(texto), 'recusada: o motivo');
  await fecharPop();
  texto = await detalhe(4);
  ok(/Contestada[\s\S]*Forma\s*Crédito à vista[\s\S]*Contestação\s*Contestada em\s*Data não informada\s*$/i.test(texto), 'contestada sem data: "Data não informada"');
  await fecharPop();
  texto = await detalhe(5);
  ok(/Valor\s*R\$ 12,34\s*Aprovada\s*SN-9999\s*Pagamento\s*Forma\s*Voucher\s*Bandeira\s*Alelo\s*Tipo do cartão\s*Pré-pago\s*Leitura\s*Digitada[\s\S]*Cai em\s*13\/12\/2026\s*$/i.test(texto), 'maquininha sem nome: só a série uma vez; pré-pago e digitada: ' + texto);
  await fecharPop();
  texto = await detalhe(6);
  ok(/Tipo do cartão\s*xyz\s*Leitura\s*Tarja[\s\S]*Recusa\s*A Stone não informou o motivo\.\s*$/i.test(texto), 'tipo desconhecido como veio; recusa sem motivo');
  await fecharPop();

  // Filtros: atalhos do período e as datas.
  const filtros = tela.locator('.compras-secao').filter({ has: s.locator('h3', { hasText: 'Filtros' }) });
  ok(JSON.stringify(await filtros.locator('.cartao-api-periodo > .compras-chips .compras-chip').allTextContents()) === JSON.stringify(['Hoje', 'Ontem', '7 dias', 'Este mês', 'Mês passado', '31 dias']) && (await filtros.locator('.compras-chip.ativo').innerText()) === 'Hoje' && (await filtros.locator('.compras-chip.ativo').getAttribute('aria-pressed')) === 'true', 'atalhos do período com Hoje marcado');
  const rotulos = await filtros.locator('.compras-rotulo').evaluateAll((n) => n.filter((x) => x.closest('.compras-secao > .compras-corpo')).map((x) => x.textContent));
  ok(JSON.stringify(rotulos) === JSON.stringify(['Início', 'Fim', 'Buscar', 'Forma de pagamento', 'Bandeira', 'Situação']), 'rótulos dos campos: ' + JSON.stringify(rotulos));
  ok((await filtros.locator('.compras-campo-icone').count()) === 6, 'um ícone por campo');
  ok((await filtros.locator('.compras-data-campo input').first().inputValue()) === '12/12/26' && (await filtros.locator('.compras-data-campo input').last().inputValue()) === '12/12/26', 'datas começam em hoje');
  const atalho = async (nome, desde, ate) => {
    const n = leituras().length;
    await filtros.getByRole('button', { name: nome, exact: true }).click();
    await s.waitForFunction((k) => document.querySelectorAll('#cartao-api-tnp-view .compras-chip.ativo').length === 1 && document.querySelector('#cartao-api-tnp-view .compras-chip.ativo').textContent === k, nome);
    await s.waitForFunction(() => /Atualizado às/.test(document.querySelector('#cartao-api-tnp-view .vendas-pdv-vivo-texto')?.textContent || ''));
    const u = ultima();
    ok(leituras().length === n + 1 && u.desde === desde && u.ate === ate, `${nome}: ${desde} a ${ate} na leitura`);
  };
  await atalho('Ontem', '2026-12-11', '2026-12-11');
  ok((await filtros.locator('.compras-data-campo input').first().inputValue()) === '11/12/26' && (await filtros.locator('.compras-data-campo input').last().inputValue()) === '11/12/26', 'Ontem escreve as datas');
  texto = limpo(await tela.innerText());
  ok(/Total aprovado\s*R\$ 0,00\s*0 vendas\s*Ticket médio\s*R\$ 0,00\s*Cancelamentos\s*0\s*Recusadas\s*0\s*Contestações\s*0\s*Por maquininha/.test(texto) && (await tela.locator('.vendas-pdv-numero.tom-negativo').count()) === 0, 'sem vendas: o resumo zerado, sem taxas');
  ok((texto.match(/Nenhuma venda aprovada neste filtro\./g) || []).length === 3 && /Nenhuma venda neste filtro\./.test(texto) && /Vendas\s*0\s*Exportar CSV/.test(texto) && await tela.getByRole('button', { name: 'Exportar CSV' }).isDisabled(), 'sem vendas: barras vazias, tabela vazia e Exportar CSV desligado');
  ok(!/Contestações \(chargeback\)/.test(texto) && !/Alertas/.test(texto), 'sem contestação nem alerta: as seções somem');
  ok((await tela.locator('.vendas-pdv-aba').count()) === 4, 'sem vendas: as abas são só as maquininhas do painel');
  if (pasta) await s.screenshot({ path: `${pasta}/cartao-api-vazio-1024-claro.png`, fullPage: true });
  await atalho('7 dias', '2026-12-06', HOJE);
  texto = limpo(await tela.innerText());
  ok(/Vendas\s*55/.test(texto) && /1–50 de 55/.test(texto), '7 dias: 55 vendas, paginação 1–50 de 55');
  ok(/^\d\d\/\d\d \d\d:\d\d:\d\d PDV 1/.test(await linhaTexto(linhas.nth(0))) && (await linhas.count()) === 50, 'em vários dias a hora vem com a data; 50 por página: ' + await linhaTexto(linhas.nth(0)));
  ok(await tela.getByRole('button', { name: 'Anterior' }).isDisabled() && !(await tela.getByRole('button', { name: 'Próxima' }).isDisabled()), 'Anterior desligado na primeira página');
  let n = leituras().length;
  await tela.getByRole('button', { name: 'Próxima' }).click();
  await s.waitForFunction(() => /51–55 de 55/.test(document.querySelector('#cartao-api-tnp-view').innerText));
  ok((await linhas.count()) === 5 && await tela.getByRole('button', { name: 'Próxima' }).isDisabled() && leituras().length === n, 'Próxima: a página 2 sem ler de novo');
  await tela.getByRole('button', { name: 'Anterior' }).click();
  await s.waitForFunction(() => /1–50 de 55/.test(document.querySelector('#cartao-api-tnp-view').innerText));
  await atalho('Este mês', '2026-12-01', HOJE);
  await atalho('Mês passado', '2026-11-01', '2026-11-30');
  await atalho('31 dias', '2026-11-12', HOJE);
  await atalho('Hoje', HOJE, HOJE);
  // Datas à mão: fora da regra, o aviso e nenhuma leitura.
  const dataIni = filtros.locator('.compras-data-campo input').first();
  const aviso = filtros.locator('.profiles-error.vendas-pdv-aviso');
  n = leituras().length;
  await dataIni.fill('13/12/26');
  await dataIni.dispatchEvent('change');
  await s.waitForTimeout(150);
  ok((await aviso.innerText()) === 'A data inicial está depois da final.' && (await aviso.getAttribute('role')) === 'alert' && leituras().length === n, 'data inicial depois da final: o aviso e nenhuma leitura');
  await dataIni.fill('01/11/26');
  await dataIni.dispatchEvent('change');
  await s.waitForTimeout(150);
  ok((await aviso.innerText()) === 'O período vai até 31 dias.' && leituras().length === n, 'mais de 31 dias: o aviso e nenhuma leitura');
  await dataIni.fill('10/12/26');
  await dataIni.dispatchEvent('change');
  await s.waitForFunction(() => /Atualizado às/.test(document.querySelector('#cartao-api-tnp-view .vendas-pdv-vivo-texto')?.textContent || '') && document.querySelectorAll('#cartao-api-tnp-view .compras-chip.ativo').length === 0);
  ok(ultima().desde === '2026-12-10' && ultima().ate === HOJE && await filtros.locator('.profiles-error.vendas-pdv-aviso').isHidden(), 'datas certas: lê o período e o aviso some, sem atalho marcado');
  await atalho('Hoje', HOJE, HOJE);

  // Busca: espera a pausa, procura NSU, autorização, valor (com vírgula) e bandeira.
  const busca = filtros.locator('input[type=search]');
  ok((await busca.getAttribute('placeholder')) === 'NSU, autorização ou valor' && (await busca.getAttribute('aria-label')) === 'Buscar', 'busca com o exemplo e o rótulo');
  // O site (revisao-de-layout.ts) recolhe toda busca da tela atrás da lupa redonda: abre por ela.
  await filtros.getByRole('button', { name: 'Abrir busca: Buscar' }).click();
  ok(await busca.isVisible(), 'a lupa abre a busca');
  n = leituras().length;
  await busca.fill('a1b2');
  await s.waitForTimeout(100);
  ok((await linhas.count()) === 7, 'busca espera a pausa');
  await s.clock.fastForward(350);
  await s.waitForFunction(() => document.querySelectorAll('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr').length === 1);
  ok((await linhaTexto(linhas.nth(0))).startsWith('14:30:05 PDV 1') && leituras().length === n, 'busca pela autorização, sem ler de novo');
  texto = limpo(await tela.innerText());
  ok(/Resumo \(filtrado\)\s*Total aprovado\s*R\$ 150,00\s*1 venda/.test(texto) && /Vendas\s*1/.test(texto), 'busca: o resumo filtrado');
  await busca.fill('99,90');
  await s.clock.fastForward(350);
  await s.waitForFunction(() => /^11:00:00/.test(document.querySelector('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr')?.innerText || ''));
  ok((await linhas.count()) === 1, 'busca pelo valor com vírgula');
  await busca.fill('alelo');
  await s.clock.fastForward(350);
  await s.waitForFunction(() => /^09:00:00/.test(document.querySelector('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr')?.innerText || ''));
  ok((await linhas.count()) === 1, 'busca pela bandeira');
  await busca.fill('');
  await s.clock.fastForward(350);
  await s.waitForFunction(() => document.querySelectorAll('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr').length === 7);

  // Mais filtros: forma, bandeira e situação, com a quantidade no período.
  const mais = filtros.locator('.vendas-pdv-mais-botao');
  const extras = filtros.locator('#cartao-api-mais-filtros-tnp');
  ok((await mais.innerText()) === 'Mais filtros' && (await mais.getAttribute('aria-expanded')) === 'false' && (await mais.getAttribute('aria-controls')) === 'cartao-api-mais-filtros-tnp' && await extras.isHidden(), 'Mais filtros fechado');
  await mais.click();
  ok((await mais.innerText()) === 'Menos filtros' && (await mais.getAttribute('aria-expanded')) === 'true' && await extras.isVisible(), 'Mais filtros abre');
  ok(JSON.stringify(await extras.getByLabel('Forma de pagamento').locator('option').allTextContents()) === JSON.stringify(['Todas', 'Crédito (3)', 'Débito (2)', 'Pix (1)', 'Voucher (1)']), 'formas com a quantidade');
  ok(JSON.stringify(await extras.getByLabel('Bandeira').locator('option').allTextContents()) === JSON.stringify(['Todas', 'Visa (3)', 'Mastercard (1)', 'Sem bandeira (1)', 'Elo (1)', 'Alelo (1)']), 'bandeiras com a quantidade');
  ok(JSON.stringify(await extras.getByLabel('Situação').locator('option').allTextContents()) === JSON.stringify(['Todas', 'Aprovadas (3)', 'Recusadas (2)', 'Canceladas (1)', 'Contestadas (chargeback) (1)']), 'situações com a quantidade');
  n = leituras().length;
  await extras.getByLabel('Situação').selectOption('recusada');
  await s.waitForFunction(() => document.querySelectorAll('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr').length === 2);
  ok((await mais.innerText()) === 'Menos filtros (1)' && leituras().length === n, 'Situação filtra sem ler de novo e conta no botão');
  await extras.getByLabel('Bandeira').selectOption('Visa');
  await s.waitForFunction(() => document.querySelectorAll('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr').length === 1);
  ok((await mais.innerText()) === 'Menos filtros (2)' && /^08:00:00/.test(await linhaTexto(linhas.nth(0))), 'Bandeira junto com a Situação');
  await extras.getByLabel('Forma de pagamento').selectOption('credito');
  await tela.getByText('Nenhuma venda neste filtro.').waitFor();
  ok((await mais.innerText()) === 'Menos filtros (3)', 'três filtros no botão');
  await filtros.getByRole('button', { name: 'Limpar filtros' }).click();
  await s.waitForFunction(() => document.querySelectorAll('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr').length === 7);
  ok((await mais.innerText()) === 'Menos filtros' && await extras.isVisible() && (await extras.getByLabel('Situação').inputValue()) === '' && (await extras.getByLabel('Bandeira').inputValue()) === '', 'Limpar filtros esvazia e Mais filtros continua aberto');
  await mais.click();
  ok((await mais.innerText()) === 'Mais filtros' && await extras.isHidden(), 'Mais filtros fecha');

  // Tocar numa barra filtra; de novo, solta.
  await tela.locator('.vendas-pdv-barra', { hasText: 'Mastercard' }).click();
  await s.waitForFunction(() => document.querySelector('#cartao-api-tnp-view .vendas-pdv-barra.marcada'));
  ok((await linhas.count()) === 1 && /^13:00:00 PDV 2 Débito/.test(await linhaTexto(linhas.nth(0))) && (await tela.locator('.vendas-pdv-barra.marcada').getAttribute('aria-pressed')) === 'true', 'barra Mastercard filtra pela bandeira e fica marcada: ' + (await linhas.count()) + ' ' + await linhaTexto(linhas.nth(0)));
  texto = limpo(await tela.innerText());
  ok(/Resumo \(filtrado\)/.test(texto) && /Por bandeira\s*Visa\s*R\$ 150,00/.test(texto), 'a barra da bandeira ignora o próprio filtro (mostra as outras bandeiras)');
  await tela.locator('.vendas-pdv-barra.marcada').click();
  await s.waitForFunction(() => !document.querySelector('#cartao-api-tnp-view .vendas-pdv-barra.marcada'));
  ok((await linhas.count()) === 7, 'tocar de novo solta');
  await tela.locator('.vendas-pdv-barra', { hasText: 'Débito' }).click();
  await s.waitForFunction(() => document.querySelector('#cartao-api-tnp-view .vendas-pdv-barra.marcada'));
  ok((await linhas.count()) === 2, 'barra Débito filtra pela forma');
  await tela.locator('.vendas-pdv-barra.marcada').click();
  await s.waitForFunction(() => !document.querySelector('#cartao-api-tnp-view .vendas-pdv-barra.marcada'));

  // Abas: a barra da maquininha escolhe a aba; as setas.
  n = leituras().length;
  await tela.locator('.vendas-pdv-barra', { hasText: 'PDV 2' }).click();
  await s.waitForFunction(() => document.querySelector('#cartao-api-tnp-view .vendas-pdv-aba.ativa .cartao-api-aba-nome')?.textContent === 'PDV 2');
  texto = limpo(await tela.innerText());
  ok(leituras().length === n && (await linhas.count()) === 2, 'barra da maquininha escolhe a aba, sem ler de novo');
  ok(JSON.stringify(await tela.locator('.compras-secao').last().locator('th').allTextContents()) === JSON.stringify(['Hora', 'Pagamento', 'Bandeira', 'Valor', 'NSU', 'Situação']), 'numa maquininha, a coluna Maquininha sai');
  ok((await tela.locator('.cartao-api-analise').getAttribute('class')) === 'vendas-pdv-lado cartao-api-analise sem-maquininha' && !/Por maquininha/.test(texto), 'numa maquininha, Por maquininha sai');
  ok(/Resumo \(filtrado\)\s*Total aprovado\s*R\$ 40,00/.test(texto) && /Contestações \(chargeback\)\s*1/.test(texto), 'numa maquininha: resumo filtrado e só as contestações das vendas dela');
  await tela.locator('.vendas-pdv-aba.ativa').focus();
  await s.keyboard.press('ArrowRight');
  await s.waitForFunction(() => document.activeElement?.classList.contains('ativa') && document.activeElement.querySelector('.cartao-api-aba-nome')?.textContent === 'Retaguarda');
  ok(true, 'seta para a direita vai à próxima aba, com o foco');
  await s.keyboard.press('ArrowRight');
  await s.waitForFunction(() => document.activeElement?.classList.contains('ativa') && document.activeElement.querySelector('.cartao-api-aba-nome')?.textContent === 'SN-9999');
  await s.keyboard.press('ArrowRight');
  await s.waitForFunction(() => document.activeElement?.classList.contains('ativa') && document.activeElement.querySelector('.cartao-api-aba-nome')?.textContent === 'Todas');
  ok(true, 'seta para a direita no último volta a Todas');
  await s.keyboard.press('ArrowLeft');
  await s.waitForFunction(() => document.activeElement?.classList.contains('ativa') && document.activeElement.querySelector('.cartao-api-aba-nome')?.textContent === 'SN-9999');
  ok(true, 'seta para a esquerda em Todas vai à última');
  await tela.getByRole('tab', { name: 'Todas as maquininhas' }).click();
  await s.waitForFunction(() => document.querySelectorAll('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr').length === 7);
  // Limpar filtros não solta a maquininha.
  await tela.getByRole('tab', { name: 'PDV 1, série SN-0001' }).click();
  await filtros.getByRole('button', { name: 'Limpar filtros' }).click();
  await s.waitForTimeout(100);
  ok((await tela.locator('.vendas-pdv-aba.ativa .cartao-api-aba-nome').innerText()) === 'PDV 1', 'Limpar filtros mantém a aba da maquininha');
  await tela.getByRole('tab', { name: 'Todas as maquininhas' }).click();
  await s.waitForFunction(() => document.querySelectorAll('#cartao-api-tnp-view .compras-secao:last-child .compras-tabela tbody tr').length === 7);

  // A cada minuto a tela lê sozinha; fora da tela, para.
  n = leituras().length;
  await s.clock.fastForward(60_000);
  await s.waitForTimeout(200);
  ok(leituras().length === n + 1, 'lê sozinha a cada minuto');
  await s.evaluate(() => document.querySelectorAll('.view').forEach((v) => v.classList.remove('show')));
  n = leituras().length;
  await s.clock.fastForward(60_000);
  await s.clock.fastForward(60_000);
  await s.waitForTimeout(200);
  ok(leituras().length === n, 'fora da tela não lê mais');

  // Erro na leitura: a mensagem e Tentar de novo (os dados anteriores continuam).
  modo = 'falha-na-lista';
  await abrir(s);
  await tela.locator('.profiles-error').filter({ hasText: 'Muitas' }).waitFor();
  ok((await tela.locator('.profiles-error').filter({ hasText: 'Muitas' }).innerText()) === 'Muitas leituras seguidas. Espere um minuto e tente de novo.' && (await tela.locator('[role=alert]').filter({ hasText: 'Muitas' }).count()) === 1, 'erro na leitura: a mensagem do limite, como alerta');
  ok((await linhas.count()) === 7, 'erro na leitura: as vendas da última leitura continuam');
  modo = 'ok';
  await tela.getByRole('button', { name: 'Tentar de novo' }).click();
  await tela.locator('.profiles-error').filter({ hasText: 'Muitas' }).waitFor({ state: 'detached' });
  ok(true, 'Tentar de novo lê de novo e tira o erro');
  n = leituras().length;
  await tela.getByRole('button', { name: 'Sincronizar' }).click();
  await s.waitForTimeout(150);
  ok(leituras().length === n + 1, 'Sincronizar lê de novo');

  // Larguras e temas.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s.setViewportSize({ width: largura, height: 900 });
      await s.waitForTimeout(150);
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const dentro = await tela.evaluate((v) => [...v.querySelectorAll('.vendas-pdv-numero, .vendas-pdv-barra, .cartao-api-periodo, .cartao-api-acoes, .cartao-api-alertas li')].filter((x) => x.scrollWidth > x.clientWidth + 1).length);
      ok(sobra <= 0 && dentro === 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: sem rolagem lateral (sobra ${sobra}, caixas cortadas ${dentro})`);
      if (pasta) await s.screenshot({ path: `${pasta}/cartao-api-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
      if (largura === 390) {
        await linhas.nth(0).getByRole('button', { name: 'Detalhes' }).click();
        await pop.waitFor();
        const sobraPop = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(sobraPop <= 0, `390 px ${escuro ? 'escuro' : 'claro'}: popup sem rolagem lateral`);
        if (pasta) await s.screenshot({ path: `${pasta}/cartao-api-detalhe-390-${escuro ? 'escuro' : 'claro'}.png` });
        await fecharPop();
      }
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Outro negócio: HORA (sem a conciliação: a nota) — os filtros recomeçam, o período continua; a situação de cada negócio é lida uma vez.
  await atalho('7 dias', '2026-12-06', HOJE);
  await abrir(s, 'hora');
  const th = s.locator('#cartao-api-hora-view');
  await th.locator('.compras-tabela tbody tr').first().waitFor();
  ok((await th.locator('.head h2').innerText().then(limpo)) === 'VND - API Cartões HORA / Stone' && await th.evaluate((v) => v.classList.contains('show')) && !(await tela.evaluate((v) => v.classList.contains('show'))), 'HORA abre na view dela');
  ult = ultima();
  ok(ult.fonte === 'hora' && ult.desde === '2026-12-06' && ult.ate === HOJE && situacoes('hora').length === 1 && (await th.locator('.compras-chip.ativo').innerText()) === '7 dias', 'HORA: lê o negócio dela, no mesmo período: ' + JSON.stringify(ult));
  texto = limpo(await th.innerText());
  ok(/Total aprovado\s*R\$ 20,00\s*1 venda\s*Ticket médio\s*R\$ 20,00/.test(texto) && !/Taxas Stone/.test(texto), 'HORA: o resumo, sem taxas');
  ok(/Taxas, líquido e data de recebimento chegam pela API de Conciliação da Stone, no dia seguinte \(D\+1\)\. Ela ainda não foi liberada para esta conta; até lá, estes números ficam no Portal Stone\./.test(texto), 'HORA: a nota da conciliação');
  ok(JSON.stringify(await th.locator('.vendas-pdv-aba .cartao-api-aba-nome').allTextContents()) === JSON.stringify(['Todas', 'Caixa HORA']) && (await th.locator('.vendas-pdv-mais-botao').getAttribute('aria-controls')) === 'cartao-api-mais-filtros-hora', 'HORA: as maquininhas dela e o id dos filtros dela');
  if (pasta) await s.screenshot({ path: `${pasta}/cartao-api-hora-1024-claro.png`, fullPage: true });
  n = leituras('hora').length;
  await s.clock.fastForward(60_000);
  await s.waitForTimeout(200);
  ok(leituras('hora').length === n + 1, 'HORA: a leitura a cada minuto é a da HORA');
  await abrir(s, 'tnp');
  await tela.locator('.compras-tabela tbody tr').first().waitFor();
  await s.waitForFunction(() => document.querySelector('#cartao-api-tnp-view .compras-chip.ativo')?.textContent === '7 dias');
  ok(situacoes('tnp').length === 1 && ultima().fonte === 'tnp' && ultima().desde === '2026-12-06', 'voltar à TNP: não pergunta a situação de novo; o período continua');
  await atalho('Hoje', HOJE, HOJE);

  // LI: a leitura ainda não foi ligada.
  await abrir(s, 'lisboa');
  const tl = s.locator('#cartao-api-lisboa-view');
  await tl.getByText('A leitura dos cartões ainda não foi ligada').waitFor();
  ok(/O S2 lê as vendas do painel Stone deste negócio\. Falta configurar a ligação \(endereço, token e empresa\) no servidor\./.test(limpo(await tl.innerText())) && leituras('lisboa').length === 0, 'LI não configurada: o texto e nenhuma leitura');
  ok((await tl.locator('.head h2').innerText().then(limpo)) === 'VND - API Cartões LI / Stone', 'LI: título');
  if (pasta) await s.screenshot({ path: `${pasta}/cartao-api-desligada.png` });

  // Estados ao abrir: carregando e erro (textos de tela.js abrir).
  const s2 = await prepararPagina(ctx);
  const t2 = s2.locator('#cartao-api-tnp-view');
  let soltar;
  segurarSituacao = new Promise((r) => { soltar = r; });
  await abrir(s2);
  await t2.getByText('Carregando…').waitFor();
  ok((await t2.locator('.compras-vazio').count()) === 1, 'abrindo: "Carregando…"');
  if (pasta) await s2.screenshot({ path: `${pasta}/cartao-api-carregando.png` });
  soltar();
  segurarSituacao = null;
  await t2.locator('.compras-tabela tbody tr').first().waitFor();
  const s3 = await prepararPagina(ctx);
  const t3 = s3.locator('#cartao-api-tnp-view');
  modo = 'falha-ao-abrir';
  await abrir(s3);
  await t3.getByText('Não foi possível abrir as vendas de cartão').waitFor();
  ok(/Não foi possível abrir as vendas de cartão\s*O servidor não respondeu\./.test(limpo(await t3.innerText())), 'erro ao abrir: o título e a mensagem do servidor');
  if (pasta) await s3.screenshot({ path: `${pasta}/cartao-api-erro.png` });
  modo = 'proibido';
  await t3.getByRole('button', { name: 'Tentar de novo' }).click();
  await t3.getByText('Você não tem acesso às vendas de cartão. Peça ao administrador.').waitFor();
  ok(true, 'sem acesso (403): a mensagem de acesso');
  modo = 'ok';
  await t3.getByRole('button', { name: 'Tentar de novo' }).click();
  await t3.locator('.compras-tabela tbody tr').first().waitFor();
  ok(true, 'Tentar de novo abre a tela');
  const s4 = await prepararPagina(ctx);
  const t4 = s4.locator('#cartao-api-tnp-view');
  modo = 'falha-na-lista';
  await abrir(s4);
  await t4.getByText('Sem dados ainda.').waitFor();
  ok(/Muitas leituras seguidas\. Espere um minuto e tente de novo\.\s*Tentar de novo/.test(limpo(await t4.innerText())) && (await t4.locator('.cartao-api-periodo').count()) === 1, 'primeira leitura com erro: filtros, o erro e "Sem dados ainda."');
  modo = 'ok';
  await t4.getByRole('button', { name: 'Tentar de novo' }).click();
  await t4.locator('.compras-tabela tbody tr').first().waitFor();
  ok(true, 'Tentar de novo traz as vendas');
  ok(erros.length === 0, 'sem erro de JavaScript: ' + JSON.stringify(erros));
} catch (e) {
  falhas++;
  console.error(e);
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`cartao-api-telas: ${verificacoes} verificações, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
