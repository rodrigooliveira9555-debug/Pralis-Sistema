// CNT - Grupos de Contas (tela nova em React, /novo/grupos-contas; migração para TypeScript, 22/12/2026) no navegador, com a API de verdade
// (dados fictícios). Confere: o cartão abre a tela nova; cadastrar, nome repetido, trocar o nome, ícone de banco e sigla; inativar; a minha
// ordem; a Transferência e o site antigo lendo a conta nova; 320/390/1024 claro e escuro. Rodar: node tests/grupos-contas-navegador.mjs
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = []; let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, {
  'cicluz-ti-groups-v1': { contas: ['CNT Cofre Teste', 'CNT Banco Teste', 'CNT Antiga Teste'] }, 'cicluz-ti-contas-seed-v1': '1',
  'cicluz-ti-account-details-v1': { 'CNT Antiga Teste': { document: 'DOC/F', status: 'INATIVA', icon: 'safe', color: '#f97316' } },
});
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const nomes = () => p.getByRole('list', { name: 'Contas' }).locator('strong').allTextContents();
const botao = (name) => p.getByRole('button', { name, exact: true });
const salvar = async () => { await botao('Salvar').click(); await p.getByText('Conta salva.').waitFor({ timeout: 20000 }); };

const GRUPO = '#/transferencias-contas/cadastros-geral';
await p.goto(api.url + '/index.html' + GRUPO + '/ti-contas', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/grupos-contas\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão abre a tela nova e o Voltar aponta para os cartões do grupo');
await botao('Editar CNT Cofre Teste').waitFor({ timeout: 30000 });
ok((await nomes()).join('|') === 'CNT Banco Teste|CNT Cofre Teste|CNT Antiga Teste', 'Ativas primeiro, em ordem A–Z; a inativa no fim');

await botao('Adicionar grupo').click();
await p.getByLabel('Nome da conta *').fill('cnt cofre teste'); await botao('Salvar').click();
await p.getByText('Esta conta já existe.').waitFor();
await p.getByLabel('Nome da conta *').fill('cnt caixa nova');
await p.getByRole('radio', { name: 'Itaú' }).click();
await p.getByRole('radio', { name: 'DOC/NF', exact: true }).click();
await salvar();
ok((await nomes()).includes('CNT Caixa Nova'), 'Nome repetido é recusado; a conta nova entra com o nome formatado');
await botao('Editar CNT Banco Teste').click();
await p.getByLabel('Nome da conta *').fill('CNT Zeta Teste');
await p.getByText('continuam com o nome antigo', { exact: false }).waitFor();
await p.getByRole('radio', { name: 'Texto', exact: true }).click(); await p.getByLabel('Caracteres *').fill('ZETA');
ok(await p.getByLabel('Caracteres *').inputValue() === 'ZET', 'O identificador aceita só 3 caracteres; trocar o nome avisa');
await salvar();
await botao('Editar CNT Cofre Teste').click();
await p.getByRole('switch', { name: 'Situação da conta' }).click(); await salvar();
ok((await nomes()).join('|') === 'CNT Caixa Nova|CNT Zeta Teste|CNT Antiga Teste|CNT Cofre Teste', 'Inativar leva a conta para o fim');
await p.getByRole('radio', { name: 'Minha ordem' }).click();
await botao('Descer CNT Zeta Teste').click();
await p.waitForFunction(() => document.querySelector('ul[aria-label=Contas] strong')?.textContent === 'CNT Caixa Nova');
const { contas } = (await (await contexto.request.get(api.url + '/api/contas')).json()).data;
ok(contas.find((c) => c.nome === 'CNT Zeta Teste').ordem > contas.find((c) => c.nome === 'CNT Caixa Nova').ordem && contas.length === 4, 'A minha ordem grava no servidor e nenhuma conta some');

await p.goto(api.url + '/index.html', { waitUntil: 'load' });
// O aparelho guarda uma cópia dos documentos: o site avisa que há dados novos e, no Atualizar, lê o que a tela nova gravou.
await p.getByRole('button', { name: 'Atualizar', exact: true }).click({ timeout: 60000 });
await p.waitForFunction(() => typeof contasAtivas === 'function' && contasAtivas().includes('CNT Caixa Nova'), null, { timeout: 60000 });
ok(await p.evaluate(() => accountDetails['CNT Zeta Teste'].icon === 'text:ZET' && !contasAtivas().includes('CNT Cofre Teste')), 'O site antigo lê as contas gravadas pela tela nova');
await p.goto(api.url + '/novo/transferencias');
await p.getByLabel('CNT Origem (-) *').waitFor();
ok((await p.getByLabel('CNT Origem (-) *').locator('option').allTextContents()).join('|') === 'Selecione|CNT Caixa Nova|CNT Zeta Teste', 'A Transferência oferece só as ativas');

for (const tema of ['luz', 'sombra']) for (const largura of [320, 390, 1024]) {
  await p.setViewportSize({ width: largura, height: 844 });
  await p.evaluate((x) => localStorage.setItem('cicluz-tema', x), tema);
  await p.goto(api.url + '/novo/grupos-contas'); await botao('Editar CNT Zeta Teste').waitFor();
  const largo = () => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  const lista = await largo();
  if (process.env.PRINTS) await p.screenshot({ path: `${process.env.PRINTS}/contas-lista-${largura}-${tema}.png`, fullPage: true });
  await botao('Editar CNT Caixa Nova').click(); await p.getByLabel('Nome da conta *').waitFor();
  ok(lista && await largo(), `${largura} ${tema}: lista e cadastro sem rolagem lateral`);
  if (process.env.PRINTS) await p.screenshot({ path: `${process.env.PRINTS}/contas-form-${largura}-${tema}.png`, fullPage: true });
}
ok(erros.length === 0, 'Nenhum erro de JavaScript: ' + erros.join(' | '));
console.log(`\ngrupos-contas-navegador: ${verificacoes} verificações, todas certas.`);
await navegador.close(); api.parar();
