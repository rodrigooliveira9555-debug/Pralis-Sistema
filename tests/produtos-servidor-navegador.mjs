// Produtos no servidor, de ponta a ponta (docs/PRODUTOS_NO_SERVIDOR_PLANO.md, fases 2 e 3): navegador + API de verdade
// + Postgres limpo. Dados 100% fictícios. Rodar: node tests/produtos-servidor-navegador.mjs (precisa do Docker).
import { abrirNavegador } from './navegador.mjs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { iniciarApi } from './servidor-api.mjs';

const require = createRequire(import.meta.url);
const XLSX = require('../dist/vendor/sheetjs/xlsx.full.min.js');
const api = await iniciarApi();
const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };

/* ---------- O que estava no aparelho antes (formato de hoje) ---------- */
const GRUPOS = {
  mercadorias: [
    { id: 'g3', name: 'BEBIDAS', active: true, icon: 0, children: [{ id: 'g3s0', name: 'REFRIGERANTES', active: true, icon: 0 }] },
    { id: 'g7', name: 'MERCEARIA', active: true, icon: 0, children: [{ id: 'g7s0', name: 'ALIMENTOS BÁSICOS', active: true, icon: 0 }] },
    { id: 'g10', name: 'FAB. PRÓPRIA', active: true, icon: 0, children: [{ id: 'g10s0', name: 'PANIFICAÇÃO', active: true, icon: 0 }] },
  ],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [],
};
const ARVORE = { tree: [{ id: 'a-lj', name: 'LJ', children: [{ id: 's-vit', name: 'VITRINES', children: [] }] }], history: [] };
const produto = (id, codigo, extra = {}) => ({
  id, codigoInterno: codigo, codigoBarras: '789' + codigo, nomeCatalogo: 'PRODUTO ' + codigo, descricao: 'PRODUTO ' + codigo, marca: 'MARCA', tipo: 'revenda',
  status: 'ativo', liberadoCompra: true, grupoId: 'g3', subgrupoId: 'g3s0', localId: 's-vit', unidade: 'UN', unidadeIndividual: 'UN', quantidadeIndividual: 0,
  embalagem: 'CX', cDe: 'C/', qtdEmbalagem: 6, medidaCompra: 'UN', custo: 30, margem: 0.3, precoVenda: 7.5, auto: false, saldo: 0, vendas3m: 0, compras3m: 0, lucro3m: 0,
  fiscal: { ncm: '22021000' }, promocoes: [], conversoes: [], ...extra,
});
const COMPRAS = {
  versao: 1, fornecedores: [{ id: 'f-1', nome: 'Fornecedor Fictício', documento: '', whatsapp: '', categoria: '', situacao: 'ativo' }],
  produtos: [
    produto('pi-13001', '13001', { appId: 'app-13001', saldo: 12, vendas3m: 40 }),
    produto('p-feito-no-s2', '13150', { nomeCatalogo: 'BOLO CASEIRO', descricao: 'BOLO CASEIRO', grupoId: 'g7', subgrupoId: 'g7s0', saldo: 3 }),
    produto('pi-13002', '13002', { status: 'inativo', liberadoCompra: false }),
    produto('p-coca2l', '12001', { nomeCatalogo: 'EXEMPLO', descricao: 'EXEMPLO' }),
  ],
  catalogo: [{ id: 'v1', fornecedorId: 'f-1', produtoId: 'p-feito-no-s2', origem: 'compras', status: 'aprovado' }],
  precosBase: [], historico: [], agendas: [], ocorrencias: [], solicitacoes: [], rodadas: [], convites: [], pedidos: [], movimentos: [],
  conferenciaAgendas: [], conferencias: [], unidades: [], historicoNomes: [], codigoInternoApp: 13213,
};

const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-location-tree-v1': ARVORE, 'cicluz-compras-v1': COMPRAS });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && window.CicluzProdutos);

