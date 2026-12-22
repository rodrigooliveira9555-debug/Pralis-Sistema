// MER - Catálogo e Preço-Base (tela nova em React, migração entrega 12, 21/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; vincular, aprovar a sugestão do fornecedor, o histórico de
// compras, definir o preço-base (a versão anterior fica no histórico); o site antigo vê o que o servidor gravou no documento do Compras;
// larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/catalogo-preco-base-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const diasAtras = (n) => new Date(Date.parse(HOJE + 'T12:00:00Z') - n * 86400000).toISOString().slice(0, 10);
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const curta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4);
const LISTAS = ['agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const COMPRAS = {
  versao: 1,
  ...Object.fromEntries(LISTAS.map((c) => [c, []])),
  empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }],
  unidades: [{ id: 'un-un', sigla: 'UN', nome: 'Unidade', ativa: true }],
  fornecedores: [
    { id: 'f-a', nome: 'ATACADO TESTE', situacao: 'ativo' },
    { id: 'f-b', nome: 'BEBIDAS TESTE', situacao: 'ativo' },
  ],
  produtos: [
    { id: 'p-1', descricao: 'FARINHA TESTE 5 KG', codigoInterno: '101', status: 'ativo', liberadoCompra: true, unidade: 'UN', saldo: 0 },
    { id: 'p-2', descricao: 'LEITE TESTE 1 LT', codigoInterno: '102', status: 'ativo', liberadoCompra: true, unidade: 'UN', saldo: 0 },
  ],
  catalogo: [
    { id: 'v-1', fornecedorId: 'f-a', produtoId: 'p-1', origem: 'compras', status: 'aprovado', precoOfertado: 10.5, criadoEm: '2026-11-01T10:00:00.000Z' },
    { id: 'v-2', fornecedorId: 'f-b', produtoId: 'p-2', origem: 'fornecedor', status: 'pendente', precoOfertado: null, criadoEm: '2026-12-01T10:00:00.000Z' },
  ],
  precosBase: [{ id: 'pb-1', produtoId: 'p-1', valor: 9.9, origem: 'importacao', desde: '2026-10-01', ate: null }],
  historico: [{ produtoId: 'p-1', fornecedorId: 'f-a', data: diasAtras(10), custo: 9.5, quantidade: 10 }],
  pedidos: [],
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const ver = (nome) => p.getByRole('radio', { name: new RegExp('^' + nome) }).check();
const salvar = () => p.getByRole('button', { name: 'Salvar', exact: true }).click();
const vinculos = () => p.getByRole('list', { name: 'Vínculos fornecedor–produto' });
const docCompras = async () => JSON.parse((await p.evaluate(async () => (await (await fetch('/api/documentos?chaves=cicluz-compras-v1', { credentials: 'same-origin' })).json()).data)).documentos[0].valor);

