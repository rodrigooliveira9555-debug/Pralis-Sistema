// Apresentação da demanda da Ficha de Produção (P-97, Rodrigo 14/12/2026): percorre as 8 entregas clicando nas telas, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados FICTÍCIOS, inclusive os salários), confere cada pedido e tira os prints da apresentação.
// Saída: docs/ficha-produto/demanda-20261215/apresentacao/ (PNG + roteiro.json). Rodar: node tests/apresentacao-ficha-producao.mjs (Docker).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const pasta = fileURLToPath(new URL('../docs/ficha-produto/demanda-20261215/apresentacao/', import.meta.url));
mkdirSync(pasta, { recursive: true });
const roteiro = [];
const falhas = [];
let atual = null;
const conferido = (cond, msg, detalhe) => { atual.conferidos.push({ ok: Boolean(cond), msg }); const d = detalhe != null ? ' → ' + detalhe : ''; console.log((cond ? 'ok   ' : 'FALHA ') + msg + d); if (!cond) falhas.push(atual.titulo + ' → ' + msg + d); };

const GRUPOS = {
  mercadorias: [
    { id: 'g10', name: 'FAB. PRÓPRIA PROD FINAL', papelProducao: 'final', active: true, icon: 0, children: [] },
    { id: 'g11', name: 'FAB. PRÓPRIA PROD BASE', papelProducao: 'base', active: true, icon: 0, children: [] },
  ],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [], _papelProducao: true,
};
const posto = (id, cargoId) => ({ id, cargoId, contratacao: 'clt', pagamento: 'mensalista', vagas: 1 });
const CARGOS = [{ id: 'cg-padeiro', nome: 'Padeiro', nivel: 'intermediario' }, { id: 'cg-ajudante', nome: 'Ajudante', nivel: 'ajudante' }];
// Salários FICTÍCIOS, só para a mão de obra aparecer na conta da apresentação.
const SALARIOS = [{ start: '2026-01-01', note: 'fictício (apresentação)', values: [{ key: 'local:0', nome: 'Padeiro', valor: 2640 }, { key: 'local:1', nome: 'Ajudante', valor: 1980 }] }];
const COMPRAS = { empresas: [{ id: 'emp-m', nomeFantasia: 'Padaria Teste', vinculo: 'matriz' }], produtos: [], movimentos: [], pedidos: [] };

const navegador = await abrirNavegador();
const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
await api.entrar(contexto, {
  'cicluz-financial-hierarchy-v1': GRUPOS,
  'cicluz-location-tree-v1': { tree: [{ id: 'a-prod', name: 'Produção', children: [{ id: 's-panif', name: 'Panificação', postos: [posto('pt-1', 'cg-padeiro'), posto('pt-2', 'cg-ajudante')], children: [] }] }], history: [] },
  'cicluz-cargos-v1': CARGOS, 'cicluz-cargos-referencia-v1': {}, 'cicluz-salarios-vigencias-v1': SALARIOS,
  'cicluz-compras-v1': COMPRAS,
});
const p = await contexto.newPage();
const errosJs = [];
p.on('pageerror', (e) => errosJs.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/novo/', { waitUntil: 'load' });
const chamar = (metodo, caminho, corpo) => p.evaluate(async ([m, c, b]) => {
  const r = await fetch('/api' + c, { method: m, credentials: 'same-origin', headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined });
  const j = r.status === 204 ? {} : await r.json();
  if (!r.ok) throw new Error(m + ' ' + c + ' → ' + j.title + ' ' + JSON.stringify(j.details || ''));
  return j.data;
}, [metodo, caminho, corpo]);
const campo = (rotulo) => p.getByLabel(rotulo, { exact: true });
const avisoOk = (texto) => p.locator('.aviso-ok', { hasText: texto }).first().waitFor({ timeout: 30000 });
const esperar = (ms) => p.waitForTimeout(ms);
const etapasNaTela = async (onde) => console.log('   [etapas na tela ' + onde + ' → ' + (await p.locator('summary.etapa-ficha-cabecalho').count()) + ']');
const texto = async (loc) => ((await loc.innerText()) || '').replace(/\s+/g, ' ');

let n = 0;
/** Tira o print (da tela inteira visível ou de um pedaço) e guarda a legenda para a apresentação. */
async function foto(legenda, alvo = null, opcoes = {}) {
  n++;
  const arquivo = String(n).padStart(2, '0') + '.png';
  await esperar(350);
  // Print alto: a janela cresce até caber tudo (sem emendar pedaços com a barra fixa no meio) e volta depois.
  const tamanho = p.viewportSize();
  let alto = null;
  if (alvo && opcoes.corte) {
    await alvo.scrollIntoViewIfNeeded();
    const c = await alvo.boundingBox();
    const y = await p.evaluate(() => window.scrollY);
    await p.screenshot({ path: pasta + arquivo, animations: 'disabled', fullPage: true, clip: { x: c.x, y: c.y + y, width: c.width, height: Math.min(c.height, opcoes.corte) } });
    atual.fotos.push({ arquivo, legenda });
    return;
  }
  if (alvo) { const caixa = await alvo.boundingBox(); if (caixa && caixa.height > tamanho.height - 160) alto = Math.ceil(caixa.height + 260); }
  else if (opcoes.inteira) { const h = await p.evaluate(() => document.documentElement.scrollHeight); if (h > tamanho.height) alto = h + 40; }
  if (alto) { await p.setViewportSize({ width: tamanho.width, height: Math.min(alto, 7000) }); await esperar(400); }
  if (alvo) { await alvo.scrollIntoViewIfNeeded(); await alvo.screenshot({ path: pasta + arquivo, animations: 'disabled' }); }
  else await p.screenshot({ path: pasta + arquivo, animations: 'disabled' });
  if (alto) await p.setViewportSize(tamanho);
  atual.fotos.push({ arquivo, legenda });
}
async function parte(entrega, titulo, pedido, fn) {
  atual = { entrega, titulo, pedido, fotos: [], conferidos: [] };
  roteiro.push(atual);
  console.log('\n== ' + titulo);
  try { await fn(); } catch (e) {
    conferido(false, 'parou com erro', e.message.split('\n')[0].slice(0, 300));
    try { await foto('Onde parou (erro)'); } catch { /* sem print */ }
  }
}
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const diasAtras = (d) => new Date(Date.now() - d * 86400000).toISOString();
const curta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4);

