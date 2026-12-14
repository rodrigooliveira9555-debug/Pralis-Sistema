// Captura (uma vez, ANTES da migração para React, 12/12/2026) das regras do motor dos cadastros: roda o CÓDIGO ANTIGO (trechos tirados de
// dist/groups.js e dist/financeiro/operadoras-etapas.js) num vm com casos gerados e grava entradas e saídas em tests/dados/grupos-regras-pela-antiga.json,
// que servidor/telas-site/src/telas/grupos/regras.test.ts usa para provar que as regras novas são as mesmas. Só roda enquanto os arquivos antigos
// existem (commits até a migração). Uso: node tests/grupos-regras-captura-antiga.cjs <raiz do repositório>
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const raiz = process.argv[2];
// As telas antigas saíram do site na P-92 (12/12/2026): sem o arquivo, lê a última versão dele no git (commit 30cc4839).
const antigo = (arq) => (fs.existsSync(path.join(raiz, arq)) ? fs.readFileSync(path.join(raiz, arq), 'utf8') : require('child_process').execSync('git show 30cc4839:' + arq, { cwd: raiz, encoding: 'utf8', maxBuffer: 1 << 26 }));
const G = antigo('dist/groups.js').replace(/\r\n/g, '\n').split('\n');
const E = antigo('dist/financeiro/operadoras-etapas.js').replace(/\r\n/g, '\n');
const linha = (n) => G[n - 1];
const corte = (texto, inicio, fim) => { const i = texto.indexOf(inicio); if (i < 0) throw new Error('sem ' + inicio); const j = texto.indexOf(fim, i); if (j < 0) throw new Error('sem fim ' + fim); return texto.slice(i, j + fim.length); };
const formatSystemName = new Function(fs.readFileSync(path.join(raiz, 'dist/financial-components.js'), 'utf8').split('\n')[0] + ';return formatSystemName;')();
const moneyNumber = (v) => (v ? Number(String(v).replace(/R\$|\s|\./g, '').replace(',', '.')) : 0);

// Gerador determinístico.
let semente = 12345;
const rnd = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
const um = (l) => l[Math.floor(rnd() * l.length)];