/* ---------- 1) Transferência automática pelo aparelho do administrador ---------- */
await p.waitForFunction(() => CicluzProdutos.modoServidor() && CicluzComprasDados.dados.produtos.length === 2, null, { timeout: 60000 });
ok(true, 'Transferência concluída: o catálogo do servidor passou a valer');
const daTela = await p.evaluate(() => CicluzComprasDados.dados.produtos.map((x) => [x.id, x.codigoInterno, x.saldo, x.vendas3m, x.nomeCatalogo]).sort());
ok(JSON.stringify(daTela) === JSON.stringify([['p-feito-no-s2', '13150', 3, 0, 'BOLO CASEIRO'], ['pi-13001', '13001', 12, 40, 'PRODUTO 13001']]), 'Ativos com o mesmo id e código, e o saldo do aparelho preservado: ' + JSON.stringify(daTela));
const noServidor = await p.evaluate(async () => (await CicluzSync.api('/produtos?status=todos&tamanho=100')).itens.map((x) => x.id).sort());
ok(JSON.stringify(noServidor) === JSON.stringify(['p-feito-no-s2', 'pi-13001', 'pi-13002']), 'No servidor: os 2 ativos e o inativo; o de exemplo não foi: ' + noServidor);
const guardado = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-compras-v1')).produtos.sort((x, y) => x.id.localeCompare(y.id)));
ok(JSON.stringify(guardado) === JSON.stringify([{ id: 'p-feito-no-s2', saldo: 3, vendas3m: 0, compras3m: 0, lucro3m: 0 }, { id: 'pi-13001', saldo: 12, vendas3m: 40, compras3m: 0, lucro3m: 0 }]),
  'Documento do Compras ficou só com o estado da loja: ' + JSON.stringify(guardado));
ok(await p.evaluate(() => CicluzComprasDados.dados.catalogo.length === 1 && CicluzComprasDados.dados.fornecedores.length === 1), 'Catálogo de fornecedores e o resto do Compras intactos');

// Página do fornecedor (sem login, mesmo navegador): os produtos vêm do resumo guardado, com nome.
const forn = await contexto.newPage();
forn.on('pageerror', (e) => erros.push('fornecedor: ' + e.message));
await forn.goto(api.url + '/rodada.html?t=inexistente', { waitUntil: 'load' });
await forn.waitForFunction(() => window.CicluzComprasDados);
ok(await forn.evaluate(() => (CicluzComprasDados.produto('pi-13001') || {}).descricao) === 'PRODUTO 13001', 'Página do fornecedor acha o produto com nome pelo resumo');
await forn.close();

/* ---------- 2) Lista e busca ---------- */
// Lista sem filtros (Rodrigo, 17/11/2026): ativos do resumo guardado; o botão "Inativos" do cabeçalho busca os inativos no
// servidor; a busca é a lupa do rodapé.
await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('produtos'); });
const linhas = () => p.locator('#compras-produtos .grade-produto:not(.compras-linha-cabecalho)').allTextContents();
const quantasLinhas = (n) => p.waitForFunction((x) => document.querySelectorAll('#compras-produtos .grade-produto:not(.compras-linha-cabecalho)').length === x, n, { timeout: 15000 });
ok((await linhas()).length === 2, 'Lista (ativos) com os 2 ativos do resumo');
await p.locator('#compras-produtos .compras-secao-cab button', { hasText: 'Inativos' }).click();
await quantasLinhas(1);
ok((await linhas())[0].includes('PRODUTO 13002'), 'Inativos: a página vem do servidor, só com o inativo');
const campoBusca = p.locator('.people-bottom-header .shared-header-search');
if (await campoBusca.isHidden()) await p.locator('.view.show .people-search-toggle').click();
await campoBusca.pressSequentially('bolo', { delay: 80 });
await quantasLinhas(0);
ok(await campoBusca.isVisible() && await campoBusca.inputValue() === 'bolo', 'Busca nos inativos roda no servidor (nenhum inativo com "bolo") e o campo não fecha');
await campoBusca.fill('');
await p.locator('#compras-produtos .compras-secao-cab button', { hasText: /^Ativos$/ }).click();
await campoBusca.pressSequentially('bolo', { delay: 80 });
await quantasLinhas(1);
ok((await linhas())[0].includes('BOLO CASEIRO'), 'Busca nos ativos (resumo do aparelho) por nome');
await campoBusca.fill('');
await quantasLinhas(2);

