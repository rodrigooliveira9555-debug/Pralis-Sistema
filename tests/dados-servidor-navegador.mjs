// Configurações › Usuários › Dados no Servidor (tela nova em React, migração entrega 17, 21/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; o administrador vê cada assunto (Em dia, Precisa de
// correção com o que ajustar, Sem dados ainda); quem não é administrador vê só o aviso, e o servidor recusa; o caminho antigo saiu;
// larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/dados-servidor-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');

// Financeiro com uma tarifa num formato que o servidor não lê ("1,50"): o assunto fica "Precisa de correção". Contas em dia.
const regra = { start: '2026-01-01', end: '', mode: 'Crédito à vista', from: '', to: '', mdr: '1.99', fixed: '1,50', advanceMode: 'Sem antecipação', advance: '', period: 'Selecione', days: '30', dayKind: 'Dias corridos', notes: '', expenseId: 'g23s0', accountGroup: 'CNT Conta - Teste' };
const FINANCEIRO = {
  mercadorias: [], retiradas: [],
  despesas: [{ id: 'g23', name: 'Desp. Bancárias Teste', active: true, icon: 0, directEntry: true, children: [{ id: 'g23s0', name: 'Taxas Teste', active: true, icon: 0 }] }],
  vendas: [{ id: 'g0', name: 'Caixa Teste', active: true, icon: 0, children: [{ id: 'g0s0', name: '1M', active: true, icon: 0 }] }],
  'tipos-venda': [{ id: 'sale-type-1', name: 'CRÉDITO TESTE', active: true, icon: 0, children: [] }],
  bandeiras: [{ id: 'brand-7', name: 'Bandeira Teste', active: true, icon: 0, saleTypeId: 'sale-type-1', children: [] }],
  operadoras: [{ id: 'operator-0', name: 'Operadora Teste', active: true, icon: 0, sigla: 'OPT', color: '#22c55e', children: [], fees: { brands: { 'brand-7': [regra] } } }],
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': FINANCEIRO, 'cicluz-ti-groups-v1': { contas: ['CNT Teste'] } });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
for (const pg of [p]) {
  await pg.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pg.route('https://fonts.gstatic.com/**', (r) => r.abort());
}
const lista = p.getByRole('list', { name: 'Assuntos' });

/* ---------- 1) O cartão abre a tela nova ---------- */
const GRUPO = '#/configuracoes/usuarios';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-dados', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/dados-servidor\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Dados no Servidor abre a tela nova e o Voltar aponta para os cartões de Usuários');
await lista.waitFor({ timeout: 30000 });
ok(await p.locator('.tela-selo svg').count() === 1 && (await texto(p.locator('.tela-topo h1'))) === 'Dados no Servidor', 'Cabeçalho de Configurações: o ícone no selo (sem sigla) e o título de antes');
ok(await p.locator('.tela').evaluate((t) => getComputedStyle(t).getPropertyValue('--cor-menu').trim()) === '#7c3aed', 'No roxo de Configurações (#7c3aed)');

/* ---------- 2) O administrador vê cada assunto ---------- */
const linha = (nome) => lista.getByRole('listitem').filter({ hasText: nome });
ok(await lista.getByRole('listitem').count() === 8 && (await texto(p.getByRole('region', { name: 'Assuntos (8)' }))).includes('o dado da tela continua salvo'), 'Os oito assuntos de antes, com a explicação');
ok((await texto(linha('Contas'))).includes('Em dia'), 'Contas gravadas: Em dia');
const fin = await texto(linha('Financeiro (grupos, tipos de venda, bandeiras, operadoras e taxas)'));
ok(fin.includes('Precisa de correção') && fin.length > 'Financeiro (grupos, tipos de venda, bandeiras, operadoras e taxas)Precisa de correção'.length + 5, 'Financeiro com tarifa ilegível: Precisa de correção, com o que ajustar');
ok((await texto(linha('Organograma'))).includes('Sem dados ainda'), 'Assunto nunca gravado: Sem dados ainda');

/* ---------- 3) Quem não é administrador ---------- */
const email = 'pessoa.' + Date.now() + '@exemplo.test';
const senha = 'T-' + randomBytes(12).toString('hex');
const criada = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Pessoa Sem Admin Teste', email, senha, papel: 'usuario' }, headers: { origin: api.url } });
if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));
const outro = await navegador.newContext({ viewport: { width: 390, height: 800 } });
const login = await outro.request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
ok(login.ok(), 'A pessoa sem administrador entra');
const q = await outro.newPage();
q.on('pageerror', (e) => erros.push(e.message));
await q.goto(api.url + '/novo/dados-servidor', { waitUntil: 'load' });
await q.getByRole('region', { name: 'Só o administrador' }).waitFor({ timeout: 30000 });
ok((await texto(q.locator('main'))).includes('A situação dos dados no servidor é acompanhada pelo administrador.') && await q.getByRole('list', { name: 'Assuntos' }).count() === 0, 'Sem administrador: só o aviso, sem a lista');
const recusa = await outro.request.get(api.url + '/api/projecoes');
ok(recusa.status() === 403, 'E o servidor recusa a situação para quem não é administrador (403)');
await outro.close();

/* ---------- 4) O caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
ok(await p.evaluate(() => ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('acessos/dados.js')) && !document.getElementById('acessos-dados-view')), 'A tela antiga (acessos/dados.js) saiu do site');

/* ---------- 5) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/dados-servidor', { waitUntil: 'load' });
    await lista.waitFor({ timeout: 30000 });
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(sobra <= 0, `Sem rolagem lateral: dados no servidor ${largura}px ${tema} (${sobra})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Dados no Servidor passaram.`);
