// VND - API Vendas Comandas TNP / Sistema Compilart (Entradas › API), no navegador. A tela saiu de dist/comandas-creare/ (JavaScript
// puro) para servidor/telas-site/src/telas/comandas-creare (React, 12/12/2026). A API é FINGIDA aqui, com o contrato de
// servidor/api/src/comandas-creare (lista branca do S1); os textos esperados são os da tela antiga (tela.js e detalhe.js).
// Confere: o cartão e o endereço do menu, as três abas com contador, os indicadores, o aviso do retrato velho, os filtros (o que vai
// na consulta), a régua, o destaque das linhas paradas, a paginação, o popup de detalhe (linha do tempo, itens cancelados, a diferença
// vinda da API), os estados carregando / não configurada / erro, a leitura a cada minuto (e que ela para fora da tela), 320/390/1024
// no claro e no escuro sem rolagem lateral e sem erro de JavaScript.
// Dados fictícios. Uso: node tests/comandas-creare-telas.mjs   (PRINTS_COMANDAS=<pasta> guarda os prints)
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

const ROTA = '#/entradas-vendas/api/comandas-creare-painel';
// "Agora" fixo: 12/12/2026 15:00 em São Paulo.
const AGORA = Date.parse('2026-12-12T18:00:00Z');
const antes = (min) => new Date(AGORA - min * 60_000).toISOString();
const HOJE = '2026-12-12';

let modo = 'ok'; // 'ok' | 'desligada' | 'falha-ao-abrir' | 'falha-na-lista'
let retratoMin = 1; // minutos desde o último retrato do robô
const pedidos = [];

const comanda = (o) => ({
  idComanda: 0, numero: 0, mesa: null, status: 1, situacao: 'aberta', abertaEm: antes(30), ultimoLancamentoEm: antes(10), puxadaEm: null,
  puxadaAproximada: false, fechadaEm: null, segundosAberta: 1800, itensValidos: 2, itensCancelados: 0, valorTotalCentavos: 2500,
  valorVendaCentavos: null, diferencaVendaCentavos: null, lancadoPor: 'Atendente Teste A', nomeCliente: null, ...o,
});
const ABERTAS = [
  comanda({ idComanda: 101, numero: 430, mesa: 5, situacao: 'abandonada', status: 2, abertaEm: antes(150), puxadaEm: antes(90), segundosAberta: 9000, valorTotalCentavos: 4590 }),
  comanda({ idComanda: 102, numero: 431, situacao: 'puxada', status: 2, puxadaEm: null, puxadaAproximada: true, ultimoLancamentoEm: antes(20), nomeCliente: 'Cliente Teste' }),
  comanda({ idComanda: 103, numero: 432, situacao: 'aberta', itensCancelados: 1 }),
  comanda({ idComanda: 104, numero: 433, situacao: 'esquecida', abertaEm: antes(60 * 30), segundosAberta: 30 * 3600, ultimoLancamentoEm: antes(60 * 26) }),
  comanda({ idComanda: 105, numero: 434, situacao: 'conta', abertaEm: antes(60 * 72), segundosAberta: 72 * 3600 }),
];
const FECHADAS = [
  comanda({ idComanda: 201, numero: 420, situacao: 'fechada', status: 5, abertaEm: antes(240), fechadaEm: antes(200), segundosAberta: 2400, valorTotalCentavos: 3000, valorVendaCentavos: 3350, diferencaVendaCentavos: 350 }),
  comanda({ idComanda: 202, numero: 421, situacao: 'cancelada', status: 5, abertaEm: antes(300), fechadaEm: antes(100), segundosAberta: 12000 }),
];
const STATUS4 = [comanda({ idComanda: 301, numero: 12, status: 4, situacao: 'esquecida', abertaEm: '2026-10-01T12:00:00Z', segundosAberta: 6000000 })];
const DETALHE = {
  ...FECHADAS[0], observacao: 'Sem cebola', vendaCreareId: 9876, valorSubtotalCentavos: 3200, valorDescontoCentavos: 200,
  itens: [
    { idItem: 1, produtoCodigo: 'P1', descricao: 'Pão de queijo', quantidade: 2, valorTotalCentavos: 1500, funcionario: 'Atendente Teste A', cancelado: false, motivoCancelamento: null, lancadoEm: antes(230) },
    { idItem: 2, produtoCodigo: 'P2', descricao: 'Café', quantidade: 1, valorTotalCentavos: 1500, funcionario: null, cancelado: false, motivoCancelamento: null, lancadoEm: antes(225) },
    { idItem: 3, produtoCodigo: 'P3', descricao: 'Suco', quantidade: 1, valorTotalCentavos: 800, funcionario: null, cancelado: true, motivoCancelamento: 'lançado errado', lancadoEm: antes(220) },
  ],
  linhaDoTempo: [
    { tipo: 'abriu', em: antes(240), texto: 'Abriu a comanda' },
    { tipo: 'item', em: antes(230), texto: '2 × Pão de queijo' },
    { tipo: 'item_cancelado', em: antes(220), texto: 'Cancelou 1 × Suco' },
    { tipo: 'puxada', em: antes(210), texto: 'Puxada no caixa' },
    { tipo: 'fechada', em: antes(200), texto: 'Paga no caixa' },
  ],
};