/* ======================= Cadastros de apoio (pela API, dados fictícios) ======================= */
const bem = (id, extra) => chamar('POST', '/patrimonio/bens', { id, numero: null, nome: id, categoria: 'MAC', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
await bem('bem-bacia', { categoria: 'UTS', nome: 'BACIA INOX' });
await bem('bem-masseira', { nome: 'MASSEIRA 25 KG', processoIds: ['proc-misturar'], utensilioIds: ['bem-bacia'], dados: { energia: 'eletrica', consumoHora: 3, ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'KG', minimo: 2, maximo: 25, tempoMin: 12, tempoPor: 'ciclo' }] } });
await bem('bem-6060', { categoria: 'UTS', nome: 'ASSADEIRA 70X60' });
await bem('bem-forno', { nome: 'FORNO TURBO', processoIds: ['proc-assar'], utensilioIds: ['bem-6060'], dados: { energia: 'gas', consumoGas: { valor: 1, unidade: 'kg/h' }, consumoHora: 1, ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-6060', minimo: 1, maximo: 8, tempoMin: 18, tempoPor: 'ciclo' }] } });
const produto = (nome, custo, extra = {}) => chamar('POST', '/produtos', { nome, descricao: nome, tipo: 'revenda', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, custo, dados: { unidade: 'KG' }, ...extra });
const farA = await produto('FARINHA DE TRIGO MARCA A', 6);
const farB = await produto('FARINHA DE TRIGO MARCA B', 6);
const agua = await produto('AGUA FILTRADA TESTE', 0.02);
const sal = await produto('SAL REFINADO TESTE', 2.5);
const fermento = await produto('FERMENTO SECO TESTE', 32);
const pao = await chamar('POST', '/produtos', {
  nome: 'PÃO DE SAL TESTE', descricao: 'PÃO DE SAL TESTE', tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', setorResponsavelId: 's-panif',
  dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN' },
  comoSePede: { papel: 'final', processoId: 'proc-assar', equipamentoId: 'bem-forno', utensilios: [{ utensilioId: 'bem-6060', quantidade: 30 }], minimo: 30, utensilioPadraoId: 'bem-6060', multiplo: true, maximo: 600, modelo: 'direto', modoEstoque: null },
});
// O Compras: três compras recebidas de farinha. A marca A custou menos, mas há 120 dias (fora dos 90); nos últimos 90 dias a B é a mais barata.
const docCompras = async () => { const r = await chamar('GET', '/documentos'); return (Array.isArray(r) ? r : r.documentos).find((d) => d.chave === 'cicluz-compras-v1'); };
const compra = (id, produtoId, custo, dias, qtd) => ({ pedido: { id, status: 'recebido', itens: [{ produtoId, custo, quantidade: qtd, recebida: qtd }], eventos: [{ status: 'recebido', em: diasAtras(dias) }] }, mov: { id: 'mv-' + id, tipo: 'recebimento_compra', pedidoId: id, produtoId, em: diasAtras(dias), entrada: qtd } });
const compras = [compra('pc-1', farA.id, 3.9, 120, 50), compra('pc-2', farA.id, 5.4, 20, 50), compra('pc-3', farB.id, 4.6, 6, 50)];
{
  const d = await docCompras();
  await chamar('PUT', '/documentos', { itens: [{ chave: 'cicluz-compras-v1', valor: JSON.stringify({ ...COMPRAS, pedidos: compras.map((c) => c.pedido), movimentos: compras.map((c) => c.mov), produtos: [farA, farB, agua, sal, fermento].map((x) => ({ id: x.id, saldo: 100, vendas3m: 0, compras3m: 0, lucro3m: 0 })) }), versaoBase: d.versao }] });
}
await chamar('PUT', '/producao/parametros-custo', { horasMes: 220, encargosPct: 35, precoKwh: 1, precoGasKg: 8, versao: 0 }).catch(() => null);
const ING = {
  agua: (await chamar('POST', '/producao/ingredientes', { nome: 'Água da rede', tacoCodigo: null, ativo: true, produtoIds: [agua.id], produtoPrincipalId: agua.id })).id,
  sal: (await chamar('POST', '/producao/ingredientes', { nome: 'Sal refinado', tacoCodigo: null, ativo: true, produtoIds: [sal.id], produtoPrincipalId: sal.id })).id,
  fermento: (await chamar('POST', '/producao/ingredientes', { nome: 'Fermento biológico seco', tacoCodigo: null, ativo: true, produtoIds: [fermento.id], produtoPrincipalId: fermento.id })).id,
};
const eu = (await chamar('GET', '/sessao')).perfil;

/* ======================= Entrega 1: nome comum e a marca pela compra ======================= */
let NOME_FARINHA = '';
await parte(1, 'Nome comum e a marca pela compra mais barata recente', 'Cada produto comprado se liga à ficha por um nome comum; na ficha aparece nome comum + marca, a da última compra mais barata.', async () => {
  await p.goto(api.url + '/novo/ingredientes', { waitUntil: 'load' });
  await p.getByRole('button', { name: 'Novo ingrediente' }).click();
  await campo('Buscar na Tabela TACO (nome ou código)').fill('farinha trigo');
  const achados = p.getByRole('list', { name: 'Alimentos encontrados na TACO' });
  await achados.locator('.item').first().waitFor();
  await foto('MER - Ingredientes, "Novo ingrediente": busco "farinha trigo" na TACO.');
  await achados.getByRole('button', { name: /^Ligar / }).first().click();
  NOME_FARINHA = await campo('Nome comum *').inputValue();
  conferido(/^Farinha, de trigo/.test(NOME_FARINHA), 'Ao ligar o alimento da TACO, o nome comum vira o da TACO', NOME_FARINHA);
  await campo('Ligar produto do estoque').selectOption(farA.id);
  await campo('Ligar produto do estoque').selectOption(farB.id);
  await campo('Marca principal').selectOption(farA.id);
  await foto('O nome comum "' + NOME_FARINHA + '" com as duas marcas ligadas e a informação nutricional da TACO.', null, { inteira: true });
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.getByText('Ingrediente salvo.', { exact: false }).first().waitFor({ timeout: 15000 });
  const linha = p.getByRole('list', { name: 'Ingredientes' }).locator('.item', { hasText: NOME_FARINHA });
  conferido((await texto(linha)).includes('MARCA A') || (await texto(linha)).includes('2 produto'), 'A lista mostra o nome comum com as marcas', (await texto(linha)).slice(0, 160));
  await foto('A lista de ingredientes (nomes comuns).');
  await p.goto(api.url + '/novo/parametros-custo', { waitUntil: 'load' });
  const janela = p.getByLabel(/Compras recentes/);
  await janela.first().waitFor({ timeout: 30000 });
  conferido((await janela.first().inputValue()) === '' && (await p.getByText('Vazio = 90 dias', { exact: false }).count()) === 1, 'Parâmetros de Custo: "Compras recentes" vazio vale 90 dias');
  await foto('MER - Parâmetros de Custo: a janela das compras recentes (90 dias) fica aqui.');
});

/* ======================= Entrega 2: TBCA ======================= */
await parte(2, 'TACO ou TBCA', 'O nome comum se liga à TACO ou à TBCA (mais completa); dessa ligação sai a nutrição da ficha.', async () => {
  await p.goto(api.url + '/novo/ingredientes', { waitUntil: 'load' });
  await p.getByRole('button', { name: 'Tabela TBCA' }).click();
  conferido((await p.getByText('tbca.contato@usp.br', { exact: false }).count()) >= 1, 'A aba da TBCA explica que ela entra por arquivo, com a autorização da USP');
  await foto('Aba "Tabela TBCA": sem dados até chegar a autorização da USP.');
  await campo('Arquivo da TBCA (CSV)').setInputFiles({ name: 'tbca-ficticia.csv', mimeType: 'text/csv', buffer: Buffer.from('codigo;descricao;grupo;kcal;proteina;carboidrato\nBRC9001A;Fermento biológico (fictício de teste);Diversos;325;40;41\n', 'utf8') });
  await p.getByRole('button', { name: 'Importar a TBCA' }).click();
  await p.getByText('TBCA importada.', { exact: false }).first().waitFor({ timeout: 15000 });
  conferido(true, 'Um arquivo de TBCA (fictício, 1 alimento) é importado pela tela');
  await p.getByRole('button', { name: 'Voltar aos ingredientes' }).click();
  await p.getByRole('button', { name: 'Editar Fermento biológico seco' }).click();
  await campo('Buscar na TBCA (nome ou código)').fill('BRC9001A');
  await p.getByRole('button', { name: /^Ligar .* da TBCA$/ }).first().click();
  const nome = await campo('Nome comum *').inputValue();
  conferido(nome.includes('fictício'), 'Com a TBCA ligada, o nome comum e a nutrição vêm dela', nome);
  await foto('O fermento ligado ao alimento (fictício) da TBCA: o nome e a nutrição passam a vir dela.', null, { inteira: true });
  await p.getByRole('button', { name: 'Tirar o vínculo com a TBCA' }).click();
  await campo('Nome comum *').fill('Fermento biológico seco');
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.getByText('Ingrediente salvo.', { exact: false }).first().waitFor({ timeout: 15000 });
  const volta = (await chamar('GET', '/producao/ingredientes')).ingredientes.find((i) => i.id === ING.fermento);
  conferido(volta.tbcaCodigo === null && volta.nome === 'Fermento biológico seco', 'Sem a TBCA (e sem TACO), o nome volta a ser digitado', volta.nome);
});

/* ======================= Entregas 3, 4 e 5: a ficha técnica montada na tela ======================= */
const NOME_FICHA = 'Pão de sal 50 g (apresentação)';
await parte(3, 'A ficha técnica montada na tela: sub-etapas em cada etapa', 'Desde 21/12 (desenho do Rodrigo), cada etapa tem sub-etapas pelo "+": Patrimônio, Embalagem, Material de limpeza e Ingredientes, cada uma com o nível, os itens, a tarefa (organizar, higienizar, deslocar, conferir), o tempo e o acompanhamento. Elas substituíram o 5S e o tempo por equipamento de 15/12.', async () => {
  await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(pao.id), { waitUntil: 'load' });
  await p.getByRole('button', { name: 'Nova ficha técnica' }).click();
  await campo('Nome da ficha').waitFor({ timeout: 30000 });
  await campo('Nome da ficha').fill(NOME_FICHA);
  const linhas = [['ing:' + 'FARINHA', '1,5', null], ['ing:' + ING.agua, '0,9', null], ['ing:' + ING.sal, '0,03', null], ['ing:' + ING.fermento, '0,015', null]];
  const ingFarinha = (await chamar('GET', '/producao/ingredientes')).ingredientes.find((i) => i.nome === NOME_FARINHA);
  linhas[0][0] = 'ing:' + ingFarinha.id;
  for (let i = 0; i < linhas.length; i++) {
    await p.getByRole('button', { name: 'Adicionar à estrutura' }).click();
    await campo('Item (nome comum do insumo ou produto base)').nth(i).selectOption(linhas[i][0]);
    await campo('Quantidade').nth(i).fill(linhas[i][1]);
    if (linhas[i][2]) await campo('Unidade').nth(i).selectOption(linhas[i][2]);
  }
  const linha1 = p.locator('[aria-label="Linha 1 da estrutura"]');
  const dica = await texto(linha1);
  conferido(dica.includes('FARINHA DE TRIGO MARCA B'), 'Entrega 1 na ficha: a linha entra pelo nome comum e a marca que vale é a B (compra de ' + curta(diasAtras(6)) + ', a mais barata dos 90 dias)', dica.slice(0, 200));
  await foto('3. Estrutura: a farinha entra pelo nome comum; embaixo, a marca que vale (a B, compra mais barata dos últimos 90 dias).', p.locator('[aria-label="Linha 1 da estrutura"]'));
  // A ficha nova já vem com a etapa do processo do Como se pede (Assar): o cadastro já sabe, não se pede de novo.
  const assar = p.locator('[aria-label^="Etapa 2"]');
  conferido((await p.locator('summary.etapa-ficha-cabecalho').count()) === 2 && (await assar.getByLabel('Processo', { exact: true }).inputValue()) === 'proc-assar', 'A ficha nova já vem com a pré-pesagem (automática) e a etapa Assar, do Como se pede do produto');
  // Misturar: adiciono a etapa e subo para antes de Assar.
  await p.getByRole('button', { name: 'Adicionar etapa' }).click();
  await p.locator('[aria-label^="Etapa 3"]').getByLabel('Processo', { exact: true }).selectOption('proc-misturar');
  await p.locator('[aria-label^="Etapa 3"]').getByRole('button', { name: 'Subir', exact: true }).click();
  const e2 = p.locator('[aria-label^="Etapa 2"]');
  conferido((await e2.getByLabel('Processo', { exact: true }).inputValue()) === 'proc-misturar', '"Subir" troca a ordem: Misturar vem antes de Assar');
  // 2.1 Patrimônio: a masseira (que mistura) no nível intermediário.
  await e2.getByRole('button', { name: 'Adicionar Patrimônio na etapa 2' }).click();
  const masseira = e2.locator('[aria-label="Sub-etapa 2.1: Patrimônio"]');
  await masseira.getByRole('group', { name: /^2\.1 · MAC/ }).getByLabel(/MASSEIRA 25 KG/).check();
  await masseira.getByRole('radiogroup', { name: '2.1 · Nível profissional' }).getByRole('radio', { name: 'Profissional intermediário' }).check();
  // Os ingredientes da etapa (só marca as linhas da estrutura) e uma tarefa: organizar a bancada, 5 min fixos.
  await e2.getByRole('button', { name: 'Adicionar Ingredientes na etapa 2' }).click();
  const ings = e2.locator('[aria-label="Sub-etapa 2.2: Ingredientes"]');
  for (const nomeIng of [NOME_FARINHA.split(' ')[0], 'Água', 'Sal', 'Fermento']) await ings.getByRole('group', { name: '2.2 · Ingredientes' }).getByLabel(new RegExp(nomeIng)).first().check();
  await e2.getByRole('button', { name: 'Adicionar Patrimônio na etapa 2' }).click();
  const organizar = e2.locator('[aria-label="Sub-etapa 2.2: Patrimônio"]');
  await organizar.getByRole('group', { name: '2.2 · Tarefa' }).getByLabel(/^Organizar/).check();
  await organizar.getByLabel('2.2 · Tempo', { exact: true }).fill('5');
  await organizar.getByRole('radiogroup', { name: '2.2 · O tempo é' }).getByRole('radio', { name: /^Fixo/ }).check();
  await organizar.getByRole('radiogroup', { name: '2.2 · Nível profissional' }).getByRole('radio', { name: 'Ajudante' }).check();
  const tarefas = await texto(organizar.getByRole('group', { name: '2.2 · Tarefa' }));
  conferido(['Organizar', 'Higienizar', 'Deslocar', 'Conferir'].every((x) => tarefas.includes(x)), 'A sub-etapa tem as quatro tarefas do desenho (organizar, higienizar, deslocar, conferir)', tarefas);
  await foto('2.2 · Uma sub-etapa Patrimônio com a tarefa Organizar: nível (botões), itens, tarefa, tempo (5 min fixos) e acompanhamento.', organizar);
  // Etapa 3: assar no forno (a que veio do Como se pede).
  const e3 = p.locator('[aria-label^="Etapa 3"]');
  await e3.getByRole('button', { name: 'Adicionar Patrimônio na etapa 3' }).click();
  const forno = e3.locator('[aria-label="Sub-etapa 3.1: Patrimônio"]');
  await forno.getByRole('group', { name: /^3\.1 · MAC/ }).getByLabel(/FORNO TURBO/).check();
  await forno.getByRole('radiogroup', { name: '3.1 · Nível profissional' }).getByRole('radio', { name: 'Profissional intermediário' }).check();
  await p.getByRole('button', { name: 'Higienizar no fim (os bens usados)' }).click();
  conferido((await p.locator('summary.etapa-ficha-cabecalho').count()) === 3, 'A ficha fica com 3 etapas: pré-pesagem, misturar e assar');
  const fim = e3.locator('[aria-label="Sub-etapa 3.2: Patrimônio"]');
  conferido(await fim.getByRole('group', { name: '3.2 · Tarefa' }).getByLabel(/^Higienizar/).isChecked(), '"Higienizar no fim" entra na última etapa: uma sub-etapa com Higienizar e os bens que a ficha usa');
  await foto('Higienizar no fim: na última etapa (Assar), a sub-etapa Higienizar com os bens usados.', fim);
});

await parte(4, 'Tempo e acompanhamento por sub-etapa', 'O tempo de cada sub-etapa é fixo, por unidade ou por ciclo (com segundos); o acompanhamento é Parcial (em % ou minutos), Total ou Sem (o equipamento trabalha sozinho).', async () => {
  const e2 = p.locator('[aria-label^="Etapa 2"]');
  const masseira = e2.locator('[aria-label="Sub-etapa 2.1: Patrimônio"]');
  await masseira.waitFor({ timeout: 15000 });
  let t = '';
  for (let i = 0; i < 30 && t !== '12'; i++) { t = await masseira.getByLabel('2.1 · Tempo', { exact: true }).inputValue(); if (t !== '12') await esperar(100); }
  conferido(t === '12', 'O tempo vem do ciclo do equipamento (masseira: 12 min por ciclo) e fica na sub-etapa');
  await masseira.getByRole('radio', { name: /^Parcial/ }).check();
  const presos = await masseira.getByLabel('2.1 · Minutos em que a pessoa fica presa', { exact: true }).inputValue();
  conferido(presos === '6', 'No parcial, a barra começa em 50% e mostra os minutos equivalentes (6 de 12)');
  await masseira.getByLabel('2.1 · Minutos em que a pessoa fica presa', { exact: true }).fill('4');
  conferido((await masseira.getByText('Parte do tempo em que a pessoa fica presa: 33%', { exact: false }).count()) === 1, 'Digitar os minutos (4 de 12) atualiza a porcentagem (33%)');
  await foto('A sub-etapa da masseira na etapa 2: tempo por ciclo, e o acompanhamento parcial em % (barra) ou em minutos (4 de 12 = 33%).', masseira);
  const e3 = p.locator('[aria-label^="Etapa 3"]');
  const forno = e3.locator('[aria-label="Sub-etapa 3.1: Patrimônio"]');
  await forno.getByRole('radio', { name: /^Sem acompanhamento/ }).check();
  conferido(await forno.getByRole('radio', { name: /^Sem acompanhamento/ }).isChecked(), 'O forno assando é uma sub-etapa Patrimônio "Sem acompanhamento": conta energia, não mão de obra (pergunta 10)');
  await foto('A sub-etapa do forno na etapa 3: 18 min por ciclo (fornada), sem acompanhamento.', forno);
});

await parte(5, 'O layout da ficha', 'Etapas numeradas que abrem e fecham, com as sub-etapas na ordem do desenho (Patrimônio, Embalagem, Material de limpeza, Ingredientes), o resumo de custos no alto que abre por etapa, ícones e máscara de tempo.', async () => {
  const e2 = p.locator('[aria-label^="Etapa 2"]');
  const cab = await texto(e2.locator('summary.etapa-ficha-cabecalho'));
  conferido(cab.includes('Misturar') && cab.includes('ingrediente') && cab.includes('Patrimônio'), 'O cabeçalho da etapa resume ingredientes, itens do Patrimônio e o tempo', cab);
  conferido((await e2.locator('[aria-label^="Sub-etapa 2."]').count()) === 3, 'A etapa 2 tem 3 sub-etapas: a masseira, organizar (Patrimônio) e os ingredientes');
  await e2.scrollIntoViewIfNeeded();
  await foto('A etapa 2 aberta (o começo): as sub-etapas em cartões, na ordem do desenho.', e2, { corte: 1100 });
  await e2.locator('summary.etapa-ficha-cabecalho').click();
  const e3 = p.locator('[aria-label^="Etapa 3"]');
  await e3.locator('summary.etapa-ficha-cabecalho').click();
  conferido(!(await e2.evaluate((el) => el.open)), 'A etapa fecha e abre pelo cabeçalho (não ficam todas abertas uma embaixo da outra)');
  await foto('As etapas fechadas: cada uma é uma linha com o número, o nome e os resumos (chips).', p.locator('[aria-label="4. Etapas"]'));
  conferido((await campo('Quantas unidades de pedido a ficha rende').inputValue()) === '30', 'O rendimento já vem do pedido mínimo do Como se pede (30), só para ler');
  await campo('Peso final / drenado, já frio (kg)').fill('1,5');
  await campo('Peso por unidade, cru (g)').fill('50');
  await p.getByRole('button', { name: 'Salvar ficha técnica' }).click();
  const lista = p.getByRole('list', { name: 'Fichas técnicas do produto' });
  await lista.locator('.item', { hasText: NOME_FICHA }).waitFor({ timeout: 30000 });
  conferido((await texto(lista.locator('.item', { hasText: NOME_FICHA }))).includes('Padrão'), 'A ficha foi salva no servidor; sendo a primeira do produto, já é a padrão');
  await lista.getByRole('button', { name: 'Abrir a ficha técnica ' + NOME_FICHA }).click();
  const resumo = p.locator('[aria-label="Resumo da ficha"]').first();
  await p.locator('[aria-label="Contas da ficha"]').waitFor({ timeout: 30000 });
  await esperar(800);
  const r = await texto(resumo);
  conferido(r.includes('R$') && /etapa/i.test(r), 'O resumo no alto mostra as etapas, ingredientes, energia, mão de obra e o custo', r.slice(0, 260));
  await foto('O resumo no alto da ficha: etapas, custo de ingredientes, energia, mão de obra (salários fictícios), tempo com/sem/parcial e o custo do produto.', resumo);
  await p.locator('.resumo-ficha-etapas > summary').click();
  const tabela = p.getByRole('table', { name: 'Custo de cada etapa' });
  await tabela.waitFor({ timeout: 30000 });
  conferido((await tabela.locator('tbody tr').count()) >= 3, 'Ao abrir, o resumo mostra o custo de cada etapa (pessoas, tempo, processo)');
  await foto('"Ver o custo de cada etapa": a mesma tabela que depois aparece por dia e por profissional nos relatórios.', resumo);
  await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(pao.id), { waitUntil: 'load' });
  const disc = p.locator('details.ficha-discriminada[open]').first();
  await disc.locator('table.tabela').first().waitFor({ timeout: 30000 });
  const td = await texto(disc);
  conferido(/Farinha, de trigo/.test(td) && /MARCA B/.test(td) && /% custo/.test(td), 'A ficha discriminada mostra nome comum + marca, quantidade, % do custo, valor e TACO');
  await foto('A ficha discriminada: cada ingrediente com o nome comum e a marca, quantidade, % do custo, valor e a ligação à TACO, e as etapas.', disc);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(pao.id), { waitUntil: 'load' });
  await p.getByRole('button', { name: 'Abrir a ficha técnica ' + NOME_FICHA }).click();
  await p.locator('[aria-label="Contas da ficha"]').waitFor({ timeout: 30000 });
  await esperar(600);
  const lado = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  conferido(lado <= 0, 'No celular (390 px) a ficha não rola para o lado');
  await foto('A mesma ficha no celular (390 px).');
  await p.setViewportSize({ width: 1280, height: 900 });
});

