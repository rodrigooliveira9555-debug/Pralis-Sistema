// MER - Cotação por Fornecedor, Pedido Urgente e a página do fornecedor (telas novas em React, migração 22/12/2026) no navegador, com a API
// de verdade e dados fictícios: o cartão abre a tela; o pedido urgente cria a cotação e os links; o fornecedor, num navegador SEM login,
// responde, vê a compra automática, aceita contraproposta, ajusta a separação e marca o que vende; o comprador aceita e reajusta a
// referência, encerra e leva os pendentes; a Avaliação do Setor abre o urgente preenchido e a pendência é confirmada; o caminho antigo
// saiu; larguras 320/390/1024 claro e escuro.
// Rodar: node tests/cotacao-navegador.mjs (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

// O link do fornecedor nasce desligado no servidor: este teste liga. Desligado, o caminho é o de cotacao-registrada-navegador.mjs.
process.env.COTACAO_LINK_EXTERNO = 'ligado';
const [navegador, api] = await Promise.all([abrirNavegador(), iniciarApi()]);
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
const produto = (id, descricao, x = {}) => ({ id, descricao, status: 'ativo', liberadoCompra: true, unidade: 'UN', saldo: 5, estoqueMin: 2, estoqueMax: null, ...x });
await api.entrar(contexto, { 'cicluz-compras-v1': {
  versao: 1, movimentos: [], catalogo: [], pedidos: [], rodadas: [], convites: [], solicitacoes: [],
  produtos: [produto('p-cola-teste', 'COLA TESTE', { embalagem: 'FD', qtdEmbalagem: 6, medidaCompra: 'UN', estoqueMax: 96, estoqueMin: 10 }), produto('p-gua-teste', 'GUARANA TESTE'), produto('p-cer-teste', 'CERVEJA TESTE'), produto('p-acu-teste', 'ACUCAR TESTE')],
  fornecedores: [{ id: 'f1', nome: 'Distribuidora Teste', situacao: 'ativo', whatsapp: '(31) 90000-0001' }, { id: 'f2', nome: 'Sem Contato Teste', situacao: 'ativo', whatsapp: '' }],
  precosBase: [['p-cola-teste', 8.1], ['p-gua-teste', 7], ['p-cer-teste', 3], ['p-acu-teste', 5]].map(([produtoId, valor]) => ({ id: 'pb-' + produtoId, produtoId, valor, origem: 'importacao', desde: '2026-01-01', ate: null })),
} });
const pagina = async (ctx) => { const pg = await ctx.newPage(); pg.on('pageerror', (e) => erros.push(e.message)); await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); return pg; };
const p = await pagina(contexto);
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const main = p.locator('main');
const doc = async () => JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);

