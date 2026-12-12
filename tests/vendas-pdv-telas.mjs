// VND - API Vendas Geral TNP / Sistema Criare (Entradas › API), no navegador. Base da migração de dist/vendas-pdv/ (JavaScript puro)
// para servidor/telas-site/src/telas/vendas-pdv (React, 12/12/2026). A API é FINGIDA aqui, com o contrato de servidor/shared/src/vendas-pdv.ts;
// os textos esperados são os da tela antiga (dados.js, filtros.js, popup.js e tela.js).
// Confere: o cartão e o endereço do menu, as abas dos PDVs, Sincronizar, o resumo (total, ticket médio, canceladas), Por PDV e Por tipo de
// pagamento (tocar filtra), a tabela, a ordem, a paginação, os filtros (atalhos do período, início depois do fim, Mais filtros, grupo de
// vendas com a janela do caixa e a primeira venda, produto com pausa, Limpar filtros), o popup de detalhe (Esc, Tab preso, fundo), os
// estados carregando / não configurada / erro, a leitura a cada minuto (e que para fora da tela), as pontes que outras telas usam
// (CicluzVendasPdvPopup, CicluzVendasPdvDados, CicluzVendasPdv) e 320/390/1024 no claro e no escuro sem rolagem lateral nem erro de JavaScript.
// Dados fictícios. Uso: node tests/vendas-pdv-telas.mjs   (PRINTS_VENDAS=<pasta> guarda prints e o HTML da tela)
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

const ROTA = '#/entradas-vendas/api/vendas-pdv-relatorio';
// "Agora" fixo: 12/12/2026 15:00 em São Paulo (sábado).
const AGORA = Date.parse('2026-12-12T18:00:00Z');
const HOJE = '2026-12-12';

let modo = 'ok'; // 'ok' | 'desligada' | 'falha-ao-abrir' | 'falha-na-lista'
let segurarSituacao = null; // promessa: a situação só responde quando ela termina (estado "Carregando…")
const pedidos = [];

const PDVS = [
  { id: 'pdv-1', nome: 'TNP-PC-CXPDV-1', codigo: null, ativo: true },
  { id: 'pdv-2', nome: 'TNP-PC-CXPDV-2', codigo: null, ativo: true },
  { id: 'pdv-b', nome: 'TNP-PC-BALCAO', codigo: null, ativo: true },
  { id: 'pdv-3', nome: 'TNP-PC-CXPDV-3', codigo: null, ativo: false },
];
const OPCOES = {
  pdvs: PDVS,
  formasPagamento: [{ id: 'f-din', nome: 'Dinheiro', categoria: null }, { id: 'f-pix', nome: 'Pix', categoria: null }],
  turnos: [
    { id: 't-m', nome: 'Manhã', horaInicio: '06:00:00', horaFim: '13:30:00', ativo: true },
    { id: 't-x', nome: 'Antigo', horaInicio: '00:00:00', horaFim: '01:00:00', ativo: false },
  ],
};
const venda = (o) => ({
  id: 'v', dataReferencia: HOJE, dataVenda: '2026-12-12T17:30:00Z', descricao: '', valorOriginal: '0', valorAcrescimo: '0', valorDesconto: '0',
  valorLiquido: '0', status: 'aprovado', cancelamentoJustificativa: null, cancelamentoMotivo: null, pdvId: 'pdv-1', pdvNome: 'TNP-PC-CXPDV-1',
  colaboradorNome: null, pagamentos: [], itensVenda: [], ...o,
});
const VENDAS = [
  venda({
    id: 'v1', valorOriginal: '37.00', valorDesconto: '2.00', valorAcrescimo: '0.50', valorLiquido: '35.50', colaboradorNome: 'Operador Teste A',
    pagamentos: [
      { id: 'pg1', formaPagamentoId: 'f-pix', formaPagamentoNome: 'Pix', tipoPagamentoAutomacao: null, totalPago: '30.00' },
      { id: 'pg2', formaPagamentoId: null, formaPagamentoNome: null, tipoPagamentoAutomacao: 'DINHEIRO', totalPago: '5.50' },
    ],
    itensVenda: [
      { produtoAutomacaoCodigo: 'P1', descricaoProduto: 'Pão francês', quantidade: 2, valorUnitario: 5, valorTotal: 10 },
      { produtoAutomacaoCodigo: 'P2', descricaoProduto: 'Café', quantidade: 1, valorUnitario: 27, valorTotal: 27 },
    ],
  }),
  venda({ id: 'v2', dataVenda: '2026-12-12T16:05:09Z', pdvId: 'pdv-2', pdvNome: 'TNP-PC-CXPDV-2', status: 'cancelado', valorOriginal: '20.00', valorLiquido: '20.00', cancelamentoMotivo: 'Erro de digitação' }),
  venda({ id: 'v3', dataVenda: '2026-12-12T15:00:00Z', pdvId: 'pdv-b', pdvNome: 'TNP-PC-BALCAO', status: 'aguardando_aprovacao', valorOriginal: '1179.00', valorLiquido: '1179.00', colaboradorNome: 'Operador Teste B', pagamentos: [{ id: 'pg3', formaPagamentoId: null, formaPagamentoNome: '  ', tipoPagamentoAutomacao: null, totalPago: '1179.00' }] }),
  venda({ id: 'v4', dataVenda: '2026-12-12T13:00:00Z', pdvId: null, pdvNome: null, status: 'estranho', valorOriginal: '1', valorLiquido: '1' }),
];
const TOTAIS = {
  totalGeral: 1234.5, quantidade: 3,
  porFormaPagamento: [
    { formaPagamentoId: 'f-din', formaPagamento: 'Dinheiro', categoriaFechamentoCaixa: null, total: 234.5, quantidade: 1 },
    { formaPagamentoId: 'f-pix', formaPagamento: 'Pix', categoriaFechamentoCaixa: null, total: 1000, quantidade: 2 },
    { formaPagamentoId: null, formaPagamento: 'Sem forma', categoriaFechamentoCaixa: null, total: 0, quantidade: 0 },
  ],
};
const DO_PDV = { 'pdv-1': { totalGeral: 800, quantidade: 2 }, 'pdv-2': { totalGeral: 434.5, quantidade: 1 }, 'pdv-b': { totalGeral: 0, quantidade: 0 } };

