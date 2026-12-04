// DES - Parâmetros do DP (tela nova em React, /novo/parametros-dp) no navegador, sobre o build (servidor/telas/dist).
// A API é FINGIDA aqui, com o mesmo contrato de servidor/api/src/dp/parametros.controller.ts (o contrato e as regras do banco
// estão em servidor/tests/integracao/dp-parametros.test.ts). Confere: lista por grupo, nova vigência agendada, regra do passado
// na tela, cancelar agendamento com confirmação, quem só vê, sem acesso, e larguras 390/768/1024/1440 nos dois temas.
// Uso: (cd servidor && npm run build:telas) && node tests/parametros-dp-telas.mjs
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
const HOJE = '2026-12-03';
const PADROES = {
  tolerancia_marcacao_min: 5, tolerancia_dia_min: 10, aviso_atraso_min: 10, aviso_falta_min: 30, reincidencia_leve_meses: 6,
  reincidencia_media_meses: 12, reincidencia_grave_meses: 12, desconto_uniforme_danificado_pct: 50, desconto_uniforme_nao_devolvido_pct: 100,
};
let vigencias = [];
let modo = 'edita'; // 'edita' | 've' | 'sem-acesso'

function resposta() {
  return {
    hoje: HOJE,
    podeEditar: modo === 'edita',
    parametros: Object.keys(PADROES).map((chave) => {
      const historico = vigencias.filter((v) => v.chave === chave).sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde)).map(({ chave: _c, ...v }) => v);
      const ja = historico.filter((v) => v.vigenteDesde <= HOJE);
      const futuras = historico.filter((v) => v.vigenteDesde > HOJE);
      return {
        chave,
        padrao: PADROES[chave],
        atual: ja[0] ? { valor: ja[0].valor, vigenteDesde: ja[0].vigenteDesde } : { valor: PADROES[chave], vigenteDesde: null },
        proxima: futuras.at(-1) ?? null,
        historico,
      };
    }),
  };
}

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (status, corpo) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corpo)); };
  if (url.pathname === '/api/sessao') return json(200, { ok: true, data: { perfil: PERFIL } });
  if (url.pathname.startsWith('/api/dp/parametros')) {
    if (modo === 'sem-acesso') return json(403, { title: 'Sem permissão', status: 403, code: 'FORBIDDEN' });
    if (req.method === 'GET') return json(200, { ok: true, data: resposta() });
    if (modo !== 'edita') return json(403, { title: 'Sem permissão', status: 403, code: 'FORBIDDEN' });
    if (req.method === 'DELETE') {
      const [chave, data] = url.pathname.split('/').slice(-2);
      vigencias = vigencias.filter((v) => !(v.chave === chave && v.vigenteDesde === data));
      return json(200, { ok: true, data: resposta() });
    }
    let texto = '';
    req.on('data', (c) => (texto += c));
    req.on('end', () => {
      const b = JSON.parse(texto);
      if (vigencias.some((v) => v.chave === b.chave && v.vigenteDesde === b.vigenteDesde)) {
        return json(409, { title: 'Já existe', status: 409, code: 'DP_PARAMETRO_DATA_REPETIDA' });
      }
      vigencias.push({ ...b, criadoPor: 'Pessoa Teste', criadoEm: `${HOJE}T12:00:00.000Z` });
      json(201, { ok: true, data: resposta() });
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
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(base + '/novo/parametros-dp');
  await p.getByRole('heading', { name: 'DES - Parâmetros do DP' }).waitFor();

  // Cabeçalho na cor de DES (vermelho) e os 4 grupos com os 9 parâmetros.
  const fundo = await p.evaluate(() => getComputedStyle(document.querySelector('.tela-topo')).backgroundColor);
  ok(fundo === 'rgb(220, 38, 38)', 'cabeçalho na cor de Despesas');
  for (const grupo of ['Ponto', 'Aviso de ausência', 'Reincidência de ocorrências', 'Uniformes']) {
    ok(await p.getByRole('heading', { name: grupo }).isVisible(), `grupo "${grupo}" aparece`);
  }
  ok((await p.getByRole('button', { name: /^Mudar / }).count()) === 9, 'nove parâmetros, cada um com "Mudar"');
  ok(await p.getByText('padrão · CLT art. 58 §1º').first().isVisible(), 'sem vigência gravada mostra o padrão e a fonte');

  // Nova vigência: o passado não muda (a tela barra antes de ir à API).
  await p.getByRole('button', { name: 'Mudar Tolerância por marcação' }).click();
  const janela = p.getByRole('dialog');
  await janela.getByRole('heading', { name: 'Histórico' }).waitFor();
  await janela.getByLabel('Valor (min)').fill('4');
  await janela.getByLabel('A partir de').fill('2026-12-01');
  await janela.getByLabel('Motivo').fill('Convenção coletiva 2027');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  ok(await janela.getByText('A nova vigência começa hoje ou depois').isVisible(), 'data no passado é recusada na tela');
  await janela.getByLabel('Valor (min)').fill('9');
  await janela.getByLabel('A partir de').fill('2027-01-01');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  ok(await janela.getByText('Use um número inteiro de 0 a 5.').isVisible(), 'valor fora do limite é recusado na tela');

  // Agenda a mudança: a lista mostra o aviso e a janela fecha.
  await janela.getByLabel('Valor (min)').fill('4');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText('Muda para 4 min em 01/01/2027').waitFor();
  ok(!(await janela.isVisible()), 'salvar fecha a janela');
  ok(vigencias.length === 1 && vigencias[0].motivo === 'Convenção coletiva 2027', 'a vigência foi para a API com o motivo');

  // Mesma data de novo: a mensagem do 409 vira texto claro.
  await p.getByRole('button', { name: 'Mudar Tolerância por marcação' }).click();
  await janela.getByLabel('Valor (min)').fill('3');
  await janela.getByLabel('A partir de').fill('2027-01-01');
  await janela.getByLabel('Motivo').fill('Repetida');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  ok(await janela.getByText('Já existe uma mudança nesta data').waitFor().then(() => true, () => false), 'data repetida mostra a mensagem certa');

  // Cancelar o agendamento pede confirmação.
  ok(await janela.getByText('agendada para 01/01/2027').isVisible(), 'histórico mostra a mudança agendada');
  await janela.getByRole('button', { name: 'Cancelar mudança de 01/01/2027' }).click();
  ok(vigencias.length === 1, 'o primeiro toque só pede confirmação');
  await janela.getByRole('button', { name: 'Sim, cancelar' }).click();
  await janela.getByText('agendada para 01/01/2027').waitFor({ state: 'detached' });
  ok(vigencias.length === 0, 'confirmar cancela a mudança agendada');
  await janela.getByRole('button', { name: 'Cancelar', exact: true }).click();
  ok(!(await p.getByText('Muda para').isVisible()), 'a lista volta ao padrão');

  // Larguras e temas: sem rolagem horizontal, com a janela fechada e aberta.
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
    for (const largura of [390, 768, 1024, 1440]) {
      await p.setViewportSize({ width: largura, height: 800 });
      await p.reload();
      await p.getByRole('heading', { name: 'DES - Parâmetros do DP' }).waitFor();
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await p.getByRole('button', { name: 'Mudar Desconto de uniforme danificado' }).click().catch(() => {});
      const sobraJanela = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0 && sobraJanela <= 0, `${largura}px ${tema}: sem rolagem horizontal`);
      if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `parametros-dp-${largura}-${tema}.png`), fullPage: true });
    }
  }

  // Quem só vê: "Histórico" no lugar de "Mudar", janela sem campos.
  modo = 've';
  await p.reload();
  await p.getByRole('heading', { name: 'DES - Parâmetros do DP' }).waitFor();
  ok((await p.getByRole('button', { name: /^Mudar / }).count()) === 0, 'sem permissão de editar não há "Mudar"');
  await p.getByRole('button', { name: 'Histórico de Tolerância por marcação' }).click();
  ok((await janela.getByLabel('Motivo').count()) === 0, 'a janela de quem só vê não tem campos');
  ok((await janela.getByRole('button', { name: 'Fechar' }).count()) === 1, 'um só jeito de fechar a janela');
  await janela.getByRole('button', { name: 'Fechar' }).click();

  // Sem acesso: mensagem clara, sem "Tentar de novo".
  modo = 'sem-acesso';
  await p.reload();
  await p.getByRole('alert').waitFor();
  ok(await p.getByText('Você não tem acesso aos parâmetros do DP').isVisible(), 'sem acesso explica o que pedir');
  ok((await p.getByRole('button', { name: 'Tentar de novo' }).count()) === 0, 'sem acesso não oferece "Tentar de novo"');

  ok(erros.length === 0, 'sem erro de JavaScript na página' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
} finally {
  await navegador.close();
  servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
