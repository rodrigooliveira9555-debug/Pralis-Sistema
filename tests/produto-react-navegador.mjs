// Cadastro de produtos em React (/novo/produtos) no navegador, com a API de verdade (Playwright + Chromium + Postgres limpo,
// dados fictícios). Substitui o teste do formulário antigo (dist/compras/telas-produto-form.js, apagado): a lista do site
// abre a tela nova, que cria, edita, confere as regras do shared e volta para a lista.
// Rodar: npm run test:telas-api  (ou node tests/produto-react-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DwnwEIGP4zMDAAAA0EAf0ZHZ0yAAAAAElFTkSuQmCC', 'base64');

/** Dados de exemplo do protótipo (semente do Compras), com os ids dos produtos trocados (os de exemplo não vão ao servidor). */
async function sementeComOutrosIds() {
  const { servidor, url } = await iniciar();
  const ctx = await navegador.newContext();
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzComprasDados);
  const [texto, hierarquia, arvore] = await p.evaluate(() => ['cicluz-compras-v1', 'cicluz-financial-hierarchy-v1', 'cicluz-location-tree-v1'].map((k) => localStorage.getItem(k)));
  await ctx.close(); servidor.close();
  // A tela nova lê os grupos e a árvore de locais do servidor: vão junto com os dados de exemplo.
  return { 'cicluz-compras-v1': texto.replace(/"(p-[a-z0-9-]+)"/g, (m, id) => '"x' + id + '"'), 'cicluz-financial-hierarchy-v1': hierarquia, 'cicluz-location-tree-v1': arvore };
}

