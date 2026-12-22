// Produtos no servidor, de ponta a ponta (docs/PRODUTOS_NO_SERVIDOR_PLANO.md, fases 2 e 3): navegador + API de verdade
// + Postgres limpo. Dados 100% fictícios. Rodar: node tests/produtos-servidor-navegador.mjs (precisa do Docker).
// A lista MER - Produtos é a tela nova em React (/novo/produtos); a transferência e as outras telas do Compras seguem no site.
import { abrirNavegador } from './navegador.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { iniciarApi } from './servidor-api.mjs';

const require = createRequire(import.meta.url);
const XLSX = require('../dist/vendor/sheetjs/xlsx.full.min.js');
const Regras = require('../dist/compras/produto-regras.js');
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
  vendas: [{ id: 'v1', name: 'VENDAS LOJA', active: true, icon: 0, children: [{ id: 'v1s0', name: 'BALCÃO', active: true, icon: 0 }] }],
  despesas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [],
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

/** Chamada à API pela página (mesmo cookie de sessão); erro vira exceção com o título do servidor. */
const apiR = (caminho, metodo = 'GET', corpo) => p.evaluate(async ([c, m, b]) => {
  const r = await fetch('/api' + c, { method: m, credentials: 'same-origin', headers: b == null ? {} : { 'content-type': 'application/json' }, body: b == null ? null : JSON.stringify(b) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && j.title) || 'HTTP ' + r.status);
  return j && j.data !== undefined ? j.data : j;
}, [caminho, metodo, corpo ?? null]);
const documento = async (chave) => { const d = (await apiR('/documentos?chaves=' + chave)).documentos[0]; return { ...d, dados: JSON.parse(d.valor) }; };

/* ---------- 1) Transferência automática pelo aparelho do administrador ---------- */
await p.waitForFunction(() => CicluzProdutos.modoServidor() && CicluzComprasDados.dados.produtos.length === 2, null, { timeout: 60000 });
ok(true, 'Transferência concluída: o catálogo do servidor passou a valer');
const daTela = await p.evaluate(() => CicluzComprasDados.dados.produtos.map((x) => [x.id, x.codigoInterno, x.saldo, x.vendas3m, x.nomeCatalogo]).sort());
ok(JSON.stringify(daTela) === JSON.stringify([['p-feito-no-s2', '13150', 3, 0, 'BOLO CASEIRO'], ['pi-13001', '13001', 12, 40, 'PRODUTO 13001']]), 'Ativos com o mesmo id e código, e o saldo do aparelho preservado: ' + JSON.stringify(daTela));
const noServidor = (await apiR('/produtos?status=todos&tamanho=100')).itens.map((x) => x.id).sort();
ok(JSON.stringify(noServidor) === JSON.stringify(['p-feito-no-s2', 'pi-13001', 'pi-13002']), 'No servidor: os 2 ativos e o inativo; o de exemplo não foi: ' + noServidor);
const guardado = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-compras-v1')).produtos.sort((x, y) => x.id.localeCompare(y.id)));
ok(JSON.stringify(guardado) === JSON.stringify([{ id: 'p-feito-no-s2', saldo: 3, vendas3m: 0, compras3m: 0, lucro3m: 0 }, { id: 'pi-13001', saldo: 12, vendas3m: 40, compras3m: 0, lucro3m: 0 }]),
  'Documento do Compras ficou só com o estado da loja: ' + JSON.stringify(guardado));
ok(await p.evaluate(() => CicluzComprasDados.dados.catalogo.length === 1 && CicluzComprasDados.dados.fornecedores.length === 1), 'Catálogo de fornecedores e o resto do Compras intactos');
// O site manda o documento do Compras ao servidor; a lista nova lê de lá o estado da loja.
await p.waitForFunction(() => !CicluzSync.pendentes(), null, { timeout: 30000 });