function atender(url) {
  const p = url.pathname;
  const q = url.searchParams;
  const ok = (data) => [200, { ok: true, data }];
  if (p === '/api/vendas-pdv/situacao') {
    if (modo === 'falha-ao-abrir') return [500, { title: 'O servidor não respondeu.', status: 500, code: 'ERRO' }];
    return ok({ configurada: modo !== 'desligada' });
  }
  if (p === '/api/vendas-pdv/opcoes') return ok(OPCOES);
  if (p === '/api/vendas-pdv/primeira') return ok({ pdvNome: q.get('pdvNome'), dataVenda: '2026-12-12T09:12:34Z' });
  if (modo === 'falha-na-lista') return [429, { title: 'Muitas consultas seguidas. Aguarde um minuto.', status: 429, code: 'LIMITE' }];
  if (p === '/api/vendas-pdv/totais') {
    if (q.get('produto') === 'nada') return ok({ totalGeral: 0, quantidade: 0, porFormaPagamento: [] });
    if (q.get('status') === 'cancelado') return ok({ totalGeral: 20, quantidade: 1, porFormaPagamento: [] });
    const pdv = q.get('pdvId');
    if (pdv) return ok({ ...DO_PDV[pdv], porFormaPagamento: [] });
    if (q.get('formaPagamentoId') === 'f-pix') return ok({ totalGeral: 1000, quantidade: 2, porFormaPagamento: [TOTAIS.porFormaPagamento[1]] });
    return ok(TOTAIS);
  }
  if (p === '/api/vendas-pdv') {
    let itens = VENDAS;
    if (q.get('pdvId')) itens = itens.filter((v) => v.pdvId === q.get('pdvId'));
    if (q.get('status')) itens = itens.filter((v) => v.status === q.get('status'));
    if (q.get('produto') === 'nada') itens = [];
    if (q.get('dataInicio') !== q.get('dataFim')) itens = itens.map((v) => ({ ...v, dataReferencia: '2026-12-1' + (v.id === 'v1' ? '1' : '2') }));
    const filtrada = ['pdvId', 'status', 'produto', 'formaPagamentoId'].some((k) => q.get(k));
    return ok({ itens, total: filtrada ? itens.length : 120, page: Number(q.get('page')), pageSize: Number(q.get('pageSize')) });
  }
  return [404, { title: 'Não encontrado.', status: 404, code: 'NAO_ENCONTRADO' }];
}

