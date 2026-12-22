// CNT - Transferências (tela nova em React, /novo/transferencias, tabela da 0110; migração para TypeScript, 22/12/2026) no navegador, com a
// API de verdade (Playwright + Chromium + Postgres limpo, dados fictícios). Confere: o cartão abre a tela nova; notas e moedas; a origem sai
// dos destinos; lacre, retorno e tempo de aceite; os lacres iguais; o que o servidor gravou; vários destinos; as peças antigas do site ainda
// no ar; e 320/390/1024 claro e escuro sem rolagem lateral nem erro de JavaScript.
// Rodar: node tests/transferencias-navegador.mjs (Docker para o Postgres de teste e o build das telas). PRINTS=<pasta> guarda as telas.
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = []; let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-ti-groups-v1': { contas: ['CNT Cofre Teste', 'CNT Caixa Teste', 'CNT Banco Teste'] }, 'cicluz-ti-account-details-v1': {}, 'cicluz-ti-contas-seed-v1': '1' });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const lista = async () => (await (await contexto.request.get(api.url + '/api/transferencias')).json()).data.transferencias;
const digitar = async (s) => { for (const n of s) await p.locator('.lancamento-tecla', { hasText: new RegExp('^' + n + '$') }).click(); };
const salvar = () => p.getByRole('button', { name: 'Salvar', exact: true }).click();
const chave = (nome) => p.getByRole('switch', { name: nome, exact: true });

const GRUPO = '#/transferencias-contas/lancamentos';
await p.goto(api.url + '/index.html' + GRUPO + '/vz-lan-cnt-transfere-ncias', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/transferencias\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão abre a tela nova e o Voltar aponta para os cartões do grupo');
await p.locator('.lancamento-valor-tela').click();
await digitar('5000'); await p.getByRole('button', { name: 'Notas', exact: true }).click();
await digitar('125'); await p.getByRole('button', { name: 'Moedas', exact: true }).click();
await p.getByRole('button', { name: 'Fechar o total' }).click();
ok(/R\$\s?50,00 notas \+ R\$\s?1,25 moedas = R\$\s?51,25/.test(await p.locator('.lancamento-valor-rodape').textContent()), 'Notas R$ 50,00 + moedas R$ 1,25 = R$ 51,25');
await p.getByLabel('CNT Destino (+) *').selectOption('CNT Cofre Teste');
await p.getByLabel('CNT Origem (-) *').selectOption('CNT Cofre Teste');
ok(await p.getByLabel('CNT Destino (+) *').inputValue() === '' && await p.getByLabel('CNT Destino (+) *').locator('option', { hasText: 'Cofre' }).count() === 0, 'A conta de origem sai do destino');
await salvar();
await p.getByText('Escolha a origem e o destino.').waitFor();
await p.getByLabel('CNT Destino (+) *').selectOption('CNT Caixa Teste');
await chave('Lacre Destino (+)').click(); await p.getByLabel('Nº do lacre', { exact: true }).fill('001');
await p.getByRole('button', { name: 'Adicionar retorno' }).click();
await chave('Retorno 1 último (-)').click();
await p.getByRole('button', { name: 'Adicionar retorno' }).click();
await p.getByText('Insira o lacre do Retorno 1 último (-)', { exact: false }).waitFor();
const lacreRetorno = p.getByLabel('Nº do lacre do retorno 1 último (-)');
await lacreRetorno.fill('001');
await chave('Tempo de aceite').click();
await p.getByRole('radio', { name: 'Dias e horas' }).click();
await p.getByLabel('Horas (hh:mm)').fill('04:30');
await p.getByText('Aceite em 1 dia e 04:30.').waitFor();
await chave('Tem observação').click(); await p.getByRole('textbox', { name: 'Observação' }).fill('Reforço de troco fictício');
await salvar();
await p.getByText('Os lacres precisam ser diferentes entre si.').waitFor();
ok((await lista()).length === 0, 'Sem destino, sem o número do lacre e com lacres iguais: avisa e nada é gravado');
await lacreRetorno.fill('002');
await salvar();
await p.waitForURL(/\/index\.html#\/transferencias-contas\/lancamentos$/, { timeout: 30000 });
await p.getByText('Transferência salva.').first().waitFor({ timeout: 15000 });
const [t] = await lista();
ok(t.valorCentavos === 5125 && t.notasCentavos === 5000 && t.moedasCentavos === 125 && t.origem === 'CNT Cofre Teste' && t.destinos.join() === 'CNT Caixa Teste'
  && t.lacreDestino.lacreNumero === '001' && t.retornos[0].lacreNumero === '002' && t.aceite.dias === 1 && t.aceite.horas === '04:30' && t.observacao === 'Reforço de troco fictício',
'O servidor gravou tudo em centavos e o site mostra o aviso');
ok(await p.evaluate(() => { const T = window.CicluzTransferencias; return Boolean(T.pecas.linha && T.pecas.ICONE && T.padrao.quadro && T.calculadora('Valor').no); }), 'As peças que outras telas antigas usam continuam no ar');

await p.goto(api.url + '/novo/transferencias');
await p.locator('.lancamento-valor-tela').click(); await digitar('300'); await p.getByRole('button', { name: 'Fechar o total' }).click();
await p.getByLabel('CNT Origem (-) *').selectOption('CNT Cofre Teste');
await chave('Múltiplos CNT Destinos (+)').click();
for (const n of ['CNT Caixa Teste', 'CNT Banco Teste']) await p.getByRole('checkbox', { name: n }).check();
await p.getByRole('button', { name: 'Salvar e criar' }).click();
await p.getByText('Transferência salva.').waitFor();
ok((await lista()).some((x) => x.destinos.length === 2) && await p.getByLabel('CNT Origem (-) *').inputValue() === '', 'Múltiplo destino grava as duas contas; "Salvar e criar" deixa a tela em branco');

for (const tema of ['luz', 'sombra']) for (const largura of [320, 390, 1024]) {
  await p.setViewportSize({ width: largura, height: 844 });
  await p.evaluate((x) => localStorage.setItem('cicluz-tema', x), tema);
  await p.goto(api.url + '/novo/transferencias');
  await p.locator('.lancamento-valor-tela').click();
  for (const n of ['Lacre Destino (+)', 'Tempo de aceite', 'Tem observação', 'Múltiplos CNT Destinos (+)']) await chave(n).click();
  await p.getByRole('button', { name: 'Adicionar retorno' }).click();
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `${largura} ${tema}: sem rolagem lateral, tudo aberto`);
  if (process.env.PRINTS) await p.screenshot({ path: `${process.env.PRINTS}/transferencias-${largura}-${tema}.png`, fullPage: true });
}
ok(erros.length === 0, 'Nenhum erro de JavaScript: ' + erros.join(' | '));
console.log(`\ntransferencias-navegador: ${verificacoes} verificações, todas certas.`);
await navegador.close(); api.parar();
