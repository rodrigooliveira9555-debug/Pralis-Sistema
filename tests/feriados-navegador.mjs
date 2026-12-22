// Configurações › Empresa › Feriados (tela nova em React, migração entrega 21, 21/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): a carga de 2026 a 2030 continua rodando uma vez no aparelho (site antigo) e sobe ao servidor;
// o cartão abre a tela nova; uma seção por ano (a de hoje aberta); Novo Feriado com as recusas de antes; Editar; Cancelar não apaga; o
// Caixa (site antigo) lê o feriado gravado pela tela nova; o caminho antigo saiu; quem só vê compras não edita; larguras 320/390/1024 claro
// e escuro.
// Rodar: npm run test:telas-api  (ou node tests/feriados-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': { versao: 1, produtos: [], feriadosEmpresa: [] } });
const novaPagina = async (ctx) => {
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pg.route('https://fonts.gstatic.com/**', (r) => r.abort());
  return pg;
};
const p = await novaPagina(contexto);
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const mensagem = (t) => p.getByText(t, { exact: true }).first().waitFor({ timeout: 20000 });
const docServidor = async () => JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);
const ano = String(new Date().getFullYear());

/* ---------- 1) A carga do aparelho continua e sobe ao servidor ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzFeriados && window.CicluzFeriados.ativos().length >= 45, null, { timeout: 60000 });
ok(await p.evaluate(() => Boolean(localStorage.getItem('cicluz-feriados-carga-2026-2030-v1'))), 'A carga de 2026 a 2030 rodou uma vez neste aparelho (a marca ficou)');
let doServidor = null;
for (let i = 0; i < 40 && !(doServidor && doServidor.feriadosEmpresa.length >= 45); i++) { await p.waitForTimeout(500); doServidor = await docServidor(); }
ok(doServidor.feriadosEmpresa.length >= 45 && doServidor.feriadosEmpresa.every((h) => h.origem === 'carga-2026-2030'), 'E subiu ao servidor no documento do Compras');

/* ---------- 2) O cartão abre a tela nova; um ano por seção ---------- */
const GRUPO = '#/configuracoes/empresa';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-feriados', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/feriados\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Feriados abre a tela nova e o Voltar aponta para os cartões de Empresa');
const doAno = (a) => p.getByRole('list', { name: 'Feriados de ' + a });
await doAno(ano).waitFor({ timeout: 30000 });
ok(await p.getByRole('region', { name: '2027' }).count() === 1 && await doAno('2027').count() === 0, 'Uma seção por ano; só o ano de hoje começa aberto');
ok((await texto(doAno(ano).getByRole('listitem').filter({ hasText: 'Natal' }))).includes('25/12/' + ano.slice(2)), 'A data no formato DD/MM/AA, com o dia da semana');
await botao('Expandir 2027').click();
ok(await doAno('2027').getByRole('listitem').count() >= 9, 'Expandir abre o ano');

/* ---------- 3) Novo, editar e cancelar ---------- */
await botao('Novo Feriado').click();
await botao('Salvar').click();
await mensagem('Informe a data do feriado (DD/MM/AA).');
await p.getByLabel('Data do feriado *', { exact: true }).fill(ano + '-12-25');
await p.getByLabel('Nome do feriado *', { exact: true }).fill('Outro Teste');
await botao('Salvar').click();
await mensagem('Já existe um feriado nesta data: Natal.');
ok(true, 'Sem data e com data repetida: as recusas de antes');
await p.getByLabel('Data do feriado *', { exact: true }).fill(ano + '-08-17');
await p.getByLabel('Nome do feriado *', { exact: true }).fill('Feriado Local Teste');
await botao('Salvar').click();
await mensagem('Feriado salvo.');
ok(await doAno(ano).getByRole('listitem').filter({ hasText: 'Feriado Local Teste' }).count() === 1, 'O feriado novo entra no ano dele');
await botao('Editar Feriado Local Teste').click();
await p.getByLabel('Nome do feriado *', { exact: true }).fill('Feriado Local Editado Teste');
await botao('Salvar').click();
await mensagem('Feriado salvo.');
await botao('Editar Feriado Local Editado Teste').click();
await botao('Cancelar este feriado').click();
ok((await texto(p.locator('main'))).includes('Feriado Local Editado Teste em 17/08/' + ano.slice(2) + ' deixa de valer. O registro não é apagado.'), 'Cancelar pede a confirmação de antes');
await botao('Cancelar feriado').click();
await mensagem('Feriado cancelado.');
const doc = await docServidor();
const meu = doc.feriadosEmpresa.find((h) => h.name === 'Feriado Local Editado Teste');
ok(meu && meu.date === ano + '-08-17' && meu.cancelledAt && await doAno(ano).getByRole('listitem').filter({ hasText: 'Editado' }).count() === 0, 'Cancelado: some da lista e continua guardado no servidor (cancelledAt)');

