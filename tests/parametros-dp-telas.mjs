// DES - Parâmetros do DP no site (moldura do site, 04/12/2026), no navegador. A API é FINGIDA aqui, com o contrato de
// servidor/api/src/dp/parametros.controller.ts (contrato e regras do banco: servidor/tests/integracao/dp-parametros.test.ts).
// Confere: o cartão abre a tela no site (sem /novo/), a lista por grupo, a janela com histórico e Nova vigência, a regra do
// passado e do motivo na tela, agendar e cancelar o agendamento, quem só consulta, sem acesso, 4 larguras e o tema escuro.
// Dados fictícios. Uso: node tests/parametros-dp-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = '2026-12-03';
const PADROES = {
  tolerancia_marcacao_min: 5, tolerancia_dia_min: 10, aviso_atraso_min: 10, aviso_falta_min: 30, reincidencia_leve_meses: 6,
  reincidencia_media_meses: 12, reincidencia_grave_meses: 12, desconto_uniforme_danificado_pct: 50, desconto_uniforme_nao_devolvido_pct: 100,
};
let vigencias = [];
let modo = 'edita'; // 'edita' | 've' | 'sem-acesso'
const pedidos = [];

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
function atender(metodo, caminho, corpo) {
  if (modo === 'sem-acesso') return [403, { title: 'Sem permissão', status: 403, code: 'FORBIDDEN' }];
  if (metodo === 'GET') return [200, { ok: true, data: resposta() }];
  pedidos.push({ metodo, caminho, corpo });
  if (modo !== 'edita') return [403, { title: 'Sem permissão', status: 403, code: 'FORBIDDEN' }];
  if (metodo === 'DELETE') {
    const [chave, data] = caminho.split('/').slice(-2);
    vigencias = vigencias.filter((v) => !(v.chave === chave && v.vigenteDesde === data));
    return [200, { ok: true, data: resposta() }];
  }
  if (vigencias.some((v) => v.chave === corpo.chave && v.vigenteDesde === corpo.vigenteDesde)) return [409, { title: 'Já existe', status: 409, code: 'DP_PARAMETRO_DATA_REPETIDA' }];
  vigencias.push({ ...corpo, criadoPor: 'Pessoa Teste', criadoEm: `${HOJE}T12:00:00.000Z` });
  return [201, { ok: true, data: resposta() }];
}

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
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/parametros**', async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()).pathname, req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && window.showParametrosDp && window.CicluzParametrosDpRegras);

  // O cartão abre a tela no site (cabeçalho com o caminho), não a tela React antiga.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Parâmetros do DP' });
  ok((await cartao.count()) === 1, 'um cartão só dos Parâmetros');
  await cartao.click();
  const tela = s.locator('#parametros-dp');
  await tela.locator('.compras-linha').first().waitFor();
  ok(!s.url().includes('/novo/'), 'continua no site');
  ok((await tela.locator('.head h2').innerText()) === 'DES - Parâmetros do DP', 'título no cabeçalho');
  ok(/Cadastros Geral Colaboradores/.test(await tela.locator('.head p').innerText()), 'caminho no cabeçalho');
  ok((await tela.locator('.compras-secao').count()) === 5 && (await tela.locator('.compras-linha').count()) === 3 + 9, 'resumo e quatro grupos, nove parâmetros');
  // Resumo (10/12/2026): total, mudanças agendadas e os que pedem confirmação, em âmbar quando há.
  const resumo = tela.locator('.compras-secao').first();
  ok((await resumo.locator('h3').innerText()) === 'Resumo' && (await resumo.locator('.compras-linha').count()) === 3, 'resumo com três linhas no topo');
  ok(/Parâmetros/.test(await resumo.innerText()) && /Mudanças agendadas/.test(await resumo.innerText()) && /Pedem confirmação/.test(await resumo.innerText()), 'resumo: parâmetros, agendadas e a confirmar');
  ok((await tela.locator('.parametro-dp-onde').count()) >= 1, 'cada grupo diz onde o valor é usado');
  // Pela etiqueta da linha do parâmetro: o Resumo também cita o nome em "Mudanças agendadas".
  const tol = tela.locator('.compras-linha[aria-label*="Tolerância por marcação"]');
  ok(/5 min · padrão/.test(await tol.innerText()), 'valor de hoje com "padrão"');
  ok((await tela.locator('.compras-linha', { hasText: 'Validar com o contador' }).count()) === 2, 'os dois de uniforme pedem o contador');

  // Janela: histórico com o padrão e a Nova vigência; o passado e o motivo são barrados na tela.
  await tol.click();
  const dlg = s.locator('dialog[open]');
  await dlg.getByText('Nova vigência').waitFor();
  ok(/padrão, valendo hoje/.test(await dlg.innerText()), 'histórico mostra o padrão valendo hoje');
  const valor = dlg.getByRole('textbox', { name: 'Valor (min)' });
  const data = dlg.getByRole('textbox', { name: 'A partir de *' });
  ok((await valor.inputValue()) === '5' && (await data.inputValue()) === '03/12/26', 'valor e data já preenchidos (hoje): ' + (await valor.inputValue()) + ' ' + (await data.inputValue()));
  await valor.fill('4');
  await data.fill('01/01/26');
  await data.dispatchEvent('change');
  await dlg.locator('.compras-dialog-acoes button[type=submit]').click();
  await dlg.getByText('A nova vigência começa hoje ou depois: o passado não muda.').waitFor();
  await data.fill('01/01/27');
  await data.dispatchEvent('change');
  await dlg.locator('.compras-dialog-acoes button[type=submit]').click();
  await dlg.getByText('Diga o motivo da mudança.').waitFor();
  ok(pedidos.length === 0, 'nada foi enviado ao servidor');
  await dlg.getByRole('textbox', { name: 'Motivo' }).fill('Acordo coletivo fictício');
  await dlg.locator('.compras-dialog-acoes button[type=submit]').click();
  await s.locator('dialog[open]').waitFor({ state: 'detached' });
  const post = pedidos.at(-1);
  ok(post?.metodo === 'POST' && post.corpo.chave === 'tolerancia_marcacao_min' && post.corpo.valor === 4 && post.corpo.vigenteDesde === '2027-01-01' && post.corpo.motivo === 'Acordo coletivo fictício', 'POST da nova vigência: ' + JSON.stringify(post?.corpo));
  ok(/muda para 4 min em 01\/01\/2027/.test(await tol.innerText()) && /Mudança agendada/.test(await tol.innerText()), 'linha mostra a mudança agendada');

  // Cancelar a mudança agendada, com confirmação.
  await tol.click();
  await dlg.getByText('agendada para 01/01/2027').waitFor();
  await dlg.getByRole('button', { name: 'Cancelar mudança' }).click();
  const conf = s.locator('dialog[open]').last();
  await conf.getByText(/será cancelada/).waitFor();
  await conf.locator('.compras-dialog-acoes button[type=submit]').click();
  await s.locator('dialog[open]').first().waitFor({ state: 'detached' });
  ok(pedidos.at(-1)?.metodo === 'DELETE' && pedidos.at(-1).caminho.endsWith('/tolerancia_marcacao_min/2027-01-01'), 'DELETE do agendamento');
  ok(!/Mudança agendada/.test(await tol.innerText()), 'linha volta ao valor de hoje');

  // Responsivo e tema escuro: sem rolagem para o lado, na lista e na janela.
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 900 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px sem rolagem para o lado (${sobra})`);
  }
  await s.setViewportSize({ width: 390, height: 900 });
  await s.evaluate(() => document.body.classList.add('dark-theme'));
  await tol.click();
  await dlg.getByText('Nova vigência').waitFor();
  const sobraJanela = await s.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth - d.clientWidth; });
  ok(sobraJanela <= 0, `janela a 390px, tema escuro, sem rolagem para o lado (${sobraJanela})`);
  await dlg.locator('.compras-dialog-acoes button', { hasText: 'Cancelar' }).click();
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1024, height: 900 });

  // Quem só consulta: a janela tem só o histórico e Fechar.
  modo = 've';
  await s.evaluate(() => window.showParametrosDp());
  await tela.getByText(/Você só consulta/).waitFor();
  await tol.click();
  await dlg.getByText('Histórico').first().waitFor();
  ok((await dlg.getByText('Nova vigência').count()) === 0 && (await dlg.locator('.compras-dialog-acoes button[type=submit]', { hasText: 'Salvar' }).count()) === 0, 'quem só vê não tem Nova vigência nem Salvar');
  await dlg.locator('.compras-dialog-acoes button', { hasText: 'Fechar' }).click();

  // Sem acesso: diz o que pedir.
  modo = 'sem-acesso';
  await s.evaluate(() => window.showParametrosDp());
  await tela.getByText('Peça a permissão "Ver colaboradores" ao administrador.', { exact: false }).waitFor();
  ok(true, 'sem acesso diz o que pedir');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
