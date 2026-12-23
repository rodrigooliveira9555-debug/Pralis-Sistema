// CNT - API Open Finance TNP / HORA / LI (Transferências › API), no navegador. Base da migração de dist/extrato-tnp/ (JavaScript puro) para
// servidor/telas-site/src/telas/extrato-tnp (React, 22/12/2026). A API é FINGIDA aqui, com o contrato de servidor/shared/src/extrato-tnp.ts;
// os textos esperados são os da tela antiga (dados.js, filtros.js, paineis.js, detalhe.js e tela.js).
// Confere: os 3 cartões do menu, as abas das contas (Contas · Corrente · Poupança · Cartão), Sincronizar, a faixa do banco e os avisos, o
// período (atalhos), os filtros (busca, entradas/saídas, Mais filtros com a quantidade, valor inválido, Limpar), o resumo da conta e do
// cartão, o extrato por dia (Mostrar mais), a análise (tocar na barra filtra), faturas e aplicações, o popup de detalhe, o CSV, os estados
// carregando / não ligado / erro ao abrir / erro na leitura, a troca de empresa e 320/390/1024 no claro e no escuro sem rolagem lateral nem
// erro de JavaScript.
// Dados fictícios. Uso: node tests/extrato-tnp-telas.mjs   (PRINTS_EXTRATO=<pasta> guarda prints e o HTML de cada estado, para comparar a
// tela antiga com a nova: o HTML tem de sair igual)
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

// "Agora" fixo: 12/12/2026 15:00 em São Paulo (sábado).
const AGORA = Date.parse('2026-12-12T18:00:00Z');
const HOJE = '2026-12-12';

let modo = 'ok'; // 'ok' | 'falha-ao-abrir' | 'proibido' | 'falha-na-lista'
let segurarSituacao = null;
let muitos = false; // 230 lançamentos no período (Mostrar mais)
const pedidos = [];

const conta = (o) => ({ contaId: 'c', tipo: 'BANK', subtipo: 'CHECKING_ACCOUNT', nome: 'CONTA CORRENTE PJ', numero: '0001/123-4', saldoCentavos: 0, saldoLidoEm: '2026-12-12T09:00:00Z', detalhes: {}, ...o });
const CORRENTE = conta({ contaId: 'c1', saldoCentavos: 1234567, detalhes: { chequeEspecialLimiteCentavos: 500000, chequeEspecialUsadoCentavos: 120000 } });
const POUPANCA = conta({ contaId: 'c2', subtipo: 'SAVINGS_ACCOUNT', nome: 'POUPANÇA PJ', numero: '0001/987-6', saldoCentavos: 250000 });
const CARTAO = conta({ contaId: 'c3', tipo: 'CREDIT', subtipo: 'CREDIT_CARD', nome: 'CAIXA ELO GRAFITE', numero: '1234', saldoCentavos: -84590,
  detalhes: { bandeira: 'CAIXA ELO GRAFITE', limiteCentavos: 1000000, disponivelCentavos: 150000, vencimento: '2026-12-20', pagamentoMinimoCentavos: 12000 } });

const lanc = (id, dia, hora, valor, o = {}) => ({ transacaoId: id, contaId: 'c1', data: dia + 'T' + hora + '.000Z', dia, descricao: 'LANC ' + id, valorCentavos: valor,
  tipo: valor < 0 ? 'DEBIT' : 'CREDIT', situacao: 'POSTED', saldoCentavos: null, operacao: 'PIX', categoria: 'Groceries', contraparte: null, detalhes: {}, ...o });
