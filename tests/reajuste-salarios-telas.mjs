// DES - Atualização Salários Dissídio Coletivo (tela nova em React, /novo/reajuste-salarios) no navegador, sobre o build
// (servidor/telas/dist), e o cartão em DES › Cadastros Geral Colaboradores do site. A API é FINGIDA, com o contrato de
// GET /api/cargos e GET/PUT /api/documentos (as regras estão em servidor/tests/unidade/dp-reajuste.test.ts e a consulta do
// salário vigente em servidor/tests/integracao/dp-reajuste.test.ts). Dados fictícios.
// Uso: (cd servidor && npm run build:telas) && node tests/reajuste-salarios-telas.mjs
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
const ADMIN = { usuarioId: 'u-teste', nome: 'Pessoa Teste', email: 'teste@exemplo.invalid', papel: 'administrador', permissoes: [], empresa: { id: 'e-teste', nome: 'Empresa Teste' } };
const SEM_ACESSO = { ...ADMIN, papel: 'usuario', permissoes: ['pessoas_visualizar'], legado: false };
const CARGOS = [
  { chave: 'ref:0', nome: 'FAXINEIRO', categoria: 'CATEGORIA A', cbo: '5143-20' },
  { chave: 'ref:1', nome: 'OPERADOR DE CAIXA', categoria: 'CATEGORIA B', cbo: '4211-25' },
  { chave: 'local:0', nome: 'Confeiteiro Chefe', categoria: null, cbo: null },
];
const CHAVE = 'cicluz-salarios-vigencias-v1';
let documento;
let versao;
let gravacoes;
let modo; // 'ok' | 'sem-acesso' | 'conflito'
const zerar = () => {
  documento = [
    { start: '2026-01-01', note: '', values: [{ key: 'ref:0', nome: 'Faxineiro', valor: 1668 }, { key: 'ref:1', nome: 'Operador de Caixa', valor: 1900 }] },
    { estranho: true }, // item fora do formato: a conta ignora, mas a gravação não pode apagar
  ];
  versao = 1;
  gravacoes = [];
  modo = 'ok';
};
zerar();

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
  if (url.pathname === '/api/sessao') return json(200, { ok: true, data: { perfil: modo === 'sem-acesso' ? SEM_ACESSO : ADMIN } });
  if (url.pathname === '/api/cargos') return json(200, { ok: true, data: { cargos: CARGOS, situacao: { assunto: 'cargos', situacao: 'ok', mensagem: null } } });
  if (url.pathname === '/api/documentos' && req.method === 'GET') {
    const pedidas = (url.searchParams.get('chaves') || '').split(',');
    const docs = pedidas.includes(CHAVE) ? [{ chave: CHAVE, valor: JSON.stringify(documento), versao, atualizadoEm: '2026-12-03T12:00:00.000Z' }] : [];
    return json(200, { ok: true, data: { documentos: docs } });
  }
  if (url.pathname === '/api/documentos' && req.method === 'PUT') {
    let texto = '';
    req.on('data', (c) => (texto += c));
    req.on('end', () => {
      const item = JSON.parse(texto).itens[0];
      if (modo === 'conflito' || item.versaoBase !== versao) return json(409, { title: 'Conflito', status: 409, code: 'CONFLITO_DE_VERSAO' });
      gravacoes.push(item);
      documento = JSON.parse(item.valor);
      versao++;
      json(200, { ok: true, data: { documentos: [{ chave: CHAVE, versao }] } });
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
const campo = (p, nome) => p.getByRole('textbox', { name: `Novo salário de ${nome}` });

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  const abrir = async () => {
    await p.goto(base + '/novo/reajuste-salarios');
    await p.getByRole('heading', { name: 'DES - Atualização Salários Dissídio Coletivo' }).waitFor();
  };
  await abrir();

  // Cargos com o nome do site ("FAXINEIRO" → "Faxineiro") e o salário de hoje.
  const lista = p.getByRole('list', { name: 'Novo salário por cargo' });
  await lista.getByText('Faxineiro', { exact: true }).waitFor();
  ok(await lista.getByText('R$ 1.668,00 desde 01/01/2026').isVisible(), 'mostra o salário de hoje com a data');
  ok(await lista.getByText('Sem salário lançado').isVisible(), 'cargo sem lançamento diz que não tem');

  // Enter confirma e pula para o próximo cargo; no último vai para "Salvar atualização".
  await campo(p, 'Faxineiro').fill('1800');
  await campo(p, 'Faxineiro').press('Enter');
  const focado = () => p.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent);
  ok((await focado()) === 'Novo salário de Operador de Caixa', 'Enter vai para o próximo cargo');
  await p.keyboard.press('Enter');
  ok((await focado()) === 'Novo salário de Confeiteiro Chefe', 'Enter de novo, o seguinte');
  await p.keyboard.press('Enter');
  ok((await focado()) === 'Salvar atualização', 'no último, Enter vai para Salvar atualização');
  ok(gravacoes.length === 0, 'Enter não grava sozinho');
  ok(await lista.getByText('+7,91%').isVisible(), 'mostra a variação em % (1.668 → 1.800)');

  // Percentual: preenche só os vazios com salário × %, em centavos (1.900,00 × 1,055 = 2.004,50).
  await p.getByLabel('Percentual (opcional)').fill('5,5');
  await p.getByRole('button', { name: 'Preencher vazios' }).click();
  ok((await campo(p, 'Operador de Caixa').inputValue()) === '2.004,50', 'percentual preenche o vazio com centavos');
  ok((await campo(p, 'Faxineiro').inputValue()) === '1800', 'percentual não mexe no que foi digitado');
  ok((await campo(p, 'Confeiteiro Chefe').inputValue()) === '', 'cargo sem salário fica vazio');

  // Regras: data repetida, redução bloqueada, retroativa avisa.
  await p.getByLabel('Início da vigência').fill('2026-01-01');
  await p.getByRole('button', { name: 'Salvar atualização' }).click();
  ok(await p.getByText('Já existe uma atualização com início em 01/01/2026').isVisible(), 'data repetida é recusada');
  await p.getByLabel('Início da vigência').fill('2020-01-01');
  ok(await p.getByText('Retroativa: começa em 01/01/2020').isVisible(), 'data no passado mostra o aviso de retroativa');
  await p.getByLabel('Início da vigência').fill('2099-01-01');
  await campo(p, 'Faxineiro').fill('1.500,00');
  await p.getByRole('button', { name: 'Salvar atualização' }).click();
  ok(await lista.getByText('Redução de salário não é permitida (CF art. 7º, VI)').isVisible(), 'redução bloqueada na linha do cargo');
  ok(gravacoes.length === 0, 'com erro nada vai ao servidor');

  // Grava: confirmação primeiro; o documento inteiro volta com o item novo no fim (o estranho fica).
  await campo(p, 'Faxineiro').fill('1.800,00');
  await p.getByLabel('Motivo (opcional)').fill('Convenção teste');
  await p.getByRole('button', { name: 'Salvar atualização' }).click();
  ok(await p.getByText('Gravar 2 cargos a partir de 01/01/2099?').isVisible(), 'pede confirmação com quantos cargos e a data');
  ok(gravacoes.length === 0, 'o primeiro toque só confere');
  await p.getByRole('button', { name: 'Sim, gravar' }).click();
  await p.getByText('Atualização de 01/01/2099 gravada: 2 cargos.').waitFor();
  const gravado = JSON.parse(gravacoes[0].valor);
  ok(gravacoes.length === 1 && gravacoes[0].chave === 'cicluz-salarios-vigencias-v1' && gravacoes[0].versaoBase === 1, 'grava o documento de salários com a versão que leu');
  ok(gravado.length === 3 && gravado[1].estranho === true, 'o que já estava no documento fica como estava');
  ok(JSON.stringify(gravado[2]) === JSON.stringify({ start: '2099-01-01', note: 'Convenção teste', values: [{ key: 'ref:0', nome: 'Faxineiro', valor: 1800 }, { key: 'ref:1', nome: 'Operador de Caixa', valor: 2004.5 }] }), 'item novo com chave, nome do site e valor: ' + JSON.stringify(gravado[2]));
  const historico = p.getByRole('list', { name: 'Atualizações registradas' });
  ok((await historico.locator('summary').first().textContent()).includes('01/01/2099'), 'a nova aparece primeiro no histórico');
  ok((await campo(p, 'Faxineiro').inputValue()) === '', 'os campos limpam depois de gravar');

  // Outro aparelho gravou antes: 409 vira mensagem com Recarregar.
  modo = 'conflito';
  await p.getByLabel('Início da vigência').fill('2099-06-01');
  await campo(p, 'Faxineiro').fill('1.900,00');
  await p.getByRole('button', { name: 'Salvar atualização' }).click();
  await p.getByRole('button', { name: 'Sim, gravar' }).click();
  ok(await p.getByText('Outro aparelho gravou salários agora').waitFor().then(() => true, () => false), 'conflito explica e pede para recarregar');
  ok(await p.getByRole('button', { name: 'Recarregar' }).isVisible(), 'botão Recarregar no conflito');
  modo = 'ok';

  // Busca e A–Z (vieram da tela antiga).
  await abrir();
  await p.getByLabel('Buscar cargo').fill('caixa');
  ok((await lista.getByRole('listitem').count()) === 1 && (await lista.getByText('Operador de Caixa').isVisible()), 'busca mostra só o cargo procurado');
  await p.getByLabel('Buscar cargo').fill('');
  await p.getByRole('button', { name: 'Ordenar A–Z' }).click();
  const nomes = await lista.locator('.item-principal strong').allTextContents();
  ok(nomes.join('|') === 'Confeiteiro Chefe|Faxineiro|Operador de Caixa', 'A–Z: ' + nomes.join('|'));

  // Larguras e temas: sem rolagem horizontal.
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
    for (const largura of [390, 768, 1024, 1440]) {
      await p.setViewportSize({ width: largura, height: 800 });
      await abrir();
      await lista.getByText('Faxineiro', { exact: true }).waitFor();
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${tema}: sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `reajuste-${largura}-${tema}.png`), fullPage: true });
    }
  }

  // Sem a permissão de salários: mensagem clara, sem "Tentar de novo".
  modo = 'sem-acesso';
  await p.goto(base + '/novo/reajuste-salarios');
  await p.getByRole('alert').waitFor();
  ok(await p.getByText('Você não tem acesso aos salários').isVisible(), 'sem acesso explica o que pedir');
  ok((await p.getByRole('button', { name: 'Tentar de novo' }).count()) === 0, 'sem acesso não oferece "Tentar de novo"');
  await ctx.close();

  // Site: o cartão abre a tela nova, a antiga não existe mais e o salário vigente continua aparecendo em Cargos.
  const c2 = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await c2.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  await c2.addInitScript((v) => localStorage.setItem('cicluz-salarios-vigencias-v1', v), JSON.stringify([{ start: '2026-01-01', note: '', values: [{ key: 'ref:0', nome: 'Faxineiro', valor: 1800 }] }]));
  const s = await c2.newPage();
  s.on('pageerror', (e) => erros.push('site: ' + e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function');
  ok((await s.locator('#salary-view').count()) === 0 && (await s.evaluate(() => typeof window.showSalaryUpdate)) === 'undefined', 'a tela antiga saiu do site');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  const vigenteNoSite = await s.evaluate(() => jobsCurrent().find((x) => x.key === 'ref:0')?.j.valor);
  ok(vigenteNoSite === '1.800,00', 'DES - Cargos C/Salários continua lendo o salário vigente do documento: ' + vigenteNoSite);
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Atualização Salários Dissídio Coletivo' });
  ok((await cartao.count()) === 1, 'um cartão só de DES - Atualização Salários Dissídio Coletivo');
  ok((await cartao.locator('path[d^="M12 3v18"]').count()) >= 1, 'cartão com o ícone de cifrão');
  await s.route('**/novo/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>tela nova</p>' }));
  await cartao.click();
  await s.waitForURL(/\/novo\/reajuste-salarios/);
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
