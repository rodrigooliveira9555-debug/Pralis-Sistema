// Configurações › Empresa › Horários Empresa (tela nova em React, migração entrega 20, 21/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; a lista dos oito dias com Manhã, Tarde e
// Funcionamento; a semana (os dias S T Q Q S S D F, Abre e Fecha, a hora incompleta recusada com o aviso de antes, "Copiar este dia para",
// Cancelar descarta); o servidor grava no documento do Compras, onde o site antigo (Caixa) lê; o caminho antigo saiu; quem só vê compras
// não edita; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/horarios-empresa-navegador.mjs; precisa do Postgres de teste)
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
// O documento do Compras de antes, com a segunda-feira cadastrada pelo site antigo.
await api.entrar(contexto, { 'cicluz-compras-v1': { versao: 1, produtos: [], horariosEmpresa: { version: 1, dias: { 1: { m: { abre: '06:00', fecha: '14:00' } } } } } });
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
const lista = p.getByRole('list', { name: 'Horários da semana' });
const linha = (dia) => lista.getByRole('listitem').filter({ hasText: dia });
const docServidor = async () => JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);

/* ---------- 1) O cartão abre a tela nova ---------- */
const GRUPO = '#/configuracoes/empresa';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-horarios', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/horarios-empresa\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Horários Empresa abre a tela nova e o Voltar aponta para os cartões de Empresa');
await lista.waitFor({ timeout: 30000 });
ok(await lista.getByRole('listitem').count() === 8, 'Os oito dias: segunda a domingo e feriado');
ok((await texto(linha('Segunda-feira'))).includes('Manhã: 06:00 às 14:00 · Tarde: — · Funcionamento: —'), 'A segunda cadastrada no site antigo aparece');
ok((await texto(p.getByRole('region', { name: 'Horários da semana' }))).includes('1 de 8 dias com horário'), 'A contagem dos dias com horário');

/* ---------- 2) A semana ---------- */
await botao('Editar Terça-feira').click();
const dias = p.getByRole('radiogroup', { name: 'Dia da semana' });
await dias.waitFor({ timeout: 15000 });
ok(await dias.getByRole('radio').count() === 8 && await dias.getByRole('radio', { name: 'Terça-feira (sem horário)' }).getAttribute('aria-checked') === 'true', 'Abre no dia tocado, com os oito dias do esboço');
ok(await dias.getByRole('radio', { name: 'Segunda-feira (com horário)' }).count() === 1, 'O dia com horário fica marcado');
await p.getByLabel('Tarde: abre', { exact: true }).fill('14:00');
await botao('Salvar').click();
await mensagem('Terça-feira, Tarde: informe a hora de abrir e a de fechar (ou deixe as duas vazias).');
ok(true, 'Hora incompleta: o aviso de antes, sem gravar');
await p.getByLabel('Tarde: fecha', { exact: true }).fill('22:00');
await p.getByLabel('Funcionamento: abre', { exact: true }).fill('22:00');
await p.getByLabel('Funcionamento: fecha', { exact: true }).fill('02:00');
const destinos = p.getByRole('group', { name: 'Dias que vão receber o horário' });
await botao('Copiar').click();
await mensagem('Toque nos dias que vão receber o horário.');
await destinos.getByRole('button', { name: 'Quarta-feira' }).click();
await destinos.getByRole('button', { name: 'Feriado' }).click();
await botao('Copiar').click();
await mensagem('Copiado para: Quarta-feira, Feriado.');
ok(await dias.getByRole('radio', { name: 'Feriado (com horário)' }).count() === 1, 'Copiar este dia para: o feriado recebe o horário da terça');
await dias.getByRole('radio', { name: 'Feriado (com horário)' }).click();
ok(await p.getByLabel('Funcionamento: fecha', { exact: true }).inputValue() === '02:00', 'O feriado mostra o horário copiado');
await botao('Salvar').click();
await mensagem('Horários salvos.');
ok((await texto(linha('Feriado'))).includes('Funcionamento: 22:00 às 02:00 (dia seguinte)') && (await texto(linha('Quarta-feira'))).includes('Tarde: 14:00 às 22:00'), 'Salvo: a lista mostra a semana, com "(dia seguinte)"');
const doc = await docServidor();
ok(doc.horariosEmpresa.version === 1 && doc.horariosEmpresa.dias.feriado.f.fecha === '02:00' && doc.horariosEmpresa.dias['1'].m.abre === '06:00' && Array.isArray(doc.produtos), 'No documento do Compras (onde o Caixa lê), no formato de sempre, sem perder o resto');