/** O site com a API: leva os produtos e a Agenda para o servidor e abre a lista MER - Produtos. */
async function lista(api, documentos, largura = 1024) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: 900 } });
  await api.entrar(ctx, documentos);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(largura + 'px: ' + e.message));
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await p.goto(api.url + '/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzProdutos && CicluzProdutos.modoServidor() && CicluzComprasDados.dados.produtos.length > 0, null, { timeout: 60000 });
  await p.waitForFunction(() => window.CicluzAgendaDados && !['carregando', 'cache'].includes(CicluzAgendaDados.situacao), null, { timeout: 30000 });
  await p.evaluate(async () => {
    if (CicluzAgendaDados.situacao !== 'nao-transferida') return;
    // Leva a Agenda pelo servidor (a tela é /novo/agenda-transferencia) e lê de novo.
    const previa = await CicluzSync.api('/agenda/transferencia');
    await CicluzSync.api('/agenda/transferencia', { metodo: 'POST', corpo: { documentoVersao: previa.documento.versao, gestorSemCriador: CicluzSessao.perfil.usuarioId } });
    await CicluzAgendaDados.atualizar(true);
  });
  await p.waitForFunction(() => CicluzAgendaDados.situacao === 'servidor', null, { timeout: 30000 });
  await p.waitForFunction(() => !CicluzSync.pendentes(), null, { timeout: 30000 });
  await abrirLista(p);
  return p;
}
/** A lista MER - Produtos (tela nova em React). */
async function abrirLista(p) {
  await p.goto(new URL(p.url()).origin + '/novo/produtos', { waitUntil: 'load' });
  await p.locator('.lista-conta').waitFor({ timeout: 30000 });
}
/** Novo produto: a lista abre a escolha (terceiros ou fabricação própria) e segue como produto de terceiros. */
async function novoProduto(p) {
  await p.getByRole('link', { name: 'Novo produto', exact: true }).click();
  await p.getByRole('radio', { name: /^Produto de terceiros/ }).click();
}
/** Como se compra encadeado (09/12/2026): UN/CX → dentro: UN → quantos. */
async function compraEmCaixa(p, qtd) {
  await campo(p, 'Como este produto é comprado?').selectOption('UN/CX');
  await p.getByLabel(/^Dentro da UN\/CX de .* tem\?$/).selectOption('UN');
  await campo(p, 'Quantos UN em 1 UN/CX?').fill(String(qtd));
}
const campo = (p, rotulo) => p.getByLabel(rotulo, { exact: true });
const etapa = (p, n) => p.locator('.etapas .etapa-botao').nth(n - 1).click();
async function noReact(p) {
  await p.waitForURL(/\/novo\/produtos\//, { timeout: 30000 });
  await p.locator('.tela-conteudo .etapas').waitFor({ timeout: 30000 });
}
/** Escolhe na janela de árvore: busca pelo texto e marca o que tem exatamente esse caminho. */
async function escolher(p, botao, caminho) {
  await p.getByRole('button', { name: botao, exact: true }).click();
  const janela = p.locator('dialog.janela[open]');
  await janela.waitFor({ timeout: 10000 }).catch(async (e) => { await p.screenshot({ path: process.env.TEMP + '/produto-react-falha.png', fullPage: true }); throw new Error('Janela de ' + botao + ' não abriu: ' + e.message.split('\n')[0]); });
  await janela.getByRole('searchbox', { name: 'Buscar' }).fill(caminho.split(' › ').pop(), { timeout: 5000 }).catch(async (e) => { await p.screenshot({ path: process.env.TEMP + '/produto-react-falha.png' }); throw new Error('Sem busca na janela de ' + botao + ': ' + (await janela.innerText()).slice(0, 300) + ' | docs: ' + (await p.evaluate(async () => JSON.stringify((await (await fetch('/api/documentos', { credentials: 'same-origin' })).json()).data.documentos.map((d) => d.chave + ':' + d.valor.length))))); });
  await janela.locator('label.arvore-item', { hasText: caminho }).first().click();
}
async function salvar(p) {
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.locator('.aviso-ok, .aviso-erro, .tela-conteudo > .aviso[role=alert]').first().waitFor({ timeout: 30000 });
  const erro = p.locator('.aviso-erro');
  if (await erro.count()) throw new Error('Não salvou: ' + (await erro.first().textContent()));
}
const avisoOk = (p) => p.locator('.aviso-ok').textContent();
const DICA_NOME = 'Nome do produto, sem gramatura.';
const api = await iniciarApi();
const SEMENTE = await sementeComOutrosIds();

/* ---------- 1) Criar pela lista, com os campos do cadastro, gravar e reabrir ---------- */
{
  const p = await lista(api, SEMENTE);
  await p.getByRole('link', { name: 'Novo produto', exact: true }).click();
  await p.getByText('Este produto é…').waitFor({ timeout: 30000 });
  ok(await p.getByRole('radio', { name: /^Produto de terceiros/ }).count() === 1 && await p.getByRole('radio', { name: /^Produto de fabricação própria/ }).count() === 1, 'Novo produto começa pela escolha: terceiros ou fabricação própria (call de 04/12)');
  await p.getByRole('radio', { name: /^Produto de terceiros/ }).click();
  await noReact(p);
  ok(new URL(p.url()).searchParams.get('volta') === '/novo/produtos', '"Novo produto" da lista abre o cadastro novo em /novo/produtos/novo, com a volta para a lista');
  await p.getByRole('switch', { name: 'Habilitar ajuda' }).click();
  ok(await p.getByText(DICA_NOME).first().isVisible(), 'Dicas aparecem com "Habilitar ajuda" ligado');
  ok((await p.getByRole('switch', { name: 'Liberado para compra' }).getAttribute('aria-checked')) === 'true', 'Produto novo nasce liberado para compra (exceção do Zé)');
  await p.locator('input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
  await p.locator('img.foto-previa').waitFor();
  await campo(p, 'Código de barras').fill('7899999000011');
  await campo(p, 'Marca').fill('Marca Teste');
  // RN03 (pedido do Zé, 08/12/2026): número e unidade de medida não entram no nome.
  await campo(p, 'Nome do produto *').fill('Biscoito 200g Integral');
  ok(await campo(p, 'Nome do produto *').inputValue() === 'Biscoito Integral', 'Nome: o número e a unidade de medida (200g) não entram');
  await campo(p, 'Nome do produto *').fill('Biscoito Integral gramas');
  await campo(p, 'Marca').click();
  ok(await campo(p, 'Nome do produto *').inputValue() === 'Biscoito Integral', 'Nome: a unidade por extenso no fim sai ao sair do campo (gramas)');
  await compraEmCaixa(p, 12);
  await p.getByLabel(/^Dentro da UN de .* tem\?$/).selectOption('KG');
  await campo(p, 'Quantos KG em 1 UN?').fill('0,200');
  await campo(p, 'Conteúdo da venda').fill('200');
  await campo(p, 'Em quê? *').selectOption('G');
  ok((await campo(p, 'Referência de venda (automática)').inputValue()) === 'BISCOITO INTEGRAL 200 G', 'Referência de venda: nome + conteúdo, sem a marca (MARCA TESTE não entra)');
  await campo(p, 'Vai para balança? *').selectOption('sim');
  await campo(p, 'Validade na balança (dias) *').fill('15');
  ok((await campo(p, 'Descrição (automática)').inputValue()) === 'BISCOITO INTEGRAL 200 G', 'Descrição gerada: nome + gramatura + medida');
  await p.getByRole('radio', { name: /^Aproximados/ }).click();
  const refs = p.getByRole('group', { name: 'Referências de compra' });
  ok((await refs.innerText()).includes('UN/CX DE BISCOITO INTEGRAL C/ 12 UN C/ APROXIMADAMENTE 0,200 KG') && (await refs.innerText()).includes('1 UN/CX = 12 UN no estoque'), 'Referências de compra montadas em cadeia, com o fator para o estoque');
  ok(await refs.getByRole('checkbox').first().isChecked() && await refs.getByRole('radio').first().isChecked(), 'A forma escolhida no começo já vem marcada como referência principal');
  const caminho = p.getByRole('group', { name: 'Para que é este produto? (pode marcar os dois)' });
  ok(await caminho.getByRole('checkbox', { name: /^Venda \/ final/ }).isChecked() && !(await caminho.getByRole('checkbox', { name: /^Transformação \/ ingrediente/ }).isChecked()), 'P-92: o produto de terceiros novo começa em Venda / final (compra → vende)');
  ok((await caminho.innerText()).includes('Compra → transforma'), 'P-92: Transformação / ingrediente com a frase "compra → transforma"');
  // P-92: 1º código de barras, 2º a embalagem de como se compra, depois a marca e o nome.
  const ordem = await p.evaluate(() => ['Código de barras', 'Como este produto é comprado?', 'Marca', 'Nome do produto *'].map((t) => {
    const l = [...document.querySelectorAll('label, .rotulo')].find((x) => x.textContent.trim() === t);
    return l ? l.getBoundingClientRect().top + window.scrollY : -1;
  }));
  ok(ordem.every((y, i) => y >= 0 && (i === 0 || y > ordem[i - 1] || (i === 3 && y === ordem[2]))), 'P-92 (marca e nome lado a lado): ordem do cadastro básico: código de barras → como se compra → marca → nome ' + JSON.stringify(ordem));
  // 08/12/2026: o que o cadastro básico já diz não se digita de novo (Conversões, Tipo e Transformação saíram).
  ok(!(await p.getByRole('button', { name: '+ Adicionar conversão' }).count()), 'Conversões de unidade saíram: a embalagem do Como se compra já diz quanto vem nela');
  await etapa(p, 2);
  ok(!(await p.getByText('Precisão', { exact: true }).count()) && !(await p.getByText('Produto receituário').count()), 'Transformação saiu: o peso vem de "Cada unidade tem quanto?"');
  ok(!(await p.getByLabel('Tipo', { exact: true }).count()) && !(await p.getByRole('switch', { name: 'Vendido na loja?' }).count()), 'Tipo e as chaves Vendido/Insumo saíram da etapa 2: vale "Para que serve" na etapa 1');
  ok(!(await p.getByText('FAB. PRÓPRIA PROD FINAL').count()), 'Os grupos de fabricação não aparecem no produto de terceiros (o fabricado é cadastrado como fabricação própria)');
  await escolher(p, 'Grupo de mercadorias', 'MERCEARIA');
  ok((await p.getByRole('button', { name: 'Grupo de mercadorias', exact: true }).textContent()).includes('MERCEARIA'), 'Campo de grupo mostra o que foi escolhido na árvore');
  await etapa(p, 3);
  ok((await campo(p, 'Margem (%)').inputValue()) === '25', 'Trocar o grupo copia a margem padrão do grupo');
  await escolher(p, 'Setor de estoque', 'Operação de Loja › Caixa › Principal');
  ok((await p.getByRole('button', { name: 'Setor de estoque', exact: true }).textContent()).includes('Operação de Loja › Caixa › Principal'), 'Setor de estoque mostra o caminho escolhido na árvore');
  await escolher(p, 'Área', 'Operação de Loja');
  await campo(p, 'Estoque mín.').fill('12');
  await campo(p, 'Estoque máx.').fill('48');
  ok(await p.getByLabel('Adicionar local de venda').isDisabled(), 'Locais de venda: sem balcão no Patrimônio, a lista fica vazia');
  ok(!(await p.getByLabel('Setor de venda primário').count()), 'O setor de venda em texto livre saiu: os locais de venda são o único caminho');
  await campo(p, 'Área da loja (Relatório Gerentes)').selectOption('biscoitos');
  await campo(p, 'Custo').fill('24,00');
  await campo(p, 'Margem (%)').fill('50');
  ok((await campo(p, 'V. Venda (calculado)').inputValue()).includes('3,00'), 'Preço "auto" = custo ÷ embalagem × (1 + margem)');
  const canal = p.locator('.canais input').first();
  ok(await canal.count() === 1, 'Bloco de preço por canal de venda aparece com os subgrupos de VND');
  ok((await p.locator('.canais .campo-dica').first().textContent()).includes('CMV 66,7% · margem 50% (pelo V. Venda)'), 'Canal vazio usa o V. Venda: CMV 66,7% e margem 50%');
  await canal.fill('4,00');
  ok((await p.locator('.canais .campo-dica').first().textContent()).startsWith('CMV 50% · margem 100%'), 'Preço próprio do canal: CMV 50% e margem 100%');
  // P-96: margem pontual por canal, ao lado do preço; digitar a margem calcula o preço (custo da unidade 2,00 × 2,5 = 5,00).
  const margemCanal = p.locator('.canais input[placeholder="Margem %"]').first();
  ok((await margemCanal.inputValue()) === '100' && Math.abs((await margemCanal.boundingBox()).y - (await canal.boundingBox()).y) < 2, 'P-96: a margem do canal fica ao lado do preço e mostra a margem do preço digitado (100%)');
  await margemCanal.fill('150');
  ok((await canal.inputValue()) === '5,00', 'P-96: digitar a margem pontual calcula o preço do canal: ' + await canal.inputValue());
  await canal.fill('4,00');
  await etapa(p, 5);
  await campo(p, 'Código CEST').fill('1234567');
  await campo(p, 'Categoria').fill('biscoitos');
  ok(await p.locator('.tela-conteudo .aviso[role=status]').first().isVisible(), 'Fiscal mostra o estado da classificação');
  await etapa(p, 4);
  await p.getByRole('button', { name: '+ Adicionar promoção' }).click();
  await campo(p, 'Promoção 1: tipo').selectOption('desconto');
  await campo(p, 'Promoção 1: desconto %').fill('10');
  await p.getByRole('switch', { name: 'Promoção 1: agendar promoção' }).click();
  const hoje = new Date();
  const iso = hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0');
  await campo(p, 'Promoção 1: data de início').fill(iso);
  await campo(p, 'Promoção 1: hora de início').fill('08:00');
  await campo(p, 'Promoção 1: hora de término').fill('10:00');
  await campo(p, 'Promoção 1: terminar repetição').fill(String(hoje.getFullYear() + 1) + '-12-31');
  await p.getByRole('button', { name: 'Promoção 1: Dom' }).click();
  ok((await p.getByRole('button', { name: 'Promoção 1: Dom' }).getAttribute('aria-pressed')) === 'false', 'Tocar no dia desmarca o dia');
  ok((await p.locator('.promocao-resumo').textContent()).startsWith('Vale toda semana: segunda-feira'), 'Resumo da repetição acompanha a escolha');
  await etapa(p, 6);
  ok(await p.getByRole('region', { name: 'Cadastro de promoção' }).getByText('Vale toda semana').count() === 1, 'Revisão mostra quando a promoção vale');
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  // "SUCO UVA INTEGRAL" tem 63% de semelhança (≥ 55): o aviso de nome parecido pede confirmação.
  await p.getByText('Há produtos com nome parecido').waitFor();
  ok(await p.getByText(/SUCO UVA INTEGRAL · \d+% parecido/).count() === 1, 'Nome parecido (semelhança ≥ 55) pede confirmação');
  await p.getByRole('button', { name: 'Cadastrar mesmo assim' }).click();
  await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
  ok(/Produto salvo com o código 13130\. 1 compromisso na Agenda\./.test(await avisoOk(p)), 'Salvo com o código do servidor e a promoção na Agenda: ' + await avisoOk(p));
  ok(/\/novo\/produtos\/p-/.test(p.url()), 'Depois de criar, o endereço passa a ser o do produto (salvar de novo edita)');
  const id = decodeURIComponent(new URL(p.url()).pathname.split('/').pop());
  const g = await p.evaluate(async (x) => (await (await fetch('/api/produtos/item/' + x, { credentials: 'same-origin' })).json()).data, id);
  const d = g.dados;
  const esperado = {
    descricao: 'BISCOITO INTEGRAL 200 G', codigoBarras: '7899999000011', marca: 'MARCA TESTE', nome: 'BISCOITO INTEGRAL', tipo: 'revenda', custo: '24.00', precoVenda: '3.00', calculoAutomatico: true, liberadoCompra: true, status: 'ativo'
  };
  for (const [k, v] of Object.entries(esperado)) ok(g[k] === v, 'Persistiu ' + k + ' (' + JSON.stringify(g[k]) + ')');
  const esperadoDados = { quantidadeIndividual: 0.2, unidadeIndividual: 'KG', vendaQuantidade: 200, vendaUnidade: 'G', compraPrincipal: 'UN/CX', nomeExibicao: 'BISCOITO INTEGRAL 200 G', pesavel: true, teclaBalanca: 0, validadeBalanca: 15, embalagem: 'CX', cDe: 'C/', qtdEmbalagem: 12, medidaCompra: 'UN', compraAproximada: true, estoqueMin: 12, estoqueMax: 48, areaVenda: 'biscoitos', habilitarAjuda: true, setorEstoque: 'PRINCIPAL', areaEstoque: 'Operação de Loja' };
  for (const [k, v] of Object.entries(esperadoDados)) ok(d[k] === v, 'Persistiu ' + k + ' (' + JSON.stringify(d[k]) + ')');
  ok(Number(g.margem) === 0.5 && d.fotoUrl.startsWith('data:image/jpeg') && g.localId, 'Margem, foto (reduzida no navegador) e setor pelo id do nó');
  ok(d.fiscal.cest === '1234567' && d.fiscal.categoriaFiscal === 'BISCOITOS' && d.fiscal.cstPisCofins === '01', 'Fiscal: manuais gravados e CST puxado pelo grupo');
  ok(d.promocoes.length === 1 && d.promocoes[0].descontoFracao === 0.1 && d.promocoes[0].dias[6] === false && d.promocoes[0].agendaItemIds.length === 1, 'Promoção gravada com a ligação da Agenda');
  ok(d.conversoes === undefined && d.transformacao === undefined, 'Produto novo não grava conversão nem transformação (vêm do cadastro básico)');
  ok(JSON.stringify(d.compraNiveis) === JSON.stringify([{ unidade: 'UN/CX', quantidade: 1 }, { unidade: 'UN', quantidade: 12 }, { unidade: 'KG', quantidade: 0.2 }]) && JSON.stringify(d.compraReferencias) === '["UN/CX"]' && d.unidade === 'UN', 'Cadeia da compra gravada (e os campos de antes pela referência principal)');
  ok(Object.values(d.precosCanal)[0] === 4, 'Preço do canal gravado');

  // Conversão e transformação de antes (de quando ainda se digitavam): a tela não mostra mais, e salvar o produto não as apaga.
  const DE_ANTES = { conversoes: [{ unidade: 'FD', quantidade: 1, unidadesIndividuais: 6 }], transformacao: { precisao: 'EXATOS', quantidade: 200, unidade: 'G', produtoReceituario: 'BISCOITO', refReceituario: 'MP-9' } };
  await p.evaluate(async ([x, g, extra]) => {
    const campos = ['nome', 'descricao', 'marca', 'codigoBarras', 'tipo', 'status', 'liberadoCompra', 'grupoId', 'subgrupoId', 'localId', 'custo', 'margem', 'precoVenda', 'calculoAutomatico'];
    const corpo = { ...Object.fromEntries(campos.map((k) => [k, g[k]])), dados: { ...g.dados, ...extra }, versao: g.versao };
    const r = await fetch('/api/produtos/item/' + x, { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
    if (!r.ok) throw new Error('PUT ' + r.status + ' ' + (await r.text()));
  }, [id, g, DE_ANTES]);
  // Reabrir pelo endereço e conferir que os campos voltam preenchidos.
  await p.reload({ waitUntil: 'load' });
  await p.locator('.etapas').waitFor();
  ok((await campo(p, 'Nome do produto *').inputValue()) === 'BISCOITO INTEGRAL' && (await campo(p, 'Conteúdo da venda').inputValue()) === '200' && (await campo(p, 'Em quê? *').inputValue()) === 'G', 'Reaberto: identificação e venda');
  ok((await campo(p, 'Vai para balança? *').inputValue()) === 'sim' && (await campo(p, 'Validade na balança (dias) *').inputValue()) === '15' && (await campo(p, 'Quantos UN em 1 UN/CX?').inputValue()) === '12' && (await campo(p, 'Quantos KG em 1 UN?').inputValue()) === '0,2', 'Reaberto: balança e como se compra');
  await etapa(p, 3);
  ok((await campo(p, 'Estoque mín.').inputValue()) === '12' && (await campo(p, 'Margem (%)').inputValue()) === '50', 'Reaberto: estoque, venda e margem');
  await etapa(p, 1);
  // Histórico de nomes: o servidor grava a troca de nome no próprio produto.
  await campo(p, 'Nome do produto *').fill('Biscoito Integral Aveia');
  await salvar(p);
  ok((await avisoOk(p)).startsWith('Produto salvo.'), 'Editar e salvar de novo');
  const depois = (await p.evaluate(async (x) => (await (await fetch('/api/produtos/item/' + x, { credentials: 'same-origin' })).json()).data, id)).dados;
  ok(JSON.stringify(depois.conversoes) === JSON.stringify(DE_ANTES.conversoes) && depois.transformacao.refReceituario === 'MP-9' && depois.transformacao.quantidade === 200, 'Salvar pela tela não apaga a conversão nem a transformação de antes');
  await p.locator('details.historico summary').click();
  ok(await p.locator('details.historico').getByText('BISCOITO INTEGRAL → BISCOITO INTEGRAL AVEIA').count() === 1, 'Histórico de nomes mostra a troca');

  // Voltar à lista (Cancelar leva para a volta) e o produto está nela.
  await p.getByRole('link', { name: 'Cancelar' }).click();
  await p.waitForURL(/\/novo\/produtos$/, { timeout: 30000 });
  await p.locator('ul.produtos > li.produto', { hasText: 'BISCOITO INTEGRAL AVEIA' }).waitFor({ timeout: 30000 });
  ok(true, 'Cancelar volta à lista e ela tem o produto editado');

  /* ---------- 2) Duplicidade e EAN repetido ---------- */
  await novoProduto(p);
  await noReact(p);
  await campo(p, 'Código de barras').fill('7899999000011');
  ok(await p.getByText('com este código de barras neste catálogo').count() === 1, 'Aviso de EAN repetido enquanto digita');
  await campo(p, 'Nome do produto *').fill('Biscoito Integral Aveia');
  await campo(p, 'Como este produto é comprado?').selectOption('UN');
  await campo(p, 'Em quê? *').selectOption('G');
  await etapa(p, 2);
  await escolher(p, 'Grupo de mercadorias', 'MERCEARIA');
  await etapa(p, 6);
  // P-72, resposta 6 (trava de 21/12/2026): com o código de barras de outro produto não há "Cadastrar mesmo assim".
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.getByText('O código de barras não se repete:').waitFor({ timeout: 30000 });
  ok(await p.getByRole('button', { name: 'Cadastrar mesmo assim' }).count() === 0, 'Código de barras repetido: sem "Cadastrar mesmo assim" (a trava)');
  await etapa(p, 1);
  await campo(p, 'Código de barras').fill('');
  await etapa(p, 6);
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  ok(await p.getByText('Produto repetido?').count() === 1, 'Nome igual pede confirmação');
  await p.getByRole('button', { name: 'Cadastrar mesmo assim' }).click();
  await p.locator('.aviso-ok').waitFor();
  ok(/código 13131/.test(await avisoOk(p)), '"Cadastrar mesmo assim" grava');
  const segundo = await p.evaluate(async (x) => (await (await fetch('/api/produtos/item/' + x, { credentials: 'same-origin' })).json()).data, decodeURIComponent(new URL(p.url()).pathname.split('/').pop()));
  ok(segundo.codigoBarras === segundo.codigoInterno && segundo.codigoInterno === '13131', 'EAN vazio recebe o código interno');

  /* ---------- 2b) Compra em vários níveis: palete › caixa › pacote › quilo, duas referências e a principal (09/12/2026) ---------- */
  // P-92: o ingrediente da ficha técnica (nome comum) já cadastrado em MER - Ingredientes, para o produto escolher.
  await p.evaluate(async () => { const r = await fetch('/api/producao/ingredientes', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: 'Leite em pó', tacoCodigo: null, ativo: true, produtoIds: [], produtoPrincipalId: null }) }); if (!r.ok) throw new Error(await r.text()); });
  await p.goto(api.url + '/novo/produtos/novo', { waitUntil: 'load' });
  await p.getByRole('radio', { name: /^Produto de terceiros/ }).click();
  await p.locator('.etapas').waitFor();
  await campo(p, 'Marca').fill('Italac');
  await campo(p, 'Nome do produto *').fill('Leite em Pó Integral');
  await campo(p, 'Como este produto é comprado?').selectOption('UN/PLT');
  await p.getByLabel(/^Dentro da UN\/PLT de .* tem\?$/).selectOption('UN/CX');
  await campo(p, 'Quantos UN/CX em 1 UN/PLT?').fill('5');
  await p.getByLabel(/^Dentro da UN\/CX de .* tem\?$/).selectOption('UN/PCT');
  await campo(p, 'Quantos UN/PCT em 1 UN/CX?').fill('40');
  await p.getByLabel(/^Dentro da UN\/PCT de .* tem\?$/).selectOption('KG');
  await campo(p, 'Quantos KG em 1 UN/PCT?').fill('0,4');
  const refsLeite = p.getByRole('group', { name: 'Referências de compra' });
  const textoLeite = await refsLeite.innerText();
  ok(textoLeite.includes('UN/PLT DE LEITE EM PÓ INTEGRAL C/ 5 UN/CX C/ 40 UN/PCT C/ 0,400 KG') && textoLeite.includes('UN/CX DE LEITE EM PÓ INTEGRAL C/ 40 UN/PCT C/ 0,400 KG')
    && textoLeite.includes('UN/PCT DE LEITE EM PÓ INTEGRAL C/ 0,400 KG') && textoLeite.includes('1 UN/PLT = 80 KG no estoque'), 'Três níveis viram três referências possíveis, cada uma com o fator para o estoque (KG)');
  await refsLeite.getByRole('checkbox').nth(2).check();
  await refsLeite.getByRole('radio').nth(1).check();
  await campo(p, 'Conteúdo da venda').fill('400');
  await campo(p, 'Em quê? *').selectOption('G');
  ok((await campo(p, 'Referência de venda (automática)').inputValue()) === 'LEITE EM PÓ INTEGRAL 400 G', 'Referência de venda sem a marca (ITALAC fica só no campo Marca)');
  await p.getByRole('checkbox', { name: /^Transformação \/ ingrediente/ }).check();
  ok(await p.getByRole('heading', { name: 'Ingrediente da ficha técnica' }).isVisible() && await campo(p, 'Peso drenado de cada embalagem (G)').count() === 1 && await campo(p, 'Quanto pesa cada unidade? (g)').count() === 0, 'P-92: ingrediente em KG pergunta o nome comum e o peso drenado (não o peso da unidade)');
  await campo(p, 'Qual é o ingrediente? (nome comum)').selectOption({ label: 'Leite em pó (sem TACO)' });
  await campo(p, 'Peso drenado de cada embalagem (G)').fill('400');
  await etapa(p, 2);
  await escolher(p, 'Grupo de mercadorias', 'MERCEARIA');
  await etapa(p, 6);
  ok((await p.getByText(/Referências de compra/).first().isVisible()), 'A revisão mostra as referências de compra');
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  const parecido = p.getByRole('button', { name: 'Cadastrar mesmo assim' });
  await Promise.race([parecido.waitFor({ timeout: 15000 }).then(() => parecido.click()), p.locator('.aviso-ok').waitFor({ timeout: 15000 })]).catch(() => {});
  await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
  const leite = (await p.evaluate(async (x) => (await (await fetch('/api/produtos/item/' + x, { credentials: 'same-origin' })).json()).data, decodeURIComponent(new URL(p.url()).pathname.split('/').pop())));
  const dl = leite.dados;
  ok(JSON.stringify(dl.compraReferencias) === '["UN/PLT","UN/PCT"]' && dl.compraPrincipal === 'UN/PCT' && dl.unidade === 'KG', 'Duas referências marcadas, a principal (pacote) e o estoque em KG (pacote de 0,400 kg conta em quilo)');
  ok(dl.embalagem === 'PCT' && dl.qtdEmbalagem === 0.4 && dl.medidaCompra === 'KG' && dl.cDe === 'DE', 'Campos de antes pela referência principal: o Compras e a conferência seguem lendo o mesmo');
  ok(leite.marca === 'ITALAC' && dl.nomeExibicao === 'LEITE EM PÓ INTEGRAL 400 G' && leite.insumo === true && leite.vendido === true, 'Marca à parte, nome final sem marca e "ambos" = produção e venda');
  const ingLeite = await p.evaluate(async () => (await (await fetch('/api/producao/ingredientes', { credentials: 'same-origin' })).json()).data.ingredientes.find((i) => i.nome === 'Leite em pó'));
  ok(ingLeite && ingLeite.produtoIds.includes(leite.id) && ingLeite.produtoPrincipalId === leite.id && dl.pesoDrenado === 400, 'P-92: o produto fica ligado ao ingrediente (a mesma ligação do MER - Ingredientes) e o peso drenado é gravado');
  /* ---------- 2b) A descrição gravada (a do PDV, ex.: vinda do app) só muda quando nome, peso ou unidade mudam (Zé, 11/12/2026) ---------- */
  {
    const idLeite = decodeURIComponent(new URL(p.url()).pathname.split('/').pop());
    const item = () => p.evaluate(async (x) => (await (await fetch('/api/produtos/item/' + x, { credentials: 'same-origin' })).json()).data, idLeite);
    await p.evaluate(async (x) => {
      const g = (await (await fetch('/api/produtos/item/' + x, { credentials: 'same-origin' })).json()).data;
      const r = await fetch('/api/produtos/item/' + x, { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...g, descricao: 'LEITE PO DO APP', versao: g.versao }) });
      if (!r.ok) throw new Error(await r.text());
    }, idLeite);
    await p.reload({ waitUntil: 'load' });
    await p.locator('.etapas').waitFor();
    await campo(p, 'Marca').fill('ITALAC NOVA');
    await etapa(p, 6);
    await salvar(p);
    ok((await item()).descricao === 'LEITE PO DO APP', 'Salvar sem mexer no nome, peso ou unidade não refaz a descrição gravada');
    await etapa(p, 1);
    await campo(p, 'Nome do produto *').fill('Leite em pó desnatado');
    await etapa(p, 6);
    await salvar(p);
    ok((await item()).descricao.startsWith('LEITE EM PÓ DESNATADO'), 'Mudou o nome: a descrição é refeita pela regra (' + (await item()).descricao + ')');
  }
  /* ---------- 3) Validações do S1 (na tela e, de novo, no servidor) ---------- */
  await p.goto(api.url + '/novo/produtos/novo', { waitUntil: 'load' });
  await p.getByRole('radio', { name: /^Produto de terceiros/ }).click();
  await p.locator('.etapas').waitFor();
  await campo(p, 'Nome do produto *').fill('Produto Validação');
  await compraEmCaixa(p, 10);
  await etapa(p, 2);
  await escolher(p, 'Grupo de mercadorias', 'MERCEARIA');
  await etapa(p, 3);
  await campo(p, 'Estoque mín.').fill('15');
  await etapa(p, 6);
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  ok(await p.getByText('Estoque mínimo deve ser múltiplo da Qt. embalagem (10)').first().isVisible(), 'Mínimo precisa ser múltiplo da embalagem (a tela vai para a etapa do erro)');

  /* ---------- 4) Larguras e temas: sem rolagem para o lado ---------- */
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => { localStorage.setItem('cicluz-tema', t); document.documentElement.dataset.tema = t; }, tema);
    for (const largura of [320, 390, 1024]) {
      await p.setViewportSize({ width: largura, height: 800 });
      for (let n = 1; n <= 6; n++) {
        await etapa(p, n);
        const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (sobra > 0) console.log('ESTOURA', largura, tema, n, await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).slice(-6).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right) + ' ' + (e.getAttribute('aria-label') || e.textContent.slice(0, 30))).join(' || ')));
        ok(sobra <= 0, `Sem rolagem lateral em ${largura}px (${tema}), etapa ${n}: ${sobra}px`);
      }
    }
  }
  await p.close();
}

