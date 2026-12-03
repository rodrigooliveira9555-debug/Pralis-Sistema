// DES - Cargos C/Salários (tela nova em React, /novo/cargos) no navegador, sobre o build (servidor/telas/dist), e o cartão
// em DES › Cadastros Geral Colaboradores do site. A API é FINGIDA, com o contrato de GET /api/dp/cargos-referencia,
// GET /api/dp/postos e GET/PUT /api/documentos (as regras estão em servidor/tests/unidade/dp-cargos.test.ts). Dados fictícios.
// Uso: (cd servidor && npm run build:telas) && node tests/cargos-telas.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..', 'servidor', 'telas', 'dist');
const dist = path.resolve(aqui, '..', 'dist');
if (!fs.existsSync(path.join(raiz, 'index.html'))) {
  console.error('Falta o build: rode "npm run build:telas" em servidor/.');
  process.exit(1);
}
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
const ADMIN = { usuarioId: 'u-teste', nome: 'Pessoa Teste', email: 'teste@exemplo.invalid', papel: 'administrador', permissoes: [], empresa: { id: 'e-teste', nome: 'Empresa Teste' } };
const SEM_SALARIO = { ...ADMIN, papel: 'usuario', permissoes: ['pessoas_visualizar'], legado: false };
const CATALOGO = [
  { nome: 'FAXINEIRO', categoria: 'CATEGORIA A', cbo: '5143-20', valor: '1.668,00', ano: '2025', titulo: 'Faxineiro' },
  { nome: 'OPERADOR DE CAIXA', categoria: 'CATEGORIA B', cbo: '4211-25', valor: '1.900,00', ano: '2025', titulo: 'Operador de caixa' },
  { nome: 'ANTIGO EXCLUIDO', categoria: 'CATEGORIA A', cbo: '', valor: '', ano: '', titulo: '' },
];
const SALARIOS = 'cicluz-salarios-vigencias-v1';
let docs;
let gravacoes;
let pedidas;
let modo; // 'ok' | 'sem-salario' | 'conflito'
const zerar = () => {
  docs = {
    'cicluz-cargos-v1': { versao: 1, valor: JSON.stringify([
      { id: 'c-rep', nome: 'Repositor Noturno', categoria: 'Loja', cbo: '5211-25', origem: 'local', icon: 'estoquista', extra: 'fica' },
      { id: 'c-bar', nome: 'Barista', categoria: 'Café', cbo: '', origem: 'local', identityMode: 'text', sigla: 'BAR' },
    ]) },
    'cicluz-cargos-referencia-v1': { versao: 1, valor: JSON.stringify({ 2: { deleted: true } }) },
    'cicluz-icon-library-v1': { versao: 1, valor: JSON.stringify({ custom: [], hidden: [], deleted: [] }) },
    [SALARIOS]: { versao: 1, valor: JSON.stringify([{ start: '2026-01-01', note: '', values: [{ key: 'ref:0', nome: 'Faxineiro', valor: 1668 }] }]) },
  };
  gravacoes = [];
  pedidas = [];
  modo = 'ok';
};
zerar();
const POSTOS = {
  lugares: [{ id: 'a1', paiId: null, nivel: 1, ordem: 0, nome: 'Loja', sigla: null, cor: null }, { id: 's1', paiId: 'a1', nivel: 2, ordem: 0, nome: 'Frente de Caixa', sigla: null, cor: null }],
  postos: [{ id: 'p1', localId: 's1', cargoId: 'ref:1', cargoNome: 'Operador de Caixa', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 3 }],
  situacao: { assunto: 'locais', situacao: 'ok', mensagem: null },
};

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
  const perfil = modo === 'sem-salario' ? SEM_SALARIO : ADMIN;
  if (url.pathname === '/api/sessao') return json(200, { ok: true, data: { perfil } });
  if (url.pathname === '/api/dp/cargos-referencia') return json(200, { ok: true, data: { cargos: CATALOGO } });
  if (url.pathname === '/api/dp/postos') return json(200, { ok: true, data: POSTOS });
  if (url.pathname === '/api/documentos' && req.method === 'GET') {
    const chaves = (url.searchParams.get('chaves') || '').split(',');
    pedidas.push(...chaves);
    return json(200, { ok: true, data: { documentos: chaves.filter((c) => docs[c]).map((chave) => ({ chave, valor: docs[chave].valor, versao: docs[chave].versao })) } });
  }
  if (url.pathname === '/api/documentos' && req.method === 'PUT') {
    let texto = '';
    req.on('data', (c) => (texto += c));
    req.on('end', () => {
      const itens = JSON.parse(texto).itens;
      if (modo === 'conflito' || itens.some((i) => i.versaoBase !== docs[i.chave].versao)) return json(409, { title: 'Conflito', status: 409, code: 'CONFLITO_DE_VERSAO' });
      for (const i of itens) {
        gravacoes.push(i);
        docs[i.chave] = { versao: docs[i.chave].versao + 1, valor: i.valor };
      }
      json(200, { ok: true, data: { documentos: itens.map((i) => ({ chave: i.chave, versao: docs[i.chave].versao })) } });
    });
    return;
  }
  // Ícones dos cargos e da padaria: os mesmos arquivos do site, na mesma origem.
  if (url.pathname === '/cargo-icones.js' || url.pathname === '/bakery-icons.js') {
    res.writeHead(200, { 'Content-Type': tipos['.js'] });
    return res.end(fs.readFileSync(path.join(dist, url.pathname.slice(1))));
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
const ultimo = (chave) => JSON.parse([...gravacoes].reverse().find((g) => g.chave === chave)?.valor ?? 'null');

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  const lista = p.getByRole('list', { name: 'Cargos' });
  const linha = (nome) => lista.getByRole('listitem').filter({ hasText: nome });
  const abrir = async () => {
    await p.goto(base + '/novo/cargos');
    await p.getByRole('heading', { name: 'DES - Cargos C/Salários' }).waitFor();
    await lista.getByText('Faxineiro', { exact: true }).waitFor();
  };
  await abrir();

  // Lista como o jobsCurrent() do site: cadastrados primeiro, referência depois; o excluído de antes fica nos inativos.
  const nomes = await lista.locator('.cargo-nome').allTextContents();
  ok(nomes.join('|') === 'Repositor Noturno|Barista|Faxineiro|Operador de Caixa', 'ordem do cadastro: ' + nomes.join('|'));
  ok((await linha('Barista').locator('.cargo-selo-sigla').textContent()) === 'BAR', 'cargo com sigla mostra os 3 caracteres');
  ok((await linha('Repositor Noturno').locator('.cargo-desenho').count()) === 1, 'cargo com ícone mostra o desenho');
  ok(await linha('Barista').getByText('CBO a conferir').isVisible(), 'sem CBO: "CBO a conferir"');
  ok(await linha('Faxineiro').getByText('R$ 1.668,00').isVisible(), 'salário vigente na linha');
  ok(await linha('Operador de Caixa').getByText('Frente de Caixa').isVisible(), 'lugar do cargo vem dos postos do Organograma');

  // Busca e categoria.
  await p.getByLabel('Buscar cargo, CBO ou categoria').fill('cafe');
  ok((await lista.getByRole('listitem').count()) === 1, 'busca sem acento acha pela categoria');
  await p.getByLabel('Buscar cargo, CBO ou categoria').fill('');
  await p.getByLabel('Categoria', { exact: true }).selectOption('Categoria A');
  ok((await lista.getByRole('listitem').count()) === 1, 'filtro de categoria');
  await p.getByLabel('Categoria', { exact: true }).selectOption('');

  // Novo cargo: sigla automática, nome arrumado, entra no FIM da lista de cadastrados.
  await p.getByRole('button', { name: 'Novo cargo' }).click();
  const janela = p.getByRole('dialog', { name: 'Novo cargo' });
  await janela.getByLabel('Nome do cargo *').fill('barista');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  ok(await janela.getByText('Já existe um cargo ativo com esse nome.').isVisible(), 'nome repetido é recusado');
  ok(gravacoes.length === 0, 'com erro nada vai ao servidor');
  await janela.getByLabel('Nome do cargo *').fill('caixa noturno');
  ok((await janela.getByLabel('Nome reduzido').inputValue()) === 'Caixa Noturno', 'nome reduzido segue o nome');
  await janela.getByText('3 caracteres', { exact: true }).click();
  ok((await janela.getByLabel('Caracteres *').inputValue()) === 'CAI', 'sigla automática: CAI para Caixa');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText('Cargo Caixa Noturno criado.').waitFor();
  const locais = ultimo('cicluz-cargos-v1');
  ok(locais.length === 3 && locais[0].id === 'c-rep' && locais[0].extra === 'fica' && locais[2].nome === 'Caixa Noturno', 'novo entra no fim e os outros ficam onde estavam');
  ok(locais[2].identityMode === 'text' && locais[2].sigla === 'CAI' && locais[2].color === '#7c3aed' && locais[2].valor === '' && typeof locais[2].id === 'string', 'novo com sigla, cor de sempre, sem salário e com id');
  ok(gravacoes[0].versaoBase === 1, 'grava com a versão que leu');

  // Editar o de referência: vira alteração por cima do catálogo, sem perder o salário de referência.
  await linha('Faxineiro').getByRole('button', { name: 'Editar Faxineiro' }).click();
  const jf = p.getByRole('dialog', { name: 'Cadastro do cargo: Faxineiro' });
  ok(await jf.getByText('R$ 1.668,00').isVisible(), 'janela mostra o salário de referência (só leitura)');
  await jf.getByLabel('Nome do cargo *').fill('Faxineiro Geral');
  ok(await jf.getByText('O salário já lançado fica gravado com o nome antigo').isVisible(), 'renomear avisa do salário gravado com o nome antigo');
  await jf.getByLabel('Nome do cargo *').fill('Faxineiro');
  await jf.getByRole('button', { name: 'Mais ícones (' }).click();
  await jf.getByLabel('Buscar ícone').fill('padeiro');
  await jf.getByRole('radio', { name: 'Padeiro · pão' }).click();
  await jf.getByLabel('Categoria', { exact: true }).fill('Limpeza');
  await jf.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText('Cargo Faxineiro salvo.').waitFor();
  const alt = ultimo('cicluz-cargos-referencia-v1');
  ok(alt['0'].deleted === false && alt['0'].data.categoria === 'Limpeza' && alt['0'].data.icon === 'padeiro' && alt['0'].data.valor === '1.668,00', 'alteração do de referência guarda o resto do catálogo: ' + JSON.stringify(alt['0']));
  ok(alt['2'].deleted === true, 'o excluído de antes continua excluído');

  // Desativar e reativar: o cargo fica no mesmo lugar do documento.
  await linha('Repositor Noturno').getByRole('button', { name: 'Desativar Repositor Noturno' }).click();
  ok(await p.getByText('Desativar Repositor Noturno? Ele sai das escolhas de cargo').isVisible(), 'pede confirmação para desativar');
  await p.getByRole('button', { name: 'Sim, desativar' }).click();
  await p.getByText('Cargo Repositor Noturno desativado.').waitFor();
  const off = ultimo('cicluz-cargos-v1');
  ok(off.length === 3 && off[0].id === 'c-rep' && off[0].inativo === true, 'desativado fica na posição 0 com a marca');
  ok((await linha('Repositor Noturno').count()) === 0, 'desativado sai da lista de ativos');
  await p.getByRole('button', { name: 'Inativos' }).click();
  const inativos = p.getByRole('list', { name: 'Cargos inativos' });
  ok((await inativos.locator('.cargo-nome').allTextContents()).join('|') === 'Repositor Noturno|Antigo Excluido', 'inativos: o desativado e o excluído de antes');
  await inativos.getByRole('button', { name: 'Reativar Repositor Noturno' }).click();
  await p.getByRole('button', { name: 'Sim, reativar' }).click();
  await p.getByText('Cargo Repositor Noturno reativado.').waitFor();
  ok(!('inativo' in ultimo('cicluz-cargos-v1')[0]), 'reativar tira a marca');
  await p.getByRole('button', { name: 'Ativos' }).click();

  // Outro aparelho gravou antes: 409 vira mensagem com Recarregar.
  modo = 'conflito';
  await linha('Barista').getByRole('button', { name: 'Desativar Barista' }).click();
  await p.getByRole('button', { name: 'Sim, desativar' }).click();
  ok(await p.getByText('Outro aparelho mudou os cargos agora').waitFor().then(() => true, () => false), 'conflito explica e pede para recarregar');
  ok(await p.getByRole('button', { name: 'Recarregar' }).isVisible(), 'botão Recarregar no conflito');
  modo = 'ok';

  // Larguras e temas, com a lista e com a janela aberta: sem rolagem horizontal.
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
    for (const largura of [390, 768, 1024, 1440]) {
      await p.setViewportSize({ width: largura, height: 800 });
      await abrir();
      let sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${tema}: lista sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `cargos-${largura}-${tema}.png`), fullPage: true });
      await linha('Barista').getByRole('button', { name: 'Editar Barista' }).click();
      const d = p.getByRole('dialog', { name: 'Cadastro do cargo: Barista' });
      await d.waitFor();
      sobra = await d.evaluate((el) => el.scrollWidth - el.clientWidth);
      ok(sobra <= 0, `${largura}px ${tema}: janela sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `cargos-janela-${largura}-${tema}.png`) });
      await d.getByRole('button', { name: 'Cancelar' }).click();
    }
  }

  // Sem a permissão de salários: o documento de salários nem é pedido; sem a coluna de salário.
  modo = 'sem-salario';
  pedidas = [];
  await abrir();
  ok(!pedidas.includes(SALARIOS), 'sem a permissão, não pede o documento de salários');
  ok((await lista.locator('.cargo-salario').count()) === 0, 'sem a permissão, sem a coluna de salário');
  await linha('Faxineiro').getByRole('button', { name: 'Editar Faxineiro' }).click();
  ok(await p.getByText('Só quem edita cargos e salários do DP vê o salário.').isVisible(), 'janela explica quem vê o salário');
  await ctx.close();

  // Site: a tela antiga saiu, o cartão abre a nova, os ícones vêm do arquivo único e o desativado sai das escolhas.
  const c2 = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await c2.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  await c2.addInitScript((v) => localStorage.setItem('cicluz-cargos-v1', v), JSON.stringify([{ id: 'x1', nome: 'Desativado Teste', origem: 'local', inativo: true }, { id: 'x2', nome: 'Ativo Teste', origem: 'local' }]));
  const s = await c2.newPage();
  s.on('pageerror', (e) => erros.push('site: ' + e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function');
  ok((await s.locator('#jobs-view, #job-edit, #job-confirm').count()) === 0 && (await s.evaluate(() => typeof window.showJobs + typeof window.editJob)) === 'undefinedundefined', 'a tela antiga saiu do site');
  const atuais = await s.evaluate(() => jobsCurrent().filter((x) => x.key.startsWith('local:')).map((x) => x.key + '=' + x.j.nome));
  ok(atuais.join('|') === 'local:1=Ativo Teste', 'jobsCurrent tira o desativado e não muda a chave do outro: ' + atuais.join('|'));
  ok(await s.evaluate(() => ['inherit', 'padeiro', 'padaria-pao'].every((id) => typeof jobIcons[id] === 'string')), 'jobIcons vem de cargo-icones.js e da padaria');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Cargos C/Salários' });
  ok((await cartao.count()) === 1, 'um cartão só de DES - Cargos C/Salários');
  ok((await cartao.locator('svg').count()) >= 1, 'cartão com ícone');
  await s.route('**/novo/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>tela nova</p>' }));
  await cartao.click();
  await s.waitForURL(/\/novo\/cargos/);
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
