// Motor dos cadastros (dist/groups.js + dist/financeiro/operadoras-etapas.js), no navegador. Escrito ANTES da migração para React (P-92 item 1,
// 12/12/2026) contra as telas antigas, para a versão nova provar que faz o mesmo. É o cadastro mais crítico do aparelho: a chave
// cicluz-financial-hierarchy-v1 é lida por caixa, compras, produção, folha-custos, vendas-pdv e pelo servidor.
// Confere:
//  A. a carga ao abrir o site (as importações de uma vez só, cada uma com a sua marca): aparelho vazio, aparelho no formato antigo e
//     aparelho já completo (que não pode ser regravado), comparando o JSON inteiro com o que a versão ANTIGA gravou (tests/dados/);
//  B. as pontes (window.CicluzGruposVendas, groupConfig, showTiGroup, openSection, financialGroups lido por typeof);
//  C. cada origem (VND Grupos de Vendas, Tipos de Venda, Bandeiras com as taxas, Operadoras com as etapas, Computadores, DES, MER, RET e
//     o título de CNT): lista, árvore, busca, exibição, A/Z, arrastar, criar, editar, inativar, excluir com transferência, ícone, cor,
//     3 caracteres, cada mensagem de validação;
//  D. a PROVA DE DADO: o JSON que a tela antiga gravou ao fim de C fica em tests/dados/grupos-gravado-pela-antiga.json (24/12/2026: só as
//     letras digitadas no Identificador passaram a ir em maiúsculas, DLN e NBX, como no Modelo de Lançamento); a versão nova
//     precisa gravar o mesmo, byte a byte (ids sorteados trocados por marcas na ordem em que aparecem), e regravar sem mudança;
//  E. 320/390/1024 no claro e no escuro, sem rolagem lateral e sem erro de JavaScript.
// GRAVAR_DADOS_GRUPOS=1 regrava os arquivos de tests/dados (só com a versão antiga). PRINTS_GRUPOS=<pasta> guarda prints e HTML.
// Dados fictícios (nenhuma pessoa real); relógio fixo. Uso: node tests/grupos-telas.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

const KEY = 'cicluz-financial-hierarchy-v1';
const AGORA = Date.parse('2026-12-12T18:00:00Z');
const DADOS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dados');
const GRAVAR = process.env.GRAVAR_DADOS_GRUPOS === '1';
const ARQ = {
  vazio: path.join(DADOS, 'grupos-carga-vazia.json'),
  legado: path.join(DADOS, 'grupos-carga-legado.json'),
  gravado: path.join(DADOS, 'grupos-gravado-pela-antiga.json'),
  chaves: path.join(DADOS, 'grupos-chaves-pela-antiga.json'),
  regravado: path.join(DADOS, 'grupos-regravado-pela-antiga.json'),
};
const MARCAS = ['cicluz-financial-import-complete-v3-ret', 'cicluz-financial-legacy-import-v1', 'cicluz-taxas-na-bandeira-v1', 'cicluz-investimento-anexo-a-v1', 'cicluz-bandeiras-import-v1', 'cicluz-operadoras-import-v1'];
const ROTA = {
  vendas: '#/entradas-vendas/cadastros-geral/ti-vendas',
  'tipos-venda': '#/entradas-vendas/cadastros-geral/ti-tipos-venda',
  bandeiras: '#/entradas-vendas/cadastros-geral/ti-bandeiras',
  operadoras: '#/entradas-vendas/cadastros-geral/ti-operadoras',
  computadores: '#/entradas-vendas/cadastros-geral/ti-computadores',
  despesas: '#/saidas-despesas/cadastros-geral/ti-despesas',
  mercadorias: '#/saidas-mercadorias/cadastros-geral/ti-mercadorias',
  retiradas: '#/saidas-retiradas/cadastros-geral/ti-retiradas',
};

/* ---------- Conjuntos fictícios ---------- */
// COMPLETO: todas as origens, com as marcas das importações já gravadas (a carga não pode mexer em nada).
const taxa = (x) => ({ start: '2026-01-01', end: '', mode: 'Crédito à vista', from: '', to: '', mdr: '2.5', fixed: '0', advanceMode: 'Sem antecipação', advance: '', period: '', days: '30', dayKind: 'Dias corridos', notes: '', expenseId: 'des-t1', accountGroup: 'CNT Conta - Stone', operadoraIds: ['op-t1'], ativa: true, ...x });
const COMPLETO = {
  vendas: [
    { id: 'vnd-t1', name: 'CAIXA PDV', active: true, icon: 0, children: [
      { id: 'vnd-t1a', name: '1M', active: true, icon: 0, horarioId: 'hf-t1', aCegas: false },
      { id: 'vnd-t1b', name: '2T', active: true, icon: 0 },
      { id: 'vnd-t1c', name: 'Balcão antigo', active: false, icon: 3, color: '#0f766e' },
    ] },
    { id: 'vnd-t2', name: 'ENCOMENDAS', active: true, icon: 0, identityMode: 'text', sigla: 'ENC', color: '#7c3aed', children: [] },
    { id: 'vnd-t3', name: 'FEIRA', active: false, icon: 2, children: [{ id: 'vnd-t3a', name: 'Sábado', active: true, icon: 0 }] },
  ],
  'tipos-venda': [
    { id: 'tv-t1', name: 'C - CREDITO (VND/TRANS)', active: true, icon: 0, children: [] },
    { id: 'tv-t2', name: 'D - DEBITO (VND/TRAN)', active: true, icon: 0, children: [] },
    { id: 'tv-t3', name: 'I - DINHEIRO (VND)', active: true, icon: 0, children: [] },
    { id: 'tv-t4', name: 'Z - ANTIGO (VND)', active: false, icon: 0, children: [] },
  ],
  bandeiras: [
    { id: 'bd-t1', name: 'VISA CREDITO', active: true, icon: 0, children: [], saleTypeId: 'tv-t1', taxas: [taxa({}), taxa({ start: '2025-01-01', end: '2025-12-31', mdr: '3', ativa: false })] },
    { id: 'bd-t2', name: 'ELO DEBITO', active: true, icon: 0, children: [], saleTypeId: 'tv-t2' },
    { id: 'bd-t3', name: 'DINHEIRO', active: true, icon: 0, children: [] },
    { id: 'bd-t4', name: 'CABAL ANTIGA', active: false, icon: 0, children: [], identityMode: 'text', sigla: 'CAB', color: '#334155' },
  ],
  operadoras: [
    { id: 'op-t1', name: 'Stone', active: true, icon: 0, children: [], fees: { overhead: 'Aluguel combinado', brands: { 'bd-t1': [taxa({})] }, brandStatus: { 'bd-t1': 'ativa' } },
      maquinas: [{ id: 'mq-t1', apelido: 'Balcão 1', modelo: 'Modelo A', serie: 'S-001', ativa: true }],
      custosMaquina: [{ id: 'cm-t1', expenseId: 'des-t1', tipo: 'Aluguel da máquina', descricao: '', cobrado: 'maquina', aplicaA: 'todas', calculo: 'reais', valor: 89.9, periodicidade: 'mes', faixa: 'sem', faixaDe: null, faixaAte: null, faixaMedida: 'mes', inicio: '2026-01-01', fim: '', obs: '' }] },
    { id: 'op-t2', name: 'Getnet', active: true, icon: 0, children: [] },
    { id: 'op-t3', name: 'Operadora Velha', active: false, icon: 0, children: [] },
  ],
  computadores: [{ id: 'computadores-grupo', name: 'Computadores', active: true, icon: 0, children: [
    { id: 'pc-t1', name: 'TNP-PC-CXPDV-1', active: true, icon: 'pc-torre' },
    { id: 'pc-t2', name: 'TNP-PC-ESCRITORIO', active: false, icon: 0 },
  ] }],
  despesas: [
    { id: 'des-t1', name: 'DESP. BANCÁRIAS', active: true, icon: 0, directEntry: true, children: [{ id: 'des-t1a', name: 'Tarifas', active: true, icon: 0 }, { id: 'des-t1b', name: 'Taxas de cartão', active: true, icon: 0, valueKind: 'variavel/variavel' }] },
    { id: 'des-t2', name: 'ALUGUEL', active: true, icon: 0, valueKind: 'fixo/fixo', document: 'DOC/NF', children: [{ id: 'des-t2a', name: 'Loja', active: true, icon: 0 }, { id: 'des-t2b', name: 'Depósito', active: false, icon: 0 }] },
    { id: 'des-t3', name: 'ENERGIA', active: true, icon: 0, children: [] },
  ],
  mercadorias: [
    { id: 'mer-t1', name: 'FAB. PRÓPRIA PROD FINAL', active: true, icon: 0, papelProducao: 'final', children: [{ id: 'mer-t1a', name: 'Pães', active: true, icon: 0, purpose: 'VENDA' }] },
    { id: 'mer-t2', name: 'REVENDA', active: true, icon: 0, children: [{ id: 'mer-t2a', name: 'Bebidas', active: true, icon: 0 }] },
  ],
  retiradas: [
    { id: 'ret-g0', name: 'INVESTIMENTO', active: true, icon: 0, children: [{ id: 'ret-g0s0', name: 'ELÉTRICO', active: true, icon: 0 }, { id: 'ret-g0s9', name: 'MATERIAL ELÉTRICO', active: true, icon: 0, usaPatrimonio: false }] },
    { id: 'ret-t2', name: 'SÓCIOS', active: true, icon: 0, children: [{ id: 'ret-t2a', name: 'Pró-labore', active: true, icon: 0 }] },
  ],
  _computadoresPadrao: true,
  _papelProducao: true,
  _transferHistory: [{ module: 'despesas', parentId: null, date: '2026-11-01T10:00:00.000Z', sourceId: 'des-velho', sourceName: 'GRUPO VELHO', targetId: 'des-t3', targetName: 'ENERGIA', sourceSnapshot: { id: 'des-velho', name: 'GRUPO VELHO', active: true, icon: 0, children: [] } }],
};
const comMarcas = (doc) => ({ [KEY]: JSON.stringify(doc), ...Object.fromEntries(MARCAS.map((m) => [m, '1'])) });
// Horário fictício para a ligação do subgrupo de vendas (VND - Horário de Funcionamento, v2).
const HORARIOS = { version: 2, itens: [{ id: 'hf-t1', nome: 'Loja Teste', identidade: { modo: 'sigla', sigla: 'LTE', icone: 'relogio' }, faixas: [{ id: 'fx-t1', dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '20:00' }], ativo: true, criadoEm: '2026-11-26T10:00:00.000Z' }] };