/* ======================= Entrega 6: pedidos (Agenda de Produção, Pedidos, Abastecimento) ======================= */
let numeroPedido = null;
await parte(6, 'Pedidos da produção', '"Como o produto é pedido, como funciona o pedido": a Agenda de Produção gera os pedidos, a lista de pedidos manda para a produção.', async () => {
  await p.goto(api.url + '/novo/agenda-producao', { waitUntil: 'load' });
  await p.getByRole('button', { name: 'Novo agendamento' }).click();
  await p.getByLabel('Primeiro pedido').fill(hoje);
  await p.getByLabel('Hora do pedido').fill('18:00');
  await p.getByLabel('Repetir').selectOption('diaria');
  const quem = await p.getByLabel('Quem faz o pedido').locator('option').nth(1).getAttribute('value');
  await p.getByLabel('Quem faz o pedido').selectOption(quem);
  await p.getByRole('group', { name: 'Produtos do agendamento' }).getByRole('checkbox', { name: /PÃO DE SAL TESTE/ }).check();
  await p.getByLabel('Quantidade de PÃO DE SAL TESTE').fill('60');
  const g = await texto(p.getByRole('group', { name: 'Produtos do agendamento' }));
  conferido(/De 30 em 30/.test(g), 'Cada produto mostra como se pede (de 30 em 30, uma assadeira)');
  await foto('MER - Agenda de Produção: o pedido do pão de sal todo dia às 18:00, 60 pães.', null, { inteira: true });
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.locator('.aviso-ok').first().waitFor({ timeout: 30000 });
  const item = p.locator('.lista .item').first();
  await foto('O agendamento salvo, com as próximas 6 datas.', item);
  await item.getByRole('button', { name: /^Gerar agora o pedido de / }).first().click();
  await p.locator('.aviso-ok', { hasText: 'Para fazer' }).waitFor({ timeout: 30000 });
  conferido(true, '"Gerar agora": o pedido nasce no servidor, em "Para fazer"');
  await p.goto(api.url + '/novo/pedidos-producao', { waitUntil: 'load' });
  await p.getByText('Para fazer (', { exact: false }).waitFor({ timeout: 30000 });
  await foto('MER - Pedidos de Produção: o pedido agendado em "Para fazer".');
  const botao = p.getByRole('button', { name: /^Fazer o pedido nº / }).first();
  numeroPedido = (await botao.getAttribute('aria-label') || (await botao.innerText())).match(/\d+/)?.[0];
  await botao.click();
  const motor = p.getByRole('group', { name: 'Motor de ciclo' });
  await motor.getByText('FORNO TURBO', { exact: false }).first().waitFor({ timeout: 15000 });
  conferido((await texto(motor)).includes('FORNO TURBO'), 'O motor de ciclo mostra a massa e as fornadas', (await texto(motor)).slice(0, 200));
  await foto('Fazer o pedido: a quantidade é conferida pela regra da ficha e o motor de ciclo mostra a massa e as fornadas.', null, { inteira: true });
  await p.getByRole('button', { name: 'Enviar à produção' }).click();
  await avisoOk('enviado à produção');
  const d = await chamar('GET', '/producao/pedidos');
  conferido(d.ordens.length === 1 && d.ordens[0].etapas.length === 3, 'Enviado: nasce a ordem de produção com as 3 etapas da ficha (pré-pesagem, misturar, assar)');
  await foto('Enviado: o pedido vai para "Na produção".');
});