// Página do fornecedor (sem login, mesmo navegador): os produtos vêm do resumo guardado, com nome.
const forn = await contexto.newPage();
forn.on('pageerror', (e) => erros.push('fornecedor: ' + e.message));
await forn.goto(api.url + '/rodada.html?t=inexistente', { waitUntil: 'load' });
await forn.waitForFunction(() => window.CicluzComprasDados);
ok(await forn.evaluate(() => (CicluzComprasDados.produto('pi-13001') || {}).descricao) === 'PRODUTO 13001', 'Página do fornecedor acha o produto com nome pelo resumo');
await forn.close();

/* ---------- 2) A lista (tela nova) e a busca ---------- */
// O cartão MER - Produtos do site leva à tela nova, com a volta para o site.
await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('produtos'); });
await p.waitForURL(/\/novo\/produtos\?volta=/, { timeout: 30000 });
await p.locator('.lista-conta').waitFor({ timeout: 30000 });
ok(true, 'O cartão MER - Produtos do site abre a lista nova em /novo/produtos');
const LINHA = 'ul.produtos > li.produto';
const linhas = () => p.locator(LINHA).allTextContents();
const quantasLinhas = (n) => p.waitForFunction(([s, x]) => document.querySelectorAll(s).length === x, [LINHA, n], { timeout: 15000 })
  .catch(async () => { throw new Error(`Esperava ${n} linha(s); tem ${(await linhas()).length}: ${(await linhas()).join(' | ')}`); });
const linhaProduto = (nome) => p.locator(LINHA, { hasText: nome });
const avisoOkCom = (texto) => p.locator('p.aviso-ok', { hasText: texto }).waitFor({ timeout: 30000 })
  .catch(async () => { throw new Error('Sem o aviso "' + texto + '": ' + (await p.locator('p.aviso').allTextContents()).join(' | ')); });
const irParaLista = async () => { await p.goto(api.url + '/novo/produtos', { waitUntil: 'load' }); await p.locator('.lista-conta').waitFor({ timeout: 30000 }); };
ok((await linhas()).length === 2, 'Lista (ativos) com os 2 ativos do resumo do servidor');
ok((await p.locator('.lista-conta').textContent()).includes('2 produtos ativos'), 'A lista diz quantos são');
const estoqueDe = (nome) => linhaProduto(nome).locator('.produto-colunas > div', { hasText: 'Estoque' }).locator('dd').textContent();
ok((await estoqueDe('PRODUTO 13001')).trim().startsWith('12'), 'O estoque da loja (documento do Compras) aparece na linha');
await p.getByRole('button', { name: 'Inativos', exact: true }).click();
await quantasLinhas(1);
ok((await linhas())[0].includes('PRODUTO 13002'), 'Inativos: a página vem do servidor, só com o inativo');
const campoBusca = p.getByRole('searchbox', { name: /^Buscar por nome/ });
await campoBusca.pressSequentially('bolo', { delay: 80 });
await quantasLinhas(0);
ok(await campoBusca.isVisible() && await campoBusca.inputValue() === 'bolo', 'Busca nos inativos roda no servidor (nenhum inativo com "bolo") e o campo não fecha');
await campoBusca.fill('');
await p.getByRole('button', { name: 'Ativos', exact: true }).click();
await campoBusca.pressSequentially('bolo', { delay: 80 });
await quantasLinhas(1);
ok((await linhas())[0].includes('BOLO CASEIRO'), 'Busca nos ativos por nome');
await campoBusca.fill('');
await quantasLinhas(2);