function atender(url) {
  const p = url.pathname;
  const q = url.searchParams;
  const ok = (data, meta) => [200, { ok: true, data, ...(meta ? { meta } : {}) }];
  if (p === '/api/comandas-creare/situacao') {
    if (modo === 'falha-ao-abrir') return [500, { title: 'O servidor não respondeu.', status: 500, code: 'ERRO' }];
    return ok({ configurada: modo !== 'desligada' });
  }
  if (p === '/api/comandas-creare/opcoes') return ok({ funcionarios: [{ codigo: '7', nome: 'Atendente Teste A' }, { codigo: '9', nome: 'Atendente Teste B' }] });
  if (p === '/api/comandas-creare/indicadores') {
    if (modo === 'falha-na-lista') return [429, { title: 'Muitas consultas.', status: 429, code: 'LIMITE' }];
    return ok({
      retratoEm: antes(retratoMin), abertasAgora: 5, puxadasAgora: 2, abandonadas: 1, contas: 1, esquecidas: 1, status4: 1, valorEmAbertoCentavos: 12345,
      dia: q.get('dia') || HOJE, fechadasNoDia: 2, valorFechadoNoDiaCentavos: 6000, tempoMedioAbertaSegundos: 2700, tempoMedioPuxadaPagaSegundos: 300, diferentesDaVendaNoDia: 1,
    });
  }
  if (p === '/api/comandas-creare') {
    const aba = q.get('aba');
    let itens = aba === 'fechadas' ? FECHADAS : aba === 'status4' ? STATUS4 : ABERTAS;
    if (q.get('situacao')) itens = itens.filter((c) => c.situacao === q.get('situacao'));
    if (q.get('numero')) itens = itens.filter((c) => String(c.numero) === q.get('numero'));
    if (aba === 'fechadas' && q.get('dia') !== HOJE) itens = [];
    const total = aba === 'abertas' && !q.get('situacao') && !q.get('numero') ? 120 : itens.length;
    return ok({ itens, total, page: Number(q.get('pagina')), pageSize: Number(q.get('porPagina')) });
  }
  const m = /^\/api\/comandas-creare\/(\d+)$/.exec(p);
  if (m) return m[1] === '201' ? ok(DETALHE) : ok({ ...ABERTAS.find((c) => String(c.idComanda) === m[1]), observacao: null, vendaCreareId: null, valorSubtotalCentavos: 0, valorDescontoCentavos: 0, itens: [], linhaDoTempo: [] });
  return [404, { title: 'Não encontrado.', status: 404, code: 'NAO_ENCONTRADO' }];
}