/* ---------- 3) Editar pela tela nova (React, /novo/produtos); conflito de versão ---------- */
const dlg = () => p.locator('dialog.compras-dialog[open]').last();
const fechado = () => p.waitForFunction(() => !document.querySelector('dialog.compras-dialog[open]'), null, { timeout: 15000 })
  .catch(async () => { throw new Error('Diálogo não fechou: ' + (await p.locator('dialog.compras-dialog[open]').last().locator('.compras-alertas, .profiles-error').allTextContents()).join(' | ')); });
const linhaProduto = (nome) => p.locator('#compras-produtos .grade-produto:not(.compras-linha-cabecalho)', { hasText: nome });
// O cadastro do produto é a tela nova: a lista abre /novo/produtos/<id> e o "Cancelar" volta para o site.
const noCadastro = async () => { await p.waitForURL(/\/novo\/produtos\//, { timeout: 30000 }); await p.locator('.tela-conteudo .etapas').waitFor({ timeout: 30000 }); };
const etapa = (n) => p.locator('.etapas .etapa-botao').nth(n - 1).click();
const salvar = async () => { await p.getByRole('button', { name: 'Salvar', exact: true }).click(); await p.locator('.aviso-ok, .aviso-erro').first().waitFor({ timeout: 30000 }); };
const avisoErro = async () => (await p.locator('.aviso-erro').count() ? p.locator('.aviso-erro').first().textContent() : '');
const escolher = async (botao, caminho) => {
  await p.getByRole('button', { name: botao, exact: true }).click();
  const janela = p.locator('dialog.janela[open]');
  await janela.getByRole('searchbox', { name: 'Buscar' }).fill(caminho.split(' › ').pop());
  await janela.locator('label.arvore-item', { hasText: caminho }).first().click();
};
const voltarALista = async () => {
  await p.getByRole('link', { name: 'Cancelar' }).click();
  await p.waitForFunction(() => window.CicluzComprasProdutos && window.CicluzProdutos && CicluzProdutos.modoServidor(), null, { timeout: 60000 });
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('produtos'); });
};
await linhaProduto('BOLO CASEIRO').click();
await noCadastro();
await etapa(3);
await p.getByLabel('Estoque mín.', { exact: true }).fill('12');
await salvar();
ok(!(await avisoErro()), 'Salvou sem erro: ' + await avisoErro());
const editado = await p.evaluate(async () => (await (await fetch('/api/produtos/item/p-feito-no-s2', { credentials: 'same-origin' })).json()).data);
ok(editado.dados.estoqueMin === 12 && editado.versao === 2, 'Edição gravada no servidor (versão 2)');
// Outra pessoa salva antes: a tela recusa com aviso, sem sobrescrever.
await p.evaluate(async () => { const x = (await (await fetch('/api/produtos/item/p-feito-no-s2', { credentials: 'same-origin' })).json()).data; await fetch('/api/produtos/item/p-feito-no-s2', { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: x.nome, descricao: x.descricao, tipo: x.tipo, status: x.status, liberadoCompra: x.liberadoCompra, calculoAutomatico: x.calculoAutomatico, grupoId: x.grupoId, subgrupoId: x.subgrupoId, localId: x.localId, custo: x.custo, precoVenda: x.precoVenda, dados: x.dados, versao: x.versao }) }); });
await p.getByLabel('Estoque mín.', { exact: true }).fill('18');
await salvar();
ok((await avisoErro()).includes('Outra pessoa alterou'), 'Versão velha: aviso de que outra pessoa salvou antes');
await voltarALista();
ok(await p.evaluate(() => CicluzComprasDados.dados.produtos.find((x) => x.id === 'p-feito-no-s2').saldo === 3), 'Editar o cadastro não mexe no saldo do aparelho');