/* 1) O cartão e o Pedido Urgente */
await p.goto(api.url + '/index.html#/saidas-mercadorias/lancamentos/compras-cotacao', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/cotacao\?volta=/, { timeout: 60000 });
await p.getByText('Nenhum produto em cotação agora.', { exact: false }).waitFor({ timeout: 30000 });
ok(true, 'O cartão abre a tela nova; sem cotação, diz o que fazer');
await botao('Pedido Urgente').click();
await p.getByLabel('Fornecedor *').selectOption('f2');
await botao('Preencher com o que está no mínimo').click();
ok(await p.getByLabel('Produto', { exact: true }).inputValue() === 'p-cola-teste' && await p.getByLabel('Quantidade', { exact: true }).inputValue() === '91' && await p.getByLabel('Comprar em').inputValue() === 'UN', 'Preencher com o mínimo: o que falta até o máximo, na unidade do estoque');
await p.getByLabel('Comprar em').selectOption('FD');
await p.getByLabel('Quantidade', { exact: true }).fill('2');
ok((await texto(main)).includes('= 12 UN no estoque'), 'Em fardo, mostra quanto dá no estoque');
await botao('Criar a cotação').click();
await p.getByText('Fornecedor não pode receber cotação: WhatsApp válido (com DDD)').waitFor({ timeout: 15000 });
ok(true, 'Fornecedor sem WhatsApp: o servidor recusa e o que foi digitado fica');
await p.getByLabel('Fornecedor *').selectOption('f1');
for (const [n, id] of [[1, 'p-gua-teste'], [2, 'p-cer-teste']]) {
  await botao('Adicionar item').click();
  const item = p.getByRole('group', { name: 'Item ' + (n + 1) });
  await item.getByLabel('Produto', { exact: true }).selectOption(id);
  await item.getByLabel('Quantidade', { exact: true }).fill('10');
}
await botao('Criar a cotação').click();
await p.getByText('Cotação nº 1 criada. Mande o link ao fornecedor.').waitFor({ timeout: 15000 });
const zap = await p.getByRole('link', { name: 'Enviar pelo WhatsApp: Distribuidora Teste' }).getAttribute('href');
const link = decodeURIComponent(zap).match(/https?:\/\/localhost\S+$/)[0];
ok(/\/novo\/cotacao-fornecedor#tk-[\w-]{24}$/.test(link) && zap.startsWith('https://wa.me/5531900000001?text=') && await botao('Copiar o link de Distribuidora Teste').count() === 1, 'Ligado: o link da página do fornecedor, para copiar ou mandar no WhatsApp dele');

/* 2) O fornecedor, sem login */
const semLogin = await navegador.newContext({ viewport: { width: 390, height: 800 } });
const f = await pagina(semLogin);
const pedidos = [];
f.on('request', (r) => pedidos.push(r.url()));
await f.goto(link, { waitUntil: 'load' });
await f.getByRole('heading', { name: /Cotação nº 1/ }).waitFor({ timeout: 30000 });
const fmain = f.locator('main');
ok(new URL(f.url()).pathname === '/novo/cotacao-fornecedor' && (await texto(fmain)).includes('Pedimos 2 FD (12 UN) · aceitamos variação de 10%') && (await texto(fmain)).includes('Referência R$ 8,10'), 'O fornecedor abre sem login e vê o pedido na forma pedida e a referência');
ok(!pedidos.some((u) => u.includes(link.split('#')[1])) && !pedidos.some((u) => u.includes('/api/sessao')), 'O token não vai em endereço nenhum, e a página não pede sessão');
const bloco = (nome) => f.getByRole('region', { name: nome });
await bloco('COLA TESTE').getByLabel('Valor unitário (R$) *').fill('8,00');
await f.getByRole('button', { name: 'Enviar resposta' }).click();
await f.getByText('Informe o valor unitário de GUARANA TESTE ou marque que não tem.').waitFor({ timeout: 15000 });
ok(await bloco('COLA TESTE').getByLabel('Valor unitário (R$) *').inputValue() === '8,00', 'Falta um valor: avisa e não perde o que foi digitado');
await bloco('GUARANA TESTE').getByLabel('Valor unitário (R$) *').fill('9');
await bloco('CERVEJA TESTE').getByLabel('Disponibilidade').selectOption('sem_estoque');
ok((await texto(fmain)).includes('Total estimado (sem frete): R$ 186,00'), 'O total estimado, sem o que não tem');
await f.getByRole('button', { name: 'Salvar sem enviar' }).click();
await f.getByText('Rascunho salvo. Volte a este link para enviar.').waitFor({ timeout: 15000 });
await f.reload({ waitUntil: 'load' });
await bloco('GUARANA TESTE').getByLabel('Valor unitário (R$) *').waitFor({ timeout: 30000 });
ok(await bloco('GUARANA TESTE').getByLabel('Valor unitário (R$) *').inputValue() === '9', 'O rascunho volta ao abrir o link de novo');
await f.getByRole('button', { name: 'Enviar resposta' }).click();
await f.getByText('Resposta enviada. Obrigado!').waitFor({ timeout: 15000 });
ok((await texto(bloco('COLA TESTE'))).includes('Comprado: pode entregar') && (await texto(bloco('GUARANA TESTE'))).includes('Aguardando o comprador'), 'Dentro da base, comprado sozinho; acima, espera o comprador');

/* 3) O comprador */
await p.goto(api.url + '/novo/cotacao', { waitUntil: 'load' });
const tabela = p.getByRole('table', { name: 'Produtos em cotação' });
await tabela.waitFor({ timeout: 30000 });
await botao('Para decidir (1)').click();
ok(await tabela.locator('tbody tr').count() === 1 && (await texto(tabela)).includes('GUARANA TESTE'), 'Para decidir: só o que está acima da base');
await botao('Ver as ofertas de GUARANA TESTE').click();
await botao('Contrapropor a Distribuidora Teste').click();
await p.getByLabel('Seu valor (R$/un)').fill('7,50');
await botao('Enviar contraproposta').click();
await p.getByText('Contraproposta R$ 7,50/un · aguardando o fornecedor').waitFor({ timeout: 15000 });
await f.reload({ waitUntil: 'load' });
await f.getByRole('button', { name: 'Aceitar a contraproposta de GUARANA TESTE' }).click();
await f.getByText('Contraproposta aceita. O comprador vai confirmar.').waitFor({ timeout: 15000 });
ok(true, 'Contraproposta ainda acima da base: o aceite volta para o comprador');
await botao('Aceitar a oferta de Distribuidora Teste').click();
await botao('Confirmar compra').click();
await p.getByText('A oferta mudou enquanto você decidia. Confira o valor de novo.').waitFor({ timeout: 15000 });
ok(true, 'O comprador com o valor velho na tela não compra por engano');
await p.getByText('R$ 7,50/un · disponível', { exact: false }).first().waitFor({ timeout: 15000 });
await botao('Aceitar a oferta de Distribuidora Teste').click();
await p.getByText('Reajustar a referência para R$ 7,50').click();
await botao('Confirmar compra').click();
await p.getByText('Comprado. Veja em MER - Pedidos a Receber.').waitFor({ timeout: 15000 });
let d = await doc();
ok(d.pedidos.length === 1 && d.pedidos[0].itens.length === 2 && d.pedidos[0].itens[1].modo === 'excecao' && d.precosBase.some((x) => x.produtoId === 'p-gua-teste' && !x.ate && x.valor === 7.5), 'Um pedido só, com os dois itens, e a referência reajustada');

/* 4) O fornecedor depois da compra */
await f.reload({ waitUntil: 'load' });
const pedido = f.getByRole('region', { name: 'Seu pedido' });
await pedido.waitFor({ timeout: 30000 });
const campo = pedido.getByLabel('Quantidade que vou entregar').first();
await campo.fill('20');
ok(await pedido.getByRole('button', { name: 'Salvar ajuste' }).isDisabled(), 'Fora da faixa, não salva');
await campo.fill('11');
await pedido.getByRole('button', { name: 'Salvar ajuste' }).click();
await f.getByText('Ajuste salvo. O comprador vê a quantidade nova no pedido.').waitFor({ timeout: 15000 });
await f.getByRole('button', { name: 'Ver lista' }).click();
await f.getByLabel('Buscar produto').fill('açucar');
await f.getByRole('checkbox', { name: /ACUCAR/ }).check();
await f.getByRole('button', { name: 'Salvar 1 produto(s)' }).click();
await f.getByText('1 produto(s) a mais.', { exact: false }).waitFor({ timeout: 15000 });
d = await doc();
ok(d.pedidos[0].itens[0].pedida === 11 && d.catalogo.some((v) => v.fornecedorId === 'f1' && v.produtoId === 'p-acu-teste' && v.origem === 'fornecedor'), 'A separação e o produto a mais, gravados');
await f.goto(api.url + '/novo/cotacao-fornecedor#tk-' + 'x'.repeat(24), { waitUntil: 'load' });
await f.getByText('Este link de cotação não existe ou venceu.', { exact: false }).waitFor({ timeout: 15000 });
ok(true, 'Link errado: não abre nada');

/* 5) Encerrar e levar os pendentes */
await p.getByLabel('Cotação', { exact: true }).selectOption({ index: 1 });
ok((await texto(main)).includes('2 de 3 produto(s) comprado(s)') && await botao('Pedido urgente com os pendentes').count() === 0, 'Aberta: mostra o que falta e ainda não deixa levar os pendentes');
await botao('Encerrar cotação agora').click();
await botao('Encerrar').click();
await p.getByText('Cotação encerrada.', { exact: true }).waitFor({ timeout: 15000 });
await botao('Pedido urgente com os pendentes').click();
ok(await p.getByLabel('Produto', { exact: true }).inputValue() === 'p-cer-teste' && await p.getByLabel('Quantidade', { exact: true }).inputValue() === '10', 'Fechada: o urgente vem com o pendente');
await botao('Cancelar').click();

/* 6) A Avaliação do Setor (DP) abre o urgente preenchido e a pendência é confirmada */
const confirmacoes = [];
await p.route('**/api/dp/avaliacao-setor**', (r) => {
  if (r.request().method() === 'POST') { confirmacoes.push([r.request().url(), r.request().postDataJSON()]); return r.fulfill({ json: { data: {} } }); }
  return r.fulfill({ json: { data: { pendencias: [{ id: 'pd-1', situacao: 'pendente', tipo: 'insumo', produtoId: 'p-acu-teste', quantidade: 2.5, nome: 'Açúcar', setor: 'Copa' }] } } });
});
await p.goto(api.url + '/novo/cotacao?pendencia=pd-1', { waitUntil: 'load' });
await p.getByLabel('Observação').waitFor({ timeout: 30000 });
ok(await p.getByLabel('Observação').inputValue() === 'Avaliação do setor Copa' && await p.getByLabel('Quantidade', { exact: true }).inputValue() === '2,5' && await p.getByLabel('Produto', { exact: true }).inputValue() === 'p-acu-teste', 'Avaliação do Setor: o urgente vem com o produto, a quantidade e o setor');
await p.getByLabel('Fornecedor *').selectOption('f1');
await botao('Criar a cotação').click();
await p.getByText('A pendência da Avaliação do Setor foi confirmada.', { exact: false }).waitFor({ timeout: 15000 });
d = await doc();
ok(confirmacoes.length === 1 && confirmacoes[0][0].endsWith('/itens/pd-1/confirmar') && confirmacoes[0][1].solicitacaoRef === d.rodadas.at(-1).id, 'E a pendência é confirmada com esta cotação');
await p.unroute('**/api/dp/avaliacao-setor**');

/* 7) O caminho antigo saiu */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzCompras && window.CicluzComprasDados, null, { timeout: 60000 });
ok(await p.evaluate(() => !window.CicluzComprasServico && !window.CicluzComprasCotacao) && (await contexto.request.get(api.url + '/rodada.html')).status() === 404, 'O serviço, a tela e a página antigos saíram');

/* 8) Larguras e temas */
const novoLink = api.url + '/novo/cotacao-fornecedor#' + d.convites.at(-1).token;
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    const medir = () => p.evaluate(() => [document.documentElement.scrollWidth - window.innerWidth, Math.min(99, ...[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), select, textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize)))]);
    await p.goto(api.url + '/novo/cotacao', { waitUntil: 'load' });
    await tabela.waitFor({ timeout: 30000 });
    const m = [await medir()];
    await botao('Ver as ofertas de ACUCAR TESTE').click();
    m.push(await medir());
    await botao('Voltar').click();
    await botao('Pedido Urgente').click();
    m.push(await medir());
    await p.goto('about:blank');
    await p.goto(novoLink, { waitUntil: 'load' });
    await p.getByRole('button', { name: 'Enviar resposta' }).waitFor({ timeout: 30000 });
    m.push(await medir());
    ok(m.every(([l, fonte]) => l <= 0 && fonte >= 16), `Sem rolagem lateral e campos de 16 px: cotação, ofertas, urgente e fornecedor ${largura}px ${tema} (${JSON.stringify(m)})`);
  }
}
ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Cotação passaram.`);
