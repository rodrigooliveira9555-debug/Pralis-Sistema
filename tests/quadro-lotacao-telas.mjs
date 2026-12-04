// DES - Quadro de Lotação (tela nova em React, /novo/quadro-lotacao) no navegador, sobre o build (servidor/telas/dist), e o cartão
// em DES › Relatórios do site. A API é FINGIDA, com o contrato de servidor/api/src/dp/postos.controller.ts (o contrato e as regras do
// banco estão em servidor/tests/integracao/dp-postos.test.ts). As pessoas vêm de GET /api/dp/colaboradores (bloco 04a). Dados fictícios.
// Uso: (cd servidor && npm run build:telas) && node tests/quadro-lotacao-telas.mjs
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
const L = (id, paiId, nivel, ordem, nome) => ({ id, paiId, nivel, ordem, nome, sigla: null, cor: null });
const P = (id, localId, cargoId, cargoNome, horarioId, horarioNome, vagasPrevistas) => ({ id, localId, cargoId, cargoNome, horarioId, horarioNome, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas });
const DADOS = {
  lugares: [L('a1', null, 1, 0, 'Loja'), L('s2', 'a1', 2, 1, 'Padaria'), L('s1', 'a1', 2, 0, 'Caixa')],
  postos: [
    P('m', 's1', 'ref:3', 'Operador de Caixa', 'hr-m', 'Manhã', 2),
    P('t', 's1', 'ref:3', 'Operador de Caixa', 'hr-t', 'Tarde', 1),
    P('pd', 's2', 'cg-1', null, null, null, 0),
  ],
  situacao: { assunto: 'locais', situacao: 'ok', mensagem: null },
};
let modo = 'ok'; // 'ok' | 'sem-acesso' | 'falha'
const C = (id, situacao, postoId) => ({ id, nome: 'Pessoa ' + id, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: postoId ? { postoId, inicio: '2026-12-01', posto: null, localNome: null } : null, contato: null, cpf: null });
let pessoas = [];

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
  if (url.pathname === '/api/sessao') return json(200, { ok: true, data: { perfil: PERFIL } });
  if (url.pathname === '/api/dp/postos') {
    if (modo === 'sem-acesso') return json(403, { title: 'Sem permissão', status: 403, code: 'FORBIDDEN' });
    return json(200, { ok: true, data: modo === 'falha' ? { ...DADOS, situacao: { assunto: 'locais', situacao: 'falha', mensagem: 'Posto 1 de Caixa: id pt-1 repetido' } } : DADOS });
  }
  if (url.pathname === '/api/dp/colaboradores') return json(200, { ok: true, data: { hoje: '2026-12-03', podeVer: true, podeEditar: false, colaboradores: pessoas } });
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
// Ocupa quem está ATIVO com o posto aberto; inativo e candidato no mesmo posto não contam.
const PESSOAS = [C('1', 'ativo', 'm'), C('2', 'ativo', 'm'), C('3', 'ativo', 't'), C('4', 'inativo', 'm'), C('5', 'candidato', 't'), C('6', 'ativo', null)];

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(base + '/novo/quadro-lotacao');
  await p.getByRole('heading', { name: 'DES - Quadro de Lotação' }).waitFor();

  // Sem colaboradores no servidor: tudo em 0, sem aviso de aparelho.
  await p.getByRole('heading', { name: 'Loja › Caixa' }).waitFor();
  ok((await p.getByRole('img', { name: '0 de 2 vagas ocupadas' }).count()) === 1, 'sem colaboradores: 0 de 2');
  ok((await p.getByText('Este aparelho').count()) === 0, 'nada fala mais em cadastro do aparelho');

  // Com colaboradores: conta pelo posto aberto de cada um.
  pessoas = PESSOAS;
  await p.reload();
  await p.getByRole('heading', { name: 'Loja › Caixa' }).waitFor();
  const caixa = p.getByRole('list', { name: 'Loja › Caixa' });
  ok(await caixa.getByRole('img', { name: '2 de 2 vagas ocupadas' }).isVisible(), 'manhã: 2 de 2 (inativo no mesmo posto não conta)');
  ok(await caixa.getByRole('img', { name: '1 de 1 vaga ocupada' }).isVisible(), 'tarde: 1 de 1 (candidato não conta)');
  ok((await caixa.getByText('Completo').count()) === 2, 'os dois postos do caixa completos');
  ok(await p.getByText('Cargo fora do cadastro').isVisible() && await p.getByText('Sem vaga prevista').isVisible(), 'cargo sem nome e posto sem vaga aparecem claros');
  const titulos = await p.locator('main h2').allTextContents();
  ok(titulos.join('|') === 'Resumo|Loja › Caixa|Loja › Padaria', 'grupos na ordem da árvore: ' + titulos.join('|'));
  const numeros = await p.locator('.lotacao-numero strong').allTextContents();
  ok(numeros.join(',') === '3,3,0,0', 'resumo: 3 previstas, 3 pessoas, 0 faltam, 0 acima: ' + numeros.join(','));

  // Larguras e temas: sem rolagem horizontal.
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
    for (const largura of [390, 768, 1024, 1440]) {
      await p.setViewportSize({ width: largura, height: 800 });
      await p.reload();
      await p.getByRole('heading', { name: 'Loja › Caixa' }).waitFor();
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${tema}: sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `quadro-lotacao-${largura}-${tema}.png`), fullPage: true });
    }
  }

  // Projeção em falha: avisa que os dados são da última versão boa.
  modo = 'falha';
  await p.reload();
  ok(await p.getByText('Os lugares no servidor estão na última versão boa').waitFor().then(() => true, () => false), 'falha da projeção aparece com a mensagem');

  // Sem acesso: mensagem clara, sem "Tentar de novo".
  modo = 'sem-acesso';
  await p.reload();
  await p.getByRole('alert').waitFor();
  ok(await p.getByText('Você não tem acesso ao quadro de lotação').isVisible(), 'sem acesso explica o que pedir');
  ok((await p.getByRole('button', { name: 'Tentar de novo' }).count()) === 0, 'sem acesso não oferece "Tentar de novo"');
  await ctx.close();

  // Cartão em DES › Relatórios do site abre a tela nova.
  const c2 = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await c2.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await c2.newPage();
  s.on('pageerror', (e) => erros.push('site: ' + e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); menuBack(2, 'Relatórios')(); });
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Quadro de Lotação' });
  ok((await cartao.count()) === 1, 'cartão DES - Quadro de Lotação em DES › Relatórios');
  ok((await cartao.locator('svg circle').count()) === 1, 'cartão com o ícone próprio');
  await s.route('**/novo/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>tela nova</p>' }));
  await cartao.click();
  await s.waitForURL(/\/novo\/quadro-lotacao/);
  ok(new URL(s.url()).searchParams.get('volta') === '/#/saidas-despesas/relatorios', 'a volta é a lista de Relatórios: ' + new URL(s.url()).searchParams.get('volta'));
  await c2.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  servidor.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
