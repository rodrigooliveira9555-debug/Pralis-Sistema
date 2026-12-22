// Configurações › Diversos › Salário Mínimo Vigente (tela nova em React, migração 22/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; a lista com o valor de antes (vigente, futuro,
// anterior), o alerta do fim previsto; Novo Valor com as conferências de antes; Editar; Excluir; o servidor grava no documento do Compras,
// onde o contrato do site antigo lê (pela porta salario-minimo-api.js); ?novo=1 abre direto no valor novo; o caminho antigo saiu; quem só vê
// compras não edita; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/salario-minimo-navegador.mjs; precisa do Postgres de teste)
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
// O documento do Compras de antes, com dois valores cadastrados pelo site antigo (um sem ano, como os de antes de 19/11/2026).
const ANO = new Date().getFullYear();
await api.entrar(contexto, {
  'cicluz-compras-v1': {
    versao: 1, produtos: [],
    salariosMinimos: [
      { id: 'sm-velho', valorCentavos: 141200, inicio: (ANO - 1) + '-01-01', criadoEm: '2025-01-01T10:00:00Z' },
      { id: 'sm-atual', valorCentavos: 151800, inicio: ANO + '-01-01', fim: ANO + '-01-01', ano: ANO, criadoEm: '2026-01-01T10:00:00Z' },
    ],
  },
});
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
const lista = p.getByRole('list', { name: 'Valores do salário mínimo' });
const docServidor = async () => JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);

/* ---------- 1) O cartão abre a tela nova ---------- */
const GRUPO = '#/configuracoes/diversos';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-salario-minimo', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/salario-minimo\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Salário Mínimo Vigente abre a tela nova e o Voltar aponta para os cartões de Diversos');
await lista.waitFor({ timeout: 30000 });
ok(await lista.getByRole('listitem').count() === 2, 'Os dois valores de antes');
const primeira = await texto(lista.getByRole('listitem').first());
ok(primeira.includes(ANO + ' · R$ 1.518,00') && primeira.includes('Vigente'), 'O mais novo em cima, com o ano e "Vigente": ' + primeira);
ok((await texto(lista.getByRole('listitem').nth(1))).includes('sem fim informado') && (await texto(lista.getByRole('listitem').nth(1))).includes('Anterior'), 'O de antes do ano, sem fim informado, "Anterior"');
ok((await texto(p.locator('main'))).includes('Vigente hoje: R$ 1.518,00'), 'A nota do vigente hoje');
ok((await texto(p.getByRole('alert').first())).includes('terminou em 01/01/' + ANO), 'O alerta do fim previsto que já passou');

/* ---------- 2) Novo Valor: as conferências de antes ---------- */
await botao('Novo Valor').click();
await p.getByLabel('Valor do mínimo (R$)').fill('162000');
ok(await p.getByLabel('Valor do mínimo (R$)').inputValue() === 'R$ 1.620,00', 'O dinheiro entra da direita para a esquerda (R$ 1.620,00)');
await p.getByLabel('Ano de referência *').fill('20');
await p.getByLabel('Início da vigência *').fill((ANO + 1) + '-01-01');
await botao('Salvar').click();
await mensagem('Informe o ano de referência com quatro números.');
ok(true, 'Ano incompleto: o aviso de antes');
await p.getByLabel('Ano de referência *').fill(String(ANO));
await botao('Salvar').click();
await mensagem('Já existe um valor para o ano de ' + ANO + '.');
ok(true, 'Ano repetido: o aviso de antes');
await p.getByLabel('Ano de referência *').fill(String(ANO + 1));
await p.getByLabel('Fim da vigência (previsto)').fill(ANO + '-06-30');
await botao('Salvar').click();
await mensagem('O fim da vigência não pode ser antes do início.');
ok(true, 'Fim antes do início: o aviso de antes');
await p.getByLabel('Fim da vigência (previsto)').fill((ANO + 1) + '-12-31');
await botao('Salvar').click();
await mensagem('Salário mínimo salvo.');
ok(await lista.getByRole('listitem').count() === 3 && (await texto(lista.getByRole('listitem').first())).includes('Futuro'), 'Salvo: o valor do ano que vem aparece em cima, como "Futuro"');
let doc = await docServidor();
const novo = doc.salariosMinimos.find((x) => x.ano === ANO + 1);
ok(novo && novo.valorCentavos === 162000 && novo.inicio === (ANO + 1) + '-01-01' && novo.fim === (ANO + 1) + '-12-31' && novo.criadoEm && Array.isArray(doc.produtos), 'No documento do Compras, em centavos e no formato de sempre, sem perder o resto');