/* ---------- 4) Criar: o servidor gera o código ---------- */
await p.locator('.view.show .people-add-control').click();
await noCadastro();
await p.getByLabel('Nome do produto *', { exact: true }).fill('Pão de Queijo Teste');
await etapa(2); // o grupo de mercadorias fica na 2ª etapa do cadastro
await escolher('Grupo de mercadorias', 'MERCEARIA');
await etapa(6);
await salvar();
ok(!(await avisoErro()), 'Criou sem erro: ' + await avisoErro());
await voltarALista();
await p.waitForFunction(() => CicluzComprasDados.dados.produtos.some((x) => x.nomeCatalogo === 'PÃO DE QUEIJO TESTE'), null, { timeout: 30000 });
const criado = await p.evaluate(() => CicluzComprasDados.dados.produtos.find((x) => x.nomeCatalogo === 'PÃO DE QUEIJO TESTE'));
ok(criado && criado.codigoInterno === '13214' && criado.codigoBarras === '13214', 'Criado com o código do servidor (acima do maior do app) e barras = código: ' + (criado && criado.codigoInterno));
/* ---------- 4b) Ficha do Produto, passo 3: grupos renomeados, origem pelo grupo e o "!" de dado fora da regra ---------- */
const arvore = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-financial-hierarchy-v1')).mercadorias.find((g) => g.id === 'g10'));
ok(arvore.name === 'FAB. PRÓPRIA PROD FINAL' && arvore.papelProducao === 'final', 'grupo FAB. PRÓPRIA renomeado para FAB. PRÓPRIA PROD FINAL e marcado como final, mesmo id');
// Passo 6: o cadastro de produtos não cria fabricado (nasce na Ficha); o que já existia no grupo de fabricação chega pela transferência.
const recusado = await p.evaluate(() => CicluzSync.api('/produtos', { metodo: 'POST', corpo: { nome: 'BROA', descricao: 'BROA', tipo: 'transformacao', status: 'ativo', liberadoCompra: true, calculoAutomatico: false, grupoId: 'g10', subgrupoId: 'g10s0', dados: {} } }).then(() => 'criou', (e) => e.message));
ok(/nasce na Ficha/.test(recusado), 'cadastro de produtos recusa criar fabricado: ' + recusado);
const fabricado = await p.evaluate(async () => {
  await CicluzSync.api('/produtos/transferencia', { metodo: 'POST', corpo: { produtos: [{ id: 'p-broa', codigoInterno: '13300', nome: 'BROA', descricao: 'BROA', tipo: 'transformacao', status: 'ativo', liberadoCompra: true, calculoAutomatico: false, grupoId: 'g10', subgrupoId: 'g10s0', dados: {} }], maiorCodigo: 0 } });
  return CicluzSync.api('/produtos/item/p-broa');
});
ok(fabricado.origem === 'fabricado' && fabricado.papelProducao === 'final' && fabricado.situacaoFicha === 'pendente', 'produto do grupo de fabricação sai fabricado final com a ficha pendente');
const alerta = linhaProduto('PRODUTO 13001').locator('.compras-alerta-regra');
ok(await alerta.count() === 1 && (await alerta.getAttribute('aria-label')).includes('nome com número'), 'lista mostra o "!" no produto com número no nome');
ok(await linhaProduto('BOLO CASEIRO').locator('.compras-alerta-regra').count() === 0, 'produto dentro da regra não tem o "!"');