const limpo = (t) => t.replace(/\u00a0/g, ' ');
let falhas = 0;
let verificacoes = 0;
const ok = (cond, msg) => {
  verificacoes++;
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const erros = [];
const pasta = process.env.PRINTS_COMANDAS;
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.clock.install({ time: AGORA });
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/comandas-creare**', async (r) => {
    const u = new URL(r.request().url());
    pedidos.push({ caminho: u.pathname, busca: Object.fromEntries(u.searchParams) });
    const [status, resposta] = atender(u);
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  await s.goto(base + 'local.html');
  await s.waitForURL('**/index.html*');
  await s.waitForFunction(() => window.CicluzComandasCreare && window.CicluzRotas && window.CicluzVendasPdvPopup && window.CicluzComprasUI);
  ok(await s.evaluate(() => !window.CicluzComandasDados && !window.CicluzComandasDetalhe), 'a tela antiga (dist/comandas-creare/*.js) não carrega mais');
  ok(await s.evaluate(() => ![...document.querySelectorAll('link[rel=stylesheet],script[src]')].some((n) => /comandas-creare\//.test(n.getAttribute('href') || n.getAttribute('src')))), 'nenhum <script> ou <link> de dist/comandas-creare/ no index.html');
  const cartoes = await s.evaluate(() => window.CicluzComandasCreare.cards());
  ok(JSON.stringify(cartoes) === JSON.stringify([['VND - API Vendas Comandas TNP / Sistema Compilart', 'Comandas do CREARE ao vivo: abertas, puxadas no caixa, abandonadas e pagas', 'comandas-creare:painel']]), 'o cartão do menu é o mesmo (título, texto e comandas-creare:painel)');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

  // Pelo endereço do menu (o mesmo do atalho CMD do menu rápido).
  await s.evaluate((h) => { window.CicluzRotas.abrir(h); }, ROTA);
  const tela = s.locator('#comandas-creare-view');
  await tela.locator('.comandas-linhas > li').first().waitFor();
  ok(await tela.evaluate((v) => v.classList.contains('show') && v.classList.contains('vendas-pdv-view') && v.classList.contains('comandas-creare-view')), 'o endereço do menu abre a view comandas-creare-view');
  ok((await tela.locator('.head h2').innerText().then(limpo)) === 'VND - API Vendas Comandas TNP / Sistema Compilart', 'título da tela');
  ok(/API \/ VND - API Vendas Comandas TNP \/ Sistema Compilart/.test(await tela.locator('.head p').innerText().then(limpo)), 'caminho da tela');
  const DUMP = process.env.HTML_COMANDAS; const dump = async (nome, loc) => { if (DUMP) (await import('node:fs')).writeFileSync(DUMP + '/' + nome + '.html', (await loc.evaluate((n) => n.outerHTML)).replace(/></g, '>\n<')); };
  await dump('abertas', tela);
  let texto = await tela.innerText().then(limpo);
  // Topo: abas com contador e a hora do retrato.
  const abas = await tela.locator('.vendas-pdv-aba').allInnerTexts();
  ok(JSON.stringify(abas.map((t) => t.replace(/\s+/g, ' ').trim())) === JSON.stringify(['Abertas 5', 'Fechadas 2', 'Status 4 1']), 'abas com contador: ' + JSON.stringify(abas));
  ok((await tela.locator('.vendas-pdv-aba.ativa').getAttribute('aria-selected')) === 'true' && (await tela.locator('[role=tabpanel]').getAttribute('aria-labelledby')) === 'comandas-aba-abertas', 'aba Abertas marcada e ligada ao painel');
  ok(/Retrato do CREARE às 14:59/.test(texto), 'hora do último retrato do robô');
  ok(await tela.locator('.comandas-aviso-retrato').isHidden(), 'retrato de 1 minuto: sem aviso');
  // Indicadores.
  ok(/Abertas agora\s*5\s*2 puxada\(s\) no caixa · 1 conta\(s\)/.test(texto), 'placa Abertas agora');
  ok(/Abandonadas\s*1\s*Puxadas no caixa há mais de 1 h/.test(texto) && (await tela.locator('.vendas-pdv-numero.tom-alerta').count()) === 1, 'placa Abandonadas em alerta');
  ok(/Valor em aberto\s*R\$\s*123,45\s*Somando as abertas e as puxadas/.test(texto), 'placa Valor em aberto');
  ok(/Esquecidas\s*1\s*Status 4 ou sem lançamento há 24 h/.test(texto) && (await tela.locator('.vendas-pdv-numero.tom-atencao').count()) === 1, 'placa Esquecidas em atenção');
  ok(/Tempo médio aberta\s*45 min\s*2 paga\(s\) hoje · caixa: 5 min/.test(texto), 'placa Tempo médio aberta');
  // Lista.
  ok(/Comandas em aberto\s*120/.test(texto), 'seção Comandas em aberto com o total');
  ok(JSON.stringify(await tela.locator('.comandas-cab span').allTextContents()) === JSON.stringify(['Comanda', 'Situação', 'Abriu', 'Tempo aberta', 'Itens', 'Valor', 'Lançou', 'Último item', '']), 'colunas das abertas');
  const linhas = tela.locator('.comandas-linhas > li');
  ok((await linhas.count()) === 5, '5 comandas na lista');
  ok(await linhas.nth(0).evaluate((n) => n.className === 'comandas-linha alerta'), 'abandonada com o fio vermelho');
  ok(await linhas.nth(3).evaluate((n) => n.className === 'comandas-linha velha'), 'aberta há mais de 1 dia com o fio âmbar');
  ok(await linhas.nth(4).evaluate((n) => n.className === 'comandas-linha'), 'a conta fica sem destaque (R-248)');
  ok(/no caixa há 1 h 30 min/.test(await linhas.nth(0).innerText().then(limpo)), 'régua da abandonada: tempo no caixa');
  ok(/no caixa há 20 min \(aprox\.\)/.test(await linhas.nth(1).innerText().then(limpo)), 'régua da puxada sem hora: conta do último lançamento (aprox.)');
  ok(/Cliente Teste/.test(await linhas.nth(1).innerText().then(limpo)) && /mesa 5/.test(await linhas.nth(0).innerText().then(limpo)), 'mesa e cliente embaixo do número');
  ok(/2 \(\+1 canc\.\)/.test(await linhas.nth(2).innerText().then(limpo)), 'itens com os cancelados');
  ok((await linhas.nth(0).locator('.comandas-regua.tom-alerta .comandas-regua-cheio').evaluate((n) => n.style.getPropertyValue('--parte'))) === '1.0000', 'régua cheia na abandonada');
  ok((await linhas.nth(2).locator('.comandas-regua-cheio').evaluate((n) => n.style.getPropertyValue('--parte'))) === '0.0208', 'régua da aberta: 30 min contra 24 h');
  ok((await linhas.nth(0).locator('.compras-situacao.comandas-selo').innerText().then(limpo)) === 'Abandonada' && (await linhas.nth(0).locator('.comandas-selo').getAttribute('title')) === 'Puxada no caixa há mais de 1 hora, sem pagamento', 'selo da situação com a explicação');
  ok(await tela.locator('.comandas-lista.animar').count() === 1, 'a lista anima ao abrir');
  ok(/1–50 de 120/.test(texto), 'paginação: 1–50 de 120');
  const primeiro = pedidos.findLast((p) => p.caminho === '/api/comandas-creare');
  ok(primeiro.busca.aba === 'abertas' && primeiro.busca.pagina === '1' && primeiro.busca.porPagina === '50' && !('dia' in primeiro.busca), 'consulta das abertas: aba, página, 50 por página, sem dia');
  ok(pedidos.findLast((p) => p.caminho === '/api/comandas-creare/indicadores').busca.dia === HOJE, 'indicadores do dia de hoje');

  // Paginação.
  await tela.getByRole('button', { name: 'Próxima', exact: true }).click();
  await s.waitForFunction(() => /51–100 de 120/.test(document.querySelector('#comandas-creare-view').innerText));
  ok(pedidos.findLast((p) => p.caminho === '/api/comandas-creare').busca.pagina === '2', 'Próxima pede a página 2');
  ok(await tela.locator('.comandas-lista.animar').count() === 0, 'a releitura não anima de novo');

  // Filtros: Situação e nº da comanda vão na consulta; Limpar filtros volta tudo.
  const filtros = tela.locator('.comandas-filtros');
  ok(JSON.stringify(await filtros.locator('.compras-rotulo').allTextContents()) === JSON.stringify(['Situação', 'Funcionário', 'Nº da comanda']), 'filtros das abertas: Situação, Funcionário e Nº da comanda');
  ok((await filtros.locator('.compras-campo-icone').count()) === 3, 'um ícone por campo');
  ok(JSON.stringify(await filtros.getByLabel('Situação').locator('option').allTextContents()) === JSON.stringify(['Todas', 'Aberta', 'Puxada no caixa', 'Abandonada', 'Conta', 'Esquecida']), 'opções de situação das abertas');
  ok(JSON.stringify(await filtros.getByLabel('Funcionário').locator('option').allTextContents()) === JSON.stringify(['Todos', 'Atendente Teste A', 'Atendente Teste B']), 'funcionários das opções');
  await filtros.getByLabel('Situação').selectOption('esquecida');
  await s.waitForFunction(() => document.querySelectorAll('#comandas-creare-view .comandas-linhas > li').length === 1);
  let ultimo = pedidos.findLast((p) => p.caminho === '/api/comandas-creare');
  ok(ultimo.busca.situacao === 'esquecida' && ultimo.busca.pagina === '1', 'Situação vai na consulta e volta à página 1');
  await filtros.getByLabel('Funcionário').selectOption('9');
  await s.waitForTimeout(150);
  ok(pedidos.findLast((p) => p.caminho === '/api/comandas-creare').busca.funcionario === '9', 'Funcionário vai na consulta pelo código');
  await filtros.getByLabel('Nº da comanda').pressSequentially('4a3');
  ok((await filtros.getByLabel('Nº da comanda').inputValue()) === '43', 'Nº da comanda só aceita dígitos');
  await s.clock.fastForward(500);
  await s.waitForTimeout(150);
  ultimo = pedidos.findLast((p) => p.caminho === '/api/comandas-creare');
  ok(ultimo.busca.numero === '43', 'o número vai na consulta depois da pausa: ' + JSON.stringify(ultimo.busca));
  await tela.getByText('Nenhuma comanda em aberto agora.').waitFor();
  ok(true, 'vazio das abertas');
  await tela.getByRole('button', { name: 'Limpar filtros' }).click();
  await linhas.nth(4).waitFor();
  ultimo = pedidos.findLast((p) => p.caminho === '/api/comandas-creare');
  ok(!ultimo.busca.situacao && !ultimo.busca.numero && !ultimo.busca.funcionario, 'Limpar filtros tira os filtros da consulta');
  ok((await filtros.getByLabel('Situação').inputValue()) === '' && (await filtros.getByLabel('Nº da comanda').inputValue()) === '', 'Limpar filtros esvazia os campos');

  // Detalhe de uma aberta sem itens nem horários.
  await linhas.nth(2).getByRole('button', { name: 'Detalhes da comanda 432' }).click();
  let pop = s.locator('.vendas-pdv-popup');
  await pop.waitFor();
  texto = await pop.innerText().then(limpo);
  ok(/O CREARE não informou os horários desta comanda\./.test(texto) && /A comanda está sem itens\./.test(texto) && /A comanda ainda não virou venda\./.test(texto), 'detalhe vazio: as notas da tela antiga');
  await s.keyboard.press('Escape');
  await pop.waitFor({ state: 'detached' });
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Detalhes da comanda 432'), 'Esc fecha e o foco volta ao Detalhes');

  // Teclado nas abas: seta para a direita vai para Fechadas.
  await tela.locator('.vendas-pdv-aba.ativa').focus();
  await s.keyboard.press('ArrowRight');
  await tela.locator('.comandas-lista.aba-fechadas').waitFor();
  ok(await s.evaluate(() => document.activeElement?.id === 'comandas-aba-fechadas'), 'seta para a direita: aba Fechadas com o foco');
  texto = await tela.innerText().then(limpo);
  await dump('fechadas', tela);
  ok(JSON.stringify(await tela.locator('.comandas-cab span').allTextContents()) === JSON.stringify(['Comanda', 'Situação', 'Abriu', 'Fechou', 'Ficou aberta', 'Itens', 'Valor', 'Lançou', '']), 'colunas das fechadas');
  ok(/1 comanda\(s\) paga\(s\) hoje com valor diferente da venda no caixa \(item somado ou desconto\)\. Veja em Detalhes\./.test(texto), 'nota das pagas com diferença');
  ok(/R\$\s*30,00\s*venda R\$\s*33,50/.test(await tela.locator('.comandas-linhas > li').first().innerText().then(limpo)), 'valor da comanda e o da venda (da API)');
  ok(JSON.stringify(await tela.locator('.comandas-filtros .compras-rotulo').allTextContents()) === JSON.stringify(['Dia', 'Situação', 'Funcionário', 'Nº da comanda']), 'fechadas: o filtro Dia aparece');
  ok((await tela.locator('.comandas-filtros .compras-data-campo input').inputValue()) === '12/12/26', 'Dia começa em hoje');
  ok(pedidos.findLast((p) => p.caminho === '/api/comandas-creare').busca.dia === HOJE, 'fechadas: o dia vai na consulta');
  await tela.locator('.comandas-filtros .compras-data-campo input').fill('11/12/26');
  await tela.getByText('Nenhuma comanda fechada neste dia.').waitFor();
  ok(pedidos.findLast((p) => p.caminho === '/api/comandas-creare').busca.dia === '2026-12-11' && pedidos.findLast((p) => p.caminho === '/api/comandas-creare/indicadores').busca.dia === '2026-12-11', 'outro dia vai na lista e nos indicadores');
  ok(/2 paga\(s\) em 11\/12/.test(await tela.innerText().then(limpo)), 'indicador do dia escolhido: "em 11/12"');
  await tela.getByRole('button', { name: 'Limpar filtros' }).click();
  await tela.locator('.comandas-linhas > li').first().waitFor();

  // Detalhe de uma paga com diferença (só o que vem da API).
  await tela.getByRole('button', { name: 'Detalhes da comanda 420' }).click();
  pop = s.locator('.vendas-pdv-popup');
  await pop.waitFor();
  texto = await pop.innerText().then(limpo);
  await dump('detalhe', pop);
  ok(/Comanda 420/.test(texto) && /Aberta 11:00 · fechada 11:40/.test(texto), 'título e subtítulo do detalhe');
  ok(/Valor da comanda\s*R\$\s*30,00/.test(texto) && /Paga/.test(texto) && /Fechada no caixa · Ficou aberta 40 min · Lançou: Atendente Teste A/.test(texto), 'topo do detalhe');
  ok((await pop.locator('.comandas-tempo-passo').count()) === 5 && (await pop.locator('.comandas-tempo-passo.marca-cancelado').count()) === 1 && (await pop.locator('.comandas-tempo-passo.marca-caixa').count()) === 1, 'linha do tempo com as marcas');
  ok(/2 × Pão de queijo · Atendente Teste A\s*R\$\s*15,00/.test(texto) && /1 item cancelado/.test(texto) && /— cancelado: lançado errado/.test(texto), 'itens e o cancelado com o motivo');
  ok((await pop.locator('.comandas-item-cancelado s').count()) === 2, 'só o produto e o valor do cancelado ficam riscados');
  ok(/Venda no caixa nº 9876\s*R\$\s*33,50/.test(texto) && /Diferença\s*\+ R\$\s*3,50/.test(texto) && /A venda saiu maior que a comanda: item somado no caixa\./.test(texto), 'venda e a diferença vinda da API');
  ok(/Desconto na comanda\s*− R\$\s*2,00/.test(texto) && /observação\s*sem cebola/i.test(texto), 'Mais e Observação');
  await pop.getByRole('button', { name: 'Fechar' }).click();
  await pop.waitFor({ state: 'detached' });

  // Status 4.
  await tela.getByRole('tab', { name: /Status 4/ }).click();
  await tela.locator('.comandas-lista.aba-status4').waitFor();
  texto = await tela.innerText().then(limpo);
  ok(/Status 4 — antigas, nunca fechadas/.test(texto) && /O CREARE nunca fechou estas comandas e não diz o que o status 4 significa\. Ficam separadas para conferência\./.test(texto), 'Status 4: título e nota');
  ok(JSON.stringify(await tela.locator('.comandas-filtros .compras-rotulo').allTextContents()) === JSON.stringify(['Funcionário', 'Nº da comanda']), 'Status 4: sem filtro de situação');
  await tela.getByRole('tab', { name: /Abertas/ }).click();
  await tela.locator('.comandas-lista.aba-abertas').waitFor();

  // Retrato velho: o aviso aparece.
  retratoMin = 12;
  await tela.getByRole('button', { name: 'Sincronizar' }).click();
  await tela.locator('.comandas-aviso-retrato:not([hidden])').waitFor();
  ok((await tela.locator('.comandas-aviso-retrato').innerText().then(limpo)) === 'O último retrato do CREARE é de 14:48. O robô da loja pode estar parado: os números abaixo podem estar atrasados.', 'aviso do retrato velho');
  retratoMin = 1;

  // A cada minuto a tela lê sozinha; fora da tela, para.
  let n = pedidos.filter((p) => p.caminho === '/api/comandas-creare').length;
  await s.clock.fastForward(60_000);
  await s.waitForTimeout(200);
  ok(pedidos.filter((p) => p.caminho === '/api/comandas-creare').length === n + 1, 'lê sozinha a cada minuto');
  ok(await tela.locator('.comandas-aviso-retrato').isHidden(), 'retrato novo: o aviso some');
  await s.evaluate(() => document.querySelectorAll('.view').forEach((v) => v.classList.remove('show')));
  n = pedidos.filter((p) => p.caminho === '/api/comandas-creare').length;
  await s.clock.fastForward(60_000);
  await s.clock.fastForward(60_000);
  await s.waitForTimeout(200);
  ok(pedidos.filter((p) => p.caminho === '/api/comandas-creare').length === n, 'fora da tela não lê mais');

  // Erro na leitura: a mensagem e Tentar de novo; o resto da tela continua.
  modo = 'falha-na-lista';
  await s.evaluate((h) => { window.CicluzRotas.abrir(h); }, ROTA);
  await tela.locator('.profiles-error[role=alert]').waitFor();
  ok((await tela.locator('.profiles-error').innerText().then(limpo)) === 'Muitas consultas seguidas. Aguarde um minuto.', 'erro 429 com o texto da tela antiga');
  modo = 'ok';
  await tela.getByRole('button', { name: 'Tentar de novo' }).click();
  await tela.locator('.profiles-error').waitFor({ state: 'detached' });
  ok(true, 'Tentar de novo lê de novo e tira o erro');

  // Larguras e temas.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s.setViewportSize({ width: largura, height: 900 });
      await s.waitForTimeout(150);
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const dentro = await tela.evaluate((v) => [...v.querySelectorAll('.comandas-linhas > li, .vendas-pdv-numero, .comandas-filtros')].filter((n) => n.scrollWidth > n.clientWidth + 1).length);
      ok(sobra <= 0 && dentro === 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: sem rolagem lateral (sobra ${sobra}, caixas cortadas ${dentro})`);
      if (pasta) await s.screenshot({ path: `${pasta}/comandas-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
      if (largura === 390) {
        await tela.getByRole('button', { name: 'Detalhes da comanda 433' }).click();
        await s.locator('.vendas-pdv-popup').waitFor();
        const sobraPop = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(sobraPop <= 0, `390 px ${escuro ? 'escuro' : 'claro'}: popup sem rolagem lateral`);
        if (pasta) await s.screenshot({ path: `${pasta}/comandas-detalhe-390-${escuro ? 'escuro' : 'claro'}.png` });
        await s.keyboard.press('Escape');
      }
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Estados ao abrir: não configurada e erro (textos de tela.js:381-386).
  const s2 = await ctx.newPage();
  s2.on('pageerror', (e) => erros.push(e.message));
  await s2.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s2.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s2.route('**/api/comandas-creare**', async (r) => {
    const [status, resposta] = atender(new URL(r.request().url()));
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  modo = 'desligada';
  await s2.goto(base + 'local.html');
  await s2.waitForURL('**/index.html*');
  await s2.waitForFunction(() => window.CicluzComandasCreare && window.CicluzRotas && window.CicluzComprasUI);
  await s2.evaluate((h) => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzRotas.abrir(h); }, ROTA);
  const t2 = s2.locator('#comandas-creare-view');
  await t2.getByText('A leitura das comandas ainda não foi ligada').waitFor();
  ok(/O S2 lê as comandas do Sistema Pralis, que recebe o robô do CREARE\. Falta configurar a ligação entre os dois sistemas no servidor\./.test(await t2.innerText().then(limpo)), 'não configurada: o texto da tela antiga');
  modo = 'falha-ao-abrir';
  await s2.evaluate((h) => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzRotas.abrir(h); }, ROTA);
  // A situação "não configurada" já foi lida: abrir de novo não pergunta outra vez (como a antiga). Recarrega para ver o erro.
  await s2.reload();
  await s2.waitForFunction(() => window.CicluzComandasCreare && window.CicluzComprasUI);
  await s2.evaluate((h) => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzRotas.abrir(h); }, ROTA);
  await t2.getByText('Não foi possível abrir as comandas').waitFor();
  ok(/O servidor não respondeu\./.test(await t2.innerText().then(limpo)), 'erro ao abrir: o título e a mensagem do servidor');
  modo = 'ok';
  await t2.getByRole('button', { name: 'Tentar de novo' }).click();
  await t2.locator('.comandas-linhas > li').first().waitFor();
  ok(true, 'Tentar de novo abre a tela');
  ok(erros.length === 0, 'sem erro de JavaScript: ' + JSON.stringify(erros));
} catch (e) {
  falhas++;
  console.error(e);
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`comandas-creare-telas: ${verificacoes} verificações, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