/* ---------- 3) Editar pela tela nova (/novo/produtos/<id>); conflito de versão ---------- */
const noCadastro = async () => { await p.waitForURL(/\/novo\/produtos\//, { timeout: 30000 }); await p.locator('.tela-conteudo .etapas').waitFor({ timeout: 30000 }); };
const editar = async (nome) => { await linhaProduto(nome).getByRole('link', { name: /^Editar / }).click(); await noCadastro(); };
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
  await p.waitForURL(/\/novo\/produtos(\?|$)/, { timeout: 30000 });
  await p.locator('.lista-conta').waitFor({ timeout: 30000 });
};
await editar('BOLO CASEIRO');
ok(new URL(p.url()).searchParams.get('volta').startsWith('/novo/produtos?volta=%2F'), '"Editar" abre o cadastro com a volta para a lista (que guarda a volta dela para o site)');
await etapa(3);
await p.getByLabel('Estoque mín.', { exact: true }).fill('12');
await salvar();
ok(!(await avisoErro()), 'Salvou sem erro: ' + await avisoErro());
const editado = await apiR('/produtos/item/p-feito-no-s2');
ok(editado.dados.estoqueMin === 12 && editado.versao === 2, 'Edição gravada no servidor (versão 2)');
// Outra pessoa salva antes: a tela recusa com aviso, sem sobrescrever.
await apiR('/produtos/item/p-feito-no-s2', 'PUT', { nome: editado.nome, descricao: editado.descricao, tipo: editado.tipo, status: editado.status, liberadoCompra: editado.liberadoCompra, calculoAutomatico: editado.calculoAutomatico, grupoId: editado.grupoId, subgrupoId: editado.subgrupoId, localId: editado.localId, custo: editado.custo, precoVenda: editado.precoVenda, dados: editado.dados, versao: editado.versao });
await p.getByLabel('Estoque mín.', { exact: true }).fill('18');
await salvar();
ok((await avisoErro()).includes('Outra pessoa alterou'), 'Versão velha: aviso de que outra pessoa salvou antes');
await voltarALista();
ok((await estoqueDe('BOLO CASEIRO')).trim().startsWith('3'), 'Editar o cadastro não mexe no saldo da loja');

/* ---------- 4) Criar: o servidor gera o código ---------- */
await p.getByRole('link', { name: 'Novo produto', exact: true }).click();
await p.getByRole('radio', { name: /^Produto de terceiros/ }).click();
await noCadastro();
await p.getByLabel('Nome do produto *', { exact: true }).fill('Pão de Queijo Teste');
await etapa(2); // o grupo de mercadorias fica na 2ª etapa do cadastro
await escolher('Grupo de mercadorias', 'MERCEARIA');
await etapa(6);
await salvar();
ok(!(await avisoErro()), 'Criou sem erro: ' + await avisoErro());
await voltarALista();
await linhaProduto('PÃO DE QUEIJO TESTE').waitFor({ timeout: 15000 });
const criado = (await apiR('/produtos?status=todos&busca=' + encodeURIComponent('pão de queijo'))).itens[0];
ok(criado && criado.codigoInterno === '13214' && criado.codigoBarras === '13214', 'Criado com o código do servidor (acima do maior do app) e barras = código: ' + (criado && criado.codigoInterno));
ok((await linhaProduto('PÃO DE QUEIJO TESTE').textContent()).includes('13214'), 'A lista mostra o produto novo com o código');
/* ---------- 4b) Ficha do Produto, passo 3: grupos renomeados, origem pelo grupo e o "!" de dado fora da regra ---------- */
const arvore = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-financial-hierarchy-v1')).mercadorias.find((g) => g.id === 'g10'));
ok(arvore.name === 'FAB. PRÓPRIA PROD FINAL' && arvore.papelProducao === 'final', 'grupo FAB. PRÓPRIA renomeado para FAB. PRÓPRIA PROD FINAL e marcado como final, mesmo id');
// Bloco B (B1, 10/12/2026): o fabricado nasce no cadastro de produtos, sem o Como se pede (pode ser vendido antes de ter a ficha);
// o que já existia no grupo de fabricação chega pela transferência. A ROSCA nasce inativa para não mudar a conta dos 4 ativos (seção 5).
const novoFab = await apiR('/produtos', 'POST', { nome: 'ROSCA', descricao: 'ROSCA', tipo: 'transformacao', status: 'inativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', subgrupoId: 'g10s0', dados: {} }).then((r) => r, (e) => ({ erro: e.message }));
const fabNovo = novoFab && novoFab.id ? await apiR('/produtos/item/' + novoFab.id) : novoFab;
ok(fabNovo && fabNovo.origem === 'fabricado' && fabNovo.papelProducao === 'final' && fabNovo.situacaoFicha === 'pendente', 'cadastro de produtos cria o fabricado final com a ficha pendente: ' + JSON.stringify(fabNovo && (fabNovo.erro || fabNovo.origem)));
await apiR('/produtos/transferencia', 'POST', { produtos: [{ id: 'p-broa', codigoInterno: '13300', nome: 'BROA', descricao: 'BROA', tipo: 'transformacao', status: 'ativo', liberadoCompra: true, calculoAutomatico: false, grupoId: 'g10', subgrupoId: 'g10s0', dados: {} }], maiorCodigo: 0 });
const fabricado = await apiR('/produtos/item/p-broa');
ok(fabricado.origem === 'fabricado' && fabricado.papelProducao === 'final' && fabricado.situacaoFicha === 'pendente', 'produto do grupo de fabricação sai fabricado final com a ficha pendente');
await irParaLista();
const alerta = linhaProduto('PRODUTO 13001').locator('.alerta-regra');
ok(await alerta.count() === 1 && (await alerta.getAttribute('aria-label')).includes('nome com número'), 'lista mostra o "!" no produto com número no nome');
ok(await linhaProduto('BOLO CASEIRO').locator('.alerta-regra').count() === 0, 'produto dentro da regra não tem o "!"');

/* ---------- 5) Sem internet ---------- */
// As telas do Compras no site e a lista nova seguem com o que o site guardou no aparelho (resumo dos ativos e documentos); só leitura.
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzProdutos.modoServidor(), null, { timeout: 60000 });
await p.waitForFunction(() => CicluzComprasDados.dados.produtos.length === 4, null, { timeout: 30000 });
await p.route('**/api/**', (r) => r.abort());
await p.reload({ waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && window.CicluzProdutos);
const semRede = await p.evaluate(() => ({ n: CicluzComprasDados.dados.produtos.length, saldo: (CicluzComprasDados.dados.produtos.find((x) => x.id === 'pi-13001') || {}).saldo }));
ok(semRede.n === 4 && semRede.saldo === 12, 'Sem internet: as telas do Compras seguem com os 4 ativos e o saldo: ' + JSON.stringify(semRede));
await p.goto(api.url + '/novo/produtos', { waitUntil: 'load' });
await p.locator('.sem-conexao').waitFor({ timeout: 30000 });
ok((await p.locator('.sem-conexao').textContent()).includes('guardados neste aparelho'), 'Sem internet: a lista nova abre e avisa que mostra o que está guardado no aparelho');
await quantasLinhas(4);
ok((await estoqueDe('PRODUTO 13001')).trim().startsWith('12') && await linhaProduto('PRODUTO 13001').locator('.alerta-regra').count() === 1, 'Sem internet: os 4 ativos com o estoque da loja e o "!"');
ok((await linhaProduto('BOLO CASEIRO').textContent()).includes('MERCEARIA'), 'Sem internet: o grupo vem da árvore guardada');
await campoBusca.pressSequentially('bolo', { delay: 40 });
await quantasLinhas(1);
await campoBusca.fill('');
ok(await p.getByRole('button', { name: 'Inativos', exact: true }).isDisabled() && await p.getByRole('button', { name: 'Importar do app de produtos' }).isDisabled()
  && await p.getByRole('button', { name: 'Revincular grupo e local' }).isDisabled() && await p.getByRole('button', { name: 'Inativar BOLO CASEIRO' }).isDisabled(), 'Sem internet: busca funciona; o que grava e os inativos ficam desligados');
await p.setViewportSize({ width: 320, height: 900 });
ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Sem internet, 320px: o aviso não estoura a largura');
await p.setViewportSize({ width: 1024, height: 900 });
await p.unroute('**/api/**');
await p.getByRole('button', { name: 'Tentar de novo' }).click();
await p.locator('.sem-conexao').waitFor({ state: 'detached', timeout: 30000 });
ok(await p.getByRole('button', { name: 'Inativos', exact: true }).isEnabled(), 'Com a conexão de volta, "Tentar de novo" lê do servidor e libera tudo');
await irParaLista();

/* ---------- 6) Importar do app direto para o servidor ---------- */
const linhaApp = (o) => ({ id: '', loja: 'BASE', codigo: '', codigo_interno: '', codigo_barras: '', base_product_id: '', nome: '', marca: '', grupo: '', tipo: 'revenda', status: 'ativo', quantidade: '0', medida_base: 'UN', qt_cad: '1', custo: '', venda_pontual: '', calculo_automatico: 'FALSE', setor_estoque: '', ...o });
const par = (n, base, loja = {}) => [linhaApp({ id: 'b' + n, codigo_interno: String(n), ...base }), linhaApp({ id: 't' + n, loja: 'TNP', base_product_id: 'b' + n, codigo_interno: String(n), ...base, ...loja })];
const livro = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet([...par(13001, { nome: 'PRODUTO 13001 NOVO NOME', grupo: 'MER BEBIDAS - REFRIGERANTES' }, { venda_pontual: '8.25', setor_estoque: 'LJ - VITRINES' }), ...par(13400, { nome: 'NOVO DO APP', grupo: '' }), ...par(13401, { nome: 'INATIVO DO APP', status: 'inativo' }, { status: 'inativo' })]), 'Produtos');
XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet([{ produto_id: '', loja: '' }]), 'Promocoes');
const janela = () => p.locator('dialog.janela[open]');
const janelaFechou = () => p.waitForFunction(() => !document.querySelector('dialog.janela[open]'), null, { timeout: 30000 });
await p.getByRole('button', { name: 'Importar do app de produtos' }).click();
await janela().getByLabel('Arquivo do backup (.xlsx)', { exact: true }).setInputFiles({ name: 'backup.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(XLSX.write(livro, { type: 'buffer', bookType: 'xlsx' })) });
await janela().locator('dl.revisao dt', { hasText: 'Ativos' }).first().waitFor({ timeout: 20000 });
const previa = await janela().locator('dl.revisao > div').allTextContents();
ok(previa.includes('Produtos da TNP no backup3') && previa.includes('Ativos2') && previa.includes('Inativos1'), 'Prévia da importação conta os produtos da TNP: ' + previa.join(' | '));
await janela().getByRole('button', { name: 'Importar', exact: true }).click();
await janelaFechou();
await avisoOkCom('2 produto(s) novos e 1 atualizado(s)');
const aposImportar = (await apiR('/produtos?status=todos&tamanho=100&ordem=codigo')).itens.map((x) => [x.codigoInterno, x.status, x.precoVenda, x.semGrupo]);
ok(aposImportar.length === 8, 'Importação: 2 novos no servidor e o 13001 atualizado, sem duplicar (8 com a BROA e a ROSCA do passo 4b): ' + JSON.stringify(aposImportar));
ok(JSON.stringify(aposImportar.find((x) => x[0] === '13001')) === JSON.stringify(['13001', 'ativo', '8.25', false]), 'Preço do app atualizado no 13001');
ok((await documento('cicluz-compras-v1')).dados.produtos.find((x) => x.id === 'pi-13001').saldo === 12, 'Importar não mexe no saldo da loja');

/* ---------- 6b) Arquivo errado na importação ---------- */
await p.getByRole('button', { name: 'Importar do app de produtos' }).click();
const errado = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(errado, XLSX.utils.json_to_sheet([{ a: 1 }]), 'Planilha1');
await janela().getByLabel('Arquivo do backup (.xlsx)', { exact: true }).setInputFiles({ name: 'outro.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(XLSX.write(errado, { type: 'buffer', bookType: 'xlsx' })) });
await janela().locator('.aviso', { hasText: 'falta a aba' }).waitFor({ timeout: 15000 });
ok((await janela().locator('.aviso').textContent()).includes('falta a aba "Produtos"') && await janela().getByRole('button', { name: 'Importar', exact: true }).isDisabled(), 'Arquivo que não é o backup: explica e não deixa importar');
await janela().getByRole('button', { name: 'Cancelar' }).click();
await janelaFechou();

/* ---------- 6c) Alerta de vínculo na linha e escolha à mão (a lista não tem mais filtros: Rodrigo, 17/11/2026) ---------- */
await linhaProduto('NOVO DO APP').waitFor({ timeout: 15000 });
ok((await linhaProduto('NOVO DO APP').textContent()).includes('Sem grupo'), 'A linha do produto importado sem grupo mostra o alerta "Sem grupo"');
await editar('NOVO DO APP');
ok((await p.locator('.tela-conteudo > .aviso', { hasText: 'Sem vínculo' }).textContent()).includes('grupo de mercadorias'), 'O cadastro mostra o alerta de vínculo');
await etapa(2);
await escolher('Grupo de mercadorias', 'MERCEARIA');
await etapa(3);
await escolher('Setor de estoque', 'LJ › VITRINES');
await salvar();
ok(!(await avisoErro()), 'Vinculou sem erro: ' + await avisoErro());
await voltarALista();
const vinculado = (await apiR('/produtos?status=todos&busca=novo%20do%20app')).itens[0];
ok(vinculado.grupoId === 'g7' && vinculado.localId === 's-vit' && !vinculado.semGrupo && !vinculado.semLocal && vinculado.dados.vinculoManual.grupo && vinculado.dados.vinculoManual.local, 'Grupo e local escolhidos à mão: alerta some e fica marcado como manual');
ok(!(await linhaProduto('NOVO DO APP').textContent()).includes('Sem grupo'), 'Na lista, o alerta de vínculo sumiu');

/* ---------- 6d) Revincular depois que a árvore de locais muda ---------- */
const arvoreNoServidor = await documento('cicluz-location-tree-v1');
await apiR('/documentos', 'PUT', { itens: [{ chave: 'cicluz-location-tree-v1', valor: JSON.stringify({ tree: [{ id: 'a-lj2', name: 'LJ', children: [{ id: 's-vit2', name: 'VITRINES', children: [] }] }], history: [] }), versaoBase: arvoreNoServidor.versao }] });
p.once('dialog', (d) => d.accept());
await p.getByRole('button', { name: 'Revincular grupo e local' }).click();
await avisoOkCom('vínculo atualizado');
ok((await apiR('/produtos/item/pi-13001')).localId === 's-vit2', 'Revincular casa de novo pelo texto do app com a árvore nova');
ok((await apiR('/produtos?status=todos&busca=novo%20do%20app')).itens[0].localId === 's-vit', 'Vínculo escolhido à mão não muda no Revincular');

/* ---------- 6e) Busca letra por letra: o campo não fecha ---------- */
await campoBusca.fill('');
await campoBusca.pressSequentially('13150', { delay: 120 });
await p.waitForTimeout(400);
ok(await campoBusca.isVisible() && await campoBusca.evaluate((e) => document.activeElement === e) && (await campoBusca.inputValue()) === '13150', 'Busca segue com o cursor depois de digitar letra por letra');
ok((await linhas()).length === 1 && (await linhas())[0].includes('BOLO CASEIRO'), 'Acha pelo código interno');
await campoBusca.fill('');

/* ---------- 6f) Inativar em lote, com a frase; desde o Bloco B (10/12/2026) o fabricado também (a situação dele é do cadastro) ---------- */
await p.getByRole('checkbox', { name: 'Selecionar PÃO DE QUEIJO TESTE', exact: true }).check();
await p.getByRole('checkbox', { name: 'Selecionar BROA', exact: true }).check();
ok((await p.locator('.lote').textContent()).includes('2 produto(s) selecionado(s)'), 'A barra da seleção conta os marcados');
await p.getByRole('button', { name: 'Inativar selecionados' }).click();
await janela().getByRole('textbox').fill('errado');
await janela().getByRole('button', { name: 'Inativar', exact: true }).click();
ok((await janela().locator('.aviso-erro').textContent()).includes('Digite exatamente'), 'Sem a frase certa, não inativa');
await janela().getByRole('textbox').fill(Regras.fraseInativacao(2));
await janela().getByRole('button', { name: 'Inativar', exact: true }).click();
await janelaFechou();
await avisoOkCom('2 produto(s) inativado(s)');
ok((await apiR('/produtos/item/' + criado.id)).status === 'inativo' && (await apiR('/produtos/item/p-broa')).status === 'inativo', 'No servidor: o produto e o fabricado inativaram');
await quantasLinhas(3);
await p.getByRole('button', { name: 'Inativos', exact: true }).click();
await linhaProduto('PÃO DE QUEIJO TESTE').waitFor({ timeout: 15000 });
ok(true, 'O produto inativado aparece em Inativos');
await p.getByRole('button', { name: 'Ativos', exact: true }).click();
await quantasLinhas(3);

/* ---------- 6g) Planilha dos preços por canal e colunas escolhidas ---------- */
const [baixado] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Preços por canal' }).click()]);
const csv = readFileSync(await baixado.path(), 'utf8');
ok(/^precos-por-canal-\d{4}-\d{2}-\d{2}\.csv$/.test(baixado.suggestedFilename()) && csv.includes('BALCÃO') && csv.includes('13001') && csv.includes('BOLO CASEIRO'), 'Planilha dos preços por canal com o canal e os ativos');
await p.locator('details.colunas > summary').click();
await p.locator('details.colunas').getByLabel('Preço', { exact: true }).uncheck();
ok(await linhaProduto('BOLO CASEIRO').locator('dt', { hasText: 'Preço' }).count() === 0, 'Coluna Preço some ao desmarcar');
await irParaLista();
ok(await linhaProduto('BOLO CASEIRO').locator('dt', { hasText: 'Preço' }).count() === 0 && await linhaProduto('BOLO CASEIRO').locator('dt', { hasText: 'Estoque' }).count() === 1, 'A escolha das colunas fica guardada no aparelho');
await p.locator('details.colunas > summary').click();
await p.locator('details.colunas').getByLabel('Preço', { exact: true }).check();
await p.locator('details.colunas > summary').click();

/* ---------- 6h) Lista nas larguras do celular, tablet e computador, claro e escuro ---------- */
let combinacoes = 0;
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => { localStorage.setItem('cicluz-tema', t); document.documentElement.dataset.tema = t; }, tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 900 });
    await p.getByRole('checkbox', { name: 'Selecionar BOLO CASEIRO', exact: true }).check(); // com a barra da seleção aberta
    const m = await p.evaluate((s) => ({
      lateral: document.documentElement.scrollWidth - innerWidth,
      vazando: [...document.querySelectorAll(s + ', .lote, .lista-topo')].filter((c) => [...c.querySelectorAll('*')].some((x) => x.getBoundingClientRect().right > c.getBoundingClientRect().right + 1)).length,
    }), LINHA);
    if (m.lateral > 0 || m.vazando) console.log('ESTOURA', largura, tema, await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).slice(0, 8).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().width) + 'w ' + Math.round(e.getBoundingClientRect().right) + ' ' + (e.getAttribute('aria-label') || e.textContent.slice(0, 30))).join(' || ')));
    ok(m.lateral <= 0 && m.vazando === 0, largura + 'px ' + tema + ': sem rolagem lateral e nada vazando das linhas (' + JSON.stringify(m) + ')');
    await p.getByRole('checkbox', { name: 'Selecionar BOLO CASEIRO', exact: true }).uncheck();
    combinacoes++;
  }
}
await p.evaluate(() => { localStorage.setItem('cicluz-tema', 'luz'); document.documentElement.dataset.tema = 'luz'; });
await p.setViewportSize({ width: 1024, height: 900 });

/* ---------- 7) Outras telas leem os produtos do servidor ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzProdutos.modoServidor(), null, { timeout: 60000 });
// (A Contagem de Estoque e o estoque são telas novas: o servidor lê os produtos da tabela, testes em tests/contagem-estoque-navegador.mjs.)
// (O Pedido de Compra e os Pedidos a Receber também: telas novas desde as entregas 15 e 16, tests/pedido-compra-navegador.mjs e
// tests/pedidos-receber-navegador.mjs.)
for (const tela of ['cotacao']) {
  await p.evaluate((t) => CicluzCompras.abrir(t), tela);
  ok(await p.locator('#compras-' + tela + '.show').count() === 1, 'Compras: ' + tela + ' abre no modo servidor');
}
// (A Produção não tem mais tela antiga: as telas novas leem os produtos do servidor.)

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações dos produtos no servidor (navegador + API) passaram (' + combinacoes + ' combinações de largura × tema)');
