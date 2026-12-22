// Configurações › Diversos › Perfis Comportamentais (tela nova em React, migração entrega 19, 21/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; os seis traços com a forma de cada um; as
// características de um traço (cadastrar, conferir o nome vazio, tirar = desativa); o perfil de uma pessoa (nível e características); o
// questionário (sem responder tudo não envia; o servidor calcula o nível); a Agenda abre o questionário direto; quem não gerencia pessoas vê
// só o próprio perfil, sem mudar; o caminho antigo saiu; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/perfis-navegador.mjs; precisa do Postgres de teste). Substitui tests/perfis-telas.mjs.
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
const novaPagina = async (ctx) => {
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pg.route('https://fonts.gstatic.com/**', (r) => r.abort());
  return pg;
};
const p = await novaPagina(contexto);
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const mensagem = (pg, t) => pg.getByText(t, { exact: true }).first().waitFor({ timeout: 20000 });
const dados = async () => (await (await contexto.request.get(api.url + '/api/perfis')).json()).data;

// Uma segunda pessoa (fictícia), sem gerenciar pessoas.
const outraEmail = 'pessoa.' + Date.now() + '@exemplo.test';
const outraSenha = 'T-' + randomBytes(12).toString('hex');
const criada = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Pessoa Perfil Teste', email: outraEmail, senha: outraSenha, papel: 'usuario' }, headers: { origin: api.url } });
if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));

/* ---------- 1) O cartão abre a tela nova ---------- */
const GRUPO = '#/configuracoes/diversos';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-perfis', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/perfis-comportamentais\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Perfis Comportamentais abre a tela nova e o Voltar aponta para os cartões de Diversos');
const tracos = p.getByRole('list', { name: 'Os seis traços' });
await tracos.waitFor({ timeout: 30000 });
ok(await tracos.locator('.perfil-forma svg').count() === 6 && (await texto(tracos)).includes('Nenhuma característica: toque para cadastrar'), 'Os seis traços, cada um com a sua forma');
ok((await texto(p.locator('main'))).includes('Nada vai para a folha nem para o cadastro do colaborador.'), 'A explicação de antes');

/* ---------- 2) As características de um traço ---------- */
await botao('Características de Execução').click();
await botao('Adicionar característica').click();
await botao('Salvar').click();
await mensagem(p, 'Escreva o nome da característica 1 (ou tire a característica).');
ok(true, 'Sem nome não salva: o aviso de antes');
await p.getByLabel('Característica 1', { exact: true }).fill('Foco no resultado');
await p.getByLabel('Descrição da característica 1', { exact: true }).fill('Termina o que começa');
await botao('Adicionar característica').click();
await p.getByLabel('Característica 2', { exact: true }).fill('Mantém o ritmo');
await botao('Salvar').click();
await mensagem(p, 'Características salvas.');
ok((await texto(tracos)).includes('Foco no resultado, Mantém o ritmo') && (await texto(tracos)).includes('2 características'), 'Salvas: o traço mostra as duas');
await botao('Características de Execução').click();
await botao('Tirar característica 2').click();
await botao('Salvar').click();
await mensagem(p, 'Características salvas.');
const depois = await dados();
ok(depois.caracteristicas.some((c) => c.nome === 'Mantém o ritmo' && !c.ativa) && depois.caracteristicas.some((c) => c.nome === 'Foco no resultado' && c.ativa), 'Tirar desativa (nada se apaga no servidor)');
const foco = depois.caracteristicas.find((c) => c.nome === 'Foco no resultado');

/* ---------- 3) O perfil de uma pessoa ---------- */
await botao('Abrir o perfil de Pessoa Perfil Teste').click();
await p.getByRole('radiogroup', { name: 'Nível em Execução' }).getByRole('radio', { name: '5', exact: true }).click();
await p.getByRole('group', { name: 'Características de Execução' }).getByRole('button', { name: 'Foco no resultado' }).click();
await botao('Salvar').click();
await mensagem(p, 'Perfil salvo.');
const pessoaDepois = (await dados()).pessoas.find((x) => x.nome === 'Pessoa Perfil Teste');
ok(pessoaDepois.niveis.execucao === 5 && pessoaDepois.caracteristicaIds.join() === foco.id, 'Perfil gravado no servidor: Execução 5, Foco no resultado');
const linhaPessoa = p.getByRole('list', { name: 'Perfil das pessoas' }).getByRole('listitem').filter({ hasText: 'Pessoa Perfil Teste' });
ok((await texto(linhaPessoa)).includes('Execução 5 · 1 característica · ajustado por quem gerencia pessoas') && await linhaPessoa.getByRole('img', { name: 'Execução 5' }).count() === 1, 'A lista resume o perfil e mostra a forma do traço forte');