/* ---------- 3) Cancelar descarta ---------- */
await botao('Editar Domingo').click();
await p.getByLabel('Manhã: abre', { exact: true }).fill('07:00');
await p.getByLabel('Manhã: fecha', { exact: true }).fill('12:00');
await botao('Cancelar').click();
ok((await texto(linha('Domingo'))).includes('Manhã: —'), 'Cancelar descarta o que foi mexido');

/* ---------- 4) O site antigo lê o que o servidor gravou; o caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && window.CicluzComprasDados.dados && window.CicluzComprasDados.dados.horariosEmpresa, null, { timeout: 60000 });
if (await p.evaluate(() => (window.CicluzComprasDados.dados.horariosEmpresa.dias.feriado || {}).f?.fecha !== '02:00')) {
  // Este aparelho tinha o documento de antes. O site confere as versões a cada minuto e quando a aba volta a ficar visível: simula a volta.
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.getByRole('button', { name: 'Atualizar', exact: true }).click({ timeout: 30000 });
  await p.waitForURL(/\/index\.html/, { timeout: 60000 });
  await p.waitForFunction(() => window.CicluzComprasDados && window.CicluzComprasDados.dados && window.CicluzComprasDados.dados.horariosEmpresa, null, { timeout: 60000 });
}
ok(await p.evaluate(() => window.CicluzHorariosEmpresaDominio.texto(window.CicluzHorariosEmpresaDominio.normalizar(window.CicluzComprasDados.dados.horariosEmpresa).dias.feriado.f)) === '22:00 às 02:00 (dia seguinte)', 'O site antigo (regras geradas do shared) lê o feriado salvo pela tela nova');
ok(await p.evaluate(() => !('CicluzHorariosEmpresa' in window) && ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('acessos/horarios-empresa.js'))), 'A tela antiga (acessos/horarios-empresa.js) saiu do site');

/* ---------- 5) Quem só vê compras ---------- */
const email = 'pessoa.' + Date.now() + '@exemplo.test';
const senha = 'T-' + randomBytes(12).toString('hex');
const cargo = (await (await contexto.request.post(api.url + '/api/cargos-acesso', { data: { nome: 'Só ver compras teste', permissoes: ['compras_visualizar'] }, headers: { origin: api.url } })).json()).data;
const criada = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Pessoa Horários Teste', email, senha, papel: 'usuario' }, headers: { origin: api.url } });
if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));
const usuarioId = (await criada.json()).data.id;
await contexto.request.patch(api.url + '/api/usuarios/' + usuarioId, { data: { cargos: [cargo.id] }, headers: { origin: api.url } });
const deles = await navegador.newContext({ viewport: { width: 390, height: 800 } });
await deles.request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
const q = await novaPagina(deles);
await q.goto(api.url + '/novo/horarios-empresa', { waitUntil: 'load' });
await q.getByRole('list', { name: 'Horários da semana' }).waitFor({ timeout: 30000 });
ok(await q.getByRole('button', { name: 'Editar Horários' }).count() === 0 && await q.getByRole('button', { name: 'Editar Feriado' }).count() === 0, 'Quem só vê compras lê os horários sem editar');
await deles.close();

/* ---------- 6) Larguras e temas: sem rolagem para o lado; campos de 16 px ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/horarios-empresa', { waitUntil: 'load' });
    await lista.waitFor({ timeout: 30000 });
    const naLista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await botao('Editar Horários').click();
    await dias.waitFor();
    const naSemana = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok(naLista <= 0 && naSemana <= 0 && fonte >= 16, `Sem rolagem lateral e campos de 16 px: horários ${largura}px ${tema} (${naLista}, ${naSemana}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Horários Empresa passaram.`);
