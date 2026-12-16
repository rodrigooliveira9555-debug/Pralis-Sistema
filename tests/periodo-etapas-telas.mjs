// DES - Período de Teste por etapas (Marco, 16/12/2026: "trabalhar por etapa", "algo que não tenha tanta informação numa página só",
// "100% responsivo"; o molde de DES - Exames Ocupacionais). Confere: a tela em duas abas (Períodos · Contrato de experiência), com
// "Para fazer agora" no topo; cada período é uma linha que abre o período com as ações (não há mais tabela nem botões de ícone); o
// lançamento abre em três etapas com o cartão de etapas de anel; Avançar trava só no que falta na etapa de agora; Salvar fica na
// revisão e grava o mesmo PUT de antes; a decisão do DP sai da janela do período; 390/768/1024/1440 sem rolagem para o lado, no tema
// claro e no escuro, e nenhum erro de JavaScript. A API é FINGIDA. Dados fictícios.
// Uso: node tests/periodo-etapas-telas.mjs [pasta-dos-prints]
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const prints = process.argv[2] || '';
if (prints) fs.mkdirSync(prints, { recursive: true });
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diaMais = (n) => { const d = new Date(HOJE + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const br = (iso) => iso.split('-').reverse().join('/');
const agora = () => new Date().toISOString();
const periodo = (inicio, fim, decisao) => ({ inicio, fim, dias: Math.round((Date.parse(fim) - Date.parse(inicio)) / 864e5) + 1, cancelado: false, observacoes: '', decisao, decididoEm: decisao ? agora() : null, versao: 1, criadoEm: agora(), atualizadoEm: agora() });
const pessoa = (id, nome, cpf, periodoTeste) => ({
  id, nome, situacao: 'candidato', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: { periodoTeste, completoEm: null, ativadoEm: null },
});
const colaboradores = [
  pessoa('c1', 'Ana Teste', '52998224725', periodo(diaMais(-29), diaMais(-1), null)), // prazo encerrado: pede a decisão
  pessoa('c2', 'Bruno Teste', '11144477735', periodo(diaMais(-5), diaMais(9), null)), // em andamento
  pessoa('c3', 'Caio Teste', '39053344705', null), // APTO, pode começar
];
const dados = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exame = (id, colaboradorId) => ({ id, colaboradorId, tipo: 'admissional', agenda: 'realizado', data: diaMais(-40), hora: '08:00', resultado: 'apto', resultadoEm: agora(), venceEm: null, versao: 2, criadoEm: agora(), atualizadoEm: agora(), dados });
const exames = [exame('ex1', 'c1'), exame('ex2', 'c2'), exame('ex3', 'c3')];
const pedidos = [];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, data, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => json(r, { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } }));
  await s.route('**/api/dp/exames', (r) => json(r, { hoje: HOJE, exames }));
  await s.route(/\/api\/dp\/colaboradores/, (r) => {
    const req = r.request();
    const u = new URL(req.url());
    if (req.method() === 'GET' && u.pathname === '/api/dp/colaboradores') return json(r, lista());
    const corpo = req.postDataJSON();
    pedidos.push({ metodo: req.method(), caminho: u.pathname, corpo });
    const c = colaboradores.find((x) => x.id === u.pathname.split('/')[4]);
    const pt = c.admissao.periodoTeste;
    if (u.pathname.endsWith('/decisao')) {
      Object.assign(pt, { decisao: corpo.decisao, decididoEm: agora(), versao: pt.versao + 1 });
      return json(r, lista());
    }
    c.admissao.periodoTeste = { ...periodo(corpo.inicio, corpo.fim, null), ...(pt ? { criadoEm: pt.criadoEm } : {}), observacoes: corpo.observacoes, versao: (pt ? pt.versao : 0) + 1 };
    return json(r, { primeiro: !pt, ...lista() });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople?.get().people.length === 3 && window.CicluzPeople.get().exams.length === 3 && window.showTrial);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu')?.click(); window.showTrial(); });
  const tela = s.locator('#trial-view');

  // 1. Abas: uma coisa por vez.
  const abas = tela.getByRole('tablist', { name: 'Período de Teste' });
  ok((await abas.getByRole('tab').allInnerTexts()).join('|') === 'Períodos|Contrato de experiência', 'duas abas: Períodos e Contrato de experiência');
  ok(await tela.getByRole('tab', { name: 'Períodos' }).getAttribute('aria-selected') === 'true', 'abre na aba Períodos');
  const fazer = tela.locator('section.compras-secao', { has: s.locator('h3', { hasText: 'Para fazer agora' }) });
  await fazer.waitFor();
  ok(/Ana Teste/.test(await fazer.innerText()) && !/Bruno Teste/.test(await fazer.innerText()), 'Para fazer agora: a Ana (prazo encerrado), não o Bruno (em andamento)');
  ok(/Podem começar o período/.test(await fazer.innerText()) && /Caio Teste/.test(await fazer.innerText()), 'Para fazer agora: o Caio pode começar');
  ok(await tela.locator('table').count() === 0 && await tela.locator('.people-alerts, .form-note').count() === 0, 'sem tabela, sem avisos soltos e sem a explicação fixa');
  if (prints) await s.screenshot({ path: prints + '/periodo-lista-1280.png' });

  // 2. A linha abre o período com as ações por extenso; nenhuma linha tem botão de ícone.
  const linhas = tela.locator('.exames-lista > .compras-linha');
  ok(await linhas.count() === 2, 'uma linha por período');
  ok(await tela.locator('.exames-lista .uniforms-icon-action, .exames-lista .icon-action').count() === 0, 'nenhum botão de ícone nas linhas');
  await tela.getByRole('button', { name: /^Abrir período de teste de Bruno Teste/ }).click();
  const janelaB = s.locator('dialog[open]', { hasText: 'Período de teste — Bruno Teste' });
  await janelaB.waitFor();
  const acoes = await janelaB.getByRole('group', { name: /O que fazer com o período de teste/ }).getByRole('button').allInnerTexts();
  ok(acoes.join('|') === 'Aprovar Continuidade|Não aprovar continuidade|Editar período', 'a janela do período traz as ações: ' + acoes.join(' · '));
  if (prints) await s.screenshot({ path: prints + '/periodo-aberto-1280.png' });
  await janelaB.getByRole('button', { name: 'Fechar' }).first().click();
  await janelaB.waitFor({ state: 'detached' });

  // 3. Lançamento novo em três etapas.
  await tela.getByRole('button', { name: 'Registrar período de teste de um candidato' }).click();
  const guia = s.locator('#trial-view dialog[open]');
  await guia.waitFor();
  ok(await guia.locator('.stepper-anel').count() === 1, 'o lançamento tem o cartão de etapas de anel');
  const etapaVisivel = () => guia.locator('form > .compras-etapa:visible').getAttribute('aria-label');
  ok(/Etapa 1 de 3: Candidato/.test(await etapaVisivel()), 'começa na etapa 1: ' + (await etapaVisivel()));
  ok(await guia.locator('form > .compras-etapa:visible').count() === 1, 'uma etapa à vista por vez');
  const salvar = guia.locator('form button[type=submit]', { hasText: 'Salvar' });
  ok(await salvar.count() === 0, 'no lançamento novo, Salvar só na revisão');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  const alerta = guia.locator('.profiles-error[role=alert]').last();
  ok((await alerta.innerText()) === 'Selecione o candidato.' && /Etapa 1 de 3/.test(await etapaVisivel()), 'Avançar trava e mostra só o que falta na etapa 1: ' + (await alerta.innerText()));
  const opcoes = await guia.getByLabel('Colaborador', { exact: true }).locator('option').allInnerTexts();
  ok(opcoes.some((o) => o.startsWith('Caio Teste')), 'o Caio (APTO, sem período) está entre os candidatos: ' + opcoes.join(' | '));
  await guia.getByLabel('Colaborador', { exact: true }).selectOption('c3');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Etapa 2 de 3: Datas e situação/.test(await etapaVisivel()), 'etapa 2: Datas e situação');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Informe a data de início/.test(await alerta.innerText()) && /Etapa 2/.test(await etapaVisivel()), 'sem as datas, a etapa 2 não passa');
  await guia.getByLabel('Data de início do teste').fill(br(HOJE));
  await guia.getByLabel('Data final do teste').fill(br(diaMais(29)));
  ok((await guia.getByLabel('Quantidade de dias').inputValue()) === '30 dias corridos', 'a quantidade de dias sai das datas');
  await guia.getByLabel('Observações').fill('Acompanhar na padaria.');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Etapa 3 de 3: Revisar e salvar/.test(await etapaVisivel()), 'etapa 3: Revisar e salvar');
  const revisao = await guia.locator('form > .compras-etapa:visible').innerText();
  ok(/Caio Teste/.test(revisao) && revisao.includes(br(diaMais(29))) && /30 dias corridos/.test(revisao) && /Acompanhar na padaria/.test(revisao), 'a revisão resume as etapas');
  if (prints) await s.screenshot({ path: prints + '/periodo-revisao-1280.png' });
  await guia.getByRole('button', { name: 'Editar Candidato' }).click();
  ok(/Etapa 1 de 3/.test(await etapaVisivel()), 'Editar da revisão leva à etapa');
  await guia.locator('.stepper-anel button[aria-label^="Etapa 3"]').click();
  ok(/Etapa 3 de 3/.test(await etapaVisivel()), 'o anel leva à revisão (etapas anteriores certas)');
  await salvar.click();
  await tela.getByText(/Período de teste salvo: Caio Teste · 30 dias corridos/).waitFor();
  const put = pedidos.at(-1);
  ok(put?.metodo === 'PUT' && put.caminho === '/api/dp/colaboradores/c3/periodo-teste' && put.corpo.inicio === HOJE && put.corpo.fim === diaMais(29) && put.corpo.cancelado === false && put.corpo.versao === null && put.corpo.observacoes === 'Acompanhar na padaria.', 'Salvar grava o PUT de sempre: ' + JSON.stringify(put?.corpo));
  ok(await guia.count() === 0 && await linhas.count() === 3, 'a janela fecha e o período novo entra na lista');

  // 4. Decisão do DP na janela do período, que volta com o link do Cadastro Completo.
  await fazer.getByRole('button', { name: 'Registrar a decisão do período de teste de Ana Teste' }).click();
  const janelaA = s.locator('dialog[open]', { hasText: 'Período de teste — Ana Teste' });
  await janelaA.getByRole('button', { name: 'Aprovar Continuidade', exact: true }).click();
  await s.locator('dialog[open]', { hasText: 'Aprovar continuidade?' }).getByRole('button', { name: 'Aprovar Continuidade' }).click();
  await tela.getByText(/Ana Teste aprovado\(a\) para continuidade/).waitFor();
  const dec = pedidos.at(-1);
  ok(dec.metodo === 'POST' && dec.caminho === '/api/dp/colaboradores/c1/periodo-teste/decisao' && dec.corpo.decisao === 'aprovado' && dec.corpo.versao === 1, 'POST da decisão com a versão: ' + JSON.stringify(dec.corpo));
  ok((await janelaA.getByRole('button', { name: 'Gerar Link de Cadastro Completo' }).count()) === 1, 'a janela volta com o link do Cadastro Completo');
  await janelaA.getByRole('button', { name: 'Fechar' }).first().click();
  await janelaA.waitFor({ state: 'detached' });
  ok(!/Ana Teste/.test(await fazer.innerText()), 'decidido, a Ana sai do Para fazer agora');

  // 5. Editar um período gravado abre na revisão, com Salvar em qualquer etapa.
  await tela.getByRole('button', { name: /^Abrir período de teste de Bruno Teste/ }).click();
  await s.locator('dialog[open]', { hasText: 'Período de teste — Bruno Teste' }).getByRole('button', { name: 'Editar período' }).click();
  await guia.waitFor();
  ok(/Etapa 3 de 3/.test(await etapaVisivel()), 'editar abre na revisão');
  await guia.getByRole('button', { name: 'Editar Datas e situação' }).click();
  ok(await salvar.count() === 1, 'editando, Salvar aparece fora da revisão');
  await guia.getByLabel('Data final do teste').fill('');
  await salvar.click();
  ok(/Etapa 2 de 3/.test(await etapaVisivel()) && /Informe a data final/.test(await alerta.innerText()), 'Salvar com erro fica na etapa do erro');
  await guia.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await guia.waitFor({ state: 'detached' });

  // 6. Larguras e temas: sem rolagem para o lado, na lista, nas duas abas e em cada etapa do lançamento.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: largura < 500 ? 844 : 900 });
      const sobra = () => s.evaluate(() => {
        const d = document.querySelector('dialog[open]');
        const raiz = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        return Math.max(raiz, d ? d.scrollWidth - d.clientWidth : 0);
      });
      const tema = escuro ? 'escuro' : 'claro';
      ok((await sobra()) <= 0, `lista ${largura}px ${tema}: sem rolagem para o lado`);
      if (prints && (largura === 390 || !escuro)) await s.screenshot({ path: `${prints}/periodo-lista-${largura}-${tema}.png`, fullPage: largura === 390 });
      await tela.getByRole('tab', { name: 'Contrato de experiência' }).click();
      ok((await sobra()) <= 0, `aba Contrato de experiência ${largura}px ${tema}: sem rolagem para o lado`);
      await tela.getByRole('tab', { name: 'Períodos' }).click();
      await tela.getByRole('button', { name: 'Registrar período de teste de um candidato' }).click();
      await guia.waitFor();
      await guia.getByLabel('Colaborador', { exact: true }).selectOption({ index: 1 });
      for (let k = 1; k <= 3; k++) {
        ok((await sobra()) <= 0, `lançamento etapa ${k} ${largura}px ${tema}: sem rolagem para o lado`);
        if (prints && (largura === 390 || !escuro)) await s.screenshot({ path: `${prints}/periodo-etapa${k}-${largura}-${tema}.png` });
        if (k === 2) {
          await guia.getByLabel('Data de início do teste').fill(br(HOJE));
          await guia.getByLabel('Data final do teste').fill(br(diaMais(14)));
        }
        if (k < 3) await guia.getByRole('button', { name: 'Avançar' }).click();
      }
      await guia.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await guia.waitFor({ state: 'detached' });
    }
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} catch (e) {
  console.error(e);
  falhas++;
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
