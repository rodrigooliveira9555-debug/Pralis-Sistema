// Configurações › Senhas (telas novas em React, migração entrega 18, 21/12/2026) no navegador, com a API de verdade (Playwright + Chromium +
// Postgres limpo, contas e senhas fictícias geradas aqui): os cartões e o nome no menu abrem as telas novas; Minha Senha (as conferências,
// a senha atual errada sem sair da tela, a troca que vale no login); Senha de Outra Pessoa (a lista sem a própria conta, as conferências, a
// senha nova que vale no login; quem não é administrador vê só o aviso); o caminho antigo saiu; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/senhas-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const senhaNova = () => 'T-' + randomBytes(12).toString('hex');

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, {});
const novaPagina = async (ctx) => {
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pg.route('https://fonts.gstatic.com/**', (r) => r.abort());
  return pg;
};
const p = await novaPagina(contexto);
const entra = async (email, senha) => (await navegador.newContext()).request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
const botao = (pg, nome) => pg.getByRole('button', { name: nome, exact: true });
const mensagem = (pg, t) => pg.getByText(t, { exact: true }).first().waitFor({ timeout: 20000 });

// Uma segunda pessoa (fictícia), para a Senha de Outra Pessoa.
const outraEmail = 'pessoa.' + Date.now() + '@exemplo.test';
const outraSenha = senhaNova();
const criada = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Pessoa Esqueceu Teste', email: outraEmail, senha: outraSenha, papel: 'usuario' }, headers: { origin: api.url } });
if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));

/* ---------- 1) Os cartões e o nome no menu abrem as telas novas ---------- */
const GRUPO = '#/configuracoes/senhas';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-senha-outra', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/senha-outra-pessoa\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Senha de Outra Pessoa abre a tela nova e o Voltar aponta para os cartões de Senhas');
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
const nomeNoMenu = p.locator('a.sidebar-user-name').first();
await nomeNoMenu.waitFor({ state: 'attached', timeout: 60000 });
ok((await nomeNoMenu.getAttribute('href')) === GRUPO + '/acessos-senhas', 'O nome da pessoa no menu leva à Minha Senha');
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-senhas', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/minha-senha\?volta=/, { timeout: 60000 });
ok(true, 'O cartão Minha Senha abre a tela nova');

/* ---------- 2) Minha Senha ---------- */
await p.getByLabel('Senha atual', { exact: true }).waitFor({ timeout: 30000 });
ok((await texto(p.locator('main'))).includes('Pelo menos 8 caracteres. Ao trocar, os outros aparelhos saem da conta.'), 'A senha mínima do servidor e o aviso dos outros aparelhos');
await botao(p, 'Trocar senha').click();
await mensagem(p, 'Informe a senha atual.');
ok(await p.evaluate(() => document.activeElement?.getAttribute('autocomplete')) === 'current-password', 'Sem a senha atual: o aviso no campo e o foco nele');
await p.getByLabel('Senha atual', { exact: true }).fill('qualquer-coisa');
await p.getByLabel('Nova senha', { exact: true }).fill('curta');
await botao(p, 'Trocar senha').click();
await mensagem(p, 'A nova senha precisa ter pelo menos 8 caracteres.');
const nova = senhaNova();
await p.getByLabel('Nova senha', { exact: true }).fill(nova);
await p.getByLabel('Repita a nova senha', { exact: true }).fill(nova + 'x');
await botao(p, 'Trocar senha').click();
await mensagem(p, 'As duas senhas novas não são iguais.');
ok(true, 'Senha curta e repetição diferente: os avisos de antes');
await p.getByLabel('Mostrar nova senha', { exact: true }).click();
ok(await p.getByLabel('Nova senha', { exact: true }).getAttribute('type') === 'text' && await p.getByLabel('Ocultar nova senha', { exact: true }).getAttribute('aria-pressed') === 'true', '"Mostrar" deixa conferir o que foi digitado');
await p.getByLabel('Repita a nova senha', { exact: true }).fill(nova);
await botao(p, 'Trocar senha').click();
await mensagem(p, 'Senha atual incorreta ou senha nova fraca demais.');
ok(/\/novo\/minha-senha/.test(p.url()), 'Senha atual errada: o aviso, e a pessoa continua na tela (não vai para a entrada)');
await p.getByLabel('Senha atual', { exact: true }).fill(api.senha);
await botao(p, 'Trocar senha').click();
await mensagem(p, 'Senha trocada. Os outros aparelhos precisam entrar de novo.');
ok(await p.getByLabel('Senha atual', { exact: true }).inputValue() === '' && await p.getByLabel('Nova senha', { exact: true }).inputValue() === '', 'Trocada: os campos ficam limpos');
ok((await entra(api.email, nova)).ok() && !(await entra(api.email, api.senha)).ok(), 'A senha nova vale no login; a de antes não');