/* ---------- 4) O Caixa (site antigo) lê o feriado gravado pela tela nova ---------- */
await botao('Novo Feriado').click();
await p.getByLabel('Data do feriado *', { exact: true }).fill(ano + '-08-18');
await p.getByLabel('Nome do feriado *', { exact: true }).fill('Feriado Do Caixa Teste');
await botao('Salvar').click();
await mensagem('Feriado salvo.');
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzFeriados && window.CicluzComprasDados && window.CicluzComprasDados.dados, null, { timeout: 60000 });
if (!(await p.evaluate((a) => Boolean(window.CicluzFeriados.feriadoEm(a + '-08-18')), ano))) {
  // Este aparelho tinha o documento de antes. O site confere as versões a cada minuto e quando a aba volta a ficar visível: simula a volta.
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.getByRole('button', { name: 'Atualizar', exact: true }).click({ timeout: 30000 });
  await p.waitForURL(/\/index\.html/, { timeout: 60000 });
  await p.waitForFunction((a) => window.CicluzFeriados && window.CicluzFeriados.feriadoEm(a + '-08-18'), ano, { timeout: 60000 });
}
ok((await p.evaluate((a) => window.CicluzFeriados.feriadoEm(a + '-08-18').name, ano)) === 'Feriado Do Caixa Teste', 'O site antigo (Abertura de Caixa) acha o feriado salvo pela tela nova');
ok(await p.evaluate(() => !('abrir' in window.CicluzFeriados) && ![...document.scripts].some((s) => /^acessos\/feriados\.js/.test(s.getAttribute('src') || ''))), 'A tela antiga (acessos/feriados.js) saiu do site; ficaram só as migrações do aparelho');

/* ---------- 5) Quem só vê compras ---------- */
const email = 'pessoa.' + Date.now() + '@exemplo.test';
const senha = 'T-' + randomBytes(12).toString('hex');
const cargo = (await (await contexto.request.post(api.url + '/api/cargos-acesso', { data: { nome: 'Só ver compras teste', permissoes: ['compras_visualizar'] }, headers: { origin: api.url } })).json()).data;
const criada = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Pessoa Feriados Teste', email, senha, papel: 'usuario' }, headers: { origin: api.url } });
if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));
await contexto.request.patch(api.url + '/api/usuarios/' + (await criada.json()).data.id, { data: { cargos: [cargo.id] }, headers: { origin: api.url } });
const deles = await navegador.newContext({ viewport: { width: 390, height: 800 } });
await deles.request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
const q = await novaPagina(deles);
await q.goto(api.url + '/novo/feriados', { waitUntil: 'load' });
await q.getByRole('list', { name: 'Feriados de ' + ano }).waitFor({ timeout: 30000 });
ok(await q.getByRole('button', { name: 'Novo Feriado' }).count() === 0 && await q.getByRole('button', { name: 'Editar Natal' }).count() === 0, 'Quem só vê compras lê os feriados sem editar');
await deles.close();

/* ---------- 6) Larguras e temas: sem rolagem para o lado; campos de 16 px ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/feriados', { waitUntil: 'load' });
    await doAno(ano).waitFor({ timeout: 30000 });
    const naLista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await botao('Novo Feriado').click();
    await p.getByLabel('Data do feriado *', { exact: true }).waitFor();
    const noForm = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok(naLista <= 0 && noForm <= 0 && fonte >= 16, `Sem rolagem lateral e campos de 16 px: feriados ${largura}px ${tema} (${naLista}, ${noForm}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Feriados passaram.`);