/* ---------------- A. Carga ---------------- */
const carga = G.slice(0, 1659).join('\n'); // até a importação das operadoras (linha 1659)
function rodarCarga(inicial, tiGroups, { falhaNaChave = false } = {}) {
  const dados = { ...inicial };
  const escritas = [];
  const localStorage = {
    getItem: (k) => (k in dados ? dados[k] : null),
    setItem: (k, v) => { if (falhaNaChave && k === 'cicluz-financial-hierarchy-v1') throw new Error('cheio'); escritas.push([k, require('crypto').createHash('sha1').update(String(v)).digest('hex').slice(0, 16)]); dados[k] = String(v); },
  };
  let n = 0;
  const ctx = { localStorage, tiGroups, structuredClone, crypto: { randomUUID: () => 'id-' + ++n }, Intl, console };
  vm.createContext(ctx);
  let erro = null;
  try { vm.runInContext(carga, ctx); } catch (e) { erro = String(e && e.message); }
  const h = (v) => require('crypto').createHash('sha1').update(String(v)).digest('hex').slice(0, 16);
  return { escritas, final: Object.fromEntries(Object.entries(dados).map(([k, v]) => [k, v.length > 200 ? 'sha1:' + h(v) : v])), erro };
}
const KEY = 'cicluz-financial-hierarchy-v1';
const MARCAS = ['cicluz-financial-import-complete-v3-ret', 'cicluz-financial-legacy-import-v1', 'cicluz-taxas-na-bandeira-v1', 'cicluz-investimento-anexo-a-v1', 'cicluz-bandeiras-import-v1', 'cicluz-operadoras-import-v1'];
const todas = Object.fromEntries(MARCAS.map((m) => [m, '1']));
const taxa = (x) => ({ start: '2026-01-01', end: '', mode: 'Crédito à vista', from: '', to: '', mdr: '2.5', fixed: '0', advanceMode: 'Sem antecipação', advance: '', period: '', days: '30', dayKind: 'Dias corridos', notes: '', expenseId: 'des-t1', accountGroup: '', operadoraIds: ['op-t1'], ativa: true, ...x });
const LEGADO = {
  vendas: [{ id: 'g0', name: 'CAIXA PDV', active: true, icon: 0, children: [{ id: 'leg-v1', name: '1M', active: true, icon: 0, startTime: '06:00', endTime: '14:00' }] }],
  despesas: [{ id: 'leg-d1', name: 'MINHA DESPESA', active: true, icon: 0, children: [] }],
  mercadorias: [{ id: 'leg-m1', name: 'FAB. PRÓPRIA', active: true, icon: 0, children: [] }, { id: 'leg-m2', name: 'Fab. Própria Base', active: true, icon: 0, children: [] }, { id: 'leg-m3', name: 'FAB. PRÓPRIA PROD FINAL', active: true, icon: 0, papelProducao: 'base', children: [] }],
  retiradas: [{ id: 'ret-g0', name: 'INVESTIMENTO', active: true, icon: 0, children: [{ id: 'ret-g0s0', name: 'ELETRICO', active: true, icon: 0 }, { id: 'ret-g0s3', name: 'Máq./Equip.', active: true, icon: 0 }, { id: 'ret-g0s4', name: 'MOBILIÁRIO MEU', active: true, icon: 0 }, { id: 'xx', name: 'Material Hidráulico', active: true, icon: 0 }] }],
  bandeiras: [{ id: 'brand-4', name: 'VISA CREDITO', active: true, icon: 0, children: [], taxas: [taxa({ mdr: '9' })] }, { id: 'leg-b1', name: 'Minha Bandeira', active: true, icon: 0, children: [] }, { id: 'b-x', name: 'elo   crédito', active: true, icon: 0, children: [] }],
  operadoras: [
    { id: 'operator-0', name: 'Stone', active: true, icon: 0, children: [], fees: { overhead: 'x', brands: { 'brand-4': [taxa({ operadoraIds: undefined })], 'nao-existe': [taxa({})], 'leg-b1': [] }, brandStatus: { 'brand-4': 'ativa' } } },
    { id: 'op-2', name: 'Outra', active: true, icon: 0, children: [], fees: { brands: { 'leg-b1': [taxa({ mode: 'Pix' }), taxa({ mode: 'Débito' })] } } },
  ],
  computadores: [{ id: 'pc-plano-1', name: 'PC Antigo', active: true, icon: 0 }, { id: 'pc-plano-2', name: 'tnp-pc-cxpdv-2', active: false, icon: 'pc-torre', children: 'x' }],
};
const TI = { vendas: ['VND CAIXA PDV - 5M', 'VND NOVO GRUPO', 'vnd caixa pdv - 1m', ''], despesas: ['DES MINHA DESPESA - SUB A', 42, 'DES  '], mercadorias: 'não é lista', retiradas: ['RET SÓCIOS - RETIRADA', 'RET SÓCIOS - A - B'] };
const COMP = { vendas: [{ id: 'v', name: 'X', active: true, icon: 0, children: [] }], 'tipos-venda': [], bandeiras: [], operadoras: [], computadores: [{ id: 'c', name: 'C', children: [] }], despesas: [], mercadorias: [], retiradas: [], _computadoresPadrao: true, _papelProducao: true };
const cargas = [
  ['vazio', {}, {}],
  ['legado', { [KEY]: JSON.stringify(LEGADO) }, TI],
  ['completo com marcas', { [KEY]: JSON.stringify(COMP), ...todas }, TI],
  ['completo sem marcas', { [KEY]: JSON.stringify(COMP) }, TI],
  ['só a primeira marca', { [KEY]: JSON.stringify(LEGADO), 'cicluz-financial-import-complete-v3-ret': '1' }, TI],
  ['sem computadores e sem planos', { [KEY]: JSON.stringify({ vendas: [], despesas: [], mercadorias: [], retiradas: [] }), 'cicluz-financial-import-complete-v3-ret': '1', 'cicluz-financial-legacy-import-v1': '1' }, {}],
  ['computadores sem grupo padrão', { [KEY]: JSON.stringify({ ...COMP, computadores: [{ id: 'outro', name: 'Outro', children: [{ id: 'z', name: 'TNP-PC-CXPDV-1' }] }], _computadoresPadrao: false }), ...todas }, {}],
  ['computadores lista vazia', { [KEY]: JSON.stringify({ ...COMP, computadores: [], _computadoresPadrao: false }), ...todas }, {}],
  ['JSON quebrado', { [KEY]: '{quebrado' }, {}],
  ['documento é lista', { [KEY]: '[]' }, {}],
  ['documento é número', { [KEY]: '7' }, {}],
  ['gravação falha', { [KEY]: JSON.stringify(LEGADO) }, TI, { falhaNaChave: true }],
  ['taxas: bandeira sem lista de taxas', { [KEY]: JSON.stringify({ ...COMP, bandeiras: [{ id: 'b1', name: 'B1', taxas: 'x' }], operadoras: [{ id: 'o1', name: 'O1', fees: { brands: { b1: [{ start: '2026-01-01', mode: 'Pix' }] }, brandStatus: { b1: 'inativa' } } }] }), ...todas, 'cicluz-taxas-na-bandeira-v1': '' }, {}],
  ['nome que não é texto', { [KEY]: JSON.stringify({ vendas: [{ id: 'x', name: 5, children: [] }] }) }, {}],
];
const resultadoCargas = cargas.map(([nome, inicial, ti, op]) => ({ nome, inicial, tiGroups: ti, falhaNaChave: Boolean(op && op.falhaNaChave), ...rodarCarga(inicial, ti, op) }));

