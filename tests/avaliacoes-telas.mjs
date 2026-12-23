// Avaliações (menu AGENDA): Individual, Equipe (Produto, Ambiente e Serviço), Geral, Avaliações salvas, o Voltar, o vínculo com
// Ocorrências, o documento ilegível e a tela reservada de Entrevistas. O documento (cicluz-avaliacoes-v1) mora no aparelho e é
// sincronizado. As peças do site que a tela lê (setores, pessoas, produtos, escala, categorias) são fingidas. Dados fictícios.
// Uso: node tests/avaliacoes-telas.mjs [pasta]  (com a pasta, guarda fotos, HTML e o documento gravado, para comparar duas versões)
import fs from 'node:fs';
import path from 'node:path';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const PASTA = process.argv[2];
if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const KEY = 'cicluz-avaliacoes-v1';
const FICHAS = JSON.stringify({ version: 1, roles: [{ sourceId: 1, jobName: 'Atendente' }, { sourceId: 2, jobName: 'Padeiro' }], cards: { 1: { unitIds: ['copa-pia'], jobName: 'Atendente' }, 2: { unitIds: ['padaria'] } }, exams: [] });
const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];

async function abrirSite(doc) {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 1600 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
  await ctx.addInitScript(([s, d, k]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (sessionStorage.getItem('semeado')) return;
    sessionStorage.setItem('semeado', '1');
    if (d) localStorage.setItem(k, d);
  }, [JSON.stringify(SESSAO_LOCAL), doc, KEY]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(30000);
  await p.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await p.route(/\/api\//, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"title":"Não fingida","status":404}' }));
  await p.goto(site.url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.showAvaliacoes && window.showEntrevistas && window.CicluzAvaliacoes && window.CicluzOrg && window.CicluzPeople && window.CicluzComprasDados && window.CicluzJornada && window.CicluzMatrix);
  await p.evaluate((fichas) => {
    if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click();
    const lerItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { return k === 'cicluz-job-profiles-v1' ? fichas : lerItem.call(this, k); };
    const nos = [
      { id: 'loja', level: 1, name: 'Loja', areaName: 'Loja', parentId: null, path: 'Loja' },
      { id: 'copa', level: 2, name: 'Copa', areaName: 'Loja', parentId: 'loja', path: 'Loja › Copa' },
      { id: 'copa-pia', level: 3, name: 'Pia', areaName: 'Loja', parentId: 'copa', path: 'Loja › Copa › Pia' },
      { id: 'padaria', level: 2, name: 'Padaria', areaName: 'Loja', parentId: 'loja', path: 'Loja › Padaria' },
      { id: 'vazio', level: 2, name: 'Depósito', areaName: 'Loja', parentId: 'loja', path: 'Loja › Depósito' },
      { id: 'velho', level: 2, name: 'Setor antigo', areaName: 'Loja', parentId: 'loja', path: 'Loja › Setor antigo', inactive: true },
    ];
    window.CicluzOrg = { ...window.CicluzOrg, flat: () => nos, byId: (id) => nos.find((n) => n.id === id) || null };
    const pessoas = [
      { id: 'c1', name: 'Ana Teste', jobName: 'Atendente', active: true, orgUnitIds: [] },
      { id: 'c2', name: 'Bruno Teste', jobName: 'Padeiro', active: true, orgUnitIds: ['copa'] },
      { id: 'c3', name: 'Caio Teste', jobName: 'Padeiro', active: true, orgUnitIds: [] },
      { id: 'c4', name: 'Dora Teste', jobName: 'Atendente', active: false, orgUnitIds: ['copa'] },
    ];
    const P = window.CicluzPeople, get = P.get;
    P.load = () => {};
    P.selectable = () => pessoas.map((x) => ({ id: x.id, name: x.name, jobName: x.jobName, active: x.active }));
    P.byId = (id) => pessoas.find((x) => x.id === id);
    P.get = () => ({ ...get(), exams: [{ companyName: 'Padaria Teste' }, { company: { name: 'Outra Teste' } }, { companyName: 'Padaria Teste' }, {}] });
    const produtos = [{ id: 'p1', descricao: 'Bolo Teste', status: 'ativo' }, { id: 'p2', descricao: 'Pão Teste', status: 'ativo' }, { id: 'p3', descricao: 'Velho', status: 'inativo' }];
    window.CicluzComprasDados = { ...window.CicluzComprasDados, dados: { ...window.CicluzComprasDados.dados, produtos }, produto: (id) => produtos.find((x) => x.id === id), bolinhas: () => ({ vende: new Set(['p2']) }) };
    window.CicluzJornada = { ...window.CicluzJornada, load() {}, effective: (id) => (id === 'c1' ? { scale: { name: 'Manhã', days: [1, 2] } } : {}), daysText: () => 'Seg e Ter' };
    const cats = [{ id: 'cat-h', name: 'Cumprimento de Horários e Disciplina', subs: [] }, { id: 'cat-a', name: 'Apresentação e Higiene Pessoal', subs: [] }];
    window.CicluzMatrix = { ...window.CicluzMatrix, activeCats: () => cats, catById: (id) => cats.find((c) => c.id === id) || null, label: () => 'Uniforme sujo' };
    window.CicluzOccurrences = { ...window.CicluzOccurrences, list: () => [{ id: 'o1', collaboratorId: 'c1', matrixCatId: 'cat-a', matrixSubId: 's', date: '2026-11-03', type: 'ADVERTÊNCIA', status: 'Comunicada' }, { id: 'o2', collaboratorId: 'c1', matrixCatId: 'cat-a', matrixSubId: 's', date: '2026-12-03', type: 'ORIENTAÇÃO', status: 'Em análise' }, { id: 'o3', collaboratorId: 'c2', matrixCatId: 'cat-a', matrixSubId: 's', date: '2026-12-04', type: 'ORIENTAÇÃO', status: 'Em análise' }] };
  }, FICHAS);
  const V = p.locator('#avaliacoes-view');
  return {
    ctx, p, V,
    abrir: async (qual) => { await p.evaluate((q) => window.showAvaliacoes(q), qual); if (qual) await p.waitForSelector('#avaliacoes-view.show'); },
    botao: (nome) => V.locator('.content').getByRole('button', { name: nome, exact: true }),
    campo: (nome) => V.getByLabel(nome, { exact: true }),
    opcoes: (nome) => V.getByLabel(nome, { exact: true }).locator('option').allTextContents(),
    erro: () => V.locator('.content [role=alert]').innerText(),
    aviso: () => V.locator('.content [role=status]').innerText(),
    texto: async () => (await V.locator('.content').innerText()).replace(/\s+/g, ' '),
    marcar: (criterio, opcao) => V.getByLabel(criterio + ' — ' + opcao, { exact: true }).check(),
    documento: () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY),
    async retrato(nome, onde = V) {
      if (!PASTA) return;
      for (const largura of [1440, 1024, 768, 390]) {
        await p.setViewportSize({ width: largura, height: 1600 });
        await p.evaluate(() => document.activeElement?.blur?.());
        await p.waitForTimeout(200);
        await p.screenshot({ path: path.join(PASTA, `${nome}-${largura}-luz.png`), animations: 'disabled', caret: 'hide' });
        fs.writeFileSync(path.join(PASTA, `${nome}-${largura}-luz.html`), await onde.evaluate((d) => d.outerHTML));
      }
      await p.setViewportSize({ width: 1024, height: 1600 });
    },
  };
}
const OK = '✅ Conforme', RUIM = '❌ Não conforme', NA = 'N/A — Não se aplica';

try {
  const t = await abrirSite(null);
  const { p, V } = t;

  // ---------- Individual: quem ----------
  await t.abrir('individual');
  ok((await p.locator('#crumb').innerText()).includes('Avaliações') && (await p.locator('#title').innerText()) === 'Avaliações', 'o topo mostra a tela');
  ok(JSON.stringify(await t.opcoes('Setor')) === '["Selecione o setor","Loja › Copa","Loja › Padaria","Loja › Depósito"]', 'lista os setores ativos, com a área');
  await t.retrato('individual');
  await t.botao('Sortear colaborador').click();
  ok((await t.erro()) === 'Escolha o setor antes de sortear.', 'sortear pede o setor');
  await t.botao('Continuar').click();
  ok((await t.erro()) === 'Selecione o setor.', 'continuar pede o setor');
  await t.campo('Setor').selectOption('copa');
  ok(JSON.stringify(await t.opcoes('Colaborador')) === '["Selecione o colaborador","Ana Teste · Atendente","Bruno Teste · Padeiro"]', 'mostra quem é do setor pelo cargo (Ficha de Cargos, também do subsetor) ou pelo cadastro; inativo não');
  ok((await t.texto()).includes('2 colaborador(es) ativo(s) vinculado(s) ao setor'), 'e diz quantos são');
  await t.botao('Continuar').click();
  ok((await t.erro()) === 'Selecione ou sorteie o colaborador.', 'continuar pede o colaborador');
  await t.campo('Setor').selectOption('vazio');
  await t.botao('Sortear colaborador').click();
  ok((await t.erro()) === 'Não há colaboradores neste setor para sortear.' && (await t.texto()).includes('Nenhum colaborador vinculado a este setor ainda.'), 'setor sem ninguém: avisa');
  await t.campo('Setor').selectOption('padaria');
  await t.botao('Sortear colaborador').click();
  ok(['c2', 'c3'].includes(await t.campo('Colaborador').inputValue()), 'sortear escolhe alguém do setor');
  await t.campo('Setor').selectOption('copa');
  await t.campo('Colaborador').selectOption('c1');
  await t.botao('Continuar').click();

  // ---------- Critérios ----------
  const ctxTexto = await t.texto();
  ok(/Setor Loja › Copa Colaborador Ana Teste Cargo Atendente Escala vinculada Manhã · Seg e Ter Ponto Ainda não integrado/.test(ctxTexto), 'os critérios dizem de quem é, o cargo e a escala');
  const grupos = await V.locator('.avaliacoes-group h3').allTextContents();
  ok(grupos.length === 3 && (await V.locator('fieldset.avaliacoes-item').count()) === 15, 'Individual: 3 grupos e 15 critérios: ' + grupos.join(' | '));
  await t.retrato('criterios');
  await t.botao('Ver resultado').click();
  ok((await t.erro()) === 'Marque ao menos um critério como conforme ou não conforme para calcular o aproveitamento.', 'sem marcar nada, não calcula');
  const contador = () => V.locator('.content p[aria-live=polite]').innerText();
  ok((await contador()) === 'Conformes: 0 · Não conformes: 0 · Não se aplica: 0 · Ainda não avaliados: 15 · Aproveitamento parcial: —', 'contador zerado');
  await t.marcar('Bate o ponto corretamente', OK);
  await t.marcar('Camisa', OK);
  await t.marcar('Avental', NA);
  await t.marcar('Calça', RUIM);
  await t.campo('Motivo — Calça').selectOption('Sujo');
  await t.campo('Observação — Calça').fill('Trocar no intervalo');
  await t.marcar('Calça', OK);
  ok(!(await t.campo('Observação — Calça').isVisible()), 'voltar para conforme esconde o motivo');
  await t.marcar('Calça', RUIM);
  ok((await t.campo('Observação — Calça').inputValue()) === '' && (await t.campo('Motivo — Calça').inputValue()) === '', 'e limpa o que foi escrito');
  await t.campo('Motivo — Calça').selectOption('Não tem');
  await t.campo('Observação — Calça').fill('Pedir ao DP');
  await t.marcar('Cabelo preso', RUIM);
  ok((await V.getByLabel('Motivo — Cabelo preso', { exact: true }).count()) === 0, 'higiene não tem lista de motivos');
  ok((await contador()) === 'Conformes: 2 · Não conformes: 2 · Não se aplica: 1 · Ainda não avaliados: 10 · Aproveitamento parcial: 50%', 'o contador acompanha: ' + (await contador()));
  await t.retrato('criterios-marcados');
  await t.botao('Ver resultado').click();

  // ---------- Resultado ----------
  const res = await t.texto();
  ok(res.includes('Avaliação Individual · Copa · Ana Teste') && res.includes('Resultado da avaliação: 50% de aproveitamento.') && res.includes('Pontos positivos: 2 critério(s) atendido(s).'), 'resultado: aproveitamento e pontos positivos');
  ok(res.includes('Calça — Não tem: Pedir Ao DP') && res.includes('Avaliados: 4 · Não se aplica: 1 (fora do cálculo) · Sem avaliação: 10 (também fora do cálculo, nunca contam como conformes).'), 'e o que melhorar, com motivo e observação (o site põe as iniciais em maiúscula)');
  await t.retrato('resultado');
  await t.botao('Ver ocorrências relacionadas').click();
  const J = p.locator('dialog[open]');
  await J.waitFor();
  const rel = await J.locator('form.account-editor').innerText();
  ok(/Nenhuma ocorrência nesta categoria/.test(rel) && (await J.locator('li').allTextContents()).join('|') === '03/12/2026 · ORIENTAÇÃO · Uniforme sujo · Em análise|03/11/2026 · ADVERTÊNCIA · Uniforme sujo · Comunicada', 'ocorrências da mesma pessoa e categoria, da mais nova à mais antiga');
  await t.retrato('ocorrencias', J);
  await J.getByRole('button', { name: 'Fechar', exact: true }).first().click();
  await J.waitFor({ state: 'detached' });
  await t.botao('Salvar avaliação demonstrativa').click();
  ok((await t.aviso()) === 'Avaliação salva. Ela aparece em "Avaliações salvas" e no colaborador/setor avaliado.', 'salva e avisa');
  await t.botao('Salvar avaliação demonstrativa').click();
  ok((await t.aviso()) === 'Esta avaliação já foi salva.' && (await t.documento()).evaluations.length === 1, 'salvar de novo não repete');
  await t.botao('Voltar').click();
  ok((await V.locator('fieldset.avaliacoes-item').count()) === 15 && (await contador()).startsWith('Conformes: 0'), 'Voltar do resultado reabre os critérios em branco');
  await t.botao('Voltar').click();
  ok((await t.campo('Setor').inputValue()) === '', 'e dos critérios, a escolha da pessoa');

  // ---------- Equipe ----------
  await t.abrir('equipe');
  ok(JSON.stringify(await V.locator('.avaliacoes-card b').allTextContents()) === '["Produto","Ambiente","Serviço"]', 'Equipe: três categorias');
  await t.retrato('equipe');
  await V.locator('.avaliacoes-card[data-cat=produto]').click();
  ok(JSON.stringify(await t.opcoes('Produto')) === '["Selecione o produto"]' && (await t.texto()).includes('Escolha o setor.'), 'Produto: primeiro o setor');
  await t.botao('Continuar').click();
  ok((await t.erro()) === 'Selecione o setor e o produto.', 'e pede os dois');
  await t.campo('Setor').selectOption('copa');
  ok(JSON.stringify(await t.opcoes('Produto')) === '["Selecione o produto","★ Curva A · Pão Teste","Bolo Teste"]' && (await t.texto()).includes('2 produto(s) ativo(s) no cadastro; os de Curva A vêm primeiro (★).'), 'produtos ativos, Curva A primeiro');
  await t.retrato('produto');
  await t.campo('Produto').selectOption('p2');
  await t.botao('Continuar').click();
  ok((await t.texto()).includes('Produto Pão Teste (Curva A)'), 'os critérios dizem o produto');
  const produtoCriterios = await V.locator('fieldset.avaliacoes-item legend').allTextContents();
  await t.marcar(produtoCriterios[0], OK);
  await t.marcar(produtoCriterios[1], OK);
  await t.marcar(produtoCriterios[2], RUIM);
  await t.botao('Ver resultado').click();
  ok((await t.texto()).includes('66,7% de aproveitamento') && (await t.botao('Ver ocorrências relacionadas').count()) === 0, 'aproveitamento com uma casa; sem pessoa, sem ocorrências');
  await t.botao('Salvar avaliação demonstrativa').click();
  await t.botao('Alterar seleção').click();
  ok((await V.locator('.avaliacoes-card').count()) === 3, 'Alterar seleção volta às categorias');
  await V.locator('.avaliacoes-card[data-cat=ambiente]').click();
  ok(JSON.stringify(await t.opcoes('Setor ou ambiente')) === '["Selecione o setor ou ambiente","Loja › Copa","Loja › Copa › Pia","Loja › Padaria","Loja › Depósito"]', 'Ambiente: setores e subsetores');
  await t.botao('Continuar').click();
  ok((await t.erro()) === 'Selecione o setor ou ambiente.', 'e pede um');
  await t.retrato('ambiente');
  await t.campo('Setor ou ambiente').selectOption('copa-pia');
  await t.botao('Continuar').click();
  await V.locator('.avaliacoes-item input[value=ok]').first().check();
  await t.botao('Ver resultado').click();
  ok((await t.texto()).includes('Avaliação em Equipe — Ambiente · Pia') && (await t.texto()).includes('100% de aproveitamento') && (await t.texto()).includes('nenhum critério marcado como não conforme'), 'Ambiente: 100%');
  // O Voltar do cabeçalho segue a pilha.
  const voltarDoTopo = () => p.evaluate(() => { const b = [...document.querySelectorAll('#avaliacoes-view .head button, #avaliacoes-view .head-actions button')].find((x) => /voltar/i.test(x.getAttribute('aria-label') || x.title || x.textContent)); b.click(); });
  await voltarDoTopo();
  ok((await V.locator('fieldset.avaliacoes-item').count()) > 0, 'o Voltar do cabeçalho volta uma tela por vez');
  await voltarDoTopo();
  await voltarDoTopo();
  ok((await V.locator('.avaliacoes-card').count()) === 3, 'até as categorias');
  await V.locator('.avaliacoes-card[data-cat=servico]').click();
  ok((await t.texto()).includes('A avaliação de Serviço fica registrada no colaborador avaliado'), 'Serviço: avisa que fica no colaborador');
  await t.retrato('servico');
  await t.campo('Setor').selectOption('copa');
  await t.campo('Colaborador').selectOption('c2');
  await t.botao('Continuar').click();
  ok(!(await t.texto()).includes('Escala vinculada'), 'Serviço não mostra a escala');
  await V.locator('.avaliacoes-item input[value=bad]').first().check();
  await t.botao('Ver resultado').click();
  await t.botao('Salvar avaliação demonstrativa').click();

  // ---------- Geral ----------
  await t.abrir('geral');
  ok((await t.campo('Período: início').inputValue()) === '08/12/2026' && JSON.stringify(await V.locator('datalist option').evaluateAll((l) => l.map((o) => o.value))) === '["Padaria Teste","Outra Teste"]', 'Geral: começa hoje e sugere as empresas dos exames, sem repetir');
  await t.retrato('geral');
  await t.campo('Período: início').fill('');
  await t.botao('Comparar').click();
  ok((await t.erro()) === 'Informe a empresa. Selecione o indicador. Informe o período de referência. Informe o valor de referência. Informe o valor realizado.', 'vazio: diz tudo o que falta');
  await t.campo('Empresa').fill('Padaria Teste');
  await t.campo('Indicador avaliado').selectOption('Aumento de vendas por setor');
  await t.campo('Período: início').fill('09/12/2026');
  await t.campo('Valor de referência').pressSequentially('100000');
  await t.campo('Valor realizado').pressSequentially('112550');
  await t.botao('Comparar').click();
  ok((await t.erro()) === 'O fim do período não pode ser anterior ao início. Selecione o setor para este indicador.', 'período ao contrário e indicador por setor sem setor');
  await t.campo('Período: início').fill('01/12/2026');
  await t.campo('Setor (quando aplicável)').selectOption('padaria');
  await t.botao('Comparar').click();
  const g = (await t.texto()).replace(/\u00a0/g, ' ');
  ok(g.includes('Referência: R$ 1.000,00 · Realizado: R$ 1.125,50') && g.includes('realizado 12,6% acima da referência (+R$ 125,50)'), 'compara os dois valores');
  await t.retrato('geral-comparada');
  await t.botao('Salvar avaliação demonstrativa').click();
  ok((await t.aviso()) === 'Avaliação geral salva.', 'salva a geral');
  await t.campo('Valor realizado').fill('');
  await t.campo('Valor realizado').pressSequentially('90000');
  await t.botao('Comparar').click();
  ok((await t.texto()).replace(/\u00a0/g, ' ').includes('realizado 10% abaixo da referência (−R$ 100,00)') && (await t.aviso()) === '', 'abaixo da referência; comparar de novo limpa o aviso');

  // ---------- Salvas ----------
  await t.abrir('salvas');
  const linhas = () => V.locator('tbody tr').evaluateAll((l) => l.map((r) => [...r.children].slice(0, 4).map((c) => c.textContent).join(' | ')));
  const todas = await linhas();
  ok(todas.length === 4 && [...todas].sort().join('\n') === ['08/12/2026 | Equipe · Produto | Copa · Pão Teste | 66,7%', '08/12/2026 | Equipe · Serviço | Copa · Bruno Teste | 0%', '08/12/2026 | Geral | Aumento de vendas por setor · Padaria Teste | +12,6% vs referência', '08/12/2026 | Individual | Copa · Ana Teste | 50%'].sort().join('\n'), 'as salvas: ' + todas.join(' // '));
  await t.retrato('salvas');
  await t.campo('Colaborador').selectOption('c1');
  ok((await linhas()).length === 1, 'filtra pelo colaborador');
  await t.campo('Setor').selectOption('padaria');
  ok((await t.texto()).includes('Nenhuma avaliação salva para este filtro.'), 'filtro sem resultado avisa');
  await t.campo('Colaborador').selectOption('');
  await V.getByRole('button', { name: 'Ver avaliação de 08/12/2026' }).click();
  const det = (await t.texto()).replace(/\u00a0/g, ' ');
  ok(det.includes('Avaliação Geral · Aumento de vendas por setor · 08/12/2026') && det.includes('Empresa: Padaria Teste · Período: 01/12/2026 a 08/12/2026') && det.includes('Variação: 12,6%'), 'o detalhe da geral');
  await t.retrato('detalhe-geral');
  await t.botao('Voltar').click();
  ok((await linhas()).length === 4, 'Voltar do detalhe refaz a lista, sem filtro');
  await V.locator('tbody tr', { hasText: 'Individual' }).getByRole('button').click();
  ok((await t.texto()).includes('Calça — Não tem: Pedir Ao DP'), 'o detalhe da individual traz o resultado');

  // ---------- Quem lê daqui ----------
  const lidas = await p.evaluate(() => [window.CicluzAvaliacoes.evaluationsOf({ personId: 'c1' }).length, window.CicluzAvaliacoes.relatedToOccurrence({ collaboratorId: 'c1', matrixCatId: 'cat-a' }), window.CicluzAvaliacoes.relatedToOccurrence({ collaboratorId: 'c3', matrixCatId: 'cat-a' }), window.CicluzAvaliacoes.relatedToOccurrence({ collaboratorId: 'c1' })]);
  ok(JSON.stringify(lidas) === '[1,[{"date":"2026-12-08","mode":"individual","pct":50,"bad":["Calça","Cabelo preso"]}],[],[]]', 'a ficha e as ocorrências acham as avaliações da pessoa: ' + JSON.stringify(lidas));
  if (PASTA) {
    const doc = await t.documento();
    doc.evaluations.forEach((e, i) => { e.id = 'id' + i; });
    fs.writeFileSync(path.join(PASTA, 'gravados.json'), JSON.stringify(doc, null, 1));
  }

  // ---------- Entrevistas e o menu ----------
  await p.evaluate(() => window.showEntrevistas());
  ok((await p.locator('#entrevistas-view.show').innerText()).includes('Tela reservada.') && (await p.locator('#title').innerText()) === 'Entrevistas', 'Entrevistas segue como tela reservada');
  await t.retrato('entrevistas', p.locator('#entrevistas-view'));
  await t.abrir();
  const cartoes = V.locator('.docs-subcards .docs-sub-card');
  ok(JSON.stringify(await V.locator('.docs-sub-name').allTextContents()) === '["Avaliação Individual","Avaliação em Equipe","Avaliação Geral","Avaliação do setor","Avaliações salvas"]', 'sem dizer qual, mostra o início com as 5');
  await t.retrato('inicio');
  await V.locator('.avaliacoes-head').click();
  ok(!(await V.locator('.docs-subcards').isVisible()), 'o título do início fecha a lista');
  await V.locator('.avaliacoes-head').click();
  await cartoes.nth(4).click();
  ok((await V.locator('tbody tr').count()) === 4, 'o início abre as salvas');
  await t.botao('Nova avaliação').click();
  ok((await cartoes.count()) === 5, 'Nova avaliação volta ao início');
  await cartoes.nth(3).click();
  ok(await p.locator('#avaliacao-setor-view.show').isVisible(), 'e Avaliação do setor abre a tela dela');
  await t.abrir();
  await voltarDoTopo();
  ok((await V.locator(':scope.show').count()) === 0 && (await p.evaluate(() => document.querySelector('.view.show')?.id)) === 'overview', 'o Voltar do início vai para a Visão Geral');
  await t.ctx.close();

  // ---------- Documento ilegível ----------
  const r = await abrirSite('{"version":9}');
  await r.abrir('salvas');
  ok((await r.texto()).includes('Não foi possível ler as avaliações salvas neste navegador.'), 'documento ilegível: avisa');
  await r.abrir('individual');
  await r.campo('Setor').selectOption('copa');
  await r.campo('Colaborador').selectOption('c1');
  await r.botao('Continuar').click();
  await r.marcar('Camisa', OK);
  await r.botao('Ver resultado').click();
  await r.botao('Salvar avaliação demonstrativa').click();
  ok((await r.erro()) === 'Não foi possível salvar neste navegador.' && (await r.p.evaluate((k) => localStorage.getItem(k), KEY)) === '{"version":9}', 'e nada é gravado por cima');
  await r.retrato('ilegivel');
  await r.ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