/* ---------- 5) Sem internet: os ativos continuam do resumo guardado ---------- */await p.route('**/api/**', (r) => r.abort());
await p.reload({ waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && window.CicluzProdutos);
const semRede = await p.evaluate(() => ({ modo: CicluzProdutos.modoServidor(), n: CicluzComprasDados.dados.produtos.length, saldo: (CicluzComprasDados.dados.produtos.find((x) => x.id === 'pi-13001') || {}).saldo }));
ok(semRede.n === 3 && semRede.saldo === 12, 'Sem internet: os 3 ativos e o saldo continuam na tela: ' + JSON.stringify(semRede));
await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('produtos'); });
ok((await linhas()).length === 3, 'Sem internet: a lista de produtos abre');
await p.unroute('**/api/**');
await p.reload({ waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzProdutos.modoServidor());

/* ---------- 6) Importar do app direto para o servidor ---------- */
const linhaApp = (o) => ({ id: '', loja: 'BASE', codigo: '', codigo_interno: '', codigo_barras: '', base_product_id: '', nome: '', marca: '', grupo: '', tipo: 'revenda', status: 'ativo', quantidade: '0', medida_base: 'UN', qt_cad: '1', custo: '', venda_pontual: '', calculo_automatico: 'FALSE', setor_estoque: '', ...o });
const par = (n, base, loja = {}) => [linhaApp({ id: 'b' + n, codigo_interno: String(n), ...base }), linhaApp({ id: 't' + n, loja: 'TNP', base_product_id: 'b' + n, codigo_interno: String(n), ...base, ...loja })];
const livro = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet([...par(13001, { nome: 'PRODUTO 13001 NOVO NOME', grupo: 'MER BEBIDAS - REFRIGERANTES' }, { venda_pontual: '8.25', setor_estoque: 'LJ - VITRINES' }), ...par(13400, { nome: 'NOVO DO APP', grupo: '' }), ...par(13401, { nome: 'INATIVO DO APP', status: 'inativo' }, { status: 'inativo' })]), 'Produtos');
XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet([{ produto_id: '', loja: '' }]), 'Promocoes');
await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('produtos'); });
await p.locator('#compras-produtos button[aria-label="Importar do app de produtos"]').click();
await dlg().getByLabel('Arquivo do backup (.xlsx)', { exact: true }).setInputFiles({ name: 'backup.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(XLSX.write(livro, { type: 'buffer', bookType: 'xlsx' })) });
await dlg().locator('.compras-importacao-linha', { hasText: 'Ativos' }).first().waitFor({ timeout: 20000 });
await dlg().locator('.people-save-control').click();
await fechado();
const aposImportar = await p.evaluate(async () => (await CicluzSync.api('/produtos?status=todos&tamanho=100&ordem=codigo')).itens.map((x) => [x.codigoInterno, x.status, x.precoVenda, x.semGrupo]));
ok(aposImportar.length === 7, 'Importação: 2 novos no servidor e o 13001 atualizado, sem duplicar (7 com a BROA do passo 4b): ' + JSON.stringify(aposImportar));
ok(JSON.stringify(aposImportar.find((x) => x[0] === '13001')) === JSON.stringify(['13001', 'ativo', '8.25', false]), 'Preço do app atualizado no 13001');
ok(await p.evaluate(() => CicluzComprasDados.dados.produtos.find((x) => x.id === 'pi-13001').saldo === 12), 'Importar não mexe no saldo do aparelho');

/* ---------- 6b) Arquivo errado na importação ---------- */
await p.locator('#compras-produtos button[aria-label="Importar do app de produtos"]').click();
const errado = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(errado, XLSX.utils.json_to_sheet([{ a: 1 }]), 'Planilha1');
await dlg().getByLabel('Arquivo do backup (.xlsx)', { exact: true }).setInputFiles({ name: 'outro.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(XLSX.write(errado, { type: 'buffer', bookType: 'xlsx' })) });
await dlg().locator('.compras-alerta.tom-negativo').waitFor({ timeout: 15000 });
ok((await dlg().locator('.compras-alerta.tom-negativo').textContent()).includes('falta a aba "Produtos"'), 'Arquivo que não é o backup: explica e não grava');
await dlg().locator('.people-close-control').click();
await fechado();

/* ---------- 6c) Alerta de vínculo na linha e escolha à mão (a lista não tem mais filtros: Rodrigo, 17/11/2026) ---------- */
await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('produtos'); });
await linhaProduto('NOVO DO APP').waitFor({ timeout: 15000 });
ok((await linhaProduto('NOVO DO APP').textContent()).includes('Sem grupo'), 'A linha do produto importado sem grupo mostra o alerta "Sem grupo" (texto na linha fina)');
await linhaProduto('NOVO DO APP').click();
await noCadastro();
ok((await p.locator('.tela-conteudo > .aviso', { hasText: 'Sem vínculo' }).textContent()).includes('grupo de mercadorias'), 'O cadastro mostra o alerta de vínculo');
await etapa(2);
await escolher('Grupo de mercadorias', 'MERCEARIA');
await etapa(3);
await escolher('Setor de estoque', 'LJ › VITRINES');
await salvar();
ok(!(await avisoErro()), 'Vinculou sem erro: ' + await avisoErro());
await voltarALista();const vinculado = await p.evaluate(async () => (await CicluzSync.api('/produtos?status=todos&busca=novo%20do%20app')).itens[0]);
ok(vinculado.grupoId === 'g7' && vinculado.localId === 's-vit' && !vinculado.semGrupo && !vinculado.semLocal && vinculado.dados.vinculoManual.grupo && vinculado.dados.vinculoManual.local, 'Grupo e local escolhidos à mão: alerta some e fica marcado como manual');

/* ---------- 6d) Revincular depois que a árvore muda (no aparelho → servidor) ---------- */
await p.evaluate(() => localStorage.setItem('cicluz-location-tree-v1', JSON.stringify({ tree: [{ id: 'a-lj2', name: 'LJ', children: [{ id: 's-vit2', name: 'VITRINES', children: [] }] }], history: [] })));
let religado = null;
for (let i = 0; i < 20 && !religado; i++) {
  await p.waitForTimeout(500);
  await p.evaluate(() => CicluzSync.api('/produtos/revincular', { metodo: 'POST' }));
  const x = await p.evaluate(async () => (await CicluzSync.api('/produtos/item/pi-13001')).localId);
  if (x === 's-vit2') religado = x;
}
ok(religado === 's-vit2', 'Revincular casa de novo pelo texto do app depois que a árvore chega ao servidor');
const manual = await p.evaluate(async () => (await CicluzSync.api('/produtos?status=todos&busca=novo%20do%20app')).itens[0].localId);
ok(manual === 's-vit', 'Vínculo escolhido à mão não muda no Revincular');

/* ---------- 6e) Busca letra por letra: o campo não fecha ---------- */
const campoBusca2 = p.locator('.people-bottom-header .shared-header-search');
if (await campoBusca2.isHidden()) await p.locator('.view.show .people-search-toggle').click();
await campoBusca2.fill('');
await campoBusca2.pressSequentially('13150', { delay: 120 });
await p.waitForTimeout(400);
ok(await campoBusca2.isVisible() && await campoBusca2.evaluate((e) => document.activeElement === e) && (await campoBusca2.inputValue()) === '13150', 'Busca segue aberta e com o cursor depois de digitar letra por letra');
ok((await linhas()).length === 1 && (await linhas())[0].includes('BOLO CASEIRO'), 'Acha pelo código interno');
await campoBusca2.fill('');

/* ---------- 6f) Lista nas larguras do celular, tablet e computador, claro e escuro ---------- */
let combinacoes = 0;
for (const largura of [320, 390, 1024]) {
  await p.setViewportSize({ width: largura, height: 900 });
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('produtos'); });
  for (const escuro of [false, true]) {
    await p.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    const m = await p.evaluate(() => ({ lateral: document.documentElement.scrollWidth - innerWidth, vazando: [...document.querySelectorAll('#compras-produtos .compras-card')].filter((c) => [...c.querySelectorAll('*')].some((x) => x.getBoundingClientRect().right > c.getBoundingClientRect().right + 1)).length }));
    ok(m.lateral <= 0 && m.vazando === 0, largura + 'px ' + (escuro ? 'escuro' : 'claro') + ': sem rolagem lateral e nada vazando dos cards (' + JSON.stringify(m) + ')');
    combinacoes++;
  }
}
await p.evaluate(() => document.body.classList.remove('dark-theme'));
await p.setViewportSize({ width: 1024, height: 900 });

/* ---------- 7) Outras telas leem os produtos do servidor ---------- */
for (const tela of ['solicitacao', 'cotacao', 'pedidos', 'conferencias', 'cadastro', 'estoque']) {
  await p.evaluate((t) => CicluzCompras.abrir(t), tela);
  ok(await p.locator('#compras-' + tela + '.show').count() === 1, 'Compras: ' + tela + ' abre no modo servidor');
}
await p.evaluate(() => CicluzProducao.abrir('produtos'));
ok(await p.locator('#producao-produtos.show').count() === 1, 'Produção abre no modo servidor');

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações dos produtos no servidor (navegador + API) passaram (' + combinacoes + ' combinações de largura × tema)');
