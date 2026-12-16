// DES - PGR / Riscos (DP bloco 13) e os riscos do PGR na Ficha de Cargos, no navegador. A API é FINGIDA aqui, com o contrato de
// servidor/api/src/dp/pgr.controller.ts (banco, permissões, versão e auditoria: servidor/tests/integracao/dp-pgr.test.ts).
// Confere: o cartão no menu, cadastrar componente restrito, cadastrar risco químico com componente e EPI, tirar o risco (DELETE sem
// corpo, com a versão), quem só consulta, sem acesso, a ficha do cargo com os riscos do PGR e a anotação antiga, 1280 e 390px.
// Dados fictícios. Uso: node tests/pgr-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = { tree: [{ id: 'o1', name: 'Operação de Loja', color: '#2563eb', children: [{ id: 'o2', name: 'Caixa', children: [] }] }], history: [] };
let modo = 'edita'; // 'edita' | 've' | 'sem'
let n = 0;
const estado = { cargos: [], epis: [{ id: 'uni-60', nome: 'LUVA NITRÍLICA' }], componentes: [], riscos: [], usos: [] };
const pedidos = [];

function atender(metodo, caminho, corpo) {
  if (modo === 'sem') return [403, { title: 'Sem permissão', status: 403, code: 'DP_PGR_SEM_ACESSO' }];
  const pgr = () => [200, { ok: true, data: { ...estado, podeEditar: modo === 'edita' } }];
  if (metodo === 'GET') return pgr();
  if (modo !== 'edita') return [403, { title: 'Sem permissão', status: 403, code: 'DP_PGR_SEM_ACESSO' }];
  if (metodo === 'POST' && caminho === '/api/dp/pgr/componentes') {
    const id = 'c' + ++n;
    estado.componentes.push({ id, nome: corpo.nome, cas: corpo.cas || null, restrito: !!corpo.restrito, motivo: corpo.motivo || '', ativo: corpo.ativo !== false, versao: 1 });
    // O produto de limpeza que já tem o componente na composição (MER - Produtos).
    estado.usos.push({ componenteId: id, produtoId: 'p1', produto: 'Limpador X' });
    return pgr();
  }
  if (metodo === 'POST' && caminho === '/api/dp/pgr/riscos') {
    estado.riscos.push({ ...corpo, id: 'r' + ++n, versao: 1 });
    return pgr();
  }
  if (metodo === 'DELETE' && caminho.startsWith('/api/dp/pgr/riscos/')) {
    const id = caminho.split('/').at(-1);
    estado.riscos = estado.riscos.filter((r) => r.id !== id);
    return pgr();
  }
  return [404, { title: 'Não encontrado.', status: 404, code: 'DP_PGR_NAO_ENCONTRADO' }];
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
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([s, o]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!localStorage.getItem('cicluz-org-seed-v1')) {
      localStorage.setItem('cicluz-location-tree-v1', o);
      localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'teste', added: 0 }));
    }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify(ARVORE)]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/setor-etapas/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ title: 'Fora.', status: 404, code: 'DP_SETOR_NAO_ENCONTRADO' }) }));
  await s.route('**/api/dp/pgr**', async (r) => {
    const req = r.request();
    const url = new URL(req.url());
    const corpo = req.postData() ? req.postDataJSON() : null;
    pedidos.push({ metodo: req.method(), caminho: url.pathname, busca: url.search, corpo, tipo: req.headers()['content-type'] || '' });
    const [status, resposta] = atender(req.method(), url.pathname, corpo || {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  const abrirSite = async () => {
    await s.goto(site.url, { waitUntil: 'load' });
    await s.waitForFunction(() => window.showPgr && window.showJobProfiles && typeof menuBack === 'function');
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  };
  await abrirSite();
  const caixa = await s.evaluate(() => jobsCurrent().find((e) => /Operador de Caixa/.test(e.j.nome)) || jobsCurrent()[0]);
  ok(Boolean(caixa?.id), 'há cargo vigente para o teste (' + caixa?.j?.nome + ')');

  // O cartão em DES > Cadastros Geral Colaboradores abre a tela.
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  await s.getByText('DES - PGR / Riscos', { exact: true }).first().click();
  await s.getByRole('heading', { name: 'Riscos por cargo' }).waitFor();
  ok(true, 'o cartão "DES - PGR / Riscos" abre a tela');
  const tela = s.locator('#pgr-riscos');
  if (process.env.PRINTS_PGR) await tela.screenshot({ path: process.env.PRINTS_PGR + '/pgr-vazio-1280.png' });
  const texto0 = await tela.innerText();
  ok(/1\. Cadastre os componentes químicos/.test(texto0) && /4\. A compra avisa/.test(texto0), 'vazio: o passo a passo vem aberto (' + texto0.slice(0, 80).replace(/\n/g, ' | ') + ')');
  ok(/Nenhum risco cadastrado ainda/.test(texto0) && /Exemplo: Forneiro/.test(texto0), 'vazio dos riscos: explica e dá o exemplo');
  ok(/Nenhum componente cadastrado ainda/.test(texto0) && /Hipoclorito de sódio/.test(texto0), 'vazio dos componentes: explica e dá o exemplo');
  ok(/Limpador multiuso \(exemplo\) contém componente restrito no PGR/.test(texto0), 'mostra como o aviso da compra aparece (exemplo)');
  ok((await s.getByRole('button', { name: 'Novo risco' }).count()) === 0, 'vazio: só o botão de começar (sem "Novo risco" repetido)');

  // Teclado: o passo a passo fecha e abre pelo botão (aria-expanded).
  const alternar = tela.getByRole('button', { name: 'Esconder o passo a passo' });
  ok((await alternar.getAttribute('aria-expanded')) === 'true', 'o botão do passo a passo diz que está aberto');
  await alternar.focus();
  await s.keyboard.press('Enter');
  ok((await tela.getByRole('button', { name: 'Ver o passo a passo' }).getAttribute('aria-expanded')) === 'false' && !(await tela.getByText('4. A compra avisa').isVisible()), 'Enter fecha o passo a passo');
  await s.keyboard.press('Enter');
  ok(await tela.getByText('4. A compra avisa').isVisible(), 'Enter abre de novo');

  // Componente restrito, pelo botão do estado vazio.
  await s.getByRole('button', { name: 'Cadastrar o primeiro componente' }).click();
  let dlg = s.locator('dialog[open]').last();
  await dlg.getByLabel('Componente', { exact: true }).fill('Amônia');
  await dlg.getByLabel('Nº CAS', { exact: true }).fill('7664-41-7');
  await dlg.getByLabel('Restrito no PGR', { exact: true }).check();
  await dlg.getByLabel('Motivo da restrição', { exact: true }).fill('Gás tóxico; a empresa não usa');
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  await s.getByRole('cell', { name: 'Amônia', exact: true }).waitFor();
  const pc = pedidos.at(-1);
  ok(pc.metodo === 'POST' && pc.corpo.restrito === true && pc.corpo.cas === '7664-41-7' && /tóxico/.test(pc.corpo.motivo), 'POST do componente restrito: ' + JSON.stringify(pc.corpo));
  ok((await s.getByText('Restrito', { exact: true }).count()) >= 1, 'a situação mostra "Restrito"');
  const texto1 = await tela.innerText();
  ok(/Limpador X/.test(texto1) && /A compra avisa\./.test(texto1), 'o componente mostra o produto onde aparece e que a compra avisa');
  ok(/Limpador X contém componente restrito no PGR: Amônia \(Gás tóxico; a empresa não usa\)\./.test(texto1), 'o aviso de exemplo vira o aviso real');
  ok(/Produtos com aviso na compra[\s\S]{0,90}\n1\b/.test(texto1) && /Componentes restritos[\s\S]{0,60}1/.test(texto1), 'resumo: 1 restrito e 1 produto com aviso');
  await s.evaluate(() => { window.__abertos = []; window.CicluzComprasUI.abrirTelaNova = (c) => window.__abertos.push(c); });
  await tela.getByRole('button', { name: 'Abrir a ficha do produto Limpador X' }).click();
  ok((await s.evaluate(() => window.__abertos.at(-1))) === '/novo/produtos/p1?etapa=1', 'o produto abre a ficha na etapa de Produção (saneante)');

  // Risco químico com o componente e o EPI, pelo botão do estado vazio.
  await s.getByRole('button', { name: 'Cadastrar o primeiro risco' }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByLabel('Cargo', { exact: true }).selectOption(caixa.id);
  await dlg.getByLabel('Tipo de risco', { exact: true }).selectOption('quimico');
  await dlg.getByLabel('Perigo', { exact: true }).fill('Vapores de Limpeza');
  await dlg.getByLabel('Nível', { exact: true }).selectOption('alto');
  await dlg.getByLabel('Componente químico', { exact: true }).selectOption('c1');
  await dlg.getByLabel('Medidas de prevenção', { exact: true }).fill('Ventilar o local');
  await dlg.getByRole('checkbox', { name: /LUVA NITRÍLICA/ }).check();
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  await s.getByRole('cell', { name: /^Vapores de Limpeza/ }).waitFor();
  const pr = pedidos.at(-1);
  ok(pr.metodo === 'POST' && pr.corpo.cargoChave === caixa.id && pr.corpo.componenteId === 'c1' && JSON.stringify(pr.corpo.epiPecas) === '["uni-60"]', 'POST do risco: ' + JSON.stringify(pr.corpo));
  const tabela = await s.locator('body').innerText();
  ok(/Alto/.test(tabela) && /LUVA NITRÍLICA/.test(tabela), 'a tabela mostra nível e EPI');
  ok(await tela.getByRole('heading', { name: caixa.j.nome, exact: true }).isVisible(), 'um quadro por cargo, com o nome do cargo no título');
  ok(await tela.getByRole('rowheader', { name: 'Químico · 1 risco' }).isVisible(), 'dentro do cargo, o grupo do tipo de risco (cabeçalho de linhas)');
  ok(await tela.getByRole('region', { name: 'Riscos de ' + caixa.j.nome }).isVisible(), 'a tabela do cargo tem nome para o leitor de tela');
  ok(await tela.getByText('4. A compra avisa').isVisible(), 'com risco, o passo a passo fica como a pessoa deixou (aberto)');

  // Busca e filtros (sem acento, por tipo) e o "Limpar os filtros".
  // O site recolhe a busca no botão redondo (layout-review.js), como nas outras telas: abre e digita.
  await tela.getByRole('button', { name: 'Abrir busca: Buscar risco' }).click();
  const buscar = tela.getByRole('searchbox', { name: 'Buscar risco' });
  await buscar.fill('vapores');
  await tela.getByText(/Mostrando 1 risco de 1 cargo\./).waitFor();
  await buscar.fill('metas');
  await tela.getByText('Nenhum risco com estes filtros.').waitFor();
  await tela.getByRole('button', { name: 'Limpar os filtros' }).click();
  ok(await tela.getByRole('cell', { name: /^Vapores de Limpeza/ }).isVisible() && (await buscar.inputValue()) === '', 'busca sem resultado avisa e "Limpar os filtros" volta tudo');
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Cargo'), 'depois de limpar, o foco fica no filtro de cargo (não se perde)');
  await tela.getByLabel('Tipo de risco', { exact: true }).selectOption('psicossocial');
  await tela.getByText('Nenhum risco com estes filtros.').waitFor();
  await tela.getByLabel('Tipo de risco', { exact: true }).selectOption('');
  ok(await tela.getByRole('cell', { name: /^Vapores de Limpeza/ }).isVisible(), 'filtro por tipo funciona');
  ok((await tela.getByRole('option', { name: /\(sem risco\)/ }).count()) >= 1, 'o filtro de cargo marca os cargos sem risco');

  // 390/768/1024/1440, claro e escuro, sem rolagem para o lado (prints em D:\DevCaches\tmp\prints-pgr para conferir a olho).
  const sobra = () => s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const pasta = process.env.PRINTS_PGR;
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 900 });
      await s.waitForTimeout(80);
      ok((await sobra()) <= 0, `${largura}px, ${escuro ? 'escuro' : 'claro'}, sem rolagem para o lado (${await sobra()})`);
      if (pasta) await tela.screenshot({ path: `${pasta}/pgr-${largura}-${escuro ? 'escuro' : 'claro'}.png` });
    }
  }
  const medirContraste = () => s.evaluate(() => {
    const lum = (c) => { const escala = c.startsWith('color(') ? 1 : 255; const [r, g, b] = c.match(/\d*\.?\d+/g).slice(0, 3).map(Number).map((v) => { v /= escala; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const razao = (el) => { const s = getComputedStyle(el); const a = lum(s.color); const b = lum(s.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    return [...document.querySelectorAll('#pgr-riscos .pill')].map((p) => [p.textContent, Math.round(razao(p) * 10) / 10]);
  });
  for (const escuro of [true, false]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    const contraste = await medirContraste();
    ok(contraste.length > 0 && contraste.every(([, r]) => r >= 4.5), `selos com contraste de pelo menos 4,5:1 no tema ${escuro ? 'escuro' : 'claro'}: ${JSON.stringify(contraste)}`);
  }
  await s.evaluate(() => document.body.classList.add('dark-theme'));
  await s.setViewportSize({ width: 390, height: 900 });
  await s.getByRole('button', { name: 'Novo risco' }).click();
  const sobraJanela = await s.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); return d.scrollWidth - d.clientWidth; });
  ok(sobraJanela <= 0, `390px: a janela do risco sem rolagem para o lado (${sobraJanela})`);
  await s.locator('dialog[open]').last().locator('form.account-editor').getByRole('button', { name: 'Cancelar' }).click();
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // A Ficha de Cargos mostra o risco do PGR (só leitura) e a anotação antiga.
  await s.evaluate(() => window.showJobProfiles());
  await s.waitForFunction(() => localStorage.getItem('cicluz-job-profiles-v1'));
  await s.evaluate((id) => {
    const d = JSON.parse(localStorage.getItem('cicluz-job-profiles-v1'));
    const papel = d.roles.find((r) => r.sourceId === id) || d.roles.find((r) => /Caixa/.test(r.jobName));
    d.cards[papel.sourceId] = { ...(d.cards[papel.sourceId] || {}), risks: ['Calor do forno (texto antigo)'] };
    localStorage.setItem('cicluz-job-profiles-v1', JSON.stringify(d));
  }, caixa.id);
  await abrirSite();
  await s.evaluate(() => window.showJobProfiles());
  const fichas = s.locator('#job-profiles-view');
  await fichas.locator('.profiles-job-link', { hasText: /Caixa/ }).first().click();
  const bloco = fichas.locator('.profiles-riscos-pgr');
  await bloco.getByText(/Vapores de Limpeza/).waitFor();
  const tb = await bloco.innerText();
  ok(/Químico: Vapores de Limpeza — Alto/.test(tb) && /Amônia/.test(tb) && /LUVA NITRÍLICA/.test(tb), 'a ficha mostra o risco do PGR com componente e EPI');
  ok(/Anotação antiga.*Calor do forno/.test(tb), 'o texto livre antigo aparece como anotação antiga');
  await fichas.getByRole('button', { name: 'Editar ficha do cargo' }).click();
  ok((await s.locator('dialog[open]').last().getByText('Riscos ocupacionais / legais').count()) === 0, 'a janela da ficha não tem mais o campo livre de riscos');
  // A ficha em etapas tem o Cancelar do rodapé das etapas (o da janela do site fica fora da vista).
  await s.locator('dialog[open]').last().locator('form.account-editor .compras-etapas-nav').getByRole('button', { name: 'Cancelar' }).click();
  await bloco.getByRole('button', { name: 'Apagar a anotação antiga' }).click();
  await bloco.getByText(/Apagar a anotação\? A versão anterior da ficha fica no histórico/).waitFor();
  await bloco.getByRole('button', { name: 'Sim, apagar' }).click();
  await bloco.getByText(/Anotação antiga/).waitFor({ state: 'detached' });
  const hist = await s.evaluate((id) => { const d = JSON.parse(localStorage.getItem('cicluz-job-profiles-v1')); const p = d.roles.find((r) => r.sourceId === id) || d.roles.find((r) => /Caixa/.test(r.jobName)); const c = d.cards[p.sourceId]; return { risks: c.risks, antes: (c.history || []).at(-1)?.before?.risks }; }, caixa.id);
  ok(hist.risks.length === 0 && /Calor do forno/.test(String(hist.antes)), 'apagar a anotação antiga pede confirmação e guarda a anterior no histórico');

  // Tirar o risco: DELETE sem corpo nem content-type, com a versão.
  await s.evaluate(() => window.showPgr());
  await s.getByRole('button', { name: 'Tirar o risco Vapores de Limpeza' }).click();
  await s.locator('dialog[open]').last().locator('form.account-editor button.round-action[type=submit]').click();
  await s.getByRole('cell', { name: /^Vapores de Limpeza/ }).waitFor({ state: 'detached' });
  const pd = pedidos.at(-1);
  ok(pd.metodo === 'DELETE' && pd.busca === '?versao=1' && pd.corpo === null && !pd.tipo, 'DELETE sem corpo, com a versão: ' + JSON.stringify(pd));

  // Quem só consulta: sem os botões de gravar.
  modo = 've';
  await abrirSite();
  await s.evaluate(() => window.showPgr());
  await s.getByRole('heading', { name: 'Componentes químicos' }).waitFor();
  ok((await s.getByRole('button', { name: /Novo risco|Novo componente|Editar Amônia/ }).count()) === 0, 'quem só consulta não vê Novo nem Editar');

  // Sem acesso: a mensagem, sem "Tentar de novo".
  modo = 'sem';
  await abrirSite();
  await s.evaluate(() => window.showPgr());
  await s.getByText(/Você não tem acesso ao PGR/).first().waitFor();
  ok((await s.getByRole('button', { name: 'Tentar de novo' }).count()) === 0, 'sem acesso: avisa e não oferece tentar de novo');

  // Compra: o aviso (âmbar) do produto com componente restrito, sem bloquear (dist/compras/restritos-pgr.js).
  await s.route('**/api/produtos/alertas-restritos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { produtos: [{ produtoId: 'p1', componentes: [{ nome: 'Amônia', motivo: 'Gás tóxico' }] }] } }) }));
  const aviso = await s.evaluate(async () => {
    const r = window.CicluzComprasRestritos.caixa((id) => (id === 'p1' ? 'Limpador X' : 'Outro'));
    document.body.append(r.box);
    r.mostrar(['p2']);
    await new Promise((ok) => setTimeout(ok, 300));
    const semRestrito = r.box.hidden;
    r.mostrar(['p1', 'p2', 'p1']);
    await new Promise((ok) => setTimeout(ok, 300));
    return { semRestrito, hidden: r.box.hidden, texto: r.box.innerText };
  });
  ok(aviso.semRestrito && !aviso.hidden && /Limpador X contém componente restrito no PGR: Amônia \(Gás tóxico\)\./.test(aviso.texto) && /não é bloqueado/.test(aviso.texto) && !/Outro/.test(aviso.texto), 'compra: avisa só o produto restrito, uma vez, sem bloquear: ' + aviso.texto.replace(/\n/g, ' | '));

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
