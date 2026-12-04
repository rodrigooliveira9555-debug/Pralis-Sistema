// DES - Simples Colaborador (tela nova em React, /novo/colaboradores) no navegador, sobre o build (servidor/telas/dist), e o site
// lendo o cadastro do servidor (people.js) — DP bloco 04a. A API é FINGIDA, com o contrato de
// servidor/api/src/dp/colaboradores.controller.ts (as regras e o banco estão em servidor/tests/integracao/dp-colaboradores.test.ts).
// Dados fictícios; os CPFs são números de teste válidos, de ninguém.
// Uso: (cd servidor && npm run build:telas) && node tests/colaboradores-telas.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'servidor', 'telas', 'dist');
if (!fs.existsSync(path.join(raiz, 'index.html'))) {
  console.error('Falta o build: rode "npm run build:telas" em servidor/.');
  process.exit(1);
}
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
const PERFIL = { usuarioId: 'u-teste', nome: 'Pessoa Teste', email: 'teste@exemplo.invalid', papel: 'administrador', permissoes: [], empresa: { id: 'e-teste', nome: 'Empresa Teste' } };
const HOJE = '2026-12-03';
const L = (id, paiId, nivel, ordem, nome) => ({ id, paiId, nivel, ordem, nome, sigla: null, cor: null });
const P = (id, localId, cargoNome, horarioNome, vagasPrevistas) => ({ id, localId, cargoId: 'ref:' + id, cargoNome, horarioId: horarioNome ? 'h-' + id : null, horarioNome, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas });
const POSTOS = {
  lugares: [L('a1', null, 1, 0, 'Loja Teste'), L('s1', 'a1', 2, 0, 'Padaria')],
  postos: [P('pd', 's1', 'Padeiro', 'Manhã', 2), P('cx', 's1', 'Operador de Caixa', null, 1)],
  situacao: { assunto: 'locais', situacao: 'ok', mensagem: null },
};
const postoDe = (id, inicio) => {
  const posto = POSTOS.postos.find((x) => x.id === id) ?? null;
  return id ? { postoId: id, inicio, posto, localNome: posto ? 'Padaria' : null } : null;
};
const mascara = (cpf) => '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••';
const pessoa = (id, nome, situacao, cpf, postoId) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: postoDe(postoId, '2026-12-01'),
  contato: { cpfMascarado: mascara(cpf), whatsapp: '32999990001', email: null, nascimento: '1990-05-10' }, cpf,
});
let colaboradores;
let pedidos;
let podeVer;
const zerar = () => {
  colaboradores = [pessoa('c1', 'Ana Teste', 'candidato', '52998224725', 'pd'), pessoa('c2', 'Bruno Teste', 'ativo', '11144477735', 'cx')];
  pedidos = [];
  podeVer = true;
};
zerar();
const resposta = () => ({ hoje: HOJE, podeVer, podeEditar: podeVer, colaboradores: podeVer ? colaboradores : [] });

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
  if (url.pathname === '/api/sessao') return json(200, { ok: true, data: { perfil: PERFIL } });
  if (url.pathname === '/api/dp/postos') return json(200, { ok: true, data: POSTOS });
  if (url.pathname === '/api/dp/colaboradores' && req.method === 'GET') return json(200, { ok: true, data: resposta() });
  const historico = url.pathname.match(/^\/api\/dp\/colaboradores\/([^/]+)\/postos$/);
  if (historico) {
    const c = colaboradores.find((x) => x.id === historico[1]);
    return json(200, { ok: true, data: c?.posto ? [{ postoId: c.posto.postoId, inicio: c.posto.inicio, fim: null, cargoNome: c.posto.posto?.cargoNome ?? null, localNome: 'Padaria' }] : [] });
  }
  if (url.pathname.startsWith('/api/dp/colaboradores')) {
    let texto = '';
    req.on('data', (c) => (texto += c));
    req.on('end', () => {
      const corpo = JSON.parse(texto || '{}');
      const [, , , , id, acao] = url.pathname.split('/');
      pedidos.push({ metodo: req.method, id: id ?? null, acao: acao ?? null, corpo });
      if (!id && req.method === 'POST') {
        const cpf = corpo.cpf.replace(/\D/g, '');
        const outro = colaboradores.find((x) => x.cpf === cpf);
        if (outro) return json(409, { title: `Já existe cadastro com este CPF: ${outro.nome} (candidato). Abra o cadastro existente.`, status: 409, code: 'COLABORADOR_CPF_REPETIDO', details: { id: outro.id } });
        colaboradores.push({ ...pessoa('c' + (colaboradores.length + 1), corpo.nome.trim(), 'candidato', cpf, corpo.postoId), posto: postoDe(corpo.postoId, HOJE) });
        return json(201, { ok: true, data: resposta() });
      }
      const c = colaboradores.find((x) => x.id === id);
      if (!c) return json(404, { title: 'Colaborador não encontrado.', status: 404, code: 'NOT_FOUND' });
      if (corpo.versao !== c.versao) return json(409, { title: 'Versão antiga.', status: 409, code: 'COLABORADOR_VERSAO' });
      c.versao += 1;
      if (req.method === 'PUT') Object.assign(c, { nome: corpo.nome.trim(), turno: corpo.turno });
      if (acao === 'situacao') c.situacao = corpo.situacao;
      if (acao === 'posto') c.posto = postoDe(corpo.postoId, corpo.inicio);
      json(200, { ok: true, data: resposta() });
    });
    return;
  }
  if (url.pathname.startsWith('/novo/')) {
    const arquivo = path.join(raiz, url.pathname.slice('/novo/'.length));
    const existe = arquivo.startsWith(raiz) && fs.existsSync(arquivo) && fs.statSync(arquivo).isFile();
    const final = existe ? arquivo : path.join(raiz, 'index.html');
    res.writeHead(200, { 'Content-Type': tipos[path.extname(final)] || 'application/octet-stream' });
    return res.end(fs.readFileSync(final));
  }
  res.writeHead(404);
  res.end();
});
await new Promise((ok) => servidor.listen(0, ok));
const base = `http://localhost:${servidor.address().port}`;

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  const abrir = async (busca = '') => {
    await p.goto(base + '/novo/colaboradores' + busca);
    await p.getByRole('heading', { name: 'DES - Simples Colaborador' }).waitFor();
    await p.getByRole('tab', { name: /Candidatos/ }).waitFor();
  };
  const lista = () => p.locator('ul.lista').first();
  await abrir();

  // Lista por situação: candidatos primeiro; posto com cargo, horário e lugar; CPF mascarado.
  ok(await p.getByRole('tab', { name: 'Candidatos (1)' }).getAttribute('aria-selected') === 'true', 'abre em Candidatos, com a conta');
  ok(await p.getByRole('tab', { name: 'Ativos (1)' }).isVisible(), 'aba Ativos com a conta');
  ok(await lista().getByText('Ana Teste').isVisible(), 'candidato na lista');
  ok(await lista().getByText(/Padeiro · Manhã · Padaria · desde 01\/12\/2026/).isVisible(), 'posto: cargo · horário · lugar · desde');
  ok(await lista().getByText('•••.982.247-•• · Manhã').isVisible(), 'CPF mascarado e turno na linha');

  // Novo: CPF inválido não vai ao servidor; CPF repetido mostra o caminho para o cadastro existente.
  await p.getByRole('button', { name: 'Novo colaborador' }).click();
  const janela = p.getByRole('dialog', { name: 'Novo colaborador' });
  await janela.getByLabel('Nome completo *').fill('Carla Teste');
  await janela.getByLabel('CPF *').fill('52998224724');
  await janela.getByLabel('WhatsApp *').fill('32988887777');
  await janela.getByLabel('Data de nascimento *').fill('1995-02-20');
  await janela.getByRole('radio', { name: 'Tarde' }).check();
  await janela.getByRole('button', { name: 'Salvar' }).click();
  ok(await janela.getByText(/CPF/).filter({ hasText: /inválido|válido/ }).first().isVisible(), 'CPF inválido avisa no campo');
  ok(pedidos.length === 0, 'com erro nada vai ao servidor');
  ok((await janela.getByLabel('CPF *').inputValue()) === '529.982.247-24', 'CPF formatado enquanto digita');
  await janela.getByLabel('CPF *').fill('52998224725');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await janela.getByText('Já existe cadastro com este CPF: Ana Teste').waitFor();
  ok(await janela.getByRole('button', { name: 'Abrir cadastro existente' }).isVisible(), 'CPF repetido oferece abrir o existente');
  await janela.getByLabel('CPF *').fill('39053344705');
  await janela.getByRole('button', { name: 'Posto' }).click();
  await p.getByRole('dialog', { name: 'Escolher o posto' }).getByRole('radio', { name: /Operador de Caixa/ }).check();
  ok(await janela.getByText('Posto sem horário').or(janela.getByText(/sem horário/)).first().isVisible(), 'posto sem horário diz o que falta');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText('Carla Teste cadastrado como candidato.').waitFor();
  const criado = pedidos.findLast((x) => x.metodo === 'POST' && !x.id);
  ok(criado.corpo.cpf === '390.533.447-05' && criado.corpo.postoId === 'cx' && criado.corpo.turno === 'Tarde', 'POST com os campos e o posto: ' + JSON.stringify(criado.corpo));
  ok(await p.getByRole('tab', { name: 'Candidatos (2)' }).waitFor().then(() => true, () => false), 'novo candidato na conta');

  // Editar com troca de posto: grava o posto com a versão nova e a data da troca.
  await lista().getByRole('button', { name: 'Editar Ana Teste' }).click();
  const ja = p.getByRole('dialog', { name: 'Cadastro simples de Ana Teste' });
  await ja.getByText('Postos anteriores e atual (1)').waitFor();
  await ja.getByLabel('Nome completo *').fill('Ana Teste Silva');
  await ja.getByRole('button', { name: 'Posto' }).click();
  await p.getByRole('dialog', { name: 'Escolher o posto' }).getByRole('radio', { name: /Operador de Caixa/ }).check();
  await ja.getByLabel('A troca vale a partir de *').fill('2026-11-30');
  await ja.getByRole('button', { name: 'Salvar' }).click();
  ok(await ja.getByText('Use uma data entre 01/12/2026 e hoje.').isVisible(), 'troca antes do posto atual é recusada na tela');
  await ja.getByLabel('A troca vale a partir de *').fill('2026-12-02');
  await ja.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText('Cadastro de Ana Teste Silva salvo.').waitFor();
  const [put, posto] = pedidos.slice(-2);
  ok(put.metodo === 'PUT' && put.corpo.versao === 1, 'PUT com a versão lida');
  ok(posto.acao === 'posto' && posto.corpo.versao === 2 && posto.corpo.inicio === '2026-12-02' && posto.corpo.postoId === 'cx', 'posto com a versão nova e a data: ' + JSON.stringify(posto.corpo));

  // Cancelar candidatura pede confirmação e manda a versão.
  await lista().getByRole('button', { name: 'Cancelar candidatura Carla Teste' }).click();
  ok(await p.getByText(/Cancelar a candidatura de Carla Teste\?/).isVisible(), 'pede confirmação');
  await p.getByRole('button', { name: 'Sim, cancelar' }).click();
  await p.getByText('Candidatura de Carla Teste cancelada.').waitFor();
  ok(pedidos.at(-1).acao === 'situacao' && pedidos.at(-1).corpo.situacao === 'cancelado', 'situação cancelado no servidor');
  ok(await p.getByRole('tab', { name: 'Cancelados (1)' }).isVisible(), 'vai para Cancelados');

  // Outro aparelho mudou antes: mensagem com Recarregar.
  colaboradores.find((x) => x.id === 'c2').versao = 9;
  await p.getByRole('tab', { name: /Ativos/ }).click();
  await lista().getByRole('button', { name: 'Inativar Bruno Teste' }).click();
  await p.getByRole('button', { name: 'Sim, inativar' }).click();
  ok(await p.getByText('Outro aparelho mudou este cadastro agora').waitFor().then(() => true, () => false), 'conflito de versão explica');
  ok(await p.getByRole('button', { name: 'Recarregar' }).isVisible(), 'botão Recarregar');

  // Vindo do site com ?id=: abre o cadastro daquela pessoa.
  await abrir('?id=c2&volta=%2F%23%2Fsaidas-despesas');
  ok(await p.getByRole('dialog', { name: 'Cadastro simples de Bruno Teste' }).isVisible(), '?id= abre a janela da pessoa');
  ok((await p.getByRole('dialog', { name: 'Cadastro simples de Bruno Teste' }).getByLabel('CPF *').getAttribute('readonly')) !== null, 'CPF travado fora de candidato');

  // Larguras e temas, com a lista e com a janela aberta: sem rolagem horizontal.
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
    for (const largura of [390, 768, 1024, 1440]) {
      await p.setViewportSize({ width: largura, height: 800 });
      await abrir();
      let sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${tema}: lista sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `colaboradores-${largura}-${tema}.png`), fullPage: true });
      await lista().getByRole('button', { name: /^Editar / }).first().click();
      const d = p.getByRole('dialog', { name: /Cadastro simples de/ });
      await d.waitFor();
      sobra = await d.evaluate((el) => el.scrollWidth - el.clientWidth);
      ok(sobra <= 0, `${largura}px ${tema}: janela sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `colaboradores-janela-${largura}-${tema}.png`) });
      await d.getByRole('button', { name: 'Cancelar' }).click();
    }
  }

  // Sem permissão de ver pessoas: aviso, sem lista e sem "Novo".
  podeVer = false;
  await p.goto(base + '/novo/colaboradores');
  await p.getByText('Você não tem acesso ao cadastro de pessoas.').waitFor();
  ok((await p.getByRole('button', { name: 'Novo colaborador' }).count()) === 0, 'sem permissão: sem botão Novo');
  await ctx.close();

  // Site: a tela antiga saiu, o cartão abre a nova, e o cadastro do aparelho é refeito pelo servidor.
  zerar();
  const c2 = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await c2.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  await c2.addInitScript((v) => { if (!localStorage.getItem('cicluz-pessoas-v1')) localStorage.setItem('cicluz-pessoas-v1', v); }, JSON.stringify({
    version: 1,
    people: [
      { id: 'demo-1', name: 'Demonstração', status: 'ATIVO', demo: true },
      { id: 'fora', name: 'Só no aparelho', status: 'CANDIDATO' },
      { id: 'c1', name: 'Nome antigo', status: 'CANDIDATO', trial: { start: '2026-12-01', end: '2026-12-30' } },
    ],
    exams: [],
    companies: [],
  }));
  const s = await c2.newPage();
  s.on('pageerror', (e) => erros.push('site: ' + e.message));
  const pedidosSite = [];
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/colaboradores**', async (r) => {
    const req = r.request();
    if (req.method() !== 'GET') pedidosSite.push({ url: new URL(req.url()).pathname, corpo: req.postDataJSON() });
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: resposta() }) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && window.CicluzPeople);
  await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Bruno Teste'));
  const doAparelho = await s.evaluate(() => window.CicluzPeople.get().people.map((x) => ({ id: x.id, name: x.name, status: x.status, postoId: x.postoId, trial: !!x.trial, simple: x.simple && x.simple.status })));
  ok(doAparelho.map((x) => x.id).join(',') === 'c1,c2', 'só quem está no servidor fica (sem demonstração e sem o "só no aparelho"): ' + doAparelho.map((x) => x.id).join(','));
  ok(doAparelho[0].name === 'Ana Teste' && doAparelho[0].trial && doAparelho[0].simple === 'ok', 'nome vem do servidor e as etapas do aparelho ficam');
  ok(doAparelho[1].status === 'ATIVO' && doAparelho[1].postoId === 'cx', 'situação e posto vêm do servidor');
  const sel = await s.evaluate(() => window.CicluzPeople.selectable().map((x) => x.id + ':' + x.jobName + ':' + x.postoId));
  ok(sel.join('|') === 'c2:Operador de Caixa:cx', 'escolhas de pessoa: ativos e inativos com o cargo do posto: ' + sel.join('|'));
  await s.evaluate(() => window.CicluzPeople.vincularPosto('c2', 'pd'));
  ok(pedidosSite.at(-1)?.url === '/api/dp/colaboradores/c2/posto' && pedidosSite.at(-1).corpo.postoId === 'pd' && pedidosSite.at(-1).corpo.versao === 1, 'vincular posto pelo site chama a API com a versão: ' + JSON.stringify(pedidosSite.at(-1)));
  ok((await s.locator('#cadastro-simples').count()) === 0 && (await s.locator('#back-simple').count()) === 0, 'formulário simples antigo saiu do site');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Simples Colaborador' });
  ok((await cartao.count()) === 1, 'um cartão só de DES - Simples Colaborador');
  ok((await cartao.locator('svg').count()) >= 1, 'cartão com ícone');
  await s.route('**/novo/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>tela nova</p>' }));
  await cartao.click();
  await s.waitForURL(/\/novo\/colaboradores/);
  ok(new URL(s.url()).searchParams.get('volta') === '/#/saidas-despesas/cadastros-geral-colaboradores', 'a volta é a lista do menu: ' + new URL(s.url()).searchParams.get('volta'));
  await c2.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  servidor.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