// LEGADO: o formato de antes de cada importação (nenhuma marca): computadores numa lista plana, taxas dentro da operadora, FAB. PRÓPRIA
// com o nome antigo, INVESTIMENTO com os nomes antigos, faltando Tipos de Venda, bandeiras e operadoras parciais, e os grupos da tela plana.
const LEGADO = {
  vendas: [{ id: 'g0', name: 'CAIXA PDV', active: true, icon: 0, children: [{ id: 'leg-v1', name: '1M', active: true, icon: 0, startTime: '06:00', endTime: '14:00' }] }],
  despesas: [{ id: 'leg-d1', name: 'MINHA DESPESA', active: true, icon: 0, children: [] }],
  mercadorias: [{ id: 'leg-m1', name: 'FAB. PRÓPRIA', active: true, icon: 0, children: [] }, { id: 'leg-m2', name: 'Fab. Própria Base', active: true, icon: 0, children: [] }],
  retiradas: [{ id: 'ret-g0', name: 'INVESTIMENTO', active: true, icon: 0, children: [{ id: 'ret-g0s0', name: 'ELETRICO', active: true, icon: 0 }, { id: 'ret-g0s3', name: 'Máq./Equip.', active: true, icon: 0 }, { id: 'ret-g0s4', name: 'MOBILIÁRIO MEU', active: true, icon: 0 }] }],
  bandeiras: [{ id: 'brand-4', name: 'VISA CREDITO', active: true, icon: 0, children: [] }, { id: 'leg-b1', name: 'Minha Bandeira', active: true, icon: 0, children: [] }],
  operadoras: [{ id: 'operator-0', name: 'Stone', active: true, icon: 0, children: [], fees: { overhead: 'x', brands: { 'brand-4': [taxa({ operadoraIds: undefined, expenseId: 'leg-d1' })], 'nao-existe': [taxa({})] }, brandStatus: { 'brand-4': 'ativa' } } }],
  computadores: [{ id: 'pc-plano-1', name: 'PC Antigo', active: true, icon: 0 }],
};
const TI_GROUPS_LEGADO = { vendas: ['VND CAIXA PDV - 5M', 'VND NOVO GRUPO'], despesas: ['DES MINHA DESPESA - SUB A', 42], mercadorias: [], retiradas: ['RET SÓCIOS - RETIRADA'] };