const BANCO = [
  lanc('l1', '2026-12-11', '13:20:00', 150000, { descricao: 'PIX RECEBIDO CLIENTE', contraparte: 'CLIENTE FICTÍCIO LTDA', categoria: 'Non-recurring income',
    detalhes: { forma: 'PIX', documento: { tipo: 'CNPJ', numero: '11.222.333/0001-44' }, descricaoBanco: 'PIX RECEBIDO CLIENTE FICT' } }),
  lanc('l2', '2026-12-11', '00:00:00', -45000, { descricao: 'PAGTO BOLETO ENERGIA', operacao: 'BOLETO', categoria: 'Electricity', contraparte: 'ENERGIA FICTÍCIA SA' }),
  lanc('l3', '2026-12-10', '10:05:00', -1290, { descricao: '=TARIFA PACOTE', operacao: 'PACOTE_TARIFA_SERVICOS', categoria: 'Bank fees' }),
  lanc('l4', '2026-12-10', '16:45:00', -3000, { descricao: 'PIX ENVIADO', situacao: 'PENDING', contraparte: 'FORNECEDOR "TESTE"; LTDA' }),
  lanc('l5', '2026-12-09', '12:00:00', 80000, { contaId: 'c2', descricao: 'RENDIMENTO POUPANCA', operacao: 'RENDIMENTO_APLIC_FINANCEIRA', categoria: 'Proceeds interests and dividends' }),
  lanc('l6', '2026-12-08', '09:30:00', -200000, { descricao: 'TED FOLHA', operacao: 'TED', categoria: 'Salary', detalhes: { forma: 'TED', motivo: 'Pagamento de salário', operacaoDetalhe: 'TED D+0' } }),
  lanc('l7', '2026-12-08', '09:35:00', -500, { descricao: 'OPERACAO NOVA', operacao: 'OPERACAO_SEM_NOME_AINDA', categoria: null }),
];
const CARTAO_LANC = [
  lanc('k1', '2026-12-11', '20:10:00', -25990, { contaId: 'c3', descricao: 'ATACADO FICTÍCIO', operacao: 'CARTAO', categoria: 'Wholesale', situacao: 'PENDING',
    detalhes: { estabelecimento: { nome: 'ATACADO FICTÍCIO SA', cnpj: '22.333.444/0001-55', ramo: 'Groceries', cnae: '4711-3/02' },
      cartao: { final: '1234', parcela: 2, parcelas: 3, dataCompra: '2026-11-11', tipoPagamento: 'Parcelado', mcc: 5411 } } }),
  lanc('k2', '2026-12-07', '14:00:00', -6000, { contaId: 'c3', descricao: 'POSTO FICTÍCIO', operacao: 'CARTAO', categoria: 'Gas stations' }),
  lanc('k3', '2026-12-06', '11:00:00', 10000, { contaId: 'c3', descricao: 'ESTORNO COMPRA', operacao: 'ESTORNO', categoria: 'Shopping' }),
];
const MUITOS = Array.from({ length: 230 }, (_, i) => lanc('m' + i, '2026-12-' + String(6 + (i % 7)).padStart(2, '0'), '1' + (i % 10) + ':00:00', -(100 + i), { descricao: 'COMPRA ' + i }));
const FATURAS = [
  { faturaId: 'f1', vencimento: '2026-11-20', fechamento: '2026-11-10', totalCentavos: 70000, minimoCentavos: 10000, encargosCentavos: 0, pagoCentavos: 70000, parcelavel: true },
  { faturaId: 'f2', vencimento: '2026-12-20', fechamento: '2026-12-10', totalCentavos: 84590, minimoCentavos: 12000, encargosCentavos: 350, pagoCentavos: 0, parcelavel: true },
];
const INVESTIMENTOS = [{ investimentoId: 'i1', nome: 'CDB FICTÍCIO', tipo: 'FIXED_INCOME', subtipo: 'CDB', saldoCentavos: 1000000, rentabilidade12m: 11.234, emissor: 'BANCO', data: null, lidoEm: '2026-12-12T09:00:00Z' }];

function dados(fonte, desde, ate, contaId) {
  const conexoes = fonte === 'hora'
    ? [{ instituicao: 'Bradesco PJ', situacao: 'UPDATED', atualizadoNaPluggy: null, consentimentoExpira: null, erro: null }]
    : [{ instituicao: 'Caixa PJ', situacao: 'LOGIN_ERROR', atualizadoNaPluggy: '2026-12-12T09:00:00Z', consentimentoExpira: '2026-12-30T12:00:00Z', erro: 'Senha trocada no banco' }];
  const todas = fonte === 'hora' ? [conta({ contaId: 'h1', saldoCentavos: -5000 })] : [CORRENTE, POUPANCA, CARTAO];
  const doCartao = contaId === 'c3';
  const contas = contaId ? todas.filter((c) => c.contaId === contaId) : todas.filter((c) => c.tipo === 'BANK');
  let lista = fonte === 'hora' ? [] : muitos ? MUITOS : doCartao ? CARTAO_LANC : BANCO.filter((l) => !contaId || l.contaId === contaId);
  lista = lista.filter((l) => l.dia >= desde && l.dia <= ate);
  const porDia = new Map();
  lista.forEach((l) => { if (!porDia.has(l.dia)) porDia.set(l.dia, []); porDia.get(l.dia).push(l); });
  const totais = { entradas: 0, saidas: 0, liquido: 0, quantidade: 0, pendentes: 0 };
  return {
    geradoEm: '2026-12-12T17:59:00Z', ultimaBusca: fonte === 'hora' ? null : { em: '2026-12-12T08:00:00Z', ok: false }, conexoes, contas, todasAsContas: todas,
    saldoTotalCentavos: doCartao ? 0 : contas.reduce((s, c) => s + c.saldoCentavos, 0), faturas: doCartao ? FATURAS : [], investimentos: fonte === 'hora' ? [] : INVESTIMENTOS,
    hoje: { ...totais, dia: HOJE }, periodo: { ...totais, desde, ate },
    dias: [...porDia.entries()].map(([dia, lancamentos]) => ({ dia, entradas: 0, saidas: 0, lancamentos })),
  };
}