/* ---------------- B. CicluzGruposVendas ---------------- */
const pontes = corte(linha(1676) + '\n' + G.slice(1676, 1680).join('\n'), 'window.CicluzGruposVendas={', '}};');
function rodarPonte(doc, acoes) {
  const escritas = [];
  const ctx = { window: {}, financialGroups: JSON.parse(JSON.stringify(doc)), localStorage: { setItem: (k, v) => escritas.push([k, v]) }, groupStorage: KEY, normalized: (s) => s.normalize('NFD').replace(/[̀-ͯ⁠]/g, '').replace(/\s+/g, ' ').trim().toUpperCase(), persistGroups: null };
  ctx.persistGroups = () => { ctx.localStorage.setItem(KEY, JSON.stringify(ctx.financialGroups)); return true; };
  vm.createContext(ctx);
  vm.runInContext(pontes, ctx);
  const saidas = acoes.map(([f, ...a]) => JSON.stringify(ctx.window.CicluzGruposVendas[f](...a)));
  return { saidas, escritas, final: JSON.stringify(ctx.financialGroups) };
}
const DOC_V = { vendas: [
  { id: 'a', name: ' caixa  pdv ', active: true, children: [{ id: 'a1', name: '1m', horarioId: 'h' }, { id: 'a2', name: '2T ', startTime: '06:00' }, { id: 'a3', name: '0M' }, { id: 'a4', name: '9T', active: false }, { id: 'a5', name: '12M' }, { id: 'a6', name: 'Balcão', endTime: '10:00' }] },
  { id: 'b', name: 'CAIXA PDV', active: false, children: [{ id: 'b1', name: '1T' }] },
] };
const pontesRes = [
  { doc: DOC_V, acoes: [['subgruposComHorarioAntigo'], ['subgruposDeCaixaPdv'], ['definirHorario', 'a1', 'z'], ['definirHorario', 'a2', 'z'], ['definirHorario', 'zz', 'z'], ['limparHorarioAntigo', ['a2', 'b1']], ['subgruposComHorarioAntigo']] },
  { doc: { vendas: [{ id: 'b', name: 'CAIXA PDV', active: false, children: [{ id: 'b1', name: '1T' }] }] }, acoes: [['subgruposDeCaixaPdv']] },
  { doc: {}, acoes: [['subgruposDeCaixaPdv'], ['subgruposComHorarioAntigo'], ['limparHorarioAntigo', []]] },
].map((c) => ({ ...c, ...rodarPonte(c.doc, c.acoes) }));

