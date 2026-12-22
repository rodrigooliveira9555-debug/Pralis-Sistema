// Agenda · Atividades › Desempenho (tela nova em React, migração da Agenda parte 1, 22/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): a aba Desempenho da Agenda antiga abre a tela nova e o Voltar traz de volta;
// o administrador vê a equipe, cada um vê o seu; os atalhos do período e as datas; o período ao contrário é recusado; o caminho antigo
// saiu; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/agenda-desempenho-navegador.mjs; precisa do Postgres de teste)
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
await api.entrar(contexto, {});
const pedir = async (metodo, caminho, data, ctx = contexto) => {
  const r = await ctx.request.fetch(api.url + caminho, { method: metodo, data, headers: { origin: api.url } });
  if (!r.ok()) throw new Error(metodo + ' ' + caminho + ': ' + r.status() + ' ' + (await r.text()));
  return (await r.json()).data;
};
const novaPagina = async (ctx) => {
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pg.route('https://fonts.gstatic.com/**', (r) => r.abort());
  return pg;
};

/* ---------- Dados fictícios: a Agenda no servidor, uma segunda pessoa e duas tarefas de hoje ---------- */
const eu = (await pedir('GET', '/api/sessao')).perfil;
await pedir('POST', '/api/agenda/transferencia', { documentoVersao: null, gestorSemCriador: eu.usuarioId });
const email = 'pessoa.' + Date.now() + '@exemplo.test';
const senha = 'T-' + randomBytes(12).toString('hex');
const outra = await pedir('POST', '/api/usuarios', { nome: 'Pessoa Desempenho Teste', email, senha, papel: 'usuario' });
const d = new Date();
const hoje = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const tarefa = (n, responsavel) => ({
  id: 'ag-desempenho-teste-' + n, vinculoRef: 'compras:oc:desempenho-teste-' + n, vinculoTela: '#/saidas-mercadorias/lancamentos/compras-solicitacao',
  vinculoTitulo: 'MER - Pedido de Compra', titulo: 'Tarefa de teste ' + n, data: hoje, hora: '', responsaveis: [responsavel],
});
await pedir('POST', '/api/agenda/tarefas-de-tela', tarefa(1, eu.usuarioId));
await pedir('POST', '/api/agenda/tarefas-de-tela', tarefa(2, outra.id));
await pedir('POST', '/api/agenda/tarefas-de-tela/concluir', { vinculoRef: 'compras:oc:desempenho-teste-1' });

const p = await novaPagina(contexto);
const cartao = (nome) => p.getByRole('region', { name: nome, exact: true });

/* ---------- 1) A aba da Agenda antiga abre a tela nova ---------- */
await p.goto(api.url + '/index.html#/agenda/agenda', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzAgenda && window.CicluzAgendaDados && window.CicluzAgendaDados.situacao === 'servidor', null, { timeout: 60000 });
await p.evaluate(() => { document.dispatchEvent(new Event('cicluz-close-menu')); window.CicluzAgenda.abrir(''); });
await p.locator('#agenda-view .compras-abas').getByText('Desempenho', { exact: true }).click();
await p.waitForURL(/\/novo\/agenda-desempenho\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html#/agenda/agenda', 'A aba Desempenho abre a tela nova, e o Voltar aponta para a Agenda');
await cartao(eu.nome).waitFor({ timeout: 30000 });

/* ---------- 2) O administrador vê a equipe ---------- */
ok(await p.getByRole('heading', { name: 'Desempenho da equipe' }).count() === 1, 'O administrador vê "Desempenho da equipe"');
ok(await p.locator('.desempenho-cartao').count() === 2 && await cartao('Pessoa Desempenho Teste').count() === 1, 'Um cartão por pessoa com compromisso no período');
const meu = await texto(cartao(eu.nome));
ok(meu.includes('1 compromisso recebido') && meu.includes('100%') && meu.includes('no prazo'), 'Concluída no prazo: 100% no prazo');
const dela = await texto(cartao('Pessoa Desempenho Teste'));
ok(dela.includes('—') && dela.includes('nada concluído'), 'Nada concluído: "—" e "nada concluído"');
ok(await cartao('Pessoa Desempenho Teste').getByRole('img', { name: '0 no prazo, 0 fora do prazo, 0 não feitas, 1 em aberto' }).count() === 1, 'A barra diz as quatro partes ao leitor de tela');
ok(await cartao(eu.nome).locator('.desempenho-indicador').count() === 4 && meu.includes('Resposta média') && meu.includes('Fora do expediente'), 'Os quatro indicadores e a linha de apoio');

/* ---------- 3) O período ---------- */
const atalho = (nome) => p.getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: nome, exact: true });
ok(await atalho('Este mês').getAttribute('aria-checked') === 'true' && await p.getByLabel('De', { exact: true }).inputValue() === hoje.slice(0, 8) + '01', 'Começa em "Este mês", do dia 1');
await atalho('Mês passado').click();
await p.getByText('Nada no período.', { exact: true }).waitFor({ timeout: 20000 });
ok(await p.locator('.desempenho-cartao').count() === 0, 'Mês passado: nada no período');
await atalho('Últimos 7 dias').click();
await cartao(eu.nome).waitFor({ timeout: 20000 });
ok(await p.getByLabel('Até', { exact: true }).inputValue() === hoje, 'Últimos 7 dias: até hoje');
await p.getByLabel('De', { exact: true }).fill('2030-01-02');
await p.getByLabel('Até', { exact: true }).fill('2030-01-01');
await p.getByText('O fim do período deve ser depois do início.', { exact: true }).waitFor({ timeout: 20000 });
ok(await atalho('Últimos 7 dias').getAttribute('aria-checked') === 'false', 'Datas à mão: o atalho sai, e o período ao contrário é recusado antes de pedir');

/* ---------- 4) Cada pessoa vê o seu ---------- */
const deles = await navegador.newContext({ viewport: { width: 390, height: 800 } });
await deles.request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
const q = await novaPagina(deles);
await q.goto(api.url + '/novo/agenda-desempenho', { waitUntil: 'load' });
await q.getByRole('region', { name: 'Pessoa Desempenho Teste', exact: true }).waitFor({ timeout: 30000 });
ok(await q.getByRole('heading', { name: 'O seu desempenho' }).count() === 1 && await q.locator('.desempenho-cartao').count() === 1, 'Quem não é administrador vê só o próprio cartão');
await deles.close();

/* ---------- 5) O caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzAgendaRotina, null, { timeout: 60000 });
ok(await p.evaluate(() => !('renderDesempenho' in window.CicluzAgendaRotina)), 'O desenho antigo do Desempenho (rotina.js) saiu do site');

/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/agenda-desempenho', { waitUntil: 'load' });
    await cartao(eu.nome).waitFor({ timeout: 30000 });
    const lateral = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok(lateral <= 0 && fonte >= 16, `Sem rolagem lateral e campos de 16 px: desempenho ${largura}px ${tema} (${lateral}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do Desempenho da Agenda passaram.`);
