// MER - Cotação por Fornecedor com o link externo DESLIGADO, que é o padrão do servidor (COTACAO_LINK_EXTERNO, 22/12/2026), no navegador, com
// a API de verdade e dados fictícios: nenhum link nem WhatsApp na tela; a página sem login não abre; quem compra cria a cotação, registra a
// resposta do fornecedor, contrapropõe, registra o aceite, compra e ajusta o pedido; larguras 320/390/1024 claro e escuro.
// Rodar: node tests/cotacao-registrada-navegador.mjs (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

delete process.env.COTACAO_LINK_EXTERNO;
const [navegador, api] = await Promise.all([abrirNavegador(), iniciarApi()]);
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
const produto = (id, descricao) => ({ id, descricao, status: 'ativo', liberadoCompra: true, unidade: 'UN', saldo: 5, estoqueMin: 2, estoqueMax: null });
await api.entrar(contexto, { 'cicluz-compras-v1': {
  versao: 1, movimentos: [], catalogo: [], pedidos: [], rodadas: [], convites: [], solicitacoes: [],
  produtos: [produto('p-cola-teste', 'COLA TESTE'), produto('p-gua-teste', 'GUARANA TESTE')],
  fornecedores: [{ id: 'f1', nome: 'Distribuidora Teste', situacao: 'ativo', whatsapp: '(31) 90000-0001' }],
  precosBase: [['p-cola-teste', 8.1], ['p-gua-teste', 7]].map(([produtoId, valor]) => ({ id: 'pb-' + produtoId, produtoId, valor, origem: 'importacao', desde: '2026-01-01', ate: null })),
} });
const pagina = async (ctx) => { const pg = await ctx.newPage(); pg.on('pageerror', (e) => erros.push(e.message)); await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort()); return pg; };
const p = await pagina(contexto);
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const main = p.locator('main');
const bloco = (nome) => p.getByRole('region', { name: nome });
const doc = async () => JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);
const semLink = async () => await main.locator('a[href*="cotacao-fornecedor"], a[href*="wa.me"]').count() === 0 && !/copiar link|pelo WhatsApp|link dele/i.test(await texto(main));

/* 1) Criar */
await p.goto(api.url + '/novo/cotacao', { waitUntil: 'load' });
await botao('Pedido Urgente').click({ timeout: 30000 });
await p.getByLabel('Fornecedor *').selectOption('f1');
await p.getByLabel('Produto', { exact: true }).selectOption('p-cola-teste');
await p.getByLabel('Quantidade', { exact: true }).fill('10');
await botao('Adicionar item').click();
const item2 = p.getByRole('group', { name: 'Item 2' });
await item2.getByLabel('Produto', { exact: true }).selectOption('p-gua-teste');
await item2.getByLabel('Quantidade', { exact: true }).fill('10');
await botao('Criar a cotação').click();
await p.getByText('Cotação nº 1 criada. Fale com o fornecedor e registre a resposta dele.').waitFor({ timeout: 15000 });
ok(await semLink(), 'Criada a cotação: nenhum link nem "Enviar pelo WhatsApp"');

/* 2) A página sem login não abre, nem com o código certo */
const token = (await doc()).convites[0].token;
const f = await pagina(await navegador.newContext({ viewport: { width: 390, height: 800 } }));
await f.goto(api.url + '/novo/cotacao-fornecedor#' + token, { waitUntil: 'load' });
await f.getByText('A resposta pelo link não está disponível.', { exact: false }).waitFor({ timeout: 30000 });
ok(!(await texto(f.locator('body'))).includes('COLA TESTE'), 'A página do fornecedor, sem login: diz que não está disponível e não mostra nada');

/* 3) Registrar a resposta */
await botao('Registrar a resposta de Distribuidora Teste').click();
await bloco('COLA TESTE').getByLabel('Valor unitário (R$) *').fill('8', { timeout: 15000 });
await botao('Registrar resposta').click();
await p.getByText('Informe o valor unitário de GUARANA TESTE ou marque que não tem.').waitFor({ timeout: 15000 });
await bloco('GUARANA TESTE').getByLabel('Valor unitário (R$) *').fill('9');
await botao('Registrar resposta').click();
await p.getByText('Resposta registrada.', { exact: true }).waitFor({ timeout: 15000 });
ok((await texto(bloco('COLA TESTE'))).includes('Comprado: pode entregar') && (await texto(bloco('GUARANA TESTE'))).includes('Aguardando o comprador'), 'Registrada com login, com as mesmas regras: dentro da base, comprado; acima, espera a decisão');
await botao('Voltar').click();
await botao('Ver a resposta de Distribuidora Teste').waitFor({ timeout: 15000 });
ok(true, 'De volta aos fornecedores, a resposta já aparece');
await botao('Voltar').click();

/* 4) Contrapropor, registrar o aceite e comprar */
await botao('Ver as ofertas de GUARANA TESTE').click();
await botao('Contrapropor a Distribuidora Teste').click();
await p.getByLabel('Seu valor (R$/un)').fill('7,50');
ok(await semLink(), 'A contraproposta também não fala em link');
await botao('Registrar contraproposta').click();
await p.getByText('Contraproposta registrada.', { exact: false }).waitFor({ timeout: 15000 });
await botao('Registrar a resposta de Distribuidora Teste').click();
await botao('Aceitar a contraproposta de GUARANA TESTE').click({ timeout: 15000 });
await p.getByText('Contraproposta aceita. O comprador vai confirmar.').waitFor({ timeout: 15000 });
await botao('Voltar').click();
await p.getByText('R$ 7,50/un · disponível', { exact: false }).first().waitFor({ timeout: 15000 });
await botao('Aceitar a oferta de Distribuidora Teste').click();
ok(await semLink(), 'Confirmar a compra: idem');
await botao('Confirmar compra').click();
await p.getByText('Comprado. Veja em MER - Pedidos a Receber.').waitFor({ timeout: 15000 });
let d = await doc();
ok(d.pedidos.length === 1 && d.pedidos[0].itens.length === 2 && d.pedidos[0].itens[1].custo === 7.5, 'Um pedido só, com os dois itens e o valor combinado');

/* 5) Ajustar o pedido, chegando pelo endereço que o Pedido de Compra usa */
const daResposta = api.url + '/novo/cotacao?convite=' + d.convites[0].id;
await p.goto(daResposta, { waitUntil: 'load' });
const pedido = bloco('Seu pedido');
await pedido.getByLabel('Quantidade que vou entregar').first().fill('11', { timeout: 30000 });
await pedido.getByRole('button', { name: 'Salvar ajuste' }).click();
await p.getByText('Ajuste salvo.', { exact: false }).waitFor({ timeout: 15000 });
d = await doc();
ok(d.pedidos[0].itens[0].pedida === 11 && d.pedidos[0].eventos.at(-1).quem === 'Administrador de Teste (registrou por Distribuidora Teste)', 'O ajuste fica no pedido, com quem registrou e por qual fornecedor');

/* 6) Larguras e temas */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(daResposta, { waitUntil: 'load' });
    await pedido.waitFor({ timeout: 30000 });
    const [l, fonte] = await p.evaluate(() => [document.documentElement.scrollWidth - window.innerWidth, Math.min(99, ...[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), select, textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize)))]);
    ok(l <= 0 && fonte >= 16, `Sem rolagem lateral e campos de 16 px: registrar a resposta ${largura}px ${tema}`);
  }
}
ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Cotação sem link externo passaram.`);