/* ---------------- C. Taxas ---------------- */
const groupConfig = new Function(linha(3) + ';return groupConfig;')();
const blocoTaxas = [linha(1798), linha(1799), linha(1800), linha(1841)].join('\n');
const faltaESobrepoe = new Function('groupConfig', blocoTaxas + ';return {faltaNaTaxa,sobrepoe};')(groupConfig);
const readBrandFeesTxt = G.slice(1842, 1847).join('\n'); // linhas 1843..1847
const validar = new Function('rows', 'sobrepoe', 'faltaNaTaxa', 'let readBrandFees;' + readBrandFeesTxt + ';return readBrandFees();');
const copiasTxt = linha(1842);
const copiar = new Function('rows', 'sobrepoe', 'financialGroups', 'formatName', 'let readBrandCopies;' + copiasTxt + ';return readBrandCopies();');
const lerTxt = corte(linha(1830), 'read:()=>(', ',ativa:qs.ativo})') ;
const lerTaxaAntiga = new Function('controls', 'qs', 'CicluzFieldRules', 'return (' + lerTxt.slice('read:()=>('.length) + ';');
const vazioOu = (l) => um(['', ...l]);
function taxaBoa() {
  const parc = rnd() < 0.4; const sep = rnd() < 0.3;
  return { start: um(['2025-01-01', '2026-01-01', '2026-02-01']), end: um(['', '', '2026-12-31', '2027-06-30']), mode: parc ? um(['Crédito parcelado lojista', 'Crédito parcelado emissor']) : um(['Débito', 'Crédito à vista', 'Pix']), from: parc ? um(['1', '2', '7']) : '', to: parc ? um(['6', '12']) : '', mdr: um(['0', '2.5', '3.19']), fixed: um(['0', '0.5']), advanceMode: sep ? 'Taxa separada' : um(['Sem antecipação', 'Incluída na taxa administrativa']), advance: sep ? um(['1.5', '0']) : '', period: sep ? um(['Ao dia', 'Ao mês']) : '', days: um(['0', '2', '30']), dayKind: um(['Dias úteis', 'Dias corridos']), notes: '', expenseId: um(['des-1', 'des-2']), accountGroup: um(['CNT Conta - Stone', 'CNT Conta - Stone', '']), operadoraIds: um([['o1'], ['o2'], ['o1', 'o2']]), ativa: rnd() < 0.6 };
}
function taxaAleatoria() {
  if (rnd() < 0.65) { const t = taxaBoa(); if (rnd() < 0.45) { const r = taxaRuim(); const k = um(Object.keys(r)); t[k] = r[k]; } return t; }
  return taxaRuim();
}
function taxaRuim() {
  const t = {
    start: um(['', '2025-01-01', '2026-01-01', '2026-02-01', '2026-06-15']), end: um(['', '', '2025-12-31', '2026-01-31', '2026-12-31']),
    mode: um(['', 'Selecione', 'Débito', 'Crédito à vista', 'Crédito parcelado lojista', 'Crédito parcelado emissor', 'Pix']),
    from: um(['', '', '1', '2', '3', '0', '7']), to: um(['', '', '1', '6', '12', '2']), mdr: um(['', '0', '2.5', '3.19', '100']), fixed: um(['', '0', '0.5', '1.2']),
    advanceMode: um(['', 'Não configurada', 'Sem antecipação', 'Taxa separada', 'Incluída na taxa administrativa']), advance: um(['', '', '1.5', '0']),
    period: um(['', 'Selecione', 'Ao dia', 'Ao mês']), days: um(['', '0', '2', '30']), dayKind: um(['', 'Selecione', 'Dias úteis', 'Dias corridos']), notes: vazioOu(['x']),
    expenseId: um(['', 'des-1', 'des-2', 'des-2']), accountGroup: um(['', 'CNT Conta - Stone']), operadoraIds: um([[], ['o1'], ['o2'], ['o1', 'o2']]), ativa: rnd() < 0.5,
  };
  return t;
}
const casosTaxa = [];
for (let n = 0; n < 160; n++) {
  const k = 1 + Math.floor(rnd() * 3);
  const taxas = Array.from({ length: k }, taxaAleatoria);
  // às vezes uma cópia quase igual (para cruzar)
  if (k > 1 && rnd() < 0.5) taxas[k - 1] = { ...taxas[0], end: um(['', '2026-12-31']), ativa: false };
  casosTaxa.push(taxas);
}
const resultadoTaxas = casosTaxa.map((taxas) => ({
  taxas,
  falta: taxas.map((t) => faltaESobrepoe.faltaNaTaxa(t)),
  sobrepoe: taxas.map((x) => taxas.map((v) => faltaESobrepoe.sobrepoe(x, v))),
  validar: validar(taxas.map((t) => ({ read: () => t })), faltaESobrepoe.sobrepoe, faltaESobrepoe.faltaNaTaxa),
}));
// Cópias para outras bandeiras.
const casosCopias = [];
for (let n = 0; n < 60; n++) {
  const bandeiras = [{ id: 'b1', name: 'B1', taxas: rnd() < 0.5 ? [taxaAleatoria()] : undefined }, { id: 'b2', name: 'B2', taxas: [taxaAleatoria(), taxaAleatoria()] }, { id: 'b3', name: 'B3' }];
  const linhas = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ alvos: um([null, null, [], ['b1'], ['b2'], ['b1', 'b3'], ['zz'], ['b3', 'b3']]), taxa: taxaAleatoria() }));
  const fg = { bandeiras: JSON.parse(JSON.stringify(bandeiras)) };
  const r = copiar(linhas.map((l) => ({ copiarPara: () => l.alvos, read: () => l.taxa })), faltaESobrepoe.sobrepoe, fg, (v) => 'N:' + v);
  casosCopias.push({ bandeiras, linhas, saida: typeof r === 'string' ? r : r.map((c) => ({ alvo: c.alvo.id, taxa: c.taxa })) });
}
// Leitura da taxa (entry.read).
const casosLer = [];
for (let n = 0; n < 40; n++) {
  const t = taxaAleatoria();
  if (rnd() < 0.5) t.fixed = um(['R$ 0,50', 'R$ 1.234,56', 'R$ ', 'R$0,05']);
  const controls = Object.fromEntries(['start', 'end', 'mode', 'from', 'to', 'mdr', 'fixed', 'advanceMode', 'advance', 'period', 'days', 'dayKind', 'notes', 'expenseId', 'accountGroup', 'operadoraIds'].map((k) => [k, { value: t[k] }]));
  casosLer.push({ valores: t, ativa: t.ativa, saida: lerTaxaAntiga(controls, { ativo: t.ativa }, { moneyNumber }) });
}