/* ---------- 3) Editar e Excluir ---------- */
await botao('Editar R$ 1.518,00').click();
ok(await p.getByLabel('Valor do mínimo (R$)').inputValue() === 'R$ 1.518,00' && await p.getByLabel('Ano de referência *').inputValue() === String(ANO), 'Editar abre com o valor e o ano gravados');
await p.getByLabel('Valor do mínimo (R$)').fill('151900');
await botao('Salvar').click();
await mensagem('Salário mínimo salvo.');
doc = await docServidor();
ok(doc.salariosMinimos.find((x) => x.id === 'sm-atual').valorCentavos === 151900 && doc.salariosMinimos.find((x) => x.id === 'sm-atual').atualizadoEm, 'Editar grava no mesmo valor (mesmo id), com a data da mudança');
await botao('Excluir R$ 1.412,00').click();
await mensagem('O valor de R$ 1.412,00, com início em 01/01/' + String(ANO - 1).slice(2) + ', será apagado. Contratos já gravados não mudam.');
await botao('Excluir').click();
await mensagem('Valor excluído.');
doc = await docServidor();
ok(!doc.salariosMinimos.some((x) => x.id === 'sm-velho') && doc.salariosMinimos.length === 2, 'Excluir apaga o valor, como antes');

/* ---------- 4) O site antigo lê pelo servidor; ?novo=1; o caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzSalarioMinimo && window.CicluzComprasDados && window.CicluzComprasDados.dados, null, { timeout: 60000 });
await p.evaluate(() => window.CicluzSalarioMinimo.atualizar());
ok(await p.evaluate(() => window.CicluzSalarioMinimo.vigente().valorCentavos) === 151900, 'O contrato do site antigo (porta salario-minimo-api.js) lê o vigente que a tela nova gravou');
ok(await p.evaluate(() => window.CicluzSalarioMinimo.valorDoPercentual(151900, 50)) === 75950, 'Percentual → valor pelas regras únicas');
ok(await p.evaluate(() => ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('acessos/salario-minimo.js')) && !('validarSalarioMinimo' in window.CicluzComprasDominio)), 'A tela antiga (acessos/salario-minimo.js) e as regras repetidas do compras/dominio.js saíram');
await p.goto(api.url + '/novo/salario-minimo?novo=1', { waitUntil: 'load' });
await p.getByLabel('Valor do mínimo (R$)').waitFor({ timeout: 30000 });
ok(await p.getByRole('heading', { name: 'Novo valor do salário mínimo' }).count() >= 1, '?novo=1 (o botão do contrato) abre já no valor novo');

/* ---------- 5) Quem só vê compras ---------- */
const email = 'pessoa.' + Date.now() + '@exemplo.test';
const senha = 'T-' + randomBytes(12).toString('hex');
const cargo = (await (await contexto.request.post(api.url + '/api/cargos-acesso', { data: { nome: 'Só ver compras teste', permissoes: ['compras_visualizar'] }, headers: { origin: api.url } })).json()).data;
const criada = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Pessoa Salário Teste', email, senha, papel: 'usuario' }, headers: { origin: api.url } });
if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));
const usuarioId = (await criada.json()).data.id;
await contexto.request.patch(api.url + '/api/usuarios/' + usuarioId, { data: { cargos: [cargo.id] }, headers: { origin: api.url } });
const deles = await navegador.newContext({ viewport: { width: 390, height: 800 } });
await deles.request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
const q = await novaPagina(deles);
await q.goto(api.url + '/novo/salario-minimo', { waitUntil: 'load' });
await q.getByRole('list', { name: 'Valores do salário mínimo' }).waitFor({ timeout: 30000 });
ok(await q.getByRole('button', { name: 'Novo Valor' }).count() === 0 && await q.getByRole('button', { name: /^Editar / }).count() === 0, 'Quem só vê compras lê os valores sem editar');
const recusa = await deles.request.post(api.url + '/api/salario-minimo', { data: { valorCentavos: 1, inicio: '2030-01-01', ano: 2030 }, headers: { origin: api.url } });
ok(recusa.status() === 403, 'E o servidor recusa a gravação de quem só vê (' + recusa.status() + ')');
await deles.close();

/* ---------- 6) Larguras e temas: sem rolagem para o lado; campos de 16 px ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/salario-minimo', { waitUntil: 'load' });
    await lista.waitFor({ timeout: 30000 });
    const naLista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await botao('Novo Valor').click();
    await p.getByLabel('Valor do mínimo (R$)').waitFor();
    const noForm = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok(naLista <= 0 && noForm <= 0 && fonte >= 16, `Sem rolagem lateral e campos de 16 px: salário mínimo ${largura}px ${tema} (${naLista}, ${noForm}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do Salário Mínimo Vigente passaram.`);