/* ---------- 3) Senha de Outra Pessoa ---------- */
await p.goto(api.url + '/novo/senha-outra-pessoa', { waitUntil: 'load' });
const pessoa = p.getByLabel('Pessoa', { exact: true });
await pessoa.waitFor({ timeout: 30000 });
const opcoes = (await pessoa.locator('option').allTextContents()).map((t) => t.trim());
ok(opcoes[0] === 'Escolha a pessoa' && opcoes.some((t) => t === 'Pessoa Esqueceu Teste · ' + outraEmail) && !opcoes.some((t) => t.includes(api.email)), 'A lista: as contas da empresa, sem a própria');
await botao(p, 'Definir senha').click();
await mensagem(p, 'Escolha a pessoa.');
await pessoa.selectOption({ label: 'Pessoa Esqueceu Teste · ' + outraEmail });
await p.getByLabel('Nova senha', { exact: true }).fill('curta');
await botao(p, 'Definir senha').click();
await mensagem(p, 'A senha precisa ter pelo menos 8 caracteres.');
ok(true, 'Sem pessoa e senha curta: os avisos de antes');
const daOutra = senhaNova();
await p.getByLabel('Nova senha', { exact: true }).fill(daOutra);
await botao(p, 'Definir senha').click();
await mensagem(p, 'Senha de Pessoa Esqueceu Teste definida. A pessoa sai de todos os aparelhos.');
ok((await entra(outraEmail, daOutra)).ok() && !(await entra(outraEmail, outraSenha)).ok(), 'A senha definida vale no login da pessoa; a de antes não');

/* ---------- 4) Quem não é administrador ---------- */
const deles = await navegador.newContext({ viewport: { width: 390, height: 800 } });
const login = await deles.request.post(api.url + '/api/auth/sign-in/email', { data: { email: outraEmail, password: daOutra }, headers: { origin: api.url } });
ok(login.ok(), 'A pessoa entra com a senha nova');
const q = await novaPagina(deles);
await q.goto(api.url + '/novo/senha-outra-pessoa', { waitUntil: 'load' });
await q.getByRole('region', { name: 'Só o administrador' }).waitFor({ timeout: 30000 });
ok((await texto(q.locator('main'))).includes('Definir a senha de outra pessoa é ato do administrador.') && await q.getByLabel('Pessoa', { exact: true }).count() === 0, 'Sem administrador: só o aviso');
await q.goto(api.url + '/novo/minha-senha', { waitUntil: 'load' });
await q.getByLabel('Senha atual', { exact: true }).waitFor({ timeout: 30000 });
ok(true, 'Minha Senha abre para qualquer pessoa');
await deles.close();

/* ---------- 5) O caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
ok(await p.evaluate(() => ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('acessos/senhas.js')) && !document.getElementById('acessos-senha-view')), 'A tela antiga (acessos/senhas.js) saiu do site');

/* ---------- 6) Larguras e temas: sem rolagem para o lado; campos de 16 px ---------- */
const fonte = (pg) => pg.evaluate(() => Math.min(...[...document.querySelectorAll('input, select')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    const medidas = [];
    for (const rota of ['minha-senha', 'senha-outra-pessoa']) {
      await p.goto(api.url + '/novo/' + rota, { waitUntil: 'load' });
      await p.getByLabel('Nova senha', { exact: true }).waitFor({ timeout: 30000 });
      medidas.push([await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), await fonte(p)]);
    }
    ok(medidas.every(([s, f]) => s <= 0 && f >= 16), `Sem rolagem lateral e campos de 16 px: senhas ${largura}px ${tema} (${JSON.stringify(medidas)})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações das Senhas passaram.`);
