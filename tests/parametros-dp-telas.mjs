// Parâmetros do DP, cada grupo na tela onde vale (15/12/2026: a tela "DES - Parâmetros do DP" saiu do menu), no navegador. A API dos
// parâmetros é FINGIDA aqui, com o contrato de servidor/api/src/dp/parametros.controller.ts (contrato e regras do banco:
// servidor/tests/integracao/dp-parametros.test.ts); o resto da API responde 503 (tests/servidor.mjs), como num servidor fora do ar.
// Confere: o cartão antigo e a função dele não existem mais; cada tela mostra só os seus grupos (Tipos de Ocorrência, Tipos de
// Uniforme, Ponto, Exames e Período de Teste); a janela com histórico e Nova vigência, a regra do passado e do motivo na tela,
// agendar e cancelar o agendamento, o aviso às telas, quem só consulta, sem acesso, 4 larguras e o tema escuro.
// Dados fictícios. Uso: node tests/parametros-dp-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = '2026-12-03';
const PADROES = {
  tolerancia_marcacao_min: 5, tolerancia_dia_min: 10, aviso_atraso_min: 10, aviso_falta_min: 30, atestado_prazo_h: 48,
  reincidencia_leve_meses: 6, reincidencia_media_meses: 12, reincidencia_grave_meses: 12, imediatidade_dias: 30,
  desconto_uniforme_danificado_pct: 50, desconto_uniforme_nao_devolvido_pct: 100, aviso_periodico_dias: 30, aviso_experiencia_dias: 10,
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

// Cada tela, a função que o cartão do menu chama, a view e os títulos dos grupos que ela mostra (com quantas linhas).
const TELAS = [
  { nome: 'Tipos de Ocorrência', abrir: 'showOccurrenceCatalog', view: '#occurrence-catalog-view', grupos: { 'Parâmetros: Aviso de ausência': 3, 'Parâmetros: Reincidência de ocorrências': 4 } },
  { nome: 'Tipos de Uniforme', abrir: 'showUniformTypes', view: '#uniform-types-view', grupos: { 'Parâmetros: Uniformes': 2 } },
  { nome: 'Ponto', abrir: 'showPontoEletronico', view: '#ponto-eletronico', grupos: { 'Parâmetros: Ponto': 2 } },
  { nome: 'Exames', abrir: 'showExamsResult', view: '#exams-result-view', grupos: { 'Parâmetros: Exames ocupacionais': 1 } },
  { nome: 'Período de Teste', abrir: 'showTrial', view: '#trial-view', grupos: { 'Parâmetros: Contrato de experiência': 1 } },
];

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
  await s.waitForFunction(() => typeof menuBack === 'function' && window.CicluzParametrosDp && window.CicluzParametrosDpRegras && window.showPontoEletronico);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

  // A tela antiga saiu: nem o cartão em Cadastros Geral Colaboradores, nem a função que ele chamava.
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  await s.locator('#sector-content .section-card').first().waitFor();
  ok((await s.locator('#sector-content .section-card', { hasText: 'Parâmetros do DP' }).count()) === 0, 'sem o cartão DES - Parâmetros do DP no menu');
  ok(await s.evaluate(() => window.showParametrosDp === undefined && !document.getElementById('parametros-dp')), 'sem a tela antiga e sem showParametrosDp');

  // Cada tela mostra só os seus grupos, com as linhas de cada um.
  for (const t of TELAS) {
    await s.evaluate((f) => window[f](), t.abrir);
    const caixa = s.locator(t.view + ' .parametros-dp-caixa');
    await caixa.locator('.compras-linha').first().waitFor();
    const titulos = await caixa.locator('.parametros-dp-secao h3').allInnerTexts();
    const esperados = Object.keys(t.grupos);
    ok(titulos.length === esperados.length && esperados.every((g) => titulos.some((x) => x.startsWith(g))), `${t.nome}: só os grupos dela (${titulos.join(' · ')})`);
    for (const [g, n] of Object.entries(t.grupos)) {
      const linhas = await caixa.locator('.parametros-dp-secao', { hasText: g }).locator('.compras-linha').count();
      ok(linhas === n, `${t.nome}: ${g} com ${n} linha(s) (${linhas})`);
    }
    ok((await caixa.locator('.parametro-dp-onde').count()) === esperados.length, `${t.nome}: cada grupo diz o que muda`);
  }
  ok((await s.locator('#uniform-types-view .compras-linha', { hasText: 'Validar com o contador' }).count()) === 2, 'os dois de uniforme pedem o contador');

  // Janela, no Ponto: histórico com o padrão e a Nova vigência; o passado e o motivo são barrados na tela.
  await s.evaluate(() => window.showPontoEletronico());
  const ponto = s.locator('#ponto-eletronico .parametros-dp-caixa');
  const tol = ponto.locator('.compras-linha[aria-label*="Tolerância por marcação"]');
  await tol.waitFor();
  ok(/5 min · padrão/.test(await tol.innerText()), 'valor de hoje com "padrão"');
  await s.evaluate(() => { window.__avisos = []; window.addEventListener('cicluz-parametros-dp', (e) => window.__avisos.push(e.detail)); });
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
  const avisos = await s.evaluate(() => window.__avisos);
  ok(avisos.length === 1 && avisos[0].chave === 'tolerancia_marcacao_min' && avisos[0].grupo === 'ponto', 'as telas são avisadas da mudança: ' + JSON.stringify(avisos));

  // Cancelar a mudança agendada, com confirmação.
  await tol.click();
  await dlg.getByText('agendada para 01/01/2027').waitFor();
  await dlg.getByRole('button', { name: 'Cancelar mudança' }).click();
  const conf = s.locator('dialog[open]').last();
  await conf.getByText(/será cancelada/).waitFor();
  await conf.locator('.compras-folha:not([hidden]) .compras-folha-botao.confirmar').click(); // no padrão novo a confirmação é a folha de baixo, com o ✓
  await s.locator('dialog[open]').first().waitFor({ state: 'detached' });
  ok(pedidos.at(-1)?.metodo === 'DELETE' && pedidos.at(-1).caminho.endsWith('/tolerancia_marcacao_min/2027-01-01'), 'DELETE do agendamento');
  ok(!/Mudança agendada/.test(await tol.innerText()), 'linha volta ao valor de hoje');

  // Responsivo e tema escuro: sem rolagem para o lado, nas telas e na janela.
  for (const t of [TELAS[0], TELAS[2]]) {
    await s.evaluate((f) => window[f](), t.abrir);
    await s.locator(t.view + ' .parametros-dp-caixa .compras-linha').first().waitFor();
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 900 });
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${t.nome} a ${largura}px sem rolagem para o lado (${sobra})`);
    }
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

  // Quem só consulta: a nota diz o que pedir e a janela tem só o histórico e Fechar.
  modo = 've';
  await s.evaluate(() => window.showUniformTypes());
  const uni = s.locator('#uniform-types-view .parametros-dp-caixa');
  await uni.getByText(/Você só consulta/).first().waitFor();
  await uni.locator('.compras-linha').first().click();
  await dlg.getByText('Histórico').first().waitFor();
  ok((await dlg.getByText('Nova vigência').count()) === 0 && (await dlg.locator('.compras-dialog-acoes button[type=submit]', { hasText: 'Salvar' }).count()) === 0, 'quem só vê não tem Nova vigência nem Salvar');
  await dlg.locator('.compras-dialog-acoes button', { hasText: 'Fechar' }).click();

  // Sem acesso: o bloco some da tela (a tela continua para quem a usa por outra permissão).
  modo = 'sem-acesso';
  await s.evaluate(() => window.showUniformTypes());
  await s.waitForFunction(() => { const c = document.querySelector('#uniform-types-view .parametros-dp-caixa'); return c && c.hidden && !c.children.length; });
  ok(true, 'sem acesso o bloco fica escondido');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