const limpo = (t) => String(t ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
let falhas = 0;
let verificacoes = 0;
const ok = (cond, msg) => {
  verificacoes++;
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
/** Ids sorteados (o teste troca crypto.randomUUID por "uuid-teste-N") viram marcas na ordem em que aparecem no JSON: dá para comparar sem depender do sorteio. */
function normalizar(texto) {
  const mapa = new Map();
  return String(texto).replace(/uuid-teste-\d+/g, (id) => {
    if (!mapa.has(id)) mapa.set(id, 'novo-' + (mapa.size + 1));
    return mapa.get(id);
  });
}
/** Compara com o arquivo da versão antiga (ou o grava, com GRAVAR_DADOS_GRUPOS=1). */
function conferirArquivo(arq, texto, msg) {
  if (GRAVAR) {
    fs.mkdirSync(DADOS, { recursive: true });
    fs.writeFileSync(arq, texto);
    ok(true, msg + ' (gravado em ' + path.basename(arq) + ')');
    return;
  }
  const esperado = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : null;
  if (esperado !== texto) {
    let i = 0;
    while (esperado && i < texto.length && texto[i] === esperado[i]) i++;
    console.log('   diferença no caractere ' + i + ':\n   esperado: ' + (esperado || '(sem arquivo)').slice(Math.max(0, i - 120), i + 200) + '\n   gravado:  ' + texto.slice(Math.max(0, i - 120), i + 200));
  }
  ok(esperado === texto, msg + ' (igual a ' + path.basename(arq) + ', byte a byte)');
}

const navegador = await abrirNavegador();
const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const erros = [];
const alertas = [];
const pasta = process.env.PRINTS_GRUPOS;
if (pasta) fs.mkdirSync(pasta, { recursive: true });
const guardar = (nome, conteudo) => pasta && fs.writeFileSync(path.join(pasta, nome), conteudo);

/** Contexto novo com o aparelho já preenchido (uma vez por contexto: recarregar a página não regrava). */
async function novaPagina(semente, { largura = 1280, altura = 900, tema } = {}) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: altura } });
  await ctx.clock.setFixedTime(AGORA);
  await ctx.addInitScript(({ sem, tema }) => {
    let n = 0;
    try { Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => 'uuid-teste-' + ++n }); } catch { /* sem troca */ }
    if (sessionStorage.getItem('teste-grupos-semente')) return;
    sessionStorage.setItem('teste-grupos-semente', '1');
    Object.entries(sem).forEach(([k, v]) => localStorage.setItem(k, v));
    if (tema) localStorage.setItem('cicluz-tema', tema);
  }, { sem: semente, tema });
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  s.on('dialog', async (d) => { alertas.push(d.message()); await d.dismiss(); });
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(base + 'local.html');
  await s.waitForURL('**/index.html*');
  await s.waitForFunction(() => window.CicluzGruposVendas && window.CicluzRotas && window.CicluzComprasUI && document.readyState === 'complete');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return { ctx, s };
}
const lerChave = (s, k = KEY) => s.evaluate((x) => localStorage.getItem(x), k);
const vista = (s) => s.locator('#sector-view');
const conteudo = (s) => s.locator('#sector-content');
const linhas = (s) => conteudo(s).locator('.account-list-row');
/** Cada linha da lista: selo | nome (com a contagem) | situação. */
const textoDasLinhas = (s) => linhas(s).evaluateAll((ls) => ls.map((l) => [l.querySelector('.card-inherited-icon')?.textContent.trim() || (l.querySelector('.card-inherited-icon img') ? 'img' : l.querySelector('.card-inherited-icon svg') ? 'svg' : ''), l.querySelector('b').textContent.replace(/\s+/g, ' ').trim(), l.querySelector('.account-list-state').textContent].join(' | ')));
/** O resumo da lista: a dica do círculo da quantidade no cartão de cima (padrão de referência, 13/12/2026). */
const resumo = (s) => s.evaluate(() => document.querySelector('#sector-view .secao-faixa .compras-contagem')?.getAttribute('aria-label') || '');
const titulo = (s) => s.evaluate(() => document.getElementById('sector-title').textContent);
const caminho = (s) => s.evaluate(() => document.getElementById('sector-path').textContent);
async function abrir(s, chave) {
  await s.evaluate((h) => { window.CicluzRotas.abrir(h); }, ROTA[chave]);
  await s.waitForFunction(() => document.querySelector('#sector-view.show #sector-content .record-grid, #sector-view.show #sector-content .financial-list'));
  await s.waitForTimeout(150);
}
/** Botão da lista pelo rótulo: no padrão de referência (13/12/2026) ficam no cartão de cima, não mais no cabeçalho. */
const cabecalho = (s, rotulo) => vista(s).locator(`.secao-faixa button[aria-label="${rotulo}"]`);
const tocar = (loc) => loc.first().evaluate((b) => b.click()).then(() => new Promise((r) => setTimeout(r, 80)));
const editor = (s) => conteudo(s).locator('form.account-editor');
/** A linha do quadro pelo rótulo (sem o asterisco): as do padrão de referência (Dados, Identificador) e as da Transferência (Taxas, operadora). */
const LINHA = ':is(.transferencia-linha, .compras-campo, .compras-fieldset > .account-status)';
const ROTULO = ':is(.transferencia-linha-rotulo, .compras-rotulo, span:first-child:has(> .compras-campo-icone))'; // o último: o nome da linha da chave (U.quadroSituacao)
/** Títulos dos quadros: o legend do quadro do cadastro e o título dos blocos de linhas. */
const TITULO = ':is(fieldset.compras-fieldset > legend, .transferencia-secao-titulo)';
const linhaDe = (s, rotulo) => editor(s).locator(LINHA).filter({ has: s.locator(ROTULO, { hasText: new RegExp('^' + rotulo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( \\*)?$') }) }).first();
const campo = (s, rotulo) => linhaDe(s, rotulo).locator('input, textarea').first();
/** Escolha curta: a barra de escolha (padrão de referência) ou os botões ovais (chipsDoSelect, nos custos); toca na opção com o texto. */
const chip = (s, rotulo, texto) => linhaDe(s, rotulo).locator(':is(.compras-barra-opcao, .compras-chip)', { hasText: texto }).first().click();
async function escolher(s, raiz, rotulo, nomes, varios = false) {
  const abre = raiz.locator(`.compras-escolha-abre[aria-label="${rotulo}"]`).first();
  if ((await abre.getAttribute('aria-expanded')) !== 'true') await abre.click();
  const linha = abre.locator('xpath=..');
  // A busca da lista não serve aqui: o campo do site reformata o texto ao perder o foco e a lista se redesenha no meio do toque.
  // Lista em níveis: o botão redondo abre todos os grupos.
  // Na folha que sobe de baixo, o redondo de expandir da linha fica escondido e vale o da folha: toca o que está à vista.
  // A folha pode subir fora da linha (no corpo da janela): a lista e o expandir valem os que estão à vista.
  const aVista = (sel) => s.locator(sel + ':visible');
  const expandir = aVista('.escolha-expandir[aria-expanded=false]');
  if (await expandir.count()) await expandir.first().click();
  else { // sem o redondo à vista, cada grupo abre pela setinha da própria linha
    const setas = aVista('.compras-escolha-lista .compras-hier-linha.tem-filhos .compras-hier-seta');
    for (let i = 0; i < 40 && i < (await setas.count()); i++) await setas.nth(i).click({ timeout: 2000 }).catch(() => undefined); // a lista se redesenha ao abrir: conta de novo a cada toque
  }
  for (const n of [].concat(nomes)) await aVista('.compras-escolha-lista .compras-hier-linha').filter({ has: s.locator('b', { hasText: new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).first().click();
  // No cadastro no padrão de referência a lista abre na folha que sobe de baixo: o check fecha a escolha de vários.
  if (varios) { const ok = aVista('.compras-folha:not([hidden]) .compras-folha-botao.confirmar'); if (await ok.count()) await ok.first().click(); else await abre.click(); }
}
const chaveSituacao = (s, rotulo) => linhaDe(s, rotulo).locator('.account-status-switch').first();
async function salvar(s) {
  await editor(s).locator('.actions button[type=submit], button[type=submit]').last().click();
  await s.waitForTimeout(120);
}
/** O objeto com os ids sorteados trocados por novo-1, novo-2… na ordem em que aparecem. */
const semId = (o) => JSON.parse(normalizar(JSON.stringify(o)));
const doc = async (s) => JSON.parse(await lerChave(s));
const semLargura = (s) => s.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

try {
  /* ================= A. Carga ao abrir o site ================= */
  {
    // A1. Aparelho vazio: as listas de partida e todas as marcas.
    const { ctx, s } = await novaPagina({});
    const vazio = normalizar(await lerChave(s));
    conferirArquivo(ARQ.vazio, vazio, 'A1 aparelho vazio: a carga grava a hierarquia de partida');
    const marcas = await s.evaluate((m) => m.map((k) => localStorage.getItem(k)), MARCAS);
    ok(marcas.every((v) => v === '1'), 'A1 as seis marcas das importações ficam gravadas: ' + JSON.stringify(marcas));
    await s.reload();
    await s.waitForFunction(() => window.CicluzGruposVendas && document.readyState === 'complete');
    ok(normalizar(await lerChave(s)) === vazio, 'A1 recarregar não muda nada (as importações são de uma vez só)');
    await ctx.close();
  }
  {
    // A2. Aparelho no formato antigo: cada importação roda uma vez, nada se perde.
    const { ctx, s } = await novaPagina({ [KEY]: JSON.stringify(LEGADO), 'cicluz-ti-groups-v1': JSON.stringify(TI_GROUPS_LEGADO) });
    // A rotina dos horários dos caixas (TypeScript, telas-dp.js) move o início e o fim antigos logo depois do carregamento: espera por ela.
    await s.waitForFunction((k) => !String(localStorage.getItem(k)).includes('startTime'), KEY, { timeout: 5000 });
    const legado = normalizar(await lerChave(s));
    conferirArquivo(ARQ.legado, legado, 'A2 aparelho no formato antigo: importações, computadores, taxas na bandeira, papel na produção, investimento');
    const d = JSON.parse(legado);
    ok(d.computadores.length === 1 && d.computadores[0].id === 'computadores-grupo' && d.computadores[0].children.some((c) => c.id === 'pc-plano-1' && c.name === 'PC Antigo') && d.computadores[0].children.filter((c) => /^computadores-pc-/.test(c.id)).length === 4, 'A2 a lista plana de computadores vira subgrupos do grupo Computadores, mais os 4 de partida');
    const visa = d.bandeiras.find((b) => b.id === 'brand-4');
    ok(visa.taxas?.length === 1 && JSON.stringify(visa.taxas[0].operadoraIds) === '["operator-0"]' && visa.taxas[0].ativa === true, 'A2 a taxa da operadora passa para a bandeira, ligada à operadora e Ativa');
    ok(JSON.stringify(d.operadoras.find((o) => o.id === 'operator-0').fees.brands['brand-4']) !== undefined, 'A2 fees continua na operadora (nada é apagado)');
    ok(d.mercadorias.find((g) => g.id === 'leg-m1').name === 'FAB. PRÓPRIA PROD FINAL' && d.mercadorias.find((g) => g.id === 'leg-m1').papelProducao === 'final' && d.mercadorias.find((g) => g.id === 'leg-m2').papelProducao === 'base', 'A2 FAB. PRÓPRIA ganha o papel na produção e o nome novo');
    const inv = d.retiradas.find((g) => g.id === 'ret-g0');
    ok(inv.children.find((c) => c.id === 'ret-g0s3').name !== 'Máq./Equip.' && inv.children.find((c) => c.id === 'ret-g0s4').name === 'MOBILIÁRIO MEU', 'A2 INVESTIMENTO: nome antigo troca, nome editado fica');
    ok(d.vendas.some((g) => g.name === 'NOVO GRUPO') && d.vendas.find((g) => g.id === 'g0').children.some((c) => c.name === '5M'), 'A2 os grupos da tela plana antiga entram (NOVO GRUPO, CAIXA PDV › 5M)');
    ok(d.bandeiras.some((b) => b.id === 'leg-b1') && d.bandeiras.length > 30 && d.operadoras.length >= 10 && Array.isArray(d['tipos-venda']) && d['tipos-venda'].length === 13, 'A2 bandeiras, operadoras e tipos de venda completados sem perder os do aparelho');
    await ctx.close();
  }
  {
    // A3. Aparelho completo: abrir o site não regrava nada.
    const { ctx, s } = await novaPagina({ ...comMarcas(COMPLETO), 'cicluz-horarios-funcionamento-v2': JSON.stringify(HORARIOS) });
    ok((await lerChave(s)) === JSON.stringify(COMPLETO), 'A3 aparelho completo: a hierarquia fica byte a byte');

    /* ================= B. Pontes ================= */
    const pontes = await s.evaluate(() => ({
      gv: Object.keys(window.CicluzGruposVendas).sort().join(','),
      fg: typeof financialGroups !== 'undefined' && financialGroups && Array.isArray(financialGroups.vendas),
      gc: typeof groupConfig !== 'undefined' && JSON.stringify(groupConfig),
      st: typeof showTiGroup === 'function',
      os: typeof openSection === 'function',
      // O montar() das etapas (só o groups.js o chamava) virou a tela React; as etapas seguem publicadas (P-92, 12/12/2026).
      etapas: JSON.stringify(window.CicluzOperadoraEtapas?.ETAPAS),
    }));
    ok(pontes.gv === 'definirHorario,limparHorarioAntigo,subgruposComHorarioAntigo,subgruposDeCaixaPdv', 'B CicluzGruposVendas com a mesma interface: ' + pontes.gv);
    ok(pontes.fg, 'B financialGroups é lido por typeof (caixa, compras, produção, folha-custos, telas React)');
    ok(pontes.gc === JSON.stringify({ 'tipos-venda': { title: 'VND - Tipos de Venda', color: '#eab308', code: '', flat: true, singular: 'tipo de venda', plural: 'tipos de venda' }, bandeiras: { title: 'VND - Tipos de Bandeiras Cartões', color: '#eab308', code: '', flat: true, singular: 'bandeira', plural: 'bandeiras' }, operadoras: { title: 'VND - Tipos de Operadoras Cartões', color: '#eab308', code: '', flat: true, singular: 'operadora', plural: 'operadoras' }, computadores: { title: 'VND - Computadores', color: '#eab308', code: 'VND' }, contas: { title: 'CNT - Grupos de Contas', color: '#f97316', code: 'CNT' }, vendas: { title: 'VND - Grupos de Vendas', color: '#eab308', code: 'VND' }, retiradas: { title: 'RET - Grupos de Retiradas', color: '#2563eb', code: 'RET' }, mercadorias: { title: 'MER - Grupos de Mercadorias', color: '#22c55e', code: 'MER' }, despesas: { title: 'DES - Grupos de Despesas', color: '#ef4444', code: 'DES' } }), 'B groupConfig (cores e títulos lidos por index.html e compras/ui.js)');
    ok(pontes.st && pontes.os, 'B showTiGroup e openSection continuam funções globais');
    ok(pontes.etapas === JSON.stringify(['Dados da operadora', 'Cadastro das máquinas', 'Custo das máquinas']), 'B as três etapas da operadora');
    const gv = await s.evaluate(() => {
      const G = window.CicluzGruposVendas;
      const antes = JSON.stringify(G.subgruposComHorarioAntigo());
      const pdv = JSON.stringify(G.subgruposDeCaixaPdv());
      const def1 = G.definirHorario('vnd-t1a', 'hf-outro');
      const def2 = G.definirHorario('vnd-t1b', 'hf-t1');
      const def3 = G.definirHorario('nao-existe', 'hf-t1');
      return { antes, pdv, def1, def2, def3, depois: JSON.stringify(G.subgruposDeCaixaPdv()) };
    });
    ok(gv.antes === '[]', 'B subgruposComHorarioAntigo sem horário antigo: []');
    ok(gv.pdv === JSON.stringify([{ id: 'vnd-t1a', nome: '1M', horarioId: 'hf-t1' }, { id: 'vnd-t1b', nome: '2T', horarioId: '' }]), 'B subgruposDeCaixaPdv: só os ativos com nome de caixa (1M, 2T): ' + gv.pdv);
    ok(gv.def1 === false && gv.def2 === true && gv.def3 === false, 'B definirHorario só preenche subgrupo sem horário');
    const d1 = await doc(s);
    ok(d1.vendas[0].children[1].horarioId === 'hf-t1' && JSON.stringify(Object.keys(d1.vendas[0].children[1])) === '["id","name","active","icon","horarioId"]', 'B definirHorario grava no aparelho (campo novo no fim)');
    // limparHorarioAntigo
    const lim = await s.evaluate(() => {
      financialGroups.vendas[0].children[2].startTime = '06:00';
      financialGroups.vendas[0].children[2].endTime = '12:00';
      const antes = JSON.stringify(window.CicluzGruposVendas.subgruposComHorarioAntigo());
      const r = window.CicluzGruposVendas.limparHorarioAntigo(['vnd-t1c']);
      return { antes, r, depois: JSON.stringify(window.CicluzGruposVendas.subgruposComHorarioAntigo()) };
    });
    ok(lim.antes === JSON.stringify([{ grupoId: 'vnd-t1', grupoNome: 'CAIXA PDV', id: 'vnd-t1c', nome: 'Balcão antigo', startTime: '06:00', endTime: '12:00' }]) && lim.r === true && lim.depois === '[]', 'B limparHorarioAntigo tira início e fim do subgrupo e grava');
    ok((await lerChave(s)).includes('"vnd-t1c","name":"Balcão antigo","active":false,"icon":3,"color":"#0f766e"}'), 'B o subgrupo fica sem startTime/endTime no aparelho');
    await ctx.close();
  }

  /* ================= C. As telas, origem por origem (um aparelho só: o que cada passo grava fica para a prova D) ================= */
  const { ctx, s } = await novaPagina({ ...comMarcas(COMPLETO), 'cicluz-horarios-funcionamento-v2': JSON.stringify(HORARIOS) });
  const igual = (atual, esperado, msg) => ok(JSON.stringify(atual) === JSON.stringify(esperado), msg + ': ' + JSON.stringify(atual));
  const busca = (s, rotulo) => vista(s).locator(`input[type=search][aria-label="${rotulo}"]`);
  async function buscar(s, rotulo, texto) {
    await busca(s, rotulo).evaluate((i, t) => { i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); }, texto);
    await s.waitForTimeout(60);
  }
  async function exibir(s, valor) {
    await vista(s).locator(`.grupos-exibicao .compras-barra-opcao[data-valor="${valor}"]`).evaluate((b) => b.click());
    await s.waitForTimeout(60);
  }
  const linhaPeloNome = (s, nome) => linhas(s).filter({ has: s.locator('b', { hasText: nome }) }).first();
  /** Toca na linha (abre o cadastro). */
  async function editar(s, nome) {
    await linhaPeloNome(s, nome).locator('b').click();
    await editor(s).waitFor();
  }
  /** Arrasta a linha de origem até a de destino pela alça (⠿), como o dedo. */
  async function arrastar(s, de, para) {
    const a = await linhaPeloNome(s, de).locator('.account-move').boundingBox();
    const b = await linhaPeloNome(s, para).boundingBox();
    await s.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await s.mouse.down();
    for (let i = 1; i <= 8; i++) await s.mouse.move(a.x + a.width / 2, a.y + (b.y + 2 - a.y) * (i / 8));
    await s.mouse.up();
    await s.waitForTimeout(120);
  }
  const mensagem = (s) => editor(s).locator('.profiles-error[role=alert]').last().textContent().then(limpo);
  const validade = (s, rotulo) => campo(s, rotulo).evaluate((i) => i.validationMessage);

  /* ----- C1. VND - Grupos de Vendas ----- */
  await abrir(s, 'vendas');
  igual([await titulo(s), await caminho(s)], ['VND - Grupos de Vendas', 'Entradas / Cadastros Geral / VND - Grupos de Vendas'], 'C1 título e caminho');
  igual(await resumo(s), '3 grupos · 5 itens na lista completa', 'C1 resumo na árvore');
  igual(await textoDasLinhas(s), ["VND | VND Caixa PDV3 itens | Ativo","ENC | VND Encomendas0 itens | Ativo","svg | VND Feira1 item | Inativo"], 'C1 linhas (árvore recolhida)');
  guardar('vendas-lista.html', await vista(s).evaluate((n) => n.outerHTML));
  await tocar(cabecalho(s, 'Expandir todos os grupos'));
  igual(await textoDasLinhas(s), ["VND | VND Caixa PDV3 itens | Ativo","VND | 1M | Ativo","VND | 2T | Ativo","svg | Balcão Antigo | Inativo","ENC | VND Encomendas0 itens | Ativo","svg | VND Feira1 item | Inativo","VND | Sábado | Ativo"], 'C1 expandir todos');
  await tocar(cabecalho(s, 'Recolher todos os grupos'));
  igual((await textoDasLinhas(s)).length, 3, 'C1 recolher todos');
  await linhaPeloNome(s, 'Caixa PDV').locator('.financial-expand').click();
  igual(await textoDasLinhas(s), ["VND | VND Caixa PDV3 itens | Ativo","VND | 1M | Ativo","VND | 2T | Ativo","svg | Balcão Antigo | Inativo","ENC | VND Encomendas0 itens | Ativo","svg | VND Feira1 item | Inativo"], 'C1 a setinha abre só um grupo');
  await buscar(s, 'Buscar grupo ou subgrupo', 'sab');
  igual(await textoDasLinhas(s), ["svg | VND Feira1 item | Inativo","VND | Sábado | Ativo"], 'C1 busca "sab" (sem acento) abre o grupo do achado');
  await buscar(s, 'Buscar grupo ou subgrupo', 'zzz');
  igual(await conteudo(s).locator('.financial-list > p').textContent(), 'Nenhum resultado encontrado.', 'C1 busca sem resultado');
  await buscar(s, 'Buscar grupo ou subgrupo', '');
  await exibir(s, 'complete');
  igual([await resumo(s), await textoDasLinhas(s), await lerChave(s, 'cicluz-vendas-display')], ["5 de 5 itens · 3 grupos",["VND | VND Caixa PDV - 1M | Ativo","VND | VND Caixa PDV - 2T | Ativo","svg | VND Caixa PDV - Balcão Antigo | Inativo","ENC | VND Encomendas | Ativo","VND | VND Feira - Sábado | Ativo"],"complete"], 'C1 lista completa (grava cicluz-vendas-display)');
  await buscar(s, 'Buscar grupo ou subgrupo', 'caixa');
  igual(await resumo(s), "3 de 5 itens · 3 grupos", 'C1 lista completa com busca');
  await buscar(s, 'Buscar grupo ou subgrupo', '');
  await exibir(s, 'grouped');
  // Arrastar: ENCOMENDAS para cima de CAIXA PDV (ativos com ativos) grava a ordem e o modo manual.
  await arrastar(s, 'Encomendas', 'Caixa PDV');
  igual([(await doc(s)).vendas.map((g) => g.id), await lerChave(s, 'cicluz-vendas-sort'), (await textoDasLinhas(s)).map((t) => t.split(' | ')[1])], [["vnd-t2","vnd-t1","vnd-t3"],"manual",["VND Encomendas0 itens","VND Caixa PDV3 itens","1M","2T","Balcão Antigo","VND Feira1 item"]], 'C1 arrastar grava a nova ordem e o modo manual');
  await tocar(cabecalho(s, 'Organizar de A a Z'));
  igual([(await textoDasLinhas(s)).map((t) => t.split(' | ')[1]), await lerChave(s, 'cicluz-vendas-sort'), (await doc(s)).vendas.map((g) => g.id)], [["VND Caixa PDV3 itens","1M","2T","Balcão Antigo","VND Encomendas0 itens","VND Feira1 item"],"name",["vnd-t2","vnd-t1","vnd-t3"]], 'C1 A/Z volta para o nome (a ordem gravada fica)');

  // Novo grupo: 3 caracteres e cor.
  await tocar(cabecalho(s, 'Novo grupo'));
  await editor(s).waitFor();
  igual([await titulo(s), await editor(s).locator(TITULO).allTextContents()], ["Cadastro do grupo",["Dados do grupo","Identificador"]], 'C1 novo grupo: título e seções');
  guardar('vendas-novo.html', await vista(s).evaluate((n) => n.outerHTML));
  await campo(s, 'Nome do grupo').fill('caixa pdv');
  await salvar(s);
  igual(await validade(s, 'Nome do grupo'), 'Este nome já existe.', 'C1 nome repetido (sem diferença de maiúsculas)');
  await campo(s, 'Nome do grupo').fill('delivery noturno');
  await chip(s, 'Tipo', '3 caracteres');
  // O Identificador é a peça do Modelo de Lançamento (24/12/2026): as letras ficam na linha do Tipo, em maiúsculas, cortadas no terceiro.
  await editor(s).locator('input.identificador-letras').fill('dlnx');
  igual(await editor(s).locator('input.identificador-letras').inputValue(), 'DLN', 'C1 3 caracteres corta no terceiro, em maiúsculas (a peça do Modelo)');
  await chip(s, 'Referência documental', 'DOC/F');
  await salvar(s);
  igual(semId((await doc(s)).vendas.at(-1)), {"id":"novo-1","identityMode":"text","sigla":"DLN","color":"#eab308","name":"Delivery Noturno","active":true,"icon":0,"document":"DOC/F","children":[]}, 'C1 novo grupo gravado (campos na ordem da tela)');
  igual(await textoDasLinhas(s), ["VND | VND Caixa PDV3 itens | Ativo","VND | 1M | Ativo","VND | 2T | Ativo","svg | Balcão Antigo | Inativo","DLN | VND Delivery Noturno0 itens | Ativo","ENC | VND Encomendas0 itens | Ativo","svg | VND Feira1 item | Inativo"], 'C1 a lista volta com o grupo novo');

  // Novo subgrupo pelo + da linha: horário, fechamento às cegas.
  await linhaPeloNome(s, 'Caixa PDV').locator('.financial-add-child').click();
  await editor(s).waitFor();
  igual([await titulo(s), await editor(s).locator(TITULO).allTextContents(), limpo(await editor(s).locator('.financial-parent-context').textContent())], ["Cadastro do subgrupo",["Dados do subgrupo","Identificador","Horário de funcionamento","Dados do equipamento","Fechamento do caixa"],"Grupo: Caixa PDV"], 'C1 novo subgrupo: título, seções e o grupo');
  guardar('vendas-subgrupo-novo.html', await vista(s).evaluate((n) => n.outerHTML));
  await campo(s, 'Nome do subgrupo').fill('3m');
  await escolher(s, editor(s), 'Horário de funcionamento', 'Loja Teste');
  igual(await editor(s).locator('.transferencia-secao').filter({ hasText: 'Horário de funcionamento' }).first().evaluate((n) => n.textContent.replace(/\s+/g, ' ').trim()), "Horário de funcionamentoNovo horárioHorário de funcionamentoLTELoja TesteSeg a Sex 06:00–20:00Este horário vale para a Abertura de Caixa. Os caixas PDV nascem com as faixas de Seg a Sex, Sáb e Feriado copiadas de Horários Empresa; para mudar, edite o horário aqui. Sem horário escolhido, vale o de Configurações › Empresa › Horários Empresa para o dia da semana.Horário de funcionamentoLTELoja TesteSeg a Sex 06:00–20:00Faixa 1DiasSegTerQuaQuiSexSábDomFerAbre às06:00Fecha às20:00", 'C1 o horário escolhido mostra as faixas');
  await chaveSituacao(s, 'Fechamento às cegas?').click();
  await salvar(s);
  igual(semId((await doc(s)).vendas.find((g) => g.id === 'vnd-t1').children.at(-1)), {"id":"novo-1","identityMode":"icon","sigla":"","color":"#eab308","name":"3M","active":true,"icon":0,"document":"","computerId":"","horarioId":"hf-t1","patrimonioId":"","nomeHistorico":"","aCegas":false}, 'C1 subgrupo novo com horário e Normal');
  // Editar o subgrupo 1M e salvar sem mudar: os campos do subgrupo de vendas entram no fim, nada some.
  await tocar(cabecalho(s, 'Expandir todos os grupos'));
  await editar(s, '1M');
  igual([await campo(s, 'Nome do subgrupo').inputValue(), await chaveSituacao(s, 'Fechamento às cegas?').getAttribute('aria-checked')], ['1M', 'false'], 'C1 editar 1M: nome e Normal (aCegas false)');
  await salvar(s);
  igual((await doc(s)).vendas.find((g) => g.id === 'vnd-t1').children[0], {"id":"vnd-t1a","name":"1M","active":true,"icon":0,"horarioId":"hf-t1","aCegas":false,"identityMode":"icon","sigla":"1M","color":"#eab308","document":"","computerId":"","patrimonioId":"","nomeHistorico":""}, 'C1 1M regravado');
  // Inativar o grupo ENCOMENDAS.
  await editar(s, 'Encomendas');
  await chaveSituacao(s, 'Situação do grupo').click();
  await salvar(s);
  igual([(await doc(s)).vendas.find((g) => g.id === 'vnd-t2').active, (await textoDasLinhas(s)).filter((t) => t.includes('Encomendas'))], [false,["ENC | VND Encomendas0 itens | Inativo"]], 'C1 inativar grupo');
  // Excluir subgrupo com transferência: Sábado (FEIRA) → CAIXA PDV / 2T.
  await linhaPeloNome(s, 'Sábado').locator('.account-action-toggle').click();
  await linhaPeloNome(s, 'Sábado').locator('button[aria-label^="Excluir"]').click();
  const janelaT = s.locator('dialog.transfer-dialog[open]');
  igual(await janelaT.locator('select option').allTextContents(), ["Selecione o destino","CAIXA PDV / 1M","CAIXA PDV / 2T","CAIXA PDV / 3M"], 'C1 excluir: destinos (subgrupos ativos de grupos ativos)');
  await janelaT.locator('select').selectOption({ label: 'CAIXA PDV / 2T' });
  await janelaT.locator('button[type=submit]').click();
  igual(limpo(await janelaT.locator('[role=status]').textContent()), "Confirmar transferência de “Sábado” para “CAIXA PDV / 2T” e arquivar a origem?", 'C1 excluir pede confirmação');
  await janelaT.locator('button[type=submit]').click();
  await s.waitForTimeout(100);
  const dv = await doc(s);
  igual([dv.vendas.find((g) => g.id === 'vnd-t3').children, dv._transferHistory.at(-1)], [[],{"module":"vendas","parentId":"vnd-t3","date":"2026-12-12T18:00:00.000Z","sourceId":"vnd-t3a","sourceName":"Sábado","targetId":"vnd-t1b","targetName":"2T","sourceSnapshot":{"id":"vnd-t3a","name":"Sábado","active":true,"icon":0}}], 'C1 excluir: arquiva no histórico e tira da lista');
  /* ----- C2. VND - Tipos de Venda (lista plana) ----- */
  await abrir(s, 'tipos-venda');
  igual([await titulo(s), await caminho(s), await resumo(s), await textoDasLinhas(s)], ["VND - Tipos de Venda","Entradas / Cadastros Geral / VND - Tipos de Venda","4 de 4 tipos de venda",["svg | C - Credito (VND/TRANS) | Ativo","svg | D - Debito (VND/TRAN) | Ativo","svg | I - Dinheiro (VND) | Ativo","svg | Z - Antigo (VND) | Inativo"]], 'C2 tipos de venda: título, caminho, resumo e linhas');
  guardar('tipos-venda-lista.html', await vista(s).evaluate((n) => n.outerHTML));
  await buscar(s, 'Buscar tipo de venda', 'debito');
  igual([await resumo(s), (await textoDasLinhas(s)).length], ["1 de 4 tipos de venda",1], 'C2 busca');
  await buscar(s, 'Buscar tipo de venda', '');
  await tocar(cabecalho(s, 'Adicionar tipo'));
  await editor(s).waitFor();
  igual([await titulo(s), await editor(s).locator(TITULO).allTextContents()], ["Cadastro de tipo de venda",["Dados de tipo de venda","Identificador"]], 'C2 novo tipo: título e seções');
  await campo(s, 'Nome do Tipo de Venda').fill('x - teste (abc)');
  await salvar(s);
  igual(semId((await doc(s))['tipos-venda'].at(-1)), {"id":"novo-1","identityMode":"icon","sigla":"","color":"#eab308","name":"X - Teste (ABC)","active":true,"icon":0,"document":"","children":[]}, 'C2 novo tipo gravado (nome formatado, parênteses em maiúsculas)');
  await linhaPeloNome(s, 'Teste').locator('.account-action-toggle').click();
  await linhaPeloNome(s, 'Teste').locator('button[aria-label^="Excluir"]').click();
  await s.waitForTimeout(100);
  igual(alertas.at(-1), "Este cadastro possui vínculos próprios. Use a opção Inativo para preservar o histórico.", 'C2 excluir cadastro plano: aviso de usar Inativo');

  /* ----- C3. VND - Tipos de Bandeiras Cartões, com as taxas ----- */
  await abrir(s, 'bandeiras');
  igual([await titulo(s), await resumo(s), await textoDasLinhas(s)], ["VND - Tipos de Bandeiras Cartões","4 de 4 bandeiras",["svg | Dinheiro | Ativo","img | Elo DebitoTipo: D - Debito (VND/TRAN) | Ativo","img | Visa CreditoTipo: C - Credito (VND/TRANS) | Ativo","CAB | Cabal Antiga | Inativo"]], 'C3 bandeiras: título, resumo e linhas (com o Tipo de Venda)');
  guardar('bandeiras-lista.html', await vista(s).evaluate((n) => n.outerHTML));
  await linhaPeloNome(s, 'Visa Credito').locator('.sale-type-link').click();
  await editor(s).waitFor();
  igual([await titulo(s), await campo(s, 'Nome do Tipo de Venda').inputValue()], ["Cadastro de tipo de venda","C - Credito (VND/TRANS)"], 'C3 o botão "Tipo:" abre o Tipo de Venda');
  await abrir(s, 'bandeiras');
  await editar(s, 'Visa Credito');
  igual([await titulo(s), await editor(s).locator(TITULO).allTextContents(), await editor(s).locator('.fee-rule-quadro').count()], ["Cadastro de bandeira",["Dados de bandeira","Identificador","Taxas","Associações","Associações"],2], 'C3 editar bandeira: seções e as 2 taxas');
  guardar('bandeira-editar.html', await vista(s).evaluate((n) => n.outerHTML));
  const taxaQ = (s, i) => editor(s).locator('.fee-rule-quadro').nth(i);
  const assocQ = (s, i) => editor(s).locator('.compras-associacoes').nth(i);
  igual(await taxaQ(s, 0).evaluate((q) => [...q.querySelectorAll('.transferencia-linha')].map((l) => l.querySelector('.transferencia-linha-rotulo')?.textContent + '=' + (l.querySelector('.compras-escolha-resumo')?.textContent ?? l.querySelector('.account-status-text')?.textContent ?? l.querySelector('input')?.value ?? ''))), ["Situação da taxa=Ativa","Início da vigência *=01/01/26","Fim da vigência=","Modalidade=Crédito à vista","Parcelas de=","Parcelas até=","Taxa administrativa / MDR (%)=2.5","Tarifa por transação (R$)=R$ 0,00","Antecipação=Sem antecipação","Taxa de antecipação (%)=","Periodicidade da antecipação=Selecione","Prazo de recebimento (dias)=30","Contagem do prazo=Dias corridos","Observações / condições do contrato=","Vincular a outras bandeiras=Não"], 'C3 a primeira taxa como foi gravada');
  // Nova taxa: cada mensagem de validação, na ordem.
  await editor(s).locator('button[aria-label="Adicionar taxa"]').last().click();
  const nova = taxaQ(s, 2);
  const assocNova = assocQ(s, 2);
  const dataNa = async (q, rotulo, texto) => { const i = q.locator(`input[aria-label="${rotulo}"]`); await i.fill(texto); await i.press('Tab'); await s.waitForTimeout(40); };
  const numNa = async (q, rotulo, v) => { await q.locator('.transferencia-linha').filter({ has: s.locator('.transferencia-linha-rotulo', { hasText: rotulo }) }).locator('input').first().fill(v); };
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: Selecione o Grupo de Despesa para classificar o abatimento.", 'C3 taxa sem grupo de despesa');
  await escolher(s, assocNova, 'Grupo de Despesa', 'Tarifas');
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: Informe o início da vigência.", 'C3 taxa sem início');
  await dataNa(nova, 'Início da vigência *', '01/02/26');
  await dataNa(nova, 'Fim da vigência', '01/01/26');
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: O fim deve ser igual ou posterior ao início.", 'C3 fim antes do início');
  await dataNa(nova, 'Fim da vigência', '');
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: Selecione a modalidade.", 'C3 sem modalidade');
  await escolher(s, nova, 'Modalidade', 'Crédito à vista');
  await escolher(s, assocNova, 'VND - Tipos de Operadoras Cartões', 'Stone', true);
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: Há taxas com vigências e parcelas sobrepostas nesta modalidade para a mesma operadora.", 'C3 vigência sobreposta na mesma modalidade e operadora');
  await escolher(s, nova, 'Modalidade', 'Crédito parcelado lojista');
  await numNa(nova, 'Parcelas de', '3');
  await numNa(nova, 'Parcelas até', '2');
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: Informe uma faixa válida de parcelas.", 'C3 faixa de parcelas inválida');
  await numNa(nova, 'Parcelas até', '6');
  await escolher(s, nova, 'Antecipação', 'Taxa separada');
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: Informe a taxa e a periodicidade da antecipação.", 'C3 antecipação separada sem taxa');
  await numNa(nova, 'Taxa de antecipação (%)', '1.5');
  await escolher(s, nova, 'Periodicidade da antecipação', 'Ao mês');
  await numNa(nova, 'Taxa administrativa / MDR (%)', '3.19');
  await numNa(nova, 'Tarifa por transação (R$)', 'R$ 0,50');
  // Ligar a chave com campos faltando: desliga e diz o que falta.
  await nova.locator('.account-status-switch').first().click();
  await s.waitForTimeout(60);
  igual([await nova.locator('.account-status-switch').first().getAttribute('aria-checked'), limpo(await nova.locator('.fee-taxa-aviso').textContent().catch(() => ''))], ["false","Para ficar Ativa, falta: Prazo de recebimento, Contagem do prazo, CNT - Grupos de Contas."], 'C3 Ativa com campos faltando');
  await numNa(nova, 'Prazo de recebimento (dias)', '2');
  await escolher(s, nova, 'Contagem do prazo', 'Dias úteis');
  await numNa(nova, 'Observações / condições do contrato', 'Contrato fictício');
  await escolher(s, assocNova, 'Grupo de Contas', 'CNT Conta - Stone');
  await nova.locator('.account-status-switch').first().click();
  await s.waitForTimeout(60);
  igual([await nova.locator('.account-status-switch').first().getAttribute('aria-checked'), await nova.locator('.fee-taxa-aviso').count()], ["true",0], 'C3 Ativa com tudo preenchido');
  // Vincular a outras bandeiras: sem escolher, avisa; com ELO DEBITO, copia.
  await nova.locator('.account-status-switch').nth(1).click();
  await salvar(s);
  igual(await mensagem(s), "Taxa 3: escolha ao menos uma bandeira em Associações, ou desligue Vincular a outras bandeiras.", 'C3 vincular sem escolher bandeira');
  await escolher(s, assocNova, 'VND - Tipos de Bandeiras Cartões', 'Elo Debito', true);
  await salvar(s);
  const db = await doc(s);
  igual([db.bandeiras.find((b) => b.id === 'bd-t1').taxas, db.bandeiras.find((b) => b.id === 'bd-t2').taxas, limpo(await s.locator('#compras-aviso').textContent())], [[{"start":"2026-01-01","end":"","mode":"Crédito à vista","from":"","to":"","mdr":"2.5","fixed":"0","advanceMode":"Sem antecipação","advance":"","period":"","days":"30","dayKind":"Dias corridos","notes":"","expenseId":"des-t1","accountGroup":"CNT Conta - Stone","operadoraIds":["op-t1"],"ativa":true},{"start":"2025-01-01","end":"2025-12-31","mode":"Crédito à vista","from":"","to":"","mdr":"3","fixed":"0","advanceMode":"Sem antecipação","advance":"","period":"","days":"30","dayKind":"Dias corridos","notes":"","expenseId":"des-t1","accountGroup":"CNT Conta - Stone","operadoraIds":["op-t1"],"ativa":false},{"start":"2026-02-01","end":"","mode":"Crédito parcelado lojista","from":"3","to":"6","mdr":"3.19","fixed":"0.5","advanceMode":"Taxa separada","advance":"1.5","period":"Ao mês","days":"2","dayKind":"Dias úteis","notes":"Contrato Fictício","expenseId":"des-t1a","accountGroup":"CNT Conta - Stone","operadoraIds":["op-t1"],"ativa":true}],[{"start":"2026-02-01","end":"","mode":"Crédito parcelado lojista","from":"3","to":"6","mdr":"3.19","fixed":"0.5","advanceMode":"Taxa separada","advance":"1.5","period":"Ao mês","days":"2","dayKind":"Dias úteis","notes":"Contrato Fictício","expenseId":"des-t1a","accountGroup":"CNT Conta - Stone","operadoraIds":["op-t1"],"ativa":true}],"Taxa copiada para: Elo Debito."], 'C3 taxas gravadas na bandeira e a cópia na ELO DEBITO');
  // A cópia que cruza com uma taxa da outra bandeira é recusada.
  await editar(s, 'Elo Debito');
  // Excluir pede dois toques (o segundo confirma).
  await editor(s).locator('button[aria-label="Excluir taxa"]').first().click();
  await editor(s).locator('button[aria-label="Excluir taxa: toque de novo para confirmar"]').first().click();
  await editor(s).locator('button[aria-label="Adicionar taxa"]').last().click();
  {
    const q = taxaQ(s, 0), a = assocQ(s, 0);
    await escolher(s, a, 'Grupo de Despesa', 'Tarifas');
    await dataNa(q, 'Início da vigência *', '01/03/26');
    await escolher(s, q, 'Modalidade', 'Crédito parcelado lojista');
    await numNa(q, 'Parcelas de', '1');
    await numNa(q, 'Parcelas até', '12');
    await escolher(s, a, 'VND - Tipos de Operadoras Cartões', 'Stone', true);
    await q.locator('.account-status-switch').nth(1).click();
    await escolher(s, a, 'VND - Tipos de Bandeiras Cartões', 'Visa Credito', true);
    await salvar(s);
    igual(await mensagem(s), "A bandeira Visa Credito já tem uma taxa com vigência e parcelas sobrepostas nesta modalidade para a mesma operadora.", 'C3 cópia que cruza com taxa da outra bandeira');
  }
  igual((await doc(s)).bandeiras.find((b) => b.id === 'bd-t2').taxas.length, 1, 'C3 recusado: nada gravado');
  // Bandeira nova com o Tipo de Venda obrigatório e 3 caracteres.
  await abrir(s, 'bandeiras');
  await tocar(cabecalho(s, 'Adicionar tipo'));
  await editor(s).waitFor();
  await campo(s, 'Nome da Bandeira').fill('nova bandeira');
  await salvar(s);
  igual(await editor(s).locator('.compras-escolha-aviso:not([hidden])').first().textContent(), "Escolha uma opção da lista.", 'C3 Tipo de Venda obrigatório');
  await escolher(s, editor(s), 'Tipo de Venda', 'D - Debito (VND/TRAN)');
  await chip(s, 'Tipo', '3 caracteres');
  await editor(s).locator('input.identificador-letras').fill('NBX');
  await salvar(s);
  igual(semId((await doc(s)).bandeiras.at(-1)), {"id":"novo-1","identityMode":"text","sigla":"NBX","color":"#eab308","taxas":[],"name":"Nova Bandeira","active":true,"icon":0,"document":"","saleTypeId":"tv-t2","children":[]}, 'C3 bandeira nova gravada');

  /* ----- C4. VND - Tipos de Operadoras Cartões, nas três etapas ----- */
  await abrir(s, 'operadoras');
  igual([await titulo(s), await resumo(s), await textoDasLinhas(s)], ["VND - Tipos de Operadoras Cartões","3 de 3 operadoras",["img | Getnet | Ativo","img | Stone | Ativo","svg | Operadora Velha | Inativo"]], 'C4 operadoras: título, resumo e linhas');
  guardar('operadoras-lista.html', await vista(s).evaluate((n) => n.outerHTML));
  await tocar(cabecalho(s, 'Adicionar tipo'));
  await editor(s).waitFor();
  const botoesAcoes = (s) => editor(s).locator('.actions button').evaluateAll((bs) => bs.map((b) => b.textContent.trim()));
  const etapaAtual = (s) => editor(s).locator('.operadora-etapa').evaluateAll((es) => es.findIndex((e) => !e.hidden));
  igual([await titulo(s), await editor(s).locator('.operadora-etapa').count(), await etapaAtual(s), await botoesAcoes(s)], ["Cadastro de operadora",3,0,["Cancelar","Avançar"]], 'C4 nova operadora: 3 etapas, na primeira, sem Salvar');
  guardar('operadora-nova-etapa1.html', await vista(s).evaluate((n) => n.outerHTML));
  const acao = (s, texto) => editor(s).locator('.actions button', { hasText: texto }).click();
  await acao(s, 'Avançar');
  igual(await etapaAtual(s), 0, 'C4 sem nome não avança');
  await campo(s, 'Nome da Operadora').fill('rede teste');
  await acao(s, 'Avançar');
  igual([await etapaAtual(s), await botoesAcoes(s)], [1,["Voltar","Cancelar","Avançar"]], 'C4 etapa 2 (máquinas)');
  await editor(s).locator('button[aria-label="Adicionar máquina"]').last().click();
  await acao(s, 'Avançar');
  igual([await etapaAtual(s), await mensagem(s)], [1,"Informe o apelido de cada máquina (ou remova a linha em branco)."], 'C4 máquina sem apelido');
  const maq = (s, i) => editor(s).locator('.operator-machines .operadora-item').nth(i);
  const campoNa = (q, rotulo) => q.locator('.transferencia-linha').filter({ has: s.locator('.transferencia-linha-rotulo', { hasText: rotulo }) }).locator('input, textarea').first();
  await campoNa(maq(s, 0), 'Apelido da máquina').fill('Caixa 1');
  await campoNa(maq(s, 0), 'Número de série').fill('X1');
  await editor(s).locator('button[aria-label="Adicionar máquina"]').last().click();
  await campoNa(maq(s, 1), 'Apelido da máquina').fill('caixa 1');
  await acao(s, 'Avançar');
  igual(await mensagem(s), "Há duas máquinas com o apelido \"Caixa 1\". Use apelidos diferentes.", 'C4 apelido repetido');
  await campoNa(maq(s, 1), 'Apelido da máquina').fill('Caixa 2');
  await campoNa(maq(s, 1), 'Número de série').fill('x1');
  await acao(s, 'Avançar');
  igual(await mensagem(s), "O número de série \"X1\" aparece em duas máquinas.", 'C4 série repetida');
  await campoNa(maq(s, 1), 'Número de série').fill('X2');
  await campoNa(maq(s, 1), 'Modelo').fill('Modelo B');
  await maq(s, 1).locator('.account-status-switch').click();
  await acao(s, 'Avançar');
  igual([await etapaAtual(s), await botoesAcoes(s)], [2,["Voltar","Cancelar","Salvar"]], 'C4 etapa 3 (custos), com Salvar');
  guardar('operadora-nova-etapa3.html', await vista(s).evaluate((n) => n.outerHTML));
  await editor(s).locator('button[aria-label="Adicionar aluguel da máquina"]').click();
  const custo = (s, i) => editor(s).locator('.operator-costs .operadora-item').nth(i);
  igual(limpo(await custo(s, 0).locator('.operator-cost-resumo').textContent()), "Aluguel da máquina · valor a informar por mês · por máquina (todas)", 'C4 resumo do custo novo');
  await acao(s, 'Salvar');
  igual(await mensagem(s), "Aluguel da máquina: selecione o Grupo de Despesa para classificar o custo.", 'C4 custo sem grupo de despesa');
  await escolher(s, custo(s, 0), 'Grupo de Despesa', 'Tarifas');
  await acao(s, 'Salvar');
  igual(await mensagem(s), "Aluguel da máquina: informe o valor (zero significa isento).", 'C4 custo sem valor');
  // Defeito corrigido na migração (P-92, 12/12/2026): a antiga remontava o quadro a cada tecla e o campo de dinheiro perdia o foco.
  // Agora se digita 7990 de uma vez, tecla por tecla, e o campo fica R$ 79,90 com o foco nele (a regra do valor é a mesma).
  await campoNa(custo(s, 0), 'Valor (R$)').click();
  await campoNa(custo(s, 0), 'Valor (R$)').pressSequentially('7990');
  igual(await campoNa(custo(s, 0), 'Valor (R$)').evaluate((i) => [i.value, document.activeElement === i]), ["R$ 79,90",true], 'C4 valor do custo digitado tecla por tecla: o foco fica e 7990 vira R$ 79,90');
  igual(limpo(await custo(s, 0).locator('.operator-cost-resumo').textContent()), "Aluguel da máquina · R$ 79,90 por mês · por máquina (todas)", 'C4 o resumo acompanha a digitação do valor');
  await acao(s, 'Salvar');
  igual(await mensagem(s), "Aluguel da máquina: informe o início da vigência.", 'C4 custo sem início');
  await dataNa(custo(s, 0), 'Início da vigência *', '01/01/26');
  await custo(s, 0).locator('.compras-chip', { hasText: 'Caixa 2' }).click();
  await custo(s, 0).locator('select[aria-label="Vale em qual faixa de faturamento"]').selectOption('maquina');
  await s.waitForTimeout(40);
  await acao(s, 'Salvar');
  igual(await mensagem(s), "Aluguel da máquina: informe o faturamento \"a partir de\" e/ou \"até\" da faixa, ou escolha \"Sem faixa\".", 'C4 faixa sem valores');
  await campoNa(custo(s, 0), 'Faturamento a partir de (R$)').fill('R$ 1.000,00');
  await campoNa(custo(s, 0), 'Faturamento até (R$)').fill('R$ 500,00');
  await acao(s, 'Salvar');
  igual(await mensagem(s), "Aluguel da máquina: o faturamento \"até\" deve ser maior ou igual ao \"a partir de\".", 'C4 faixa invertida');
  await campoNa(custo(s, 0), 'Faturamento até (R$)').fill('R$ 5.000,00');
  igual(limpo(await custo(s, 0).locator('.operator-cost-resumo').textContent()), "Aluguel da máquina · R$ 79,90 por mês · por máquina (1 escolhida) · faturamento da máquina de R$ 1.000,00 a R$ 5.000,00 no mês · desde 01/01/2026", 'C4 resumo do custo preenchido');
  await editor(s).locator('button[aria-label="Adicionar outro custo"]').click();
  await acao(s, 'Salvar');
  igual(await mensagem(s), "Diga qual é o custo em \"Outro custo\".", 'C4 outro custo sem descrição');
  await campoNa(custo(s, 1), 'Qual é o custo?').fill('Chip');
  await escolher(s, custo(s, 1), 'Grupo de Despesa', 'Tarifas');
  await custo(s, 1).locator(':is(.compras-barra-opcao, .compras-chip)', { hasText: '% do faturamento' }).click();
  await campoNa(custo(s, 1), 'Percentual do faturamento (%)').fill('120');
  await dataNa(custo(s, 1), 'Início da vigência *', '01/01/26');
  await acao(s, 'Salvar');
  igual(await mensagem(s), "Chip: o percentual não pode passar de 100%.", 'C4 percentual acima de 100');
  await campoNa(custo(s, 1), 'Percentual do faturamento (%)').fill('0,5');
  await custo(s, 1).locator(':is(.compras-barra-opcao, .compras-chip)', { hasText: 'Operadora toda' }).click();
  await campoNa(editor(s), 'Aluguel, mensalidade e condições').fill('Sem fidelidade');
  await acao(s, 'Salvar');
  await s.waitForTimeout(100);
  igual(semId((await doc(s)).operadoras.at(-1)), {"id":"novo-1","identityMode":"icon","sigla":"","color":"#eab308","fees":{"overhead":"Sem Fidelidade"},"maquinas":[{"id":"novo-2","apelido":"Caixa 1","modelo":"","serie":"X1","ativa":true},{"id":"novo-3","apelido":"Caixa 2","modelo":"Modelo B","serie":"X2","ativa":false}],"custosMaquina":[{"id":"novo-4","expenseId":"des-t1a","tipo":"Aluguel da máquina","descricao":"","cobrado":"maquina","aplicaA":["novo-2"],"calculo":"reais","valor":79.9,"periodicidade":"mes","faixa":"maquina","faixaDe":1000,"faixaAte":5000,"faixaMedida":"mes","inicio":"2026-01-01","fim":"","obs":""},{"id":"novo-5","expenseId":"des-t1a","tipo":"Outro custo","descricao":"Chip","cobrado":"operadora","aplicaA":"todas","calculo":"percentual","valor":0.5,"periodicidade":"mes","faixa":"sem","faixaDe":null,"faixaAte":null,"faixaMedida":"mes","inicio":"2026-01-01","fim":"","obs":""}],"name":"Rede Teste","active":true,"icon":0,"document":"","children":[]}, 'C4 operadora nova gravada com máquinas e custos');
  // Editar a Stone: Salvar desde a primeira etapa; o texto dos custos fixos muda e o resto de fees fica.
  await editar(s, 'Stone');
  igual([await etapaAtual(s), await botoesAcoes(s)], [0,["Cancelar","Avançar","Salvar"]], 'C4 editar: Salvar já na primeira etapa');
  await acao(s, 'Avançar');
  await acao(s, 'Avançar');
  igual(await custo(s, 0).locator('.operator-cost-resumo').textContent().then(limpo), "Aluguel da máquina · R$ 89,90 por mês · por máquina (todas) · desde 01/01/2026", 'C4 o custo gravado aparece com o resumo');
  await campoNa(editor(s), 'Aluguel, mensalidade e condições').fill('Aluguel renegociado');
  await acao(s, 'Salvar');
  await s.waitForTimeout(100);
  igual((await doc(s)).operadoras.find((o) => o.id === 'op-t1'), {"id":"op-t1","name":"Stone","active":true,"icon":0,"children":[],"fees":{"overhead":"Aluguel Renegociado","brands":{"bd-t1":[{"start":"2026-01-01","end":"","mode":"Crédito à vista","from":"","to":"","mdr":"2.5","fixed":"0","advanceMode":"Sem antecipação","advance":"","period":"","days":"30","dayKind":"Dias corridos","notes":"","expenseId":"des-t1","accountGroup":"CNT Conta - Stone","operadoraIds":["op-t1"],"ativa":true}]},"brandStatus":{"bd-t1":"ativa"}},"maquinas":[{"id":"mq-t1","apelido":"Balcão 1","modelo":"Modelo A","serie":"S-001","ativa":true}],"custosMaquina":[{"id":"cm-t1","expenseId":"des-t1","tipo":"Aluguel da máquina","descricao":"","cobrado":"maquina","aplicaA":"todas","calculo":"reais","valor":89.9,"periodicidade":"mes","faixa":"sem","faixaDe":null,"faixaAte":null,"faixaMedida":"mes","inicio":"2026-01-01","fim":"","obs":""}],"identityMode":"icon","sigla":"Sto","color":"#eab308","document":""}, 'C4 Stone regravada');

  /* ----- C5. VND - Computadores ----- */
  await abrir(s, 'computadores');
  igual([await titulo(s), await resumo(s), await textoDasLinhas(s)], ["VND - Computadores","1 grupos · 2 itens na lista completa",["svg | VND Computadores2 itens | Ativo"]], 'C5 computadores');
  await linhaPeloNome(s, 'Computadores').locator('.financial-add-child').click();
  await editor(s).waitFor();
  igual([await titulo(s), await editor(s).locator(ROTULO).allTextContents()], ["Cadastro do computador",["Nome do computador *","Situação do computador","Nome do computador","Tipo","Ícone","Personalizar ícone"]], 'C5 novo computador: campos');
  await campo(s, 'Nome do computador').pressSequentially('tnp-pc-cxpdv-9');
  igual(await campo(s, 'Nome do computador').inputValue(), 'TNP-PC-CXPDV-9', 'C5 o nome do computador vai em maiúsculas ao digitar');
  await editor(s).locator('.identificador-faixa-icones button.account-icon-dot[title="Notebook"]').first().evaluate((b) => b.click()); // a faixa do Ícone (a peça do Modelo)
  await salvar(s);
  igual(semId((await doc(s)).computadores[0].children.at(-1)), {"id":"novo-1","identityMode":"icon","sigla":"","color":"#eab308","name":"TNP-PC-CXPDV-9","active":true,"icon":"pc-notebook","document":""}, 'C5 computador gravado com o ícone');

  /* ----- C6. DES - Grupos de Despesas: Referência de Custo aplicada aos subgrupos, excluir grupo ----- */
  await abrir(s, 'despesas');
  igual([await titulo(s), await caminho(s), await resumo(s), await textoDasLinhas(s)], ["DES - Grupos de Despesas","Saídas · Despesas / Cadastros Geral / DES - Grupos de Despesas","3 grupos · 6 itens na lista completa",["DES | DES Aluguel2 itens | Ativo","DES | DES Desp. Bancárias2 itens | Ativo","DES | DES Energia0 itens | Ativo"]], 'C6 despesas');
  await exibir(s, 'complete');
  igual(await textoDasLinhas(s), ["DES | DES Aluguel - Loja | Ativo","DES | DES Aluguel - Depósito | Inativo","DES | DES Desp. Bancárias | Ativo","DES | DES DESP. Bancárias - Tarifas | Ativo","DES | DES DESP. Bancárias - Taxas de Cartão | Ativo","DES | DES Energia | Ativo"], 'C6 lista completa (lançamento direto no grupo)');
  await exibir(s, 'grouped');
  await editar(s, 'Aluguel');
  igual(await editor(s).locator(ROTULO).allTextContents(), ["Nome do grupo *","Referência documental","Referência de Custo","Aplicar aos subgrupos","Situação do grupo","Aluguel"], 'C6 editar grupo: campos');
  await escolher(s, editor(s), 'Referência de Custo', 'R$ FIXO / DES - VARIÁVEL'); // a Referência de Custo abre a tela de seleção (Rodrigo, 24/12/2026)
  igual(limpo(await linhaDe(s, 'Aplicar aos subgrupos').textContent()), "Aplicar aos subgrupos2 subgrupos podem receber esta Referência.", 'C6 nota dos subgrupos');
  await editor(s).locator('button[aria-label="Aplicar esta Referência de Custo a subgrupos deste grupo"]').click();
  const sel = s.locator('dialog[open]');
  await sel.waitFor();
  await sel.locator('label', { hasText: 'Loja' }).locator('input').check();
  await sel.locator('button[type=submit][title="Confirmar"]').click();
  await s.waitForTimeout(80);
  await salvar(s);
  igual((await doc(s)).despesas.find((g) => g.id === 'des-t2'), {"id":"des-t2","name":"Aluguel","active":true,"icon":0,"valueKind":"fixo/variavel","document":"DOC/NF","children":[{"id":"des-t2a","name":"Loja","active":true,"icon":0,"valueKind":"fixo/variavel"},{"id":"des-t2b","name":"Depósito","active":false,"icon":0}],"identityMode":"icon","sigla":"ALU","color":"#ef4444"}, 'C6 grupo e o subgrupo escolhido com a Referência');
  await linhaPeloNome(s, 'Energia').locator('.account-action-toggle').click();
  await linhaPeloNome(s, 'Energia').locator('button[aria-label^="Excluir"]').click();
  const jt = s.locator('dialog.transfer-dialog[open]');
  igual(await jt.locator('select option').allTextContents(), ["Selecione o destino","DESP. BANCÁRIAS","Aluguel"], 'C6 excluir grupo: destinos');
  await jt.locator('select').selectOption({ label: 'Aluguel' });
  await jt.locator('button[type=submit]').click();
  await jt.locator('button[type=submit]').click();
  await s.waitForTimeout(100);
  igual([(await doc(s)).despesas.map((g) => g.id), (await doc(s))._transferHistory.length], [["des-t1","des-t2"],3], 'C6 grupo excluído e arquivado');
  await tocar(cabecalho(s, 'Histórico de transferências'));
  igual(await s.locator('dialog.transfer-dialog[open] summary').allTextContents(), ["ENERGIA → Aluguel · 12/12/2026, 15:00:00","GRUPO VELHO → ENERGIA · 01/11/2026, 07:00:00"], 'C6 histórico de transferências da origem');
  await s.locator('dialog.transfer-dialog[open] button', { hasText: 'Fechar' }).click();

  /* ----- C7. MER - Grupos de Mercadorias: finalidade ----- */
  await abrir(s, 'mercadorias');
  igual([await titulo(s), await resumo(s), await textoDasLinhas(s)], ["MER - Grupos de Mercadorias","2 grupos · 2 itens na lista completa",["MER | MER Fab. Própria Prod Final1 item | Ativo","MER | MER Revenda1 item | Ativo"]], 'C7 mercadorias');
  await tocar(cabecalho(s, 'Expandir todos os grupos'));
  await editar(s, 'Pães');
  igual(await editor(s).locator(ROTULO).allTextContents(), ["Nome do subgrupo *","Referência documental","Referência de Custo","Finalidade da mercadoria","Situação do subgrupo","Pães"], 'C7 subgrupo: campos');
  await chip(s, 'Finalidade da mercadoria', 'TRANSFORMAÇÃO');
  await salvar(s);
  igual((await doc(s)).mercadorias[0].children[0], {"id":"mer-t1a","name":"Pães","active":true,"icon":0,"purpose":"TRANSFORMAÇÃO","identityMode":"icon","sigla":"Pãe","color":"#22c55e","document":"","valueKind":""}, 'C7 finalidade gravada');

  /* ----- C8. RET - Grupos de Retiradas: usa no patrimônio ----- */
  await abrir(s, 'retiradas');
  igual([await titulo(s), await resumo(s), await textoDasLinhas(s)], ["RET - Grupos de Retiradas","2 grupos · 3 itens na lista completa",["RET | RET Investimento2 itens | Ativo","RET | RET Sócios1 item | Ativo"]], 'C8 retiradas');
  await tocar(cabecalho(s, 'Expandir todos os grupos'));
  await editar(s, 'Elétrico');
  igual([await editor(s).locator(ROTULO).allTextContents(), await chaveSituacao(s, 'Usa no patrimônio?').getAttribute('aria-checked')], [["Nome do subgrupo *","Referência documental","Referência de Custo","Usa no patrimônio?","Situação do subgrupo","Elétrico"],"true"], 'C8 subgrupo do INVESTIMENTO: Usa no patrimônio');
  await chaveSituacao(s, 'Usa no patrimônio?').click();
  await salvar(s);
  igual((await doc(s)).retiradas[0].children[0], {"id":"ret-g0s0","name":"Elétrico","active":true,"icon":0,"identityMode":"icon","sigla":"ELÉ","color":"#2563eb","document":"","valueKind":"","usaPatrimonio":false}, 'C8 usaPatrimonio gravado');
  await editar(s, 'Pró-labore');
  igual(await linhaDe(s, 'Usa no patrimônio?').count(), 0, 'C8 fora do INVESTIMENTO não há a linha');
  await editor(s).locator('.actions button', { hasText: 'Cancelar' }).click();

  /* C9 (CNT - Grupos de Contas) saiu daqui: é a tela React /novo/grupos-contas (22/12/2026), conferida em tests/grupos-contas-navegador.mjs. */

  /* ================= D. Prova de dado ================= */
  const final = normalizar(await lerChave(s));
  conferirArquivo(ARQ.gravado, final, 'D o JSON gravado pelas telas');
  const chavesTela = JSON.stringify(await s.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /^cicluz-(vendas|tipos-venda|bandeiras|operadoras|computadores|despesas|mercadorias|retiradas|contas)-(sort|display)$/.test(k)).sort().map((k) => [k, localStorage.getItem(k)]))));
  conferirArquivo(ARQ.chaves, chavesTela, 'D a ordem e a exibição de cada origem');
  await ctx.close();
  {
    // Ler, mostrar e regravar sem mudar nada na tela: o que muda (ou não) em cada passo tem de ser o que a antiga fez. A antiga completa
    // campos ao regravar (ex.: a sigla de um item de ícone criado sem ela), então a prova compara passo a passo com o arquivo da antiga.
    const gravado = fs.readFileSync(ARQ.gravado, 'utf8');
    const { ctx: c2, s: s2 } = await novaPagina({ ...comMarcas(JSON.parse(gravado)), 'cicluz-horarios-funcionamento-v2': JSON.stringify(HORARIOS), ...JSON.parse(fs.readFileSync(ARQ.chaves, 'utf8')) });
    ok((await lerChave(s2)) === gravado, 'D abrir o site com o que a antiga gravou não muda nada');
    const passos = [];
    let anterior = gravado;
    for (const [origem, nome, expandir] of [['vendas', 'Delivery Noturno'], ['vendas', '3M', true], ['vendas', '1M', true], ['tipos-venda', 'X - Teste (ABC)'], ['bandeiras', 'Visa Credito'], ['bandeiras', 'Elo Debito'], ['bandeiras', 'Nova Bandeira'], ['operadoras', 'Rede Teste'], ['operadoras', 'Stone'], ['computadores', 'TNP-PC-CXPDV-9', true], ['despesas', 'Aluguel'], ['mercadorias', 'Pães', true], ['retiradas', 'Elétrico', true]]) {
      await abrir(s2, origem);
      if (expandir) await tocar(cabecalho(s2, 'Expandir todos os grupos'));
      await editar(s2, nome);
      await editor(s2).locator('.actions button[type=submit], .actions button', { hasText: 'Salvar' }).last().click();
      await s2.waitForTimeout(120);
      const agora = await lerChave(s2);
      passos.push([origem, nome, agora === anterior ? 'igual' : agora]);
      anterior = agora;
    }
    conferirArquivo(ARQ.regravado, normalizar(JSON.stringify(passos)), 'D regravar sem mudar nada, item a item, faz o que a antiga fez');
    ok(passos.filter((p) => p[2] === 'igual').length >= 1, 'D regravar: ' + passos.map((p) => p[1] + (p[2] === 'igual' ? ' =' : ' muda')).join(', '));
    await c2.close();
  }

  /* ================= E. 320 / 390 / 1024, claro e escuro ================= */
  {
    const gravado = fs.readFileSync(ARQ.gravado, 'utf8');
    for (const tema of ['luz', 'sombra']) for (const largura of [320, 390, 1024]) {
      const { ctx: c3, s: s3 } = await novaPagina({ ...comMarcas(JSON.parse(gravado)), 'cicluz-horarios-funcionamento-v2': JSON.stringify(HORARIOS) }, { largura, altura: 800, tema });
      const tag = largura + '-' + tema;
      for (const origem of ['vendas', 'tipos-venda', 'bandeiras', 'operadoras', 'computadores', 'despesas', 'mercadorias', 'retiradas']) {
        await abrir(s3, origem);
        ok(await semLargura(s3), 'E ' + tag + ' ' + origem + ': lista sem rolagem lateral');
        // Início da lista como no VND - Clientes (13/12/2026): o cartão de cima colado na faixa (0) e o quadro da lista a 36 dele.
        const espaco = await s3.evaluate(() => {
          const r = (e) => e.getBoundingClientRect();
          const faixa = r(document.querySelector('#sector-view > .panel > .head')).bottom;
          const cab = document.querySelector('#sector-content .secao-faixa > .compras-secao-cab');
          const quadro = document.querySelector('#sector-content .secao-faixa > .compras-lista');
          return cab && quadro ? [Math.round(r(cab).top - faixa), Math.round(r(quadro).top - r(cab).bottom)] : null;
        });
        ok(espaco && espaco[0] === 0 && espaco[1] === 36, 'E ' + tag + ' ' + origem + ': cartão colado na faixa e quadro da lista a 36 dele (' + JSON.stringify(espaco) + ')');
        if (pasta && largura !== 1024) await s3.screenshot({ path: path.join(pasta, tag + '-' + origem + '-lista.png') });
      }
      for (const [origem, nome, expandir, passos] of [['bandeiras', 'Visa Credito'], ['operadoras', 'Rede Teste', false, 2], ['vendas', '3M', true], ['despesas', 'Aluguel']]) {
        await abrir(s3, origem);
        if (expandir) await tocar(cabecalho(s3, 'Expandir todos os grupos'));
        await editar(s3, nome);
        for (let i = 0; i < (passos || 0); i++) await editor(s3).locator('.actions button', { hasText: 'Avançar' }).click();
        ok(await semLargura(s3), 'E ' + tag + ' ' + origem + ' › ' + nome + ': cadastro sem rolagem lateral');
        if (pasta) await s3.screenshot({ path: path.join(pasta, tag + '-' + origem + '-cadastro.png'), fullPage: true });
      }
      ok((await lerChave(s3)) === gravado, 'E ' + tag + ': olhar não grava nada');
      await c3.close();
    }
  }
} catch (e) {
  falhas++;
  console.log('FALHOU (exceção) ' + (e && e.stack || e));
}
await navegador.close();
servidor.close();
const errosJs = erros.filter((m) => !/Failed to fetch|NetworkError|503/.test(m));
ok(errosJs.length === 0, 'nenhum erro de JavaScript: ' + JSON.stringify(errosJs));
console.log(`\n${verificacoes - falhas}/${verificacoes} verificações ok`);
process.exit(falhas ? 1 : 0);