/* ---------- 5) Produto antigo, sem os campos novos, continua abrindo ---------- */
{
  const antigo = () => {
    const dados = { versao: 1, fornecedores: [], produtos: [{ id: 'p-velho', codigo: 'PR-1001', ean: '789123', descricao: 'Produto Antigo', marca: 'X', tipo: 'revenda', grupoId: 'g3', subgrupoId: '', unidade: 'UN', embalagem: 'CX', cDe: 'C/', qtdEmbalagem: 6, medidaCompra: 'UN', liberadoCompra: true, status: 'ativo', saldo: 5, estoqueMin: 6, estoqueMax: 12, areaEstoque: '', setorEstoque: '', localVenda: 'Balcão', curvaAbc: 'A', custo: 10, margem: 0.3, vendas3m: 1, compras3m: 1, lucro3m: 1 }] };
    for (const c of ['catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias']) dados[c] = [];
    return JSON.stringify(dados);
  };
  const apiAntiga = await iniciarApi();
  const p = await lista(apiAntiga, { ...SEMENTE, 'cicluz-compras-v1': antigo() }, 390);
  const linhaAntigo = p.locator('ul.produtos > li.produto', { hasText: 'Produto Antigo' });
  ok(await linhaAntigo.count() === 1, 'Produto antigo aparece na lista (no celular)');
  await linhaAntigo.getByRole('link', { name: /^Editar / }).click();
  await noReact(p);
  ok((await campo(p, 'Nome do produto *').inputValue()) === 'Produto Antigo', 'Cadastro do produto antigo abre na tela nova');
  ok((await campo(p, 'Código de barras').inputValue()) === '789123', 'EAN antigo vira código de barras');
  await etapa(p, 3);
  ok((await campo(p, 'Estoque atual').inputValue()).startsWith('5'), 'Saldo do produto antigo preservado');
  // P-76 (G2.01 a G2.03 e G2.08): para que serve (select na etapa 1, 09/12/2026) e se é transferível (etapa 2).
  await etapa(p, 1);
  ok(await p.getByRole('group', { name: 'Para que é este produto? (pode marcar os dois)' }).count() === 1 && await p.getByRole('switch', { name: 'Embalagem ou material de uso?' }).count() === 1, 'P-76/P-92: para que é (venda / final, transformação / ingrediente ou os dois) e material de uso, na etapa 1');
  ok((await campo(p, 'Como este produto é comprado?').inputValue()) === 'UN/CX' && (await campo(p, 'Quantos UN em 1 UN/CX?').inputValue()) === '6', 'Produto antigo (CX com 6 UN) aparece no jeito novo, sem converter nada antes de salvar');
  await etapa(p, 2);
  ok(await p.getByRole('switch', { name: 'Transferível entre unidades?' }).count() === 1, 'P-76: transferível na etapa 2');
  // G3.05 (P-74: "no cabeçalho de Preços por canal"; corrigido em 08/12/2026, antes ficava solto no topo da lista): o arredondamento
  // fica no bloco de preços do produto, junto do V. Venda que ele arredonda; o administrador muda e o V. Venda recalcula na hora.
  await etapa(p, 3);
  const ARRED = 'Arredondar o preço sugerido para cima em múltiplos de (centavos)';
  const arred = p.getByLabel(ARRED, { exact: true });
  await arred.waitFor({ timeout: 15000 });
  ok(await arred.inputValue() === '1' && (await p.getByText('Hoje: só nos centavos (1).', { exact: false }).count()) === 1, 'G3.05: o arredondamento aparece no bloco de preços do produto (padrão 1 = só nos centavos)');
  const centavos = async () => Math.round(Number((await campo(p, 'V. Venda (calculado)').inputValue()).replace(/[^\d,]/g, '').replace(',', '.')) * 100);
  const antes = await centavos();
  await arred.fill('5');
  await p.getByRole('button', { name: 'Salvar arredondamento' }).click();
  await p.getByText(/7,31 vira 7,35/).waitFor({ timeout: 15000 });
  const depois = await centavos();
  ok(depois % 5 === 0 && depois >= antes && depois - antes < 5, `G3.05: salvar 5 centavos recalcula o V. Venda na hora (${antes} → ${depois} centavos)`);
  await p.goto(apiAntiga.url + '/novo/produtos', { waitUntil: 'load' });
  await p.locator('ul.produtos > li.produto').first().waitFor({ timeout: 30000 });
  ok(await p.getByLabel(ARRED).count() === 0, 'G3.05: a lista de produtos não tem mais o campo solto no topo (um lugar só)');
  await p.close();
  apiAntiga.parar();
}

await navegador.close();
api.parar();
assert.deepEqual(erros, [], 'Erros de página: ' + erros.join(' | '));
console.log(verificacoes + ' verificações do cadastro de produtos (React) no navegador passaram');