function atender(url) {
  const p = url.pathname;
  const q = url.searchParams;
  const ok = (data) => [200, { ok: true, data }];
  if (p === '/api/extrato-tnp/situacao') {
    if (modo === 'falha-ao-abrir') return [500, { title: 'O servidor não respondeu.', status: 500, code: 'ERRO' }];
    if (modo === 'proibido') return [403, { title: 'Sem acesso.', status: 403, code: 'INSUFFICIENT_PERMISSION' }];
    return ok({ configurado: q.get('fonte') !== 'lisboa' });
  }
  if (p === '/api/extrato-tnp') {
    if (modo === 'falha-na-lista') return [502, { title: 'O coletor não respondeu.', status: 502, code: 'COLETOR' }];
    return ok(dados(q.get('fonte'), q.get('desde'), q.get('ate'), q.get('conta')));
  }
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
const leituras = (fonte) => pedidos.filter((x) => x.caminho === '/api/extrato-tnp' && (!fonte || x.busca.fonte === fonte));
const situacoes = (fonte) => pedidos.filter((x) => x.caminho === '/api/extrato-tnp/situacao' && x.busca.fonte === fonte);
const ultima = () => leituras().at(-1).busca;

const navegador = await abrirNavegador();
const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const erros = [];
const pasta = process.env.PRINTS_EXTRATO;
if (pasta) fs.mkdirSync(pasta, { recursive: true });
let n = 0;
// O HTML de cada estado, para comparar a tela antiga com a nova. O calendário (peça pronta do site) fica de fora e o id do popup é
// normalizado; o resto tem de sair igual.
const normalizar = (h) => h.replace(/vendas-pdv-popup-titulo-\d+/g, 'vendas-pdv-popup-titulo-N').replace(/ (data-exemplo-visto|data-cicluz-[a-z-]+)="[^"]*"/g, '');
async function guardar(nome, local) {
  if (!pasta) return;
  n += 1;
  fs.writeFileSync(`${pasta}/${String(n).padStart(2, '0')}-${nome}.html`, normalizar(await local.evaluate((x) => { const c = x.cloneNode(true); c.querySelectorAll('.compras-data-painel').forEach((p) => p.remove()); return c.innerHTML; })));
}

async function prepararPagina(ctx) {
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/extrato-tnp**', async (r) => {
    const u = new URL(r.request().url());
    pedidos.push({ caminho: u.pathname, busca: Object.fromEntries(u.searchParams) });
    if (u.pathname === '/api/extrato-tnp/situacao' && segurarSituacao) await segurarSituacao;
    const [status, resposta] = atender(u);
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  await s.goto(base + 'local.html');
  await s.waitForURL('**/index.html*');
  await s.waitForFunction(() => window.CicluzExtratoTnp && window.CicluzVendasPdvPopup && window.CicluzComprasUI);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return s;
}
const abrir = (s, cartao = 'extrato') => s.evaluate((c) => { window.CicluzExtratoTnp.abrir(c); }, cartao);
const lido = (s, id) => s.waitForFunction((v) => /Lido do coletor às/.test(document.querySelector('#' + v + ' .vendas-pdv-vivo-texto')?.textContent || ''), id);

try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await ctx.clock.install({ time: AGORA });
  const s = await prepararPagina(ctx);

  // Os cartões do menu (menuCardsOf lê cards(); openSection abre "extrato-tnp:<cartão>").
  const cartoes = await s.evaluate(() => window.CicluzExtratoTnp.cards());
  ok(JSON.stringify(cartoes) === JSON.stringify([
    ['CNT - API Open Finance TNP / Banco Caixa Econômica', 'Conta, poupança e cartão da Caixa PJ da TNP, pelo Meu Pluggy', 'extrato-tnp:extrato'],
    ['CNT - API Open Finance HORA / Banco Bradesco', 'Conta, poupança e cartão do Bradesco PJ do restaurante HORA, pelo Meu Pluggy', 'extrato-tnp:hora'],
    ['CNT - API Open Finance LI / Banco Caixa Econômica', 'Contas e cartão da Padaria Lisboa, pelo Meu Pluggy', 'extrato-tnp:lisboa'],
  ]), 'os 3 cartões do menu (título, texto e extrato-tnp:<cartão>)');
  ok(await s.evaluate(() => { window.CicluzExtratoTnp.abrir('outra'); return !document.querySelector('.extrato-tnp-view.show'); }), 'abrir com um cartão que não existe não faz nada');

  // Abrir a TNP.
  await abrir(s);
  const tela = s.locator('#extrato-tnp-view');
  await tela.locator('.extrato-tnp-lancamento').first().waitFor();
  await lido(s, 'extrato-tnp-view');
  ok(await tela.evaluate((v) => v.classList.contains('show') && v.classList.contains('extrato-tnp-view') && v.classList.contains('compras-view')), 'abre a view extrato-tnp-view');
  ok((await tela.locator('.head h2').innerText().then(limpo)) === 'CNT - API Open Finance TNP / Banco Caixa Econômica', 'título da tela');
  ok(/API \/ CNT - API Open Finance TNP \/ Banco Caixa Econômica/.test(await tela.locator('.head p').innerText().then(limpo)), 'caminho da tela');
  ok(situacoes('tnp').length === 1 && leituras('tnp').length === 1, 'abre: a situação da ligação e uma leitura');
  let ult = ultima();
  ok(ult.fonte === 'tnp' && ult.desde === '2026-12-06' && ult.ate === HOJE && Object.keys(ult).length === 3, 'leitura: fonte, desde (7 dias) e até (hoje): ' + JSON.stringify(ult));
  let texto = limpo(await tela.innerText());
  const abas = await tela.locator('.vendas-pdv-aba').evaluateAll((x) => x.map((b) => [b.textContent, b.title, b.getAttribute('aria-selected'), b.tabIndex]));
  ok(JSON.stringify(abas) === JSON.stringify([
    ['Contas', 'Conta corrente e poupança somadas', 'true', 0],
    ['Corrente', 'CONTA CORRENTE PJ · 0001/123-4', 'false', -1],
    ['Poupança', 'POUPANÇA PJ · 0001/987-6', 'false', -1],
    ['Cartão ELO GRAFITE', 'CAIXA ELO GRAFITE · 1234', 'false', -1],
  ]), 'abas: Contas (as duas somadas), Corrente, Poupança e o Cartão: ' + JSON.stringify(abas));
  ok(/^Lido do coletor às 15:00$/.test(await tela.locator('.vendas-pdv-vivo-texto').innerText()), 'hora da última leitura');
  ok(/Banco lido em 12\/12 às 06:00\s*A Pluggy lê o banco 1 vez por dia: o movimento de hoje costuma aparecer amanhã\. Autorização do Meu Pluggy vale até 30\/12\/2026\./.test(texto), 'faixa: quando o banco foi lido e a autorização');
  const avisos = await tela.locator('.extrato-tnp-aviso').allTextContents();
  ok(JSON.stringify(avisos) === JSON.stringify(['A conexão Caixa PJ está com erro: Senha trocada no banco', 'A autorização do Meu Pluggy vence em 18 dias. Renove para o extrato não parar.', 'A última busca do coletor falhou (12/12 às 05:00).']), 'avisos: erro da conexão, autorização vencendo e a busca que falhou: ' + JSON.stringify(avisos));
  ok(/Resumo de 06\/12 a 12\/12\s*Saldo atual\s*R\$ 14\.845,67\s*Corrente e poupança · lido em 12\/12 às 06:00\s*Entradas\s*\+R\$ 2\.300,00\s*2 lançamentos · 1 pendente fora do total\s*Saídas\s*−R\$ 2\.467,90\s*4 lançamentos\s*Resultado\s*−R\$ 167,90\s*Entradas menos saídas\s*Cheque especial\s*R\$ 3\.800,00\s*disponível de R\$ 5\.000,00\s*24% usado/.test(texto), 'resumo das contas: saldo, entradas, saídas (pendente fora), resultado e o cheque especial');
  const falaDoUso = limpo(await tela.locator('.extrato-tnp-uso').getAttribute('aria-valuetext'));
  ok(falaDoUso === 'R$ 1.200,00 de R$ 5.000,00 (24%)', 'barra do cheque especial fala em reais: ' + falaDoUso);
  ok(/Extrato\s*7\s*Exportar CSV/.test(texto), 'extrato com a contagem e Exportar CSV');
  const dias = await tela.locator('.extrato-tnp-dia-cab').evaluateAll((x) => x.map((c) => [...c.children].map((f) => f.textContent).join(' ').replace(/\u00a0/g, ' ')));
  ok(JSON.stringify(dias) === JSON.stringify([
    'sexta-feira, 11/12 Entradas +R$ 1.500,00 · Saídas −R$ 450,00',
    'quinta-feira, 10/12 Entradas +R$ 0,00 · Saídas −R$ 12,90',
    'quarta-feira, 09/12 Entradas +R$ 800,00 · Saídas −R$ 0,00',
    'terça-feira, 08/12 Entradas +R$ 0,00 · Saídas −R$ 2.005,00',
  ]), 'dias, do mais novo, com entradas e saídas (pendente fora): ' + JSON.stringify(dias));
  const primeira = limpo(await tela.locator('.extrato-tnp-lancamento').first().innerText()).replace(/\s+/g, ' ');
  ok(primeira === 'PIX RECEBIDO CLIENTE 10:20 · Pix · CLIENTE FICTÍCIO LTDA Receita eventual +R$ 1.500,00 Detalhes', 'lançamento: descrição, hora, operação, quem, categoria e valor: ' + primeira);
  ok((await tela.locator('.extrato-tnp-lancamento').nth(1).locator('small').innerText()) === 'Boleto · ENERGIA FICTÍCIA SA', 'meia-noite UTC: sem hora');
  ok((await tela.locator('.extrato-tnp-lancamento.pendente').count()) === 1 && /Pendente/.test(await tela.locator('.extrato-tnp-lancamento.pendente').innerText()), 'pendente marcado');
  ok((await tela.locator('.extrato-tnp-lancamento').last().locator('small').innerText()) === '06:35 · Operacao sem nome ainda', 'operação sem nome em português aparece como veio, legível');
  ok(/Saídas por categoria[\s\S]*Salário\s*R\$ 2\.000,00\s*1 lançamento · 81,0%[\s\S]*Saídas por operação[\s\S]*Entradas por operação/.test(texto), 'análise: saídas por categoria, por operação e entradas por operação');
  ok(/Aplicações\s*1[\s\S]*CDB FICTÍCIO\s*R\$ 10\.000,00\s*11,23%/.test(texto), 'aplicações das contas');
  ok(!/Faturas/.test(texto), 'sem faturas nas contas');
  await guardar('contas', tela.locator('.compras-content'));

  // Popup de detalhe.
  const pop = s.locator('.vendas-pdv-popup');
  const fecharPop = async () => { await s.keyboard.press('Escape'); await pop.waitFor({ state: 'detached' }); };
  await tela.getByRole('button', { name: 'Detalhes de PIX RECEBIDO CLIENTE, +R$ 1.500,00' }).click();
  await pop.waitFor();
  texto = limpo(await pop.innerText());
  ok(/^PIX RECEBIDO CLIENTE\s*sexta-feira, 11\/12 às 10:20 · Corrente/.test(texto), 'popup: título e subtítulo: ' + texto.slice(0, 70));
  ok(/Entrada\s*\+R\$ 1\.500,00\s*Lançado\s*Quem pagou\s*Nome\s*CLIENTE FICTÍCIO LTDA\s*CNPJ\s*11\.222\.333\/0001-44\s*Operação\s*Tipo\s*Pix\s*Forma\s*Pix\s*Categoria\s*Receita eventual\s*Descrição no banco\s*PIX RECEBIDO CLIENTE FICT\s*$/i.test(texto), 'popup: valor, quem pagou, operação: ' + texto);
  ok((await pop.evaluate((x) => x.style.getPropertyValue('--menu-accent') + ' ' + x.style.getPropertyValue('--panel-text'))) === '#f97316 #9a3412', 'popup na cor de Transferências');
  await guardar('popup-entrada', pop.locator('..'));
  await fecharPop();
  const focoDepois = limpo(String(await s.evaluate(() => document.activeElement?.getAttribute('aria-label'))));
  ok(focoDepois === 'Detalhes de PIX RECEBIDO CLIENTE, +R$ 1.500,00', 'Esc fecha e o foco volta ao Detalhes: ' + focoDepois);
  await tela.getByRole('button', { name: 'Detalhes de PIX ENVIADO, −R$ 30,00' }).click();
  await pop.waitFor();
  texto = limpo(await pop.innerText());
  ok(/Saída\s*−R\$ 30,00\s*Pendente\s*Pendente: o banco ainda não confirmou, por isso fica fora dos totais da conta\.\s*Quem recebeu\s*Nome\s*FORNECEDOR "TESTE"; LTDA/i.test(texto), 'popup do pendente: a nota e quem recebeu: ' + texto);
  await guardar('popup-pendente', pop.locator('..'));
  await fecharPop();

  // CSV.
  const [baixado] = await Promise.all([s.waitForEvent('download'), tela.getByRole('button', { name: 'Exportar CSV' }).click()]);
  const csv = fs.readFileSync(await baixado.path(), 'utf8');
  const csvLinhas = csv.split('\r\n');
  ok(baixado.suggestedFilename() === 'extrato-tnp-2026-12-06-a-2026-12-12.csv', 'nome do CSV: ' + baixado.suggestedFilename());
  ok(csvLinhas[0] === '\ufeffData;Hora;Conta;Descrição;Operação;Categoria;Quem pagou/recebeu;Documento;Estabelecimento;Parcela;Valor;Situação', 'CSV: BOM e o cabeçalho');
  ok(csvLinhas[1] === '11/12/26;10:20;Corrente;PIX RECEBIDO CLIENTE;Pix;Receita eventual;CLIENTE FICTÍCIO LTDA;11.222.333/0001-44;;;1500,00;Lançado', 'CSV linha 1: ' + csvLinhas[1]);
  ok(csvLinhas.some((l) => l.startsWith("10/12/26;07:05;Corrente;'=TARIFA PACOTE;")) && csvLinhas.some((l) => l.includes(';"FORNECEDOR ""TESTE""; LTDA";') && l.endsWith(';-30,00;Pendente')), 'CSV: fórmula vira texto; aspas e ponto e vírgula protegidos');
  if (pasta) fs.writeFileSync(`${pasta}/extrato.csv`, csv);

  // Filtros.
  const filtros = tela.locator('.compras-secao').filter({ has: s.locator('h3', { hasText: /^Filtros$/ }) });
  await filtros.getByRole('button', { name: 'Saídas', exact: true }).click();
  await s.waitForFunction(() => /Extrato\s*5/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok((await filtros.locator('.compras-chip.ativo').allTextContents()).includes('Saídas'), 'Saídas marcado');
  ok(/Resumo de 06\/12 a 12\/12[\s\S]*Entradas \(filtrado\)\s*\+R\$ 0,00[\s\S]*Os números seguem os filtros\./.test(limpo(await tela.innerText())), 'filtrado: o resumo diz e mostra a nota');
  await guardar('so-saidas', tela.locator('.compras-content'));
  await filtros.getByRole('button', { name: /^Mais filtros/ }).click();
  ok((await filtros.locator('#extrato-tnp-mais-filtros').isVisible()) && (await filtros.getByRole('button', { name: /^Menos filtros/ }).getAttribute('aria-expanded')) === 'true', 'Mais filtros abre');
  const op = await filtros.locator('select').first().evaluate((x) => [...x.options].map((o) => o.textContent));
  ok(JSON.stringify(op) === JSON.stringify(['Todas', 'Boleto (1)', 'Operacao sem nome ainda (1)', 'Pacote de tarifas (1)', 'Pix (2)', 'Rendimento de aplicação (1)', 'TED (1)']), 'opções de operação com a quantidade, em ordem: ' + JSON.stringify(op));
  await filtros.locator('select').first().selectOption('PIX');
  await s.waitForFunction(() => /Extrato\s*1/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok((await filtros.getByRole('button', { name: /^Menos filtros \(1\)$/ }).count()) === 1, 'o botão mostra 1 filtro em uso');
  const valorMin = filtros.locator('#extrato-tnp-mais-filtros input').first();
  // O site põe a máscara de dinheiro no campo (validacao-de-campos.ts): letra não entra, e o valor chega como "R$ 40,00".
  await valorMin.fill('4000');
  await s.clock.fastForward(450);
  ok((await valorMin.inputValue()).replace(/\u00a0/g, ' ') === 'R$ 40,00', 'o campo de valor com a máscara de dinheiro do site');
  await s.waitForFunction(() => /Extrato\s*0/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok(/Nenhum lançamento com estes filtros\.\s*Limpe os filtros para ver o período inteiro\./.test(limpo(await tela.innerText())), 'nada passa: o aviso de limpar os filtros');
  await valorMin.fill('1000');
  await s.clock.fastForward(450);
  await s.waitForFunction(() => /Extrato\s*1/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || '') && document.querySelector('#extrato-tnp-view .extrato-tnp-aviso-periodo:not([hidden])') === null);
  ok((await filtros.getByRole('button', { name: /^Menos filtros \(2\)$/ }).count()) === 1, 'valor a partir de: 2 filtros em uso');
  await guardar('mais-filtros', tela.locator('.compras-content'));
  await filtros.getByRole('button', { name: 'Limpar filtros' }).click();
  await s.waitForFunction(() => /Extrato\s*7/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok(await s.evaluate(() => document.activeElement?.textContent === 'Limpar filtros'), 'Limpar filtros: tudo volta e o foco fica no Limpar');
  const busca = filtros.locator('input[type=search]');
  // O site (revisao-de-layout.ts) recolhe toda busca da tela atrás da lupa redonda: abre por ela.
  await filtros.getByRole('button', { name: /^Abrir busca/ }).click();
  ok(await busca.isVisible(), 'a lupa abre a busca');
  await busca.fill('cliente fictício');
  await s.clock.fastForward(250);
  await s.waitForFunction(() => /Extrato\s*1/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok(true, 'busca sem acento acha o cliente');
  await busca.fill('');
  await s.clock.fastForward(250);
  await s.waitForFunction(() => /Extrato\s*7/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  // Tocar na barra filtra (e de novo, solta).
  const barra = tela.locator('.vendas-pdv-barra[data-chave="categoria"][data-id="Electricity"]');
  await barra.click();
  await s.waitForFunction(() => /Extrato\s*1/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok((await tela.locator('.vendas-pdv-barra[data-chave="categoria"][data-id="Electricity"]').getAttribute('aria-pressed')) === 'true' && await s.evaluate(() => document.activeElement?.dataset.id === 'Electricity'), 'barra marcada e com o foco');
  ok((await filtros.locator('select').nth(1).inputValue()) === 'Electricity', 'o filtro de categoria acompanha a barra');
  await guardar('barra', tela.locator('.compras-content'));
  await tela.locator('.vendas-pdv-barra[data-chave="categoria"][data-id="Electricity"]').click();
  await s.waitForFunction(() => /Extrato\s*7/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok(true, 'de novo na barra solta o filtro');
  await filtros.getByRole('button', { name: /^Menos filtros/ }).click();

  // Aba do cartão.
  await tela.getByRole('tab', { name: 'Cartão ELO GRAFITE' }).click();
  await s.waitForFunction(() => /Faturas/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ult = ultima();
  ok(ult.conta === 'c3', 'aba do cartão lê com a conta');
  ok(await s.evaluate(() => document.activeElement?.textContent === 'Cartão ELO GRAFITE'), 'o foco fica na aba escolhida');
  texto = limpo(await tela.innerText());
  ok(/Fatura em aberto\s*-R\$ 845,90\s*Lida em 12\/12 às 06:00\s*Limite disponível\s*R\$ 1\.500,00\s*de R\$ 10\.000,00\s*85% usado\s*Vencimento\s*20\/12\/26\s*Mínimo R\$ 120,00\s*Compras\s*−R\$ 319,90\s*2 compras · 1 na fatura aberta/.test(texto), 'resumo do cartão: fatura, limite, vencimento e compras (a pendente entra): ' + texto.slice(texto.indexOf('Resumo'), texto.indexOf('Resumo') + 300));
  ok(/Faturas\s*2[\s\S]*20\/12\/26\s*Próxima\s*10\/12\/26\s*R\$ 845,90\s*R\$ 120,00\s*R\$ 3,50\s*—/.test(texto), 'faturas com a próxima marcada');
  ok(!/Aplicações/.test(texto), 'sem aplicações no cartão');
  ok((await tela.locator('.vendas-pdv-cheio.alto').count()) === 1, 'limite usado alto (85%) em destaque');
  await guardar('cartao', tela.locator('.compras-content'));
  await tela.getByRole('button', { name: /^Detalhes de ATACADO FICTÍCIO/ }).click();
  await pop.waitFor();
  texto = limpo(await pop.innerText());
  ok(/Compra da fatura que ainda está aberta: entra nas compras do cartão\.[\s\S]*Estabelecimento\s*Empresa\s*ATACADO FICTÍCIO SA\s*CNPJ\s*22\.333\.444\/0001-55\s*Ramo\s*Mercado e atacado\s*CNAE\s*4711-3\/02\s*Cartão\s*Final\s*1234\s*Parcela\s*2 de 3\s*Data da compra\s*11\/11\/26\s*Pagamento\s*Parcelado\s*Código do ramo \(MCC\)\s*5411\s*$/i.test(texto), 'popup do cartão: estabelecimento e cartão: ' + texto);
  await guardar('popup-cartao', pop.locator('..'));
  await fecharPop();

  // Período: atalhos.
  const periodo = tela.locator('.compras-secao').filter({ has: s.locator('h3', { hasText: /^Período$/ }) });
  ok(JSON.stringify(await periodo.locator('.extrato-tnp-periodo .compras-chip').allTextContents()) === JSON.stringify(['Hoje', 'Ontem', '7 dias', 'Este mês', 'Mês passado', '31 dias']) && (await periodo.locator('.compras-chip.ativo').innerText()) === '7 dias', 'atalhos do período com 7 dias marcado: ' + JSON.stringify(await periodo.locator('.compras-chip').allTextContents()) + ' ' + JSON.stringify(await periodo.locator('.compras-chip.ativo').allTextContents()));
  ok((await periodo.locator('.compras-data-campo input').first().inputValue()) === '06/12/26' && (await periodo.locator('.compras-data-campo input').last().inputValue()) === '12/12/26', 'datas do período');
  const atalho = async (nome, desde, ate) => {
    const antes = leituras().length;
    await periodo.getByRole('button', { name: nome, exact: true }).click();
    await s.waitForFunction((x) => document.querySelector('#extrato-tnp-view .extrato-tnp-periodo .compras-chip.ativo')?.textContent === x && leituras_ok(), nome).catch(() => {});
    await s.waitForFunction(() => document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.getAttribute('aria-busy') !== 'true');
    await lido(s, 'extrato-tnp-view');
    const u = ultima();
    ok(leituras().length === antes + 1 && u.desde === desde && u.ate === ate && u.conta === 'c3', `${nome}: ${desde} a ${ate} na leitura, a conta continua`);
  };
  await s.evaluate(() => { window.leituras_ok = () => true; });
  await atalho('Mês passado', '2026-11-01', '2026-11-30');
  ok((await periodo.locator('.compras-data-campo input').first().inputValue()) === '01/11/26', 'Mês passado escreve as datas');
  texto = limpo(await tela.innerText());
  ok(/Nenhum lançamento neste período\.\s*Lembre: o movimento de hoje costuma aparecer amanhã\./.test(texto) && await tela.getByRole('button', { name: 'Exportar CSV' }).isDisabled(), 'período vazio: o aviso e o CSV desligado');
  await guardar('vazio', tela.locator('.compras-content'));
  await atalho('Este mês', '2026-12-01', HOJE);
  await atalho('7 dias', '2026-12-06', HOJE);

  // Mostrar mais (200 por vez).
  muitos = true;
  await tela.getByRole('tab', { name: 'Contas' }).click();
  await s.waitForFunction(() => /Mostrando 200 de 230/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok((await tela.locator('.extrato-tnp-lancamento').count()) === 200, '200 lançamentos à vista');
  await tela.getByRole('button', { name: 'Mostrar mais 30' }).click();
  await s.waitForFunction(() => document.querySelectorAll('#extrato-tnp-view .extrato-tnp-lancamento').length === 230);
  ok((await tela.locator('.vendas-pdv-paginacao').count()) === 0 && await s.evaluate(() => document.activeElement === document.querySelectorAll('#extrato-tnp-view .extrato-tnp-detalhes')[200]), 'Mostrar mais: os 30 que faltavam e o foco no primeiro novo');
  muitos = false;
  await tela.getByRole('button', { name: 'Sincronizar' }).click();
  await s.waitForFunction(() => /Extrato\s*7/.test(document.querySelector('#extrato-tnp-view .vendas-pdv-resultados')?.innerText || ''));
  ok(true, 'Sincronizar lê de novo');

  // Tela larga e estreita, claro e escuro.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s.setViewportSize({ width: largura, height: 900 });
      await s.waitForTimeout(50);
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const dentro = await tela.evaluate((v) => [...v.querySelectorAll('.vendas-pdv-numero, .vendas-pdv-barra, .extrato-tnp-lancamento, .extrato-tnp-periodo, .vendas-pdv-abas')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'auto').length);
      ok(sobra <= 0 && dentro === 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: sem rolagem lateral (sobra ${sobra}, caixas cortadas ${dentro})`);
      if (pasta) await s.screenshot({ path: `${pasta}/extrato-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Outra empresa: HORA (uma conta só, sem lançamento) e a volta para a TNP.
  await abrir(s, 'hora');
  const th = s.locator('#extrato-hora-view');
  await th.getByText('Nenhum lançamento neste período.').waitFor();
  ok((await th.locator('.head h2').innerText().then(limpo)) === 'CNT - API Open Finance HORA / Banco Bradesco', 'HORA: título');
  ok(JSON.stringify(await th.locator('.vendas-pdv-aba').allTextContents()) === JSON.stringify(['Corrente']) && ultima().fonte === 'hora' && !ultima().conta, 'HORA: uma conta só, a aba dela e nenhuma conta na leitura');
  texto = limpo(await th.innerText());
  ok(/Banco lido em —/.test(texto) && /Saldo atual\s*-R\$ 50,00/.test(texto) && (await th.locator('.extrato-tnp-aviso').count()) === 0, 'HORA: banco sem data de leitura, saldo negativo e nenhum aviso: ' + texto);
  await guardar('hora', th.locator('.compras-content'));
  await abrir(s, 'extrato');
  await tela.locator('.extrato-tnp-lancamento').first().waitFor();
  ok(situacoes('tnp').length === 1 && ultima().fonte === 'tnp' && !ultima().conta, 'voltar à TNP: não pergunta a situação de novo; começa nas Contas');

  // LI: o extrato ainda não foi ligado.
  await abrir(s, 'lisboa');
  const tl = s.locator('#extrato-lisboa-view');
  await tl.getByText('Este extrato ainda não foi ligado').waitFor();
  ok(/O S2 lê o extrato do coletor do Meu Pluggy desta empresa\. Falta publicar o coletor ou configurar a ligação no servidor\./.test(limpo(await tl.innerText())) && leituras('lisboa').length === 0, 'LI não ligada: o texto e nenhuma leitura');
  await guardar('lisboa', tl.locator('.compras-content'));

  // Estados ao abrir: carregando e erro.
  const s2 = await prepararPagina(ctx);
  const t2 = s2.locator('#extrato-tnp-view');
  let soltar;
  segurarSituacao = new Promise((r) => { soltar = r; });
  await abrir(s2);
  await t2.getByText('Carregando…').waitFor();
  await guardar('carregando', t2.locator('.compras-content'));
  soltar();
  segurarSituacao = null;
  await t2.locator('.extrato-tnp-lancamento').first().waitFor();
  ok(true, 'abrindo: "Carregando…" e depois o extrato');
  const s3 = await prepararPagina(ctx);
  const t3 = s3.locator('#extrato-tnp-view');
  modo = 'falha-ao-abrir';
  await abrir(s3);
  await t3.getByText('Não foi possível abrir o extrato').waitFor();
  ok(/Não foi possível abrir o extrato\s*O servidor não respondeu\.\s*Tentar de novo/.test(limpo(await t3.innerText())), 'erro ao abrir: o título, a mensagem do servidor e Tentar de novo');
  await guardar('erro-ao-abrir', t3.locator('.compras-content'));
  modo = 'proibido';
  await t3.getByRole('button', { name: 'Tentar de novo' }).click();
  await t3.getByText('Você não tem acesso ao extrato bancário. Peça ao administrador.').waitFor();
  ok(true, 'sem acesso (403): a mensagem de acesso');
  modo = 'ok';
  await t3.getByRole('button', { name: 'Tentar de novo' }).click();
  await t3.locator('.extrato-tnp-lancamento').first().waitFor();
  ok(true, 'Tentar de novo abre o extrato');
  modo = 'falha-na-lista';
  await t3.getByRole('button', { name: 'Sincronizar' }).click();
  await t3.getByText('O coletor não respondeu.').waitFor();
  ok((await t3.locator('.extrato-tnp-aviso').count()) === 0 && (await t3.locator('.extrato-tnp-lancamento').count()) === 0 && (await t3.locator('[role=alert].profiles-error').count()) >= 1, 'erro na leitura: só o erro e Tentar de novo (nada do período anterior à vista)');
  await guardar('erro-na-leitura', t3.locator('.compras-content'));
  modo = 'ok';
  await t3.locator('.vendas-pdv-resultados').getByRole('button', { name: 'Tentar de novo' }).click();
  await t3.locator('.extrato-tnp-lancamento').first().waitFor();
  ok(true, 'Tentar de novo traz o extrato');
  ok(erros.length === 0, 'sem erro de JavaScript: ' + JSON.stringify(erros));
} catch (e) {
  falhas++;
  console.error(e);
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`extrato-tnp-telas: ${verificacoes} verificações, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