/* ---------- 4) O questionário ---------- */
await botao('Responder').click();
const frases = p.locator('.perfis-frase [role="radiogroup"]');
await frases.first().waitFor({ timeout: 15000 });
ok(await frases.count() === 18, 'O questionário tem as 18 frases');
await botao('Enviar respostas').click();
await mensagem(p, 'Responda todas as frases (falta: "Gosto de inventar jeitos novos de fazer as coisas.").');
ok(true, 'Sem responder tudo, não envia');
for (let i = 0; i < 18; i++) await frases.nth(i).getByRole('radio', { name: i < 3 ? '2' : '4', exact: true }).click();
await p.getByRole('group', { name: 'Características que combinam com você' }).getByRole('button', { name: 'Foco no resultado' }).click();
await botao('Enviar respostas').click();
await mensagem(p, 'Respostas enviadas. O seu perfil foi atualizado.');
const eu = (await dados()).pessoas.find((x) => x.origem === 'questionario');
ok(eu && eu.niveis.criatividade === 1 && eu.niveis.execucao === 4 && eu.caracteristicaIds.join() === foco.id, 'O servidor calculou o nível das respostas (Criatividade 1, Execução 4) com a característica marcada');
ok((await texto(p.getByRole('list', { name: 'O seu questionário' }))).includes('Pode responder de novo.'), 'O questionário aparece como respondido');

/* ---------- 5) A Agenda abre o questionário direto ---------- */
await p.goto(api.url + '/index.html#/agenda', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzAgendaRotina, null, { timeout: 60000 });
ok(!(await p.evaluate(() => 'CicluzPerfis' in window)), 'O site antigo não carrega mais a tela dos perfis');
await p.goto(api.url + '/novo/perfis-comportamentais?questionario=1', { waitUntil: 'load' });
await p.getByRole('heading', { name: 'Questionário do perfil' }).waitFor({ timeout: 30000 });
ok(await frases.first().getByRole('radio', { name: '2', exact: true }).getAttribute('aria-checked') === 'true', 'Aberta pela Agenda: já no questionário, com as respostas de antes');

/* ---------- 6) Quem não gerencia pessoas ---------- */
const deles = await navegador.newContext({ viewport: { width: 390, height: 800 } });
const login = await deles.request.post(api.url + '/api/auth/sign-in/email', { data: { email: outraEmail, password: outraSenha }, headers: { origin: api.url } });
ok(login.ok(), 'A pessoa sem gerenciar pessoas entra');
const q = await novaPagina(deles);
await q.goto(api.url + '/novo/perfis-comportamentais', { waitUntil: 'load' });
const seu = q.getByRole('list', { name: 'O seu perfil' });
await seu.waitFor({ timeout: 30000 });
ok(await seu.getByRole('listitem').count() === 1 && await q.getByRole('button', { name: 'Características de Execução' }).count() === 0 && (await texto(q.getByRole('list', { name: 'Os seis traços' }))).includes('Foco no resultado'), 'Vê só o próprio perfil e as características, sem editar os traços');
await q.getByRole('button', { name: 'Abrir o perfil de Pessoa Perfil Teste' }).click();
ok(await q.getByRole('radiogroup', { name: 'Nível em Execução' }).getByRole('radio', { name: '5', exact: true }).isDisabled() && await q.getByRole('button', { name: 'Salvar', exact: true }).count() === 0, 'O próprio perfil abre só para ver');
ok((await texto(q.locator('main'))).includes('Este é o seu perfil. Quem muda é o administrador ou quem gerencia pessoas.'), 'Com o aviso de quem muda');
const recusa = await deles.request.put(api.url + '/api/perfis/caracteristicas', { data: { caracteristicas: [] }, headers: { origin: api.url } });
ok(recusa.status() === 403, 'E o servidor recusa a mudança (403)');
await deles.close();

/* ---------- 7) O caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
ok(await p.evaluate(() => ![...document.scripts].some((s) => (s.getAttribute('src') || '').startsWith('acessos/perfis.js')) && !document.getElementById('acessos-perfis')), 'A tela antiga (acessos/perfis.js) saiu do site');

/* ---------- 8) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    const medidas = [];
    await p.goto(api.url + '/novo/perfis-comportamentais', { waitUntil: 'load' });
    await tracos.waitFor({ timeout: 30000 });
    medidas.push(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
    await botao('Abrir o perfil de Pessoa Perfil Teste').click();
    await p.getByRole('radiogroup', { name: 'Nível em Execução' }).waitFor();
    medidas.push(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
    await p.goto(api.url + '/novo/perfis-comportamentais?questionario=1', { waitUntil: 'load' });
    await frases.first().waitFor({ timeout: 30000 });
    medidas.push(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
    ok(medidas.every((s) => s <= 0), `Sem rolagem lateral: lista, pessoa e questionário ${largura}px ${tema} (${JSON.stringify(medidas)})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Perfis Comportamentais passaram.`);