/* ---------- 1) O cartão abre a tela nova; os vínculos do documento ---------- */
const GRUPO = '#/saidas-mercadorias/cadastros-geral';
await p.goto(api.url + '/index.html' + GRUPO + '/compras-cadastro', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/catalogo-preco-base\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão abre a tela nova e o Voltar aponta para os cartões do grupo');
await vinculos().waitFor({ timeout: 30000 });
const primeiros = await vinculos().locator('.item strong').allTextContents();
ok(primeiros.join('|') === 'LEITE TESTE 1 LT|FARINHA TESTE 5 KG', 'O pendente vem primeiro: ' + primeiros.join('|'));
ok((await texto(vinculos().locator('.item').nth(1))).includes('ofertado R$ 10,50'), 'O preço ofertado aparece em reais');

/* ---------- 2) Aprovar a sugestão do fornecedor e vincular um produto ---------- */
await p.getByRole('button', { name: 'Aprovar LEITE TESTE 1 LT de BEBIDAS TESTE' }).click();
await p.getByText('Vínculo aprovado.').waitFor({ timeout: 15000 });
ok(await p.getByRole('button', { name: /^Aprovar/ }).count() === 0 && (await vinculos().locator('.item').first().textContent()).includes('Aprovado'), 'A sugestão aprovada fica aprovada e sai o botão');
await p.getByRole('button', { name: 'Vincular produto', exact: true }).click();
await p.getByLabel('Fornecedor *').selectOption('f-a');
await p.getByLabel('Produto *').selectOption('p-1');
await salvar();
await p.getByText('Este vínculo já existe.').waitFor({ timeout: 15000 });
ok(true, 'O mesmo par fornecedor–produto não se repete');
await p.getByLabel('Produto *').selectOption('p-2');
await p.getByLabel('Preço ofertado (opcional)').fill('4,355');
await salvar();
await p.getByText('Use no máximo 2 casas decimais.').waitFor();
await p.getByLabel('Preço ofertado (opcional)').fill('4,35');
await salvar();
await p.getByText('Vínculo criado.').waitFor({ timeout: 15000 });
ok(await vinculos().locator('.item').count() === 3, 'Vínculo criado');
let doc = await docCompras();
ok(doc.catalogo.some((v) => v.fornecedorId === 'f-a' && v.produtoId === 'p-2' && v.status === 'aprovado' && v.precoOfertado === 4.35), 'O servidor gravou o vínculo no documento do Compras, no formato de sempre');

/* ---------- 3) Histórico de compras ---------- */
await ver('Histórico de compras');
const tabela = p.getByRole('table', { name: 'Histórico de compras' });
await tabela.waitFor({ timeout: 15000 });
ok((await tabela.textContent()).includes('FARINHA TESTE 5 KG') && (await tabela.textContent()).includes(curta(diasAtras(10))), 'O histórico mostra a compra importada com a data DD/MM/AA');

/* ---------- 4) Preço-base: definir, a versão anterior fica no histórico ---------- */
await ver('Preço-base');
await p.getByRole('radio', { name: /^Sem preço-base \(1\)/ }).check();
const precos = p.getByRole('list', { name: 'Preço-base dos produtos' });
ok((await precos.locator('.item strong').allTextContents()).join('|') === 'LEITE TESTE 1 LT', 'Filtro "Sem preço-base" mostra só o leite');
await p.getByRole('radio', { name: /^Todos/ }).check();
await p.getByRole('button', { name: 'Alterar o preço-base de FARINHA TESTE 5 KG' }).click();
await p.getByRole('table', { name: 'Histórico do preço-base' }).waitFor({ timeout: 15000 });
ok(await p.getByLabel('Preço-base (R$ por UN)').inputValue() === '9,90', 'O cadastro abre com o valor vigente');
await salvar();
await p.getByText('O valor é igual ao preço-base atual.').waitFor({ timeout: 15000 });
await p.getByLabel('Preço-base (R$ por UN)').fill('9,49');
await salvar();
await p.getByText('Preço-base salvo.').waitFor({ timeout: 15000 });
ok((await texto(precos.locator('.item', { hasText: 'FARINHA TESTE 5 KG' }))).includes('R$ 9,49'), 'O preço-base novo aparece na lista');
doc = await docCompras();
const versoes = doc.precosBase.filter((x) => x.produtoId === 'p-1');
ok(versoes.length === 2 && versoes.find((x) => x.id === 'pb-1').ate === HOJE && versoes.find((x) => !x.ate).valor === 9.49 && versoes.find((x) => !x.ate).origem === 'manual', 'A versão anterior fecha hoje e a nova vale de hoje (documento do Compras)');

/* ---------- 5) O site antigo vê o que o servidor gravou; a tela antiga saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.precosBase, null, { timeout: 60000 });
// Este aparelho tinha o documento de antes: o site avisa que há dados novos (o servidor gravou) e Atualizar traz o documento novo.
if (await p.evaluate(() => CicluzComprasDados.referencia('p-1')) !== 9.49) {
  await p.getByRole('button', { name: 'Atualizar', exact: true }).click({ timeout: 30000 });
  await p.waitForURL(/\/index\.html/, { timeout: 60000 });
  await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.precosBase, null, { timeout: 60000 });
}
ok(await p.evaluate(() => CicluzComprasDados.referencia('p-1')) === 9.49, 'A cotação do site antigo usa o preço-base novo (CicluzComprasDados.referencia)');
ok(await p.evaluate(() => !window.CicluzComprasServico.definirPrecoBase && !window.CicluzComprasServico.vincular && !document.getElementById('compras-cadastro')), 'A tela antiga e o caminho antigo de gravar saíram (um caminho só)');

/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/catalogo-preco-base', { waitUntil: 'load' });
    await vinculos().waitFor({ timeout: 30000 });
    const medir = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const naLista = await medir();
    await ver('Histórico de compras');
    await p.getByRole('table', { name: 'Histórico de compras' }).waitFor({ timeout: 15000 });
    const noHistorico = await medir();
    await ver('Preço-base');
    await p.getByRole('button', { name: 'Alterar o preço-base de FARINHA TESTE 5 KG' }).click();
    await p.getByLabel('Preço-base (R$ por UN)').waitFor();
    const noForm = await medir();
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input, select')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok(naLista <= 0 && noHistorico <= 0 && noForm <= 0 && fonte >= 16, `Sem rolagem lateral e campos com 16 px: catalogo-preco-base ${largura}px ${tema} (${naLista}/${noHistorico}/${noForm}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do Catálogo e Preço-Base passaram.`);