/* ---------------- D. Máquinas e custos ---------------- */
const util = corte(E, 'const tira =', "const percentual = (txt) => { const s = String(txt == null ? '' : txt).replace('%', '').trim(); if (!s) return null; const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : NaN; };");
const listas = corte(E, 'const TIPOS = [', "const rot = (lista, v) => (lista.find((x) => x[0] === v) || ['', v])[1];");
const lerMaqTxt = corte(E, '    function ler() {\n      const vistos', '      return saida;\n    }');
const lerCusTxt = corte(E, '    function ler() {\n      const saida = [];', '      return saida;\n    }');
const atualizarTxt = corte(E, '      function atualizar() {\n        montarCampos();', "        resumo.textContent = partes.join(' · ');\n      }");
const U = new Function(util + listas + ';return {tira,moeda,dataBR,numero,percentual,rot,PERIODOS,MEDIDA};')();
const campo = (v, foco) => ({ value: v, focus: () => foco.push(true) });
function rodarMaquinas(linhas) {
  const focos = linhas.map(() => ({ apelido: [], serie: [] }));
  const ent = linhas.map((l, i) => ({ id: l.id, apelido: campo(l.apelido, focos[i].apelido), modelo: { value: l.modelo }, serie: campo(l.serie, focos[i].serie), ativa: () => l.ativa }));
  const r = new Function('linhas', 'tira', lerMaqTxt.replace('function ler()', 'return (function ler()') + ')()')(ent, U.tira);
  const foco = focos.flatMap((f, i) => Object.entries(f).filter(([, l]) => l.length).map(([c]) => ({ i, campo: c })))[0] || null;
  return r && r.erro ? { erro: r.erro, foco } : r;
}
const casosMaq = [];
for (let n = 0; n < 80; n++) {
  const linhas = Array.from({ length: Math.floor(rnd() * 4) }, (_, i) => ({ id: 'm' + i, apelido: um(['', 'Caixa 1', ' caixa  1 ', 'Caixa 2', 'Balcão']), modelo: um(['', ' Modelo A ']), serie: um(['', 'S1', ' s1 ', 'S2', 'Ş1']), ativa: rnd() < 0.7 }));
  casosMaq.push({ linhas, saida: rodarMaquinas(linhas) });
}
const CAMPOS_CUSTO = ['tipo', 'grupoDes', 'descricao', 'cobrado', 'calculo', 'valorReais', 'valorPerc', 'periodo', 'faixa', 'faixaDe', 'faixaAte', 'medida', 'inicio', 'fim', 'obs'];
function rodarCustos(cartoes) {
  const focos = cartoes.map(() => Object.fromEntries(CAMPOS_CUSTO.map((c) => [c, []])));
  const ent = cartoes.map((c, i) => ({ c: { id: c.id, aplicaA: c.aplicaA }, ...Object.fromEntries(CAMPOS_CUSTO.map((k) => [k, campo(c[k], focos[i][k])])) }));
  const r = new Function('cartoes', 'tira', 'numero', 'percentual', lerCusTxt.replace('function ler()', 'return (function ler()') + ')()')(ent, U.tira, U.numero, U.percentual);
  const foco = focos.flatMap((f, i) => Object.entries(f).filter(([, l]) => l.length).map(([c]) => ({ i, campo: c })))[0] || null;
  return r && r.erro ? { erro: r.erro, foco } : r;
}
function custoAleatorio(i) {
  if (rnd() < 0.6) { const perc = rnd() < 0.3; const fx = um(['sem', 'sem', 'maquina', 'operadora']); const c = { id: 'c' + i, aplicaA: um(['todas', ['m0'], ['m0', 'm1']]), tipo: um(['Aluguel da máquina', 'Outro custo', 'Mensalidade ou assinatura']), grupoDes: 'des-1', descricao: um(['Chip', ' chip ', 'Bobina']), cobrado: um(['maquina', 'operadora']), calculo: perc ? 'percentual' : 'reais', valorReais: perc ? '' : um(['R$ 79,90', 'R$ 0,00']), valorPerc: perc ? um(['0,5', '100']) : '', periodo: um(['mes', 'ano']), faixa: fx, faixaDe: fx === 'sem' ? '' : um(['', 'R$ 1.000,00']), faixaAte: fx === 'sem' ? '' : um(['R$ 5.000,00', 'R$ 500,00', '']), medida: um(['mes', 'ano']), inicio: um(['2026-01-01', '2026-03-01']), fim: um(['', '2026-06-30']), obs: '' }; if (rnd() < 0.35) { const r = custoRuim(i); const k = um(Object.keys(r)); c[k] = r[k]; } return c; }
  return custoRuim(i);
}
function custoRuim(i) {
  return {
    id: 'c' + i, aplicaA: um(['todas', 'todas', ['m0'], ['m0', 'm1'], ['m1']]), tipo: um(['Aluguel da máquina', 'Aluguel da máquina', 'Outro custo', 'Mensalidade ou assinatura']), grupoDes: um(['', 'des-1', 'des-1']),
    descricao: um(['', 'Chip', ' chip ', 'Bobina']), cobrado: um(['maquina', 'operadora']), calculo: um(['reais', 'reais', 'percentual']),
    valorReais: um(['', 'R$ 79,90', 'R$ 0,00', 'abc', 'R$ 1.000,00', '-5']), valorPerc: um(['', '0,5', '120', '100', 'x', '-1', '2%']),
    periodo: um(['mes', 'ano', 'unica']), faixa: um(['sem', 'sem', 'maquina', 'operadora']), faixaDe: um(['', 'R$ 1.000,00', 'x', 'R$ 500,00']), faixaAte: um(['', 'R$ 5.000,00', 'R$ 500,00']),
    medida: um(['mes', 'ano']), inicio: um(['', '2026-01-01', '2026-01-01', '2026-03-01']), fim: um(['', '', '2025-12-31', '2026-06-30']), obs: um(['', ' obs ']),
  };
}
const casosCus = [];
for (let n = 0; n < 160; n++) {
  const k = 1 + Math.floor(rnd() * 3);
  const cartoes = Array.from({ length: k }, (_, i) => custoAleatorio(i));
  if (k > 1 && rnd() < 0.6) cartoes[k - 1] = { ...cartoes[0], id: 'c' + (k - 1), inicio: um(['2026-01-01', '2026-02-01']), fim: '', aplicaA: um(['todas', ['m1']]) };
  casosCus.push({ cartoes, saida: rodarCustos(cartoes) });
}
// Resumo do custo.
function rodarResumo(c) {
  const s = (v) => ({ value: v });
  const resumo = { textContent: '' };
  const env = { montarCampos: () => {}, calculo: { s: s(c.calculo) }, faixa: { s: s(c.faixa) }, valorPerc: { i: s(c.valorPerc) }, valorReais: { i: s(c.valorReais) }, tipo: { s: s(c.tipo) }, descricao: { i: s(c.descricao) }, periodo: { s: s(c.periodo) }, cobrado: { s: s(c.cobrado) }, c: { aplicaA: c.aplicaA }, faixaDe: { i: s(c.faixaDe) }, faixaAte: { i: s(c.faixaAte) }, medida: { s: s(c.medida) }, inicio: { i: s(c.inicio) }, fim: { i: s(c.fim) }, resumo };
  new Function(...Object.keys(env), 'numero', 'percentual', 'moeda', 'rot', 'PERIODOS', 'MEDIDA', 'dataBR', atualizarTxt + ';atualizar();')(...Object.values(env), U.numero, U.percentual, U.moeda, U.rot, U.PERIODOS, U.MEDIDA, U.dataBR);
  return resumo.textContent;
}
const casosResumo = [];
for (let n = 0; n < 120; n++) { const c = custoAleatorio(n); casosResumo.push({ custo: c, saida: rodarResumo(c) }); }
const unitarios = {
  numero: ['', '  ', 'R$ 1.234,56', '12,5', 'abc', null, undefined, 'R$ -3,00', '1.000'].map((v) => [v === undefined ? '__undef' : v, U.numero(v)]),
  percentual: ['', '0,5', '0,5%', '100', 'x', null].map((v) => [v, U.percentual(v)]),
  moeda: [0, 79.9, 1234.5, -3].map((v) => [v, U.moeda(v)]),
  dataBR: ['', '2026-01-02'].map((v) => [v, U.dataBR(v)]),
  tira: ['  Ção  ', 'ABC', null].map((v) => [v, U.tira(v)]),
  formatSystemName: ['VISA CREDITO', 'c - credito (vnd/trans)', 'caixa pdv 1m'].map((v) => [v, formatSystemName(v)]),
};
const NaNs = (k, v) => (typeof v === 'number' && Number.isNaN(v) ? '__NaN' : v === -Infinity ? '__-inf' : v === Infinity ? '__inf' : v);
const saida = { gerado: 'pela versão antiga (dist/groups.js e dist/financeiro/operadoras-etapas.js) em 12/12/2026', cargas: resultadoCargas, pontes: pontesRes, taxas: resultadoTaxas, copias: casosCopias, lerTaxa: casosLer, maquinas: casosMaq, custos: casosCus, resumos: casosResumo, unitarios };
fs.writeFileSync(path.join(raiz, 'tests/dados/grupos-regras-pela-antiga.json'), JSON.stringify(saida, NaNs) + '\n');
console.log('casos:', resultadoCargas.length, pontesRes.length, resultadoTaxas.length, casosCopias.length, casosLer.length, casosMaq.length, casosCus.length, casosResumo.length, 'tamanho', fs.statSync(path.join(raiz, 'tests/dados/grupos-regras-pela-antiga.json')).size);
console.log('erros de carga:', resultadoCargas.map((c) => c.nome + '=' + c.erro).join(' | '));
console.log('validar:', resultadoTaxas.slice(0, 12).map((t) => typeof t.validar === 'string' ? t.validar : 'ok').join(' | '));
console.log('custos:', casosCus.slice(0, 12).map((t) => t.saida.erro || 'ok').join(' | '));
