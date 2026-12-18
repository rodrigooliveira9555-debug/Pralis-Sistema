// Telas novas em React (/novo/): login, moldura, tema e larguras. Roda sobre o build (servidor/telas/dist).
// Uso: (cd servidor && npm run build:telas) && node tests/telas-novas.mjs   [NAVEGADOR=webkit para o motor do Safari]
// Um servidor mínimo serve /novo/ (com volta ao index.html, como a API) e responde /api/sessao com um perfil
// FICTÍCIO quando há o cookie "sessao-teste"; sem ele, 401. Nada vai a servidor nenhum.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'servidor', 'telas', 'dist');
if (!fs.existsSync(path.join(raiz, 'index.html'))) {
  console.error('Falta o build: rode "npm run build:telas" em servidor/.');
  process.exit(1);
}
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
const PERFIL = { usuarioId: 'u-teste', nome: 'Pessoa Teste', email: 'teste@exemplo.invalid', papel: 'administrador', permissoes: [], empresa: { id: 'e-teste', nome: 'Empresa Teste' } };

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/sessao') {
    const logado = /(?:^|;\s*)sessao-teste=1/.test(req.headers.cookie || '');
    res.writeHead(logado ? 200 : 401, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(logado ? { ok: true, data: { perfil: PERFIL } } : { title: 'Entre para continuar', status: 401, code: 'UNAUTHORIZED' }));
  }
  if (url.pathname === '/entrar.html' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<!doctype html><title>site</title><p>página do site</p>');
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
try {
  // 1) Sem sessão: vai para a tela de entrada do site, com a volta para /novo/.
  {
    const ctx = await navegador.newContext();
    const p = await ctx.newPage();
    await p.goto(base + '/novo/');
    await p.waitForURL(/entrar\.html/);
    const u = new URL(p.url());
    ok(u.searchParams.get('voltar') === '/novo/', 'sem sessão vai para entrar.html?voltar=/novo/');
    await ctx.close();
  }

  // 2) Com sessão: moldura, nome, tema e larguras.
  const ctx = await navegador.newContext();
  await ctx.addCookies([{ name: 'sessao-teste', value: '1', url: base }]);
  const p = await ctx.newPage();
  await p.goto(base + '/novo/');
  await p.getByRole('heading', { name: 'Telas novas' }).waitFor();
  ok(await p.getByText('Olá, Pessoa.').isVisible(), 'mostra o primeiro nome de quem está logado');
  // A barra de baixo do site (18/12/2026): o nome, Luz/Sombra e Sair ficam no "…".
  await p.getByRole('button', { name: 'Mais opções' }).click();
  ok((await p.locator('.usuario').textContent()) === 'Pessoa Teste', 'o "…" da barra de baixo mostra o nome completo');
  ok((await p.getByRole('link', { name: 'Voltar ao sistema' }).first().getAttribute('href')) === '/index.html', 'voltar leva ao início do sistema');

  // Tema: a mesma chave do site ("cicluz-tema").
  await p.getByRole('button', { name: /Ativar tema escuro/ }).click();
  ok((await p.evaluate(() => localStorage.getItem('cicluz-tema'))) === 'sombra', 'Sombra grava "cicluz-tema" = sombra');
  ok((await p.evaluate(() => document.documentElement.dataset.tema)) === 'sombra', 'Sombra aplica data-tema no <html>');
  await p.reload();
  await p.getByRole('heading', { name: 'Telas novas' }).waitFor();
  ok((await p.evaluate(() => document.documentElement.dataset.tema)) === 'sombra', 'o tema escolhido continua depois de recarregar');

  // Sem rolagem horizontal em 320, 390 e 1024, nos dois temas.
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
    for (const largura of [320, 390, 1024]) {
      await p.setViewportSize({ width: largura, height: 740 });
      await p.reload();
      await p.getByRole('heading', { name: 'Telas novas' }).waitFor();
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${tema}: sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `novo-${largura}-${tema}.png`), fullPage: true });
    }
  }

  // Cabeçalho na cor do menu (roxo nas telas de formulário), com o texto vazado (branco no claro).
  const cores = await p.evaluate(() => {
    const t = document.querySelector('.tela-topo');
    return { fundo: getComputedStyle(t).backgroundColor, texto: getComputedStyle(t).color };
  });
  // A última volta do laço acima foi no tema Sombra: o texto vazado é a cor da superfície escura (#222128), como no site.
  ok(cores.fundo === 'rgb(124, 58, 237)' && cores.texto === 'rgb(34, 33, 40)', 'cabeçalho na cor do menu com o texto vazado (Sombra)');

  // Volta segura: endereço de fora no ?volta= não vira link.
  await p.goto(base + '/novo/?volta=' + encodeURIComponent('https://exemplo.com'));
  await p.getByRole('heading', { name: 'Telas novas' }).waitFor();
  ok((await p.getByRole('link', { name: 'Voltar ao sistema' }).first().getAttribute('href')) === '/index.html', '?volta= de outro domínio é ignorado');
  await p.goto(base + '/novo/?volta=' + encodeURIComponent('/#/mercadorias/produtos'));
  await p.getByRole('heading', { name: 'Telas novas' }).waitFor();
  ok((await p.getByRole('link', { name: 'Voltar ao sistema' }).first().getAttribute('href')) === '/#/mercadorias/produtos', '?volta= do próprio site é respeitado');

  // Endereço que não existe: tela própria, e o botão leva à página inicial das telas novas.
  await p.goto(base + '/novo/nao-existe');
  await p.getByRole('heading', { name: 'Tela não encontrada' }).waitFor();
  await p.getByRole('button', { name: 'Ir para as telas novas' }).click();
  await p.getByRole('heading', { name: 'Telas novas' }).waitFor();
  ok(new URL(p.url()).pathname === '/novo/', 'da tela não encontrada volta para /novo/');
  await ctx.close();
} finally {
  await navegador.close();
  servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