const limpo = (t) => t.replace(/ /g, ' ');
let falhas = 0;
let verificacoes = 0;
const ok = (cond, msg) => {
  verificacoes++;
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const listas = (caminho) => pedidos.filter((x) => x.caminho === caminho);
const ultimaLista = () => listas('/api/vendas-pdv').at(-1).busca;

const navegador = await abrirNavegador();
const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const erros = [];
const pasta = process.env.PRINTS_VENDAS;
if (pasta) fs.mkdirSync(pasta, { recursive: true });

async function prepararPagina(ctx) {
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/vendas-pdv**', async (r) => {
    const u = new URL(r.request().url());
    pedidos.push({ caminho: u.pathname, busca: Object.fromEntries(u.searchParams) });
    if (u.pathname === '/api/vendas-pdv/situacao' && segurarSituacao) await segurarSituacao;
    const [status, resposta] = atender(u);
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  await s.goto(base + 'local.html');
  await s.waitForURL('**/index.html*');
  await s.waitForFunction(() => window.CicluzVendasPdv && window.CicluzRotas && window.CicluzVendasPdvPopup && window.CicluzVendasPdvDados && window.CicluzComprasUI);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return s;
}
const abrir = (s) => s.evaluate((h) => { window.CicluzRotas.abrir(h); }, ROTA);

try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.clock.install({ time: AGORA });
  // Grupos de vendas e horário do caixa fictícios (só neste navegador de teste).
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('teste-vendas-pdv')) return;
    sessionStorage.setItem('teste-vendas-pdv', '1');
    localStorage.setItem('cicluz-horarios-funcionamento-v2', JSON.stringify({ version: 2, itens: [{ id: 'hf-teste', nome: 'Horário Teste', ativo: true, identidade: { modo: 'sigla', sigla: 'HT', icone: 'relogio' }, faixas: [{ id: 'fx-1', dias: ['0', '1', '2', '3', '4', '5', '6'], abre: '06:00', fecha: '13:30' }] }] }));
  });
  const s = await prepararPagina(ctx);

  // Pontes e o caminho antigo.
  ok(await s.evaluate(() => !window.CicluzVendasPdvFiltros), 'o quadro de filtros antigo (dist/vendas-pdv/filtros.js) não carrega mais');
  ok(await s.evaluate(() => ![...document.querySelectorAll('script[src]')].some((n) => /vendas-pdv\//.test(n.getAttribute('src')))), 'nenhum <script> de dist/vendas-pdv/ no index.html');
  ok(await s.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].some((n) => /vendas-pdv\/vendas-pdv\.css/.test(n.getAttribute('href')))), 'vendas-pdv.css continua carregado (extrato-tnp, cartão e comandas usam)');
  const cartoes = await s.evaluate(() => window.CicluzVendasPdv.cards());
  ok(JSON.stringify(cartoes) === JSON.stringify([['VND - API Vendas Geral TNP / Sistema Criare', 'Vendas do CREARE ao vivo, por PDV, horário e tipo de pagamento', 'vendas-pdv:relatorio']]), 'o cartão do menu é o mesmo (título, texto e vendas-pdv:relatorio)');
  const chaves = await s.evaluate(() => Object.keys(window.CicluzVendasPdvDados).sort().join(','));
  ok(chaves === 'ROTULO_STATUS,abasPdv,carregarOpcoes,consultar,dataCurta,estado,gruposDeVendas,hojeIso,hora,janelaDoGrupo,mensagemErro,moeda,nomePagamento,numero,reiniciarFiltro,situacao,somarDias,subgruposSoComComputador', 'CicluzVendasPdvDados com a mesma interface: ' + chaves);
  // groups.js (VND - Grupos de Vendas › Nome histórico): lê estado.opcoes.pdvs e chama carregarOpcoes() quando está vazio.
  const deGroups = await s.evaluate(async () => {
    const VD = window.CicluzVendasPdvDados;
    const antes = (VD.estado.opcoes.pdvs || []).length;
    const p = VD.carregarOpcoes();
    const promessa = p && typeof p.then === 'function';
    await p;
    return { antes, promessa, depois: VD.estado.opcoes.pdvs.map((x) => x.nome).join(',') };
  });
  ok(deGroups.antes === 0 && deGroups.promessa && deGroups.depois === 'TNP-PC-CXPDV-1,TNP-PC-CXPDV-2,TNP-PC-BALCAO,TNP-PC-CXPDV-3', 'CicluzVendasPdvDados.carregarOpcoes() enche estado.opcoes.pdvs (o Nome histórico de groups.js)');
  ok(await s.evaluate(() => { const D = window.CicluzVendasPdvDados; return D.moeda(1234.5).replace(/ /g, ' ') === 'R$ 1.234,50' && D.hojeIso() === '2026-12-12' && D.somarDias('2026-12-01', -1) === '2026-11-30' && D.dataCurta('2026-12-12') === '12/12' && D.hora('2026-12-12T17:30:00Z') === '14:30:00' && D.mensagemErro({ status: 403 }) === 'Você não tem acesso às vendas dos PDVs. Peça ao administrador.' && D.abasPdv().map((a) => a.rotulo).join(',') === 'TNP-PC-CXPDV-1,TNP-PC-CXPDV-2'; }), 'CicluzVendasPdvDados: formatos, datas, mensagens e abas como antes');
  // Popup como o extrato-tnp/detalhe.js e o cartao-api/detalhe.js chamam: montar(corpo) e a volta é a função que fecha.
  const pop0 = await s.evaluate(() => {
    const b = document.createElement('button'); b.textContent = 'quem abriu'; document.body.append(b); b.focus();
    const fechar = window.CicluzVendasPdvPopup.abrir({ titulo: 'Detalhes do lançamento', subtitulo: '12/12 às 10:00', cor: '#f97316', corTexto: '#9a3412', montar(corpo) { const p = document.createElement('p'); p.className = 'teste-corpo'; p.textContent = 'Corpo montado pelo extrato'; corpo.append(p); } });
    const caixa = document.querySelector('.vendas-pdv-popup');
    const r = {
      tipo: typeof fechar, papel: caixa.getAttribute('role'), modal: caixa.getAttribute('aria-modal'), titulo: document.getElementById(caixa.getAttribute('aria-labelledby'))?.textContent,
      sub: caixa.querySelector('.vendas-pdv-popup-cab p')?.textContent, corpo: caixa.querySelector('.vendas-pdv-popup-corpo .teste-corpo')?.textContent,
      cor: caixa.style.getPropertyValue('--menu-accent'), corTexto: caixa.style.getPropertyValue('--panel-text'), foco: document.activeElement?.getAttribute('aria-label'),
      pai: caixa.parentElement.className + '>' + caixa.parentElement.parentElement.tagName,
    };
    fechar();
    r.fechou = !document.querySelector('.vendas-pdv-popup-fundo');
    r.voltou = document.activeElement === b;
    b.remove();
    return r;
  });
  ok(pop0.tipo === 'function' && pop0.papel === 'dialog' && pop0.modal === 'true' && pop0.titulo === 'Detalhes do lançamento' && pop0.sub === '12/12 às 10:00' && pop0.corpo === 'Corpo montado pelo extrato', 'CicluzVendasPdvPopup.abrir: título, subtítulo e o corpo montado por quem chama: ' + JSON.stringify(pop0));
  ok(pop0.cor === '#f97316' && pop0.corTexto === '#9a3412' && pop0.foco === 'Fechar' && pop0.pai === 'vendas-pdv-popup-fundo>BODY', 'popup: a cor de quem chama, o foco no Fechar, o fundo no body');
  ok(pop0.fechou && pop0.voltou, 'a função devolvida fecha o popup e o foco volta a quem abriu');

  // Abrir pelo endereço do menu (o mesmo do atalho PDV do menu rápido).
  await abrir(s);
  const tela = s.locator('#vendas-pdv-view');
  await tela.locator('.compras-tabela tbody tr').first().waitFor();
  await s.waitForFunction(() => /Atualizado às/.test(document.querySelector('#vendas-pdv-view .vendas-pdv-vivo-texto')?.textContent || ''));
  ok(await tela.evaluate((v) => v.classList.contains('show') && v.classList.contains('vendas-pdv-view') && v.classList.contains('compras-view')), 'o endereço do menu abre a view vendas-pdv-view');
  ok((await tela.locator('.head h2').innerText().then(limpo)) === 'VND - API Vendas Geral TNP / Sistema Criare', 'título da tela');
  ok(/API \/ VND - API Vendas Geral TNP \/ Sistema Criare/.test(await tela.locator('.head p').innerText().then(limpo)), 'caminho da tela');
  let texto = await tela.innerText().then(limpo);
  // Topo.
  const abas = await tela.locator('.vendas-pdv-aba').allInnerTexts();
  ok(JSON.stringify(abas) === JSON.stringify(['Todos', 'TNP-PC-CXPDV-1', 'TNP-PC-CXPDV-2']), 'abas: Todos e os caixas ativos na ordem: ' + JSON.stringify(abas));
  ok((await tela.locator('.vendas-pdv-aba').nth(0).getAttribute('title')) === 'Todos os PDVs' && (await tela.locator('.vendas-pdv-aba.ativa').innerText()) === 'Todos' && (await tela.locator('.vendas-pdv-aba.ativa').getAttribute('aria-selected')) === 'true' && (await tela.locator('.vendas-pdv-aba').nth(1).getAttribute('tabindex')) === '-1', 'aba Todos marcada; as outras fora do Tab');
  ok((await tela.locator('.vendas-pdv-abas').getAttribute('role')) === 'tablist' && (await tela.locator('.vendas-pdv-abas').getAttribute('aria-label')) === 'PDV', 'abas com role tablist e rótulo PDV');
  ok((await tela.locator('.vendas-pdv-vivo-texto').innerText()).match(/^Atualizado às 15:00:\d\d$/) && (await tela.locator('.vendas-pdv-vivo-texto').getAttribute('aria-live')) === 'polite', 'hora da última leitura');
  ok((await tela.locator('.vendas-pdv-sincronizar').getAttribute('title')) === 'Ler agora as vendas do Sistema Pralis', 'Sincronizar com a dica');
  // Resumo.
  ok(/Resumo\s*Total vendido\s*R\$ 1\.234,50\s*3 vendas\s*Ticket médio\s*R\$ 411,50\s*Canceladas\s*1\s*R\$ 20,00 dentro do total/.test(texto), 'resumo: total, ticket médio e canceladas');
  ok((await tela.locator('.vendas-pdv-numero.tom-negativo').count()) === 1, 'canceladas em vermelho');
  // Por PDV e Por tipo.
  ok(/Por PDV\s*TNP-PC-CXPDV-1\s*R\$ 800,00\s*2 vendas · 64,8%\s*TNP-PC-CXPDV-2\s*R\$ 434,50\s*1 venda · 35,2%/.test(texto) && !/TNP-PC-BALCAO\s*R\$ 0,00/.test(texto), 'Por PDV: só quem vendeu, do maior ao menor, com a parte do total');
  ok(/Por tipo de pagamento\s*Pix\s*R\$ 1\.000,00\s*2 vendas · 81,0%\s*Dinheiro\s*R\$ 234,50\s*1 venda · 19,0%\s*Sem forma\s*R\$ 0,00\s*0 vendas · 0,0%/.test(texto), 'Por tipo de pagamento: do maior ao menor');
  ok((await tela.locator('.vendas-pdv-lado').getAttribute('class')) === 'vendas-pdv-lado', 'Por PDV e Por tipo lado a lado');
  ok(await tela.locator('.vendas-pdv-barra').last().isDisabled(), 'pagamento sem id: a barra não filtra');
  ok((await tela.locator('.vendas-pdv-cheio').first().evaluate((n) => n.style.getPropertyValue('--parte'))) === '0.6480', 'barra cheia na parte certa');
  // Vendas.
  ok(/Vendas\s*120\s*Mais recentes primeiro/.test(texto), 'seção Vendas com o total e a ordem');
  ok(JSON.stringify(await tela.locator('.compras-tabela th').allTextContents()) === JSON.stringify(['Hora', 'PDV', 'Operador', 'Pagamento', 'Valor', 'Situação']), 'colunas da tabela');
  const linhas = tela.locator('.compras-tabela tbody tr');
  ok((await linhas.count()) === 4, '4 vendas na página');
  ok(limpo(await linhas.nth(0).innerText()).replace(/\s+/g, ' ').trim() === '14:30:00 TNP-PC-CXPDV-1 Operador Teste A Pix + DINHEIRO R$ 35,50 Aprovada Detalhes', 'linha 1: ' + limpo(await linhas.nth(0).innerText()).replace(/\s+/g, ' '));
  ok(limpo(await linhas.nth(1).innerText()).replace(/\s+/g, ' ').trim() === '13:05:09 TNP-PC-CXPDV-2 — — R$ 20,00 Cancelada Detalhes', 'linha 2 (cancelada, sem operador nem pagamento)');
  ok(limpo(await linhas.nth(2).innerText()).replace(/\s+/g, ' ').trim() === '12:00:00 TNP-PC-BALCAO Operador Teste B Sem forma R$ 1.179,00 Aguardando Detalhes', 'linha 3 (PDV fora das abas e forma vazia)');
  ok(limpo(await linhas.nth(3).innerText()).replace(/\s+/g, ' ').trim() === '10:00:00 — — — R$ 1,00 estranho Detalhes', 'linha 4 (sem PDV, situação desconhecida)');
  ok(JSON.stringify(await linhas.locator('.compras-situacao').evaluateAll((n) => n.map((x) => x.className))) === JSON.stringify(['compras-situacao tom-positivo', 'compras-situacao tom-negativo', 'compras-situacao tom-atencao', 'compras-situacao tom-neutro']), 'tons da situação');
  ok((await linhas.nth(0).locator('td').nth(0).getAttribute('class')) === 'caixa-num vendas-pdv-hora' && (await linhas.nth(0).locator('td').nth(4).getAttribute('class')) === 'caixa-num', 'hora e valor alinhados como números');
  ok((await linhas.nth(0).getByRole('button', { name: 'Detalhes da venda das 14:30:00' }).count()) === 1, 'botão Detalhes com o rótulo da hora');
  ok(/1–50 de 120/.test(texto), 'paginação: 1–50 de 120');
  ok(await tela.getByRole('button', { name: 'Anterior' }).isDisabled() && !(await tela.getByRole('button', { name: 'Próxima' }).isDisabled()), 'Anterior desligado na primeira página');
  let ult = ultimaLista();
  ok(ult.dataInicio === HOJE && ult.dataFim === HOJE && ult.ordem === 'desc' && ult.page === '1' && ult.pageSize === '50' && Object.keys(ult).length === 5, 'consulta da lista: hoje, desc, página 1, 50 por página: ' + JSON.stringify(ult));
  const tots = listas('/api/vendas-pdv/totais').slice(-5).map((x) => x.busca);
  ok(tots.some((b) => b.status === 'cancelado') && ['pdv-1', 'pdv-2', 'pdv-b'].every((id) => tots.some((b) => b.pdvId === id)) && !tots.some((b) => b.pdvId === 'pdv-3'), 'totais: o geral, as canceladas e um por PDV ativo');
  if (pasta) fs.writeFileSync(`${pasta}/vendas-pdv-tela.html`, await tela.locator('.compras-content').innerHTML());

  // Paginação e ordem.
  await tela.getByRole('button', { name: 'Próxima' }).click();
  await s.waitForFunction(() => /51–100 de 120/.test(document.querySelector('#vendas-pdv-view').innerText));
  ok(ultimaLista().page === '2', 'Próxima pede a página 2');
  await tela.getByRole('button', { name: 'Anterior' }).click();
  await s.waitForFunction(() => /1–50 de 120/.test(document.querySelector('#vendas-pdv-view').innerText));
  await tela.getByRole('button', { name: 'Mais recentes primeiro' }).click();
  await tela.getByRole('button', { name: 'Mais antigas primeiro' }).waitFor();
  ok(ultimaLista().ordem === 'asc' && ultimaLista().page === '1', 'a ordem troca para as mais antigas e volta à página 1');
  ok((await tela.getByRole('button', { name: 'Mais antigas primeiro' }).getAttribute('title')) === 'Trocar a ordem', 'botão da ordem com a dica');
  await tela.getByRole('button', { name: 'Mais antigas primeiro' }).click();
  await tela.getByRole('button', { name: 'Mais recentes primeiro' }).waitFor();

  // Popup de detalhe.
  await linhas.nth(0).getByRole('button', { name: 'Detalhes' }).click();
  let pop = s.locator('.vendas-pdv-popup');
  await pop.waitFor();
  texto = limpo(await pop.innerText());
  ok(/Detalhes da venda\s*12\/12 às 14:30:00/.test(texto), 'título e subtítulo do detalhe');
  ok(/Total\s*R\$ 35,50\s*Aprovada\s*TNP-PC-CXPDV-1 · Operador Teste A/.test(texto), 'topo: total, situação, PDV e operador');
  ok(/Itens\s*2 × Pão francês\s*R\$ 10,00\s*1 × Café\s*R\$ 27,00/i.test(texto), 'itens');
  ok(/Pagamento\s*Pix\s*R\$ 30,00\s*DINHEIRO\s*R\$ 5,50/i.test(texto), 'pagamento');
  ok(/Valores\s*Subtotal\s*R\$ 37,00\s*Desconto\s*− R\$ 2,00\s*Acréscimo\s*R\$ 0,50\s*Total\s*R\$ 35,50/i.test(texto), 'valores com desconto e acréscimo');
  ok((await pop.locator('.vendas-pdv-detalhe-linhas .forte').count()) === 1 && (await pop.locator('.vendas-pdv-detalhe-bloco h3').allTextContents()).join(',') === 'Itens,Pagamento,Valores', 'blocos e o Total forte');
  ok((await pop.evaluate((n) => n.style.getPropertyValue('--menu-accent'))) === '#eab308', 'popup na cor da tela');
  if (pasta) fs.writeFileSync(`${pasta}/vendas-pdv-popup.html`, await pop.evaluate((n) => n.outerHTML.replace(/vendas-pdv-popup-titulo-\d+/g, 'vendas-pdv-popup-titulo-N')));
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Fechar'), 'o foco vai para o Fechar');
  await s.keyboard.press('Tab');
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Fechar'), 'Tab fica preso no popup');
  await s.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Detalhes da venda das 14:30:00'), 'Esc fecha e o foco volta ao Detalhes');
  await linhas.nth(1).getByRole('button', { name: 'Detalhes' }).click();
  await pop.waitFor();
  texto = limpo(await pop.innerText());
  ok(/Total\s*R\$ 20,00\s*Cancelada\s*TNP-PC-CXPDV-2\s*Itens\s*A venda veio sem itens\.\s*Pagamento\s*Sem pagamento informado\.\s*Valores\s*Subtotal\s*R\$ 20,00\s*Total\s*R\$ 20,00\s*Cancelamento\s*Erro de digitação/i.test(texto), 'detalhe da cancelada: sem itens, sem pagamento e o motivo');
  await s.mouse.click(5, 5);
  await pop.waitFor({ state: 'detached' });
  ok(true, 'tocar no fundo fecha o popup');
  await linhas.nth(3).getByRole('button', { name: 'Detalhes' }).click();
  await pop.waitFor();
  ok(/PDV não informado/.test(limpo(await pop.innerText())) && /estranho/.test(await pop.innerText()), 'sem PDV: "PDV não informado"');
  await pop.getByRole('button', { name: 'Fechar' }).click();
  await pop.waitFor({ state: 'detached' });

  // Filtros: atalhos do período.
  const filtros = tela.locator('.compras-secao').filter({ has: s.locator('h3', { hasText: 'Filtros' }) });
  ok(JSON.stringify(await filtros.locator('.vendas-pdv-periodo > .compras-chips .compras-chip').allTextContents()) === JSON.stringify(['Hoje', 'Ontem', '7 dias', 'Este mês']) && (await filtros.locator('.vendas-pdv-periodo > .compras-chips .compras-chip.ativo').innerText()) === 'Hoje', 'atalhos do período com Hoje marcado');
  ok(JSON.stringify(await filtros.locator('.vendas-pdv-ponta').evaluateAll((n) => n.map((x) => x.getAttribute('aria-label')))) === JSON.stringify(['Início', 'Fim']), 'início e fim agrupados');
  ok(JSON.stringify(await filtros.locator('.vendas-pdv-periodo .compras-rotulo').allTextContents()) === JSON.stringify(['Início', 'Hora', 'Fim', 'Hora']), 'rótulos do período');
  ok((await filtros.locator('.vendas-pdv-periodo .compras-campo-icone').count()) === 4, 'um ícone por campo do período');
  ok((await filtros.locator('.compras-data-campo input').first().inputValue()) === '12/12/26', 'data inicial começa em hoje');
  await filtros.getByRole('button', { name: 'Ontem' }).click();
  await s.waitForFunction(() => document.querySelector('#vendas-pdv-view .compras-chip.ativo')?.textContent === 'Ontem');
  await s.waitForTimeout(100);
  ult = ultimaLista();
  ok(ult.dataInicio === '2026-12-11' && ult.dataFim === '2026-12-11', 'Ontem vai na consulta');
  ok((await filtros.locator('.compras-data-campo input').first().inputValue()) === '11/12/26' && (await filtros.locator('.compras-data-campo input').last().inputValue()) === '11/12/26', 'Ontem escreve as datas');
  await filtros.getByRole('button', { name: '7 dias' }).click();
  await s.waitForFunction(() => /\d\d\/\d\d 14:30:00/.test(document.querySelector('#vendas-pdv-view .compras-tabela').innerText));
  ult = ultimaLista();
  ok(ult.dataInicio === '2026-12-06' && ult.dataFim === HOJE, '7 dias vai na consulta');
  ok(/11\/12 14:30:00/.test(await linhas.nth(0).innerText()), 'em vários dias a hora vem com a data');
  await filtros.getByRole('button', { name: 'Este mês' }).click();
  await s.waitForTimeout(150);
  ult = ultimaLista();
  ok(ult.dataInicio === '2026-12-01' && ult.dataFim === HOJE, 'Este mês vai na consulta');
  await filtros.getByRole('button', { name: 'Hoje' }).click();
  await s.waitForTimeout(150);
  // Início depois do fim: o aviso e nenhuma consulta.
  let n = listas('/api/vendas-pdv').length;
  await filtros.locator('.compras-data-campo input').first().fill('13/12/26');
  await filtros.locator('.compras-data-campo input').first().dispatchEvent('change');
  await s.waitForTimeout(150);
  ok((await filtros.locator('.vendas-pdv-aviso.profiles-error').innerText()) === 'O início está depois do fim.' && (await filtros.locator('.vendas-pdv-aviso.profiles-error').getAttribute('role')) === 'alert', 'início depois do fim: o aviso');
  ok(listas('/api/vendas-pdv').length === n, 'início depois do fim: não consulta');
  await filtros.locator('.compras-data-campo input').first().fill('12/12/26');
  await filtros.locator('.compras-data-campo input').first().dispatchEvent('change');
  await s.waitForTimeout(150);
  ok(await filtros.locator('.vendas-pdv-aviso.profiles-error').isHidden(), 'período certo: o aviso some');
  await filtros.locator('.compras-hora-campo input').first().fill('10:00');
  await filtros.locator('.compras-hora-campo input').first().press('Tab');
  await s.waitForTimeout(150);
  ult = ultimaLista();
  ok(ult.horaInicio === '10:00' && !('horaFim' in ult) && (await filtros.locator('.vendas-pdv-periodo > .compras-chips .compras-chip.ativo').count()) === 0, 'hora inicial vai na consulta e tira o atalho marcado');
  await filtros.getByRole('button', { name: 'Hoje' }).click();
  await s.waitForTimeout(150);
  ok(!('horaInicio' in ultimaLista()) && (await filtros.locator('.compras-hora-campo input').first().inputValue()) === '', 'atalho limpa as horas');

  // Mais filtros.
  const mais = filtros.locator('.vendas-pdv-mais-botao');
  ok((await mais.innerText()) === 'Mais filtros' && (await mais.getAttribute('aria-expanded')) === 'false' && (await mais.getAttribute('aria-controls')) === 'vendas-pdv-mais-filtros' && await filtros.locator('#vendas-pdv-mais-filtros').isHidden(), 'Mais filtros fechado');
  await mais.click();
  ok((await mais.innerText()) === 'Menos filtros' && (await mais.getAttribute('aria-expanded')) === 'true' && await filtros.locator('#vendas-pdv-mais-filtros').isVisible(), 'Mais filtros abre');
  const extras = filtros.locator('#vendas-pdv-mais-filtros');
  ok(JSON.stringify(await extras.locator('.compras-rotulo').allTextContents()) === JSON.stringify(['Tipo de pagamento', 'Grupo de vendas', 'Turno', 'Situação', 'Produto']), 'campos de Mais filtros');
  ok(JSON.stringify(await extras.getByLabel('Tipo de pagamento').locator('option').allTextContents()) === JSON.stringify(['Todos', 'Dinheiro', 'Pix']), 'tipos de pagamento das opções');
  ok(JSON.stringify(await extras.getByLabel('Turno').locator('option').allTextContents()) === JSON.stringify(['Todos', 'Manhã (06:00–13:30)']), 'só os turnos ativos, com o horário');
  ok(JSON.stringify(await extras.getByLabel('Situação').locator('option').allTextContents()) === JSON.stringify(['Todas', 'Aprovadas', 'Aguardando aprovação', 'Canceladas']), 'situações');
  ok((await extras.getByLabel('Produto').getAttribute('placeholder')) === 'Nome do produto', 'produto com o exemplo');
  await extras.getByLabel('Turno').selectOption('t-m');
  await s.waitForTimeout(150);
  // A conta do botão: fechar e abrir de novo (a tela antiga só recontava ao abrir ou fechar).
  await mais.click();
  await mais.click();
  ok(ultimaLista().turnoId === 't-m' && (await mais.innerText()) === 'Menos filtros (1)', 'Turno vai na consulta e conta no botão');
  n = listas('/api/vendas-pdv/totais').length;
  await extras.getByLabel('Situação').selectOption('cancelado');
  await linhas.nth(0).waitFor();
  await s.waitForFunction(() => document.querySelectorAll('#vendas-pdv-view .compras-tabela tbody tr').length === 1);
  ok(ultimaLista().status === 'cancelado', 'Situação vai na consulta');
  ok(!listas('/api/vendas-pdv/totais').slice(n).some((x) => x.busca.status === 'cancelado' && Object.keys(x.busca).length === 3) && !/Canceladas\s*1\s*R\$/.test(limpo(await tela.innerText())), 'com Situação escolhida não pede as canceladas à parte');
  await extras.getByLabel('Situação').selectOption('');
  await s.waitForTimeout(150);
  await extras.getByLabel('Produto').pressSequentially('nada');
  await s.waitForTimeout(100);
  ok(ultimaLista().produto === undefined, 'produto espera a pausa');
  await s.clock.fastForward(600);
  await tela.getByText('Nenhuma venda neste filtro.').waitFor();
  ok(ultimaLista().produto === 'nada', 'produto vai na consulta depois da pausa');
  texto = limpo(await tela.innerText());
  ok(/Nenhum PDV vendeu neste filtro\./.test(texto) && /Nenhum pagamento neste filtro\./.test(texto) && /Total vendido\s*R\$ 0,00\s*0 vendas\s*Ticket médio\s*R\$ 0,00\s*Canceladas\s*0\s*Por PDV/.test(texto), 'vazio: Por PDV, Por tipo e o resumo zerado');
  ok(!/de 120/.test(texto) && (await tela.locator('.vendas-pdv-paginacao').count()) === 0, 'vazio: sem paginação');
  if (pasta) await s.screenshot({ path: `${pasta}/vendas-pdv-vazio-1024-claro.png`, fullPage: true });
  await filtros.getByRole('button', { name: 'Limpar filtros' }).click();
  await linhas.nth(3).waitFor();
  ult = ultimaLista();
  ok(!ult.produto && !ult.turnoId && !ult.status, 'Limpar filtros tira os filtros da consulta');
  ok((await mais.innerText()) === 'Menos filtros' && (await extras.getByLabel('Produto').inputValue()) === '' && (await extras.getByLabel('Turno').inputValue()) === '', 'Limpar filtros esvazia os campos e Mais filtros continua aberto');

  // Tocar numa barra de pagamento filtra; de novo, solta.
  await tela.locator('.vendas-pdv-barra', { hasText: 'Pix' }).click();
  await s.waitForFunction(() => /Com um tipo de pagamento escolhido/.test(document.querySelector('#vendas-pdv-view').innerText));
  ok(ultimaLista().formaPagamentoId === 'f-pix', 'barra Pix filtra pelo tipo de pagamento');
  texto = limpo(await tela.innerText());
  ok(/Com um tipo de pagamento escolhido, o total é só a parte paga nele \(como no Sistema Pralis\)\./.test(texto), 'nota do tipo de pagamento');
  ok((await tela.locator('.vendas-pdv-barra.marcada').innerText()).startsWith('Pix') && (await tela.locator('.vendas-pdv-barra.marcada').getAttribute('aria-pressed')) === 'true', 'barra Pix marcada');
  ok((await mais.innerText()) === 'Menos filtros (1)' && (await extras.getByLabel('Tipo de pagamento').inputValue()) === 'f-pix', 'o filtro escolhido pela barra aparece em Mais filtros');
  await tela.locator('.vendas-pdv-barra.marcada').click();
  await s.waitForFunction(() => !/Com um tipo de pagamento escolhido/.test(document.querySelector('#vendas-pdv-view').innerText));
  ok(!ultimaLista().formaPagamentoId, 'tocar de novo solta o tipo de pagamento');

  // Abas de PDV: tocar na barra do PDV e as setas.
  n = listas('/api/vendas-pdv/totais').length;
  await tela.locator('.vendas-pdv-barra', { hasText: 'TNP-PC-CXPDV-2' }).click();
  await s.waitForFunction(() => document.querySelector('#vendas-pdv-view .vendas-pdv-aba.ativa')?.textContent === 'TNP-PC-CXPDV-2');
  await s.waitForFunction(() => document.querySelectorAll('#vendas-pdv-view .compras-tabela tbody tr').length === 1);
  ok(ultimaLista().pdvId === 'pdv-2', 'barra do PDV escolhe a aba do PDV');
  ok(JSON.stringify(await tela.locator('.compras-tabela th').allTextContents()) === JSON.stringify(['Hora', 'Operador', 'Pagamento', 'Valor', 'Situação']), 'com um PDV, a coluna PDV sai');
  ok((await tela.locator('.vendas-pdv-lado').getAttribute('class')) === 'vendas-pdv-lado so-um' && !/Por PDV/.test(await tela.innerText()), 'com um PDV, Por PDV sai');
  ok(listas('/api/vendas-pdv/totais').slice(n).every((x) => x.busca.pdvId === 'pdv-2'), 'com um PDV, não pede o total de cada PDV');
  await tela.locator('.vendas-pdv-aba.ativa').focus();
  await s.keyboard.press('ArrowRight');
  await s.waitForFunction(() => document.activeElement?.textContent === 'Todos' && document.activeElement.classList.contains('ativa'));
  ok(true, 'seta para a direita no último volta a Todos, com o foco');
  await s.keyboard.press('ArrowLeft');
  await s.waitForFunction(() => document.activeElement?.textContent === 'TNP-PC-CXPDV-2' && document.activeElement.classList.contains('ativa'));
  ok(true, 'seta para a esquerda vai ao último');
  await tela.getByRole('tab', { name: 'Todos' }).click();
  await linhas.nth(3).waitFor();

  // Grupo de vendas: o PDV pelo nome do computador, a janela do caixa e a primeira venda.
  await s.evaluate(() => {
    /* global financialGroups */
    financialGroups.vendas.push({ id: 'gv-teste', name: 'PDV Teste', active: true, children: [{ id: 'sg-1m', name: '1M', computerId: 'pc-1', horarioId: 'hf-teste', active: true }, { id: 'sg-2m', name: '2M', computerId: 'pc-x', horarioId: '', active: true }] });
    financialGroups.computadores.push({ id: 'gc-teste', name: 'Computadores Teste', children: [{ id: 'pc-1', name: 'TNP-PC-CXPDV-1' }, { id: 'pc-x', name: 'PC-INEXISTENTE' }] });
  });
  await abrir(s);
  await linhas.nth(3).waitFor();
  texto = limpo(await tela.innerText());
  ok(/Sem bem do Patrimônio \(só o computador antigo\): .*PDV Teste › 1M, PDV Teste › 2M.*\. Ligue cada um a um bem em Entradas › Cadastros Geral › VND - Grupos de Vendas › subgrupo › Dados do equipamento\./.test(texto), 'aviso dos subgrupos só com o computador antigo');
  const opcoesGrupo = await extras.getByLabel('Grupo de vendas').locator('option').allTextContents();
  ok(opcoesGrupo[0] === 'Todos' && opcoesGrupo.includes('PDV Teste › 1M · TNP-PC-CXPDV-1 · 06:00–13:30') && opcoesGrupo.some((t) => t.startsWith('PDV Teste › 2M · PC-INEXISTENTE · ')), 'grupos de vendas com o computador e o horário de hoje: ' + JSON.stringify(opcoesGrupo));
  await extras.getByLabel('Grupo de vendas').selectOption('sg-1m');
  await s.waitForFunction(() => document.querySelector('#vendas-pdv-view .vendas-pdv-aba.ativa')?.textContent === 'TNP-PC-CXPDV-1');
  await tela.getByText(/Janela do caixa/).waitFor();
  const primeira = pedidos.findLast((x) => x.caminho === '/api/vendas-pdv/primeira');
  ok(primeira && primeira.busca.pdvNome === 'TNP-PC-CXPDV-1' && primeira.busca.data === HOJE && !primeira.busca.apartirDe, 'pede a primeira venda do PDV do grupo no dia');
  ult = ultimaLista();
  ok(ult.pdvId === 'pdv-1' && ult.janelaInicio === '06:12' && ult.janelaFim === '13:30', 'grupo: o PDV e a janela (da primeira venda ao fecha) vão na consulta: ' + JSON.stringify(ult));
  ok(/Janela do caixa: 06:12 às 13:30 \(o início é a primeira venda do PDV, às 06:12:34; o fim é o horário do caixa\)\./.test(limpo(await tela.innerText())), 'nota da janela da primeira venda');
  ok((await mais.innerText()) === 'Menos filtros (1)' && (await extras.getByLabel('Grupo de vendas').inputValue()) === 'sg-1m', 'o grupo fica escolhido depois de trocar de aba');
  await filtros.getByRole('button', { name: '7 dias' }).click();
  await s.waitForFunction(() => /janela mais larga/.test(document.querySelector('#vendas-pdv-view').innerText));
  ult = ultimaLista();
  ok(ult.janelaInicio === '06:00' && ult.janelaFim === '13:30', 'vários dias: a janela é o horário do caixa');
  ok(/Janela do caixa: 06:00 às 13:30 \(horário do caixa; em vários dias vale a janela mais larga e a primeira venda não entra\)\./.test(limpo(await tela.innerText())), 'nota da janela em vários dias');
  await filtros.getByRole('button', { name: 'Hoje' }).click();
  await s.waitForTimeout(150);
  await extras.getByLabel('Grupo de vendas').selectOption('sg-2m');
  await extras.locator('.profiles-note.vendas-pdv-aviso:not([hidden])').waitFor();
  ok((await extras.locator('.profiles-note.vendas-pdv-aviso').innerText()) === 'O computador PC-INEXISTENTE não existe no Sistema Pralis: vale só o horário do grupo, em todos os PDVs.', 'grupo sem PDV: o aviso');
  await filtros.getByRole('button', { name: 'Limpar filtros' }).click();
  await s.waitForTimeout(150);
  ult = ultimaLista();
  ok(ult.pdvId === 'pdv-1' && !ult.janelaInicio && (await extras.getByLabel('Grupo de vendas').inputValue()) === '', 'Limpar filtros mantém a aba do PDV e tira o grupo');
  await tela.getByRole('tab', { name: 'Todos' }).click();
  await linhas.nth(3).waitFor();

  // A cada minuto a tela lê sozinha; fora da tela, para.
  n = listas('/api/vendas-pdv').length;
  await s.clock.fastForward(60_000);
  await s.waitForTimeout(200);
  ok(listas('/api/vendas-pdv').length === n + 1, 'lê sozinha a cada minuto');
  await s.evaluate(() => document.querySelectorAll('.view').forEach((v) => v.classList.remove('show')));
  n = listas('/api/vendas-pdv').length;
  await s.clock.fastForward(60_000);
  await s.clock.fastForward(60_000);
  await s.waitForTimeout(200);
  ok(listas('/api/vendas-pdv').length === n, 'fora da tela não lê mais');

  // Erro na leitura: a mensagem e Tentar de novo.
  modo = 'falha-na-lista';
  await abrir(s);
  await tela.locator('.profiles-error').filter({ hasText: 'Muitas' }).waitFor();
  ok((await tela.locator('.profiles-error').filter({ hasText: 'Muitas' }).innerText()) === 'Muitas consultas seguidas. Aguarde um minuto.', 'erro na leitura com a mensagem do servidor');
  modo = 'ok';
  await tela.getByRole('button', { name: 'Tentar de novo' }).click();
  await tela.locator('.profiles-error').filter({ hasText: 'Muitas' }).waitFor({ state: 'detached' });
  await linhas.nth(3).waitFor();
  ok(true, 'Tentar de novo lê de novo e tira o erro');
  await tela.getByRole('button', { name: 'Sincronizar' }).click();
  await s.waitForTimeout(150);
  ok(listas('/api/vendas-pdv').length > n + 1, 'Sincronizar lê de novo');

  // Larguras e temas.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s.setViewportSize({ width: largura, height: 900 });
      await s.waitForTimeout(150);
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const dentro = await tela.evaluate((v) => [...v.querySelectorAll('.vendas-pdv-numero, .vendas-pdv-barra, .vendas-pdv-periodo, .vendas-pdv-topo')].filter((x) => x.scrollWidth > x.clientWidth + 1).length);
      ok(sobra <= 0 && dentro === 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: sem rolagem lateral (sobra ${sobra}, caixas cortadas ${dentro})`);
      if (pasta) await s.screenshot({ path: `${pasta}/vendas-pdv-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
      if (largura === 390) {
        await linhas.nth(0).getByRole('button', { name: 'Detalhes' }).click();
        await s.locator('.vendas-pdv-popup').waitFor();
        const sobraPop = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(sobraPop <= 0, `390 px ${escuro ? 'escuro' : 'claro'}: popup sem rolagem lateral`);
        if (pasta) await s.screenshot({ path: `${pasta}/vendas-pdv-detalhe-390-${escuro ? 'escuro' : 'claro'}.png` });
        await s.keyboard.press('Escape');
        await s.locator('.vendas-pdv-popup').waitFor({ state: 'detached' });
      }
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Estados ao abrir: carregando, não configurada e erro (textos de tela.js abrirRelatorio).
  const s2 = await prepararPagina(ctx);
  const t2 = s2.locator('#vendas-pdv-view');
  let soltar;
  segurarSituacao = new Promise((r) => { soltar = r; });
  modo = 'desligada';
  await abrir(s2);
  await t2.getByText('Carregando…').waitFor();
  ok(true, 'abrindo: "Carregando…"');
  if (pasta) await s2.screenshot({ path: `${pasta}/vendas-pdv-carregando.png` });
  soltar();
  segurarSituacao = null;
  await t2.getByText('A leitura das vendas ainda não foi ligada').waitFor();
  ok(/O S2 lê as vendas do Sistema Pralis, que recebe o robô do CREARE\. Falta configurar a ligação entre os dois sistemas no servidor\./.test(limpo(await t2.innerText())), 'não configurada: o texto da tela antiga');
  if (pasta) await s2.screenshot({ path: `${pasta}/vendas-pdv-desligada.png` });
  const s3 = await prepararPagina(ctx);
  const t3 = s3.locator('#vendas-pdv-view');
  modo = 'falha-ao-abrir';
  await abrir(s3);
  await t3.getByText('Não foi possível abrir as vendas').waitFor();
  ok(/O servidor não respondeu\./.test(limpo(await t3.innerText())), 'erro ao abrir: o título e a mensagem do servidor');
  if (pasta) await s3.screenshot({ path: `${pasta}/vendas-pdv-erro.png` });
  modo = 'ok';
  await t3.getByRole('button', { name: 'Tentar de novo' }).click();
  await t3.locator('.compras-tabela tbody tr').first().waitFor();
  ok(true, 'Tentar de novo abre a tela');
  ok(erros.length === 0, 'sem erro de JavaScript: ' + JSON.stringify(erros));
} catch (e) {
  falhas++;
  console.error(e);
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`vendas-pdv-telas: ${verificacoes} verificações, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