/* ======================= Entrega 8.1/8.2 + 7: Mapa de Produção (quem fez) ======================= */
await parte(7, 'Mapa de Produção: quem faz cada etapa', 'Para o relatório por profissional, cada pessoa marca o início e o fim da etapa que fez (P-97, pergunta 9).', async () => {
  const ordem = (await chamar('GET', '/producao/pedidos')).ordens[0];
  console.log('   [ordem', JSON.stringify(Object.fromEntries(Object.entries(ordem).filter(([k, v]) => typeof v === 'string' && /dia|data|janela/i.test(k)))) + ']');
  await p.goto(api.url + '/novo/mapa-producao', { waitUntil: 'load' });
  await campo('Dia').waitFor({ timeout: 30000 });
  const diaOrdem = ordem.dia || ordem.dataProducao || ordem.dataEntrega;
  if (diaOrdem && diaOrdem !== hoje) await campo('Dia').fill(diaOrdem.slice(0, 10));
  await p.getByText('etapa(s) por fazer', { exact: false }).first().waitFor({ timeout: 30000 });
  conferido((await campo('Quem está fazendo').inputValue()) === eu.usuarioId, '"Quem está fazendo" já vem com a conta logada (e dá para trocar)');
  await foto('MER - Mapa de Produção: as etapas do dia; no alto, quem está fazendo.', null, { inteira: true });
  const etapas = (await chamar('GET', '/producao/pedidos')).ordens[0].etapas;
  let farinhaAntes = JSON.parse((await docCompras()).valor).produtos.find((x) => x.id === farB.id).saldo;
  for (const e of etapas) {
    const nome = `PÃO DE SAL TESTE ${e.numero}ª etapa`;
    await p.getByRole('button', { name: 'Iniciar ' + nome }).click();
    await avisoOk('Etapa iniciada');
    if (e.numero === 2) await foto('A etapa 2 iniciada: o cartão mostra o equipamento, os ingredientes e quem está fazendo.', null, { inteira: true });
    await p.getByRole('button', { name: 'Concluir ' + nome }).click();
    await avisoOk('Etapa concluída');
  }
  const msg = await texto(p.locator('.aviso-ok').first());
  conferido(msg.includes('estoque foi lançado'), 'Na última etapa: a ordem fica pronta e o servidor lança o estoque', msg);
  const farinhaDepois = JSON.parse((await docCompras()).valor).produtos.find((x) => x.id === farB.id).saldo;
  conferido(Math.abs(farinhaAntes - farinhaDepois - 3) < 0.001, `O servidor baixou a farinha da marca B no Compras (60 pães = 3 kg: ${farinhaAntes} → ${farinhaDepois})`);
  await p.getByRole('switch', { name: 'Mostrar concluídas' }).click();
  conferido((await texto(p.locator('main'))).includes('feita por ' + eu.nome), 'Cada cartão concluído diz quem fez');
  await foto('Com "Mostrar concluídas": cada etapa diz quem fez. A ordem pronta já baixou os ingredientes no Compras.', null, { inteira: true });
  await p.evaluate(() => localStorage.setItem('cicluz-tema', 'sombra'));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload({ waitUntil: 'load' });
  await campo('Dia').waitFor({ timeout: 30000 });
  if (diaOrdem && diaOrdem !== hoje) await campo('Dia').fill(diaOrdem.slice(0, 10));
  await p.getByRole('switch', { name: 'Mostrar concluídas' }).click();
  await p.locator('main li.item').first().waitFor({ timeout: 30000 });
  conferido((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'No celular (390 px), tema escuro, o Mapa não rola para o lado');
  await foto('O Mapa no celular (390 px), no tema escuro.');
  await p.evaluate(() => localStorage.setItem('cicluz-tema', 'luz'));
  await p.setViewportSize({ width: 1280, height: 900 });
});

await parte(6, 'Abastecimento', 'O pedido pronto é abastecido na loja e fechado com a sobra e o descarte.', async () => {
  await p.goto(api.url + '/novo/abastecimento', { waitUntil: 'load' });
  await p.getByText('Prontos para abastecer (', { exact: false }).waitFor({ timeout: 30000 });
  await foto('MER - Abastecimento: o pedido pronto aparece para abastecer.');
  await p.getByRole('button', { name: /^Abastecer o pedido nº / }).first().click();
  if (await p.getByLabel('Conferido por (saída)').count()) await p.getByLabel('Conferido por (saída)').selectOption(eu.usuarioId);
  await p.getByLabel('Real (foi para a loja) de PÃO DE SAL TESTE').fill('58');
  await foto('Abastecer: quanto foi de verdade para a loja (58 de 60).', null, { inteira: true });
  await p.getByRole('button', { name: 'Registrar abastecimento' }).click();
  await p.locator('.aviso-ok').first().waitFor({ timeout: 30000 });
  if (await p.getByRole('button', { name: /^Conferir chegada / }).count()) conferido(true, 'Com conferência na loja, o pedido vai para "Conferir na loja"');
  const fechar = p.getByRole('button', { name: /^Fechar o pedido nº / }).first();
  await fechar.waitFor({ timeout: 15000 });
  await fechar.click();
  await p.getByLabel('Sobra de PÃO DE SAL TESTE').fill('4');
  await p.getByLabel('Descarte de PÃO DE SAL TESTE').fill('1');
  await p.getByRole('button', { name: 'Fechar pedido' }).click();
  await avisoOk('Pedido fechado');
  conferido(true, 'Fechar: sobra 4 e descarte 1 registrados');
  await foto('Fechado: o pedido vai para "Fechados", com a folha do pedido.');
});

/* ======================= Entrega 7: relatórios ======================= */
await parte(7, 'Relatórios: por produto, por dia, por profissional e estimativas', 'Relatório diário ou por profissional (o que cada um produziu e o tempo gasto) e estimativas de tempo e de consumo a partir dos pedidos.', async () => {
  // Um segundo pedido extra fica aberto, para as estimativas.
  await chamar('POST', '/producao/pedidos/extra', { dataEntrega: hoje, janelaDe: '14:00', janelaAte: '16:00', itens: [{ produtoId: pao.id, quantidade: 90 }], responsavelId: eu.usuarioId, observacao: '', unidadeId: 'emp-m' });
  await p.goto(api.url + '/novo/relatorio-producao', { waitUntil: 'load' });
  await p.getByRole('table', { name: 'Relatório por produto' }).waitFor({ timeout: 30000 });
  const amanha = (await chamar('GET', '/producao/pedidos')).pedidos.map((x) => x.dataEntrega).sort().pop();
  await campo('Até').fill(amanha);
  await p.getByRole('table', { name: 'Relatório por produto' }).getByText('150', { exact: true }).waitFor({ timeout: 15000 }).catch(() => null);
  const t1 = await texto(p.getByRole('table', { name: 'Relatório por produto' }));
  conferido(t1.includes('PÃO DE SAL TESTE') && t1.includes('150') && t1.includes('58'), 'Por produto (até o dia de entrega do pedido agendado): pedido, produzido, abastecido, sobra, descarte e desperdício', t1.slice(0, 200));
  await foto('Relatório "Por produto": pedido, produzido, abastecido, sobra, descarte e desperdício.');
  await p.getByRole('radio', { name: /Por dia/ }).check();
  const dia = p.getByRole('region', { name: curta(hoje), exact: true });
  await dia.waitFor({ timeout: 15000 });
  conferido((await texto(dia)).includes('PÃO DE SAL TESTE — 60') && (await texto(dia)).includes('R$'), 'Por dia: o que ficou pronto, o tempo gasto e o custo (a mesma tabela da ficha)');
  await foto('"Por dia": o que ficou pronto hoje, o tempo gasto (no teste as etapas foram tocadas em segundos, por isso 0 min) e o custo, na mesma tabela do resumo da ficha.', null, { inteira: true });
  await p.getByRole('radio', { name: /Por profissional/ }).check();
  const pessoa = p.getByRole('region', { name: eu.nome, exact: true });
  await pessoa.waitFor({ timeout: 15000 });
  conferido((await pessoa.getByRole('table', { name: 'Etapas de ' + eu.nome, exact: true }).locator('tbody tr').count()) === 3, 'Por profissional: as 3 etapas que a pessoa fez no Mapa, com o tempo e o custo');
  await foto('"Por profissional": as etapas que cada pessoa fez no Mapa, com o tempo gasto e o custo.', null, { inteira: true });
  await p.getByRole('radio', { name: /Estimativas/ }).check();
  await esperar(500);
  const t4 = await texto(p.locator('main'));
  conferido(t4.includes('ordem(ns) aberta(s)') && /Farinha|FARINHA/.test(t4) && /intermediário/i.test(t4), 'Estimativas: o pedido aberto de 90 pães pede tempo de produção, de equipe por nível, ingredientes e custo');
  await foto('"Estimativas": o que as ordens abertas vão pedir (tempo, equipe por tipo de profissional, ingredientes e custo).', null, { inteira: true });
});

/* ======================= Entrega 8.3: a Agenda nas telas novas ======================= */
await parte(8, 'Refino: a Agenda nas telas novas', 'As telas novas mostram a Agenda como as antigas: o aviso "Hoje nesta tela" e o ícone de agendar.', async () => {
  await chamar('POST', '/agenda/transferencia', { documentoVersao: null, gestorSemCriador: eu.usuarioId });
  const end = '#/saidas-mercadorias/lancamentos-producao/producao-mapa';
  const listas = (await chamar('GET', '/agenda/tela?endereco=' + encodeURIComponent(end))).listas;
  await chamar('POST', '/agenda/compromissos', { id: 'ag-' + Date.now(), grupoId: listas[0].id, titulo: 'Conferir o forno antes de assar', data: hoje, vinculoTela: end, vinculoTitulo: 'MER - Mapa de Produção' });
  await p.goto(api.url + '/novo/mapa-producao', { waitUntil: 'load' });
  const aviso = p.getByRole('status', { name: 'Tarefas da Agenda nesta tela' });
  await aviso.waitFor({ timeout: 30000 });
  conferido((await texto(aviso)).includes('Conferir o forno antes de assar'), 'O aviso "Hoje nesta tela" mostra a tarefa da Agenda ligada ao Mapa, com o botão "Feito"');
  await foto('O aviso "Hoje nesta tela" (canto de baixo, o × fecha) e o ícone roxo de agendar (no rodapé).');
  await p.getByRole('button', { name: 'Agendar tarefa desta tela' }).click();
  const janela = p.getByRole('dialog', { name: 'Agendar tarefa desta tela' });
  await janela.waitFor();
  conferido((await janela.getByLabel('Título').inputValue()) === 'MER - Mapa de Produção', 'O ícone abre a tarefa já ligada à tela e com o dia de hoje');
  await foto('O ícone roxo abre a tarefa nova já ligada a esta tela.', janela);
  await janela.getByRole('button', { name: 'Cancelar' }).click().catch(() => p.keyboard.press('Escape'));
});

/* ======================= Um caminho só: os cartões antigos abrem as telas novas ======================= */
await parte(8, 'Refino: um caminho só', 'Toda a Produção está em telas novas; os cartões do site antigo abrem as novas.', async () => {
  await p.goto(api.url + '/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzProducao && window.CicluzPedidosProducaoApi, null, { timeout: 60000 });
  const antigas = await p.evaluate(() => ['producao-mapa', 'producao-relatorios', 'producao-pedidos', 'producao-abastecimento', 'producao-agenda', 'producao-fichas', 'producao-ingredientes'].filter((id) => document.getElementById(id)));
  conferido(antigas.length === 0, 'As telas antigas da Produção saíram do site', (antigas.join(', ') || 'nenhuma sobrou'));
  for (const [tela, rota] of [['mapa', 'mapa-producao'], ['relatorios', 'relatorio-producao']]) {
    await Promise.all([p.waitForURL('**/novo/' + rota + '**', { timeout: 30000 }), p.evaluate((t) => CicluzProducao.abrir(t), tela)]);
    conferido(p.url().includes('/novo/' + rota), 'O cartão "' + tela + '" do site abre a tela nova');
    await p.goto(api.url + '/index.html', { waitUntil: 'load' });
    await p.waitForFunction(() => window.CicluzProducao, null, { timeout: 60000 });
  }
});

atual = roteiro[roteiro.length - 1];
conferido(errosJs.length === 0, 'Nenhum erro de JavaScript nas telas', (errosJs.join(' | ') || 'nenhum'));
writeFileSync(pasta + 'roteiro.json', JSON.stringify({ data: hoje, roteiro, falhas }, null, 2));
await navegador.close();
api.parar();
console.log(`\n${roteiro.reduce((s, r) => s + r.conferidos.length, 0)} conferências, ${falhas.length} falha(s), ${n} prints em ${pasta}`);
if (falhas.length) { console.log(falhas.join('\n')); process.exitCode = 1; }
