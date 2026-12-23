// DES - Ponto Eletrônico Importação (DP bloco 10), no navegador. A API é FINGIDA aqui, com o contrato de
// servidor/api/src/dp/ponto.controller.ts (banco, CPF cifrado, imutável e permissões: servidor/tests/integracao/dp-ponto.test.ts).
// Confere: o cartão abre a tela nova (o ponto.js antigo saiu), as três linhas do dia, a origem, as pendências, o CPF só mascarado,
// o ajuste, a visão mensal, importar o AFD lido em ISO-8859-1, gerar e apagar o exemplo, sem acesso, 390 e 1280 px.
// Dados fictícios. Uso: node tests/ponto-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

let modo = 'edita'; // 'edita' | 'sem' | 'falha' | 'vazio'
let atraso = 0;
const pedidos = [];
let temExemplo = false;
const importacoes = [];
const relogios = [];
const lugares = [{ id: 'a1', nome: 'Loja Centro', nivel: 1 }, { id: 's1', nome: 'Balcão', nivel: 2 }];

const posicoes = (horas, estados) =>
  horas.map((h, i) => ({ posicao: i + 1, previsto: ['06:00', '09:00', '09:30', '15:00'][i], hora: h, batidaId: h ? 'b' + i : null, diferenca: h ? 0 : null, estado: estados[i], ajuste: null }));
const previsto = { tipo: 'trabalho', posicoes: [{ posicao: 1, hora: '06:00' }, { posicao: 2, hora: '09:00' }, { posicao: 3, hora: '09:30' }, { posicao: 4, hora: '15:00' }] };
const pessoa = (id, nome, batidas, situacao, pendente, motivo, horas, estados, origem = 'relogio') => ({
  colaboradorId: id, nome, posto: 'Balconista · Balcão', horario: 'Manhã', previsto,
  batidas: batidas.map((h, i) => ({ id: id + '-b' + i, hora: h, nsr: i + 1, origem })), ajustes: [],
  dia: { situacao, pendente, motivo, posicoes: posicoes(horas, estados), sobras: [] },
});
const TOL = { marcacaoMin: 5, diaMin: 10 };
const dia = (data) => ({
  data, hoje: data, tolerancias: TOL, coberto: true, origens: ['relogio'],
  pessoas: [
    pessoa('c1', 'Ana Ponto Teste', ['09:05', '09:32', '15:03'], 'ambiguo', true, 'Batidas diferentes das posições: o encaixe é só sugestão.', [null, '09:05', '09:32', '15:03'], ['sem_marcacao', 'ok', 'ok', 'ok']),
    pessoa('c2', 'Bia Ponto Teste', ['06:01', '09:00', '09:30', '15:00'], 'ok', false, null, ['06:01', '09:00', '09:30', '15:00'], ['ok', 'ok', 'ok', 'ok']),
  ],
  semCadastro: [{ cpfMascarado: '•••.444.333-••', horas: ['12:00'], origem: 'relogio' }],
  podeImportar: modo === 'edita', podeAjustar: modo === 'edita',
});
const imp = (nome, origem, novas) => ({
  id: 'i' + (importacoes.length + 1), origem, fonte: origem === 'exemplo' ? 'exemplo' : 'arquivo', arquivoNome: nome, leiaute: '004', repNumero: '00000000000012345',
  relogioNome: origem === 'exemplo' ? null : (relogios[0]?.nome ?? null), geradoEm: '2026-11-30T13:00:00Z',
  periodoDe: '2026-11-30', periodoAte: '2026-11-30', linhas: 10, batidasLidas: novas, batidasNovas: novas, batidasRepetidas: 0, batidasDivergentes: 0,
  linhasIgnoradas: 0, linhasComErro: 1, avisosCrc: 0, avisosHash: 0, importadoPorNome: 'Revisão local', importadoEm: '2026-12-10T12:00:00Z',
});

function atender(metodo, url, corpo) {
  if (modo === 'sem') return [403, { title: 'Sem permissão', status: 403, code: 'PONTO_SEM_ACESSO' }];
  const p = url.pathname;
  const ok = (data, status = 200) => [status, { ok: true, data }];
  if (modo === 'falha') return [500, { title: 'O servidor não respondeu.', status: 500, code: 'ERRO' }];
  if (metodo === 'GET' && p === '/api/dp/ponto/dia' && modo === 'vazio') return ok({ ...dia(url.searchParams.get('data')), pessoas: [], semCadastro: [], origens: [], coberto: false });
  if (metodo === 'GET' && p === '/api/dp/ponto/dia') return ok(dia(url.searchParams.get('data')));
  if (metodo === 'GET' && /\/mes$/.test(p)) {
    const mes = url.searchParams.get('mes');
    const d = dia(mes + '-01').pessoas[0];
    return ok({ colaboradorId: 'c1', nome: d.nome, mes, podeAjustar: true, dias: [1, 2, 3].map((n) => ({ ...d, data: mes + '-0' + n, tolerancias: TOL })) });
  }
  if (metodo === 'GET' && p === '/api/dp/ponto/importacoes') return ok({ importacoes, temExemplo, podeImportar: true, hoje: '2026-12-10', relogios, lugares, podeDesativarRelogio: true });
  if (metodo === 'POST' && p === '/api/dp/ponto/relogios') {
    const id = '00000000-0000-4000-8000-00000000000' + (relogios.length + 1);
    relogios.push({ id, nome: corpo.nome, documento: 'CNPJ 12.345.678/0001-95', repNumero: corpo.repNumero.padStart(17, '0'), localId: corpo.localId, localNome: lugares.find((l) => l.id === corpo.localId)?.nome ?? null, ativo: true });
    return ok({ id }, 201);
  }
  if (metodo === 'POST' && /\/api\/dp\/ponto\/relogios\/[^/]+\/desativar$/.test(p)) {
    const r = relogios.find((x) => p.includes(x.id));
    if (r) r.ativo = false;
    return ok({ id: r?.id });
  }
  if (metodo === 'POST' && p === '/api/dp/ponto/importacoes') {
    const i = imp(corpo.nome, 'relogio', 3);
    importacoes.unshift(i);
    return ok({ importacao: i, erros: [{ linha: 4, motivo: 'Data e hora inválidas.' }], avisoTrailer: null }, 201);
  }
  if (metodo === 'POST' && p === '/api/dp/ponto/exemplo') {
    const i = imp('AFD de exemplo', 'exemplo', 20);
    importacoes.unshift(i);
    temExemplo = true;
    return ok({ importacao: i, erros: [], avisoTrailer: null }, 201);
  }
  if (metodo === 'DELETE' && p === '/api/dp/ponto/exemplo') {
    temExemplo = false;
    importacoes.splice(0, importacoes.length, ...importacoes.filter((x) => x.origem !== 'exemplo'));
    return ok({ ajustes: 0, batidas: 20, importacoes: 1 });
  }
  if (metodo === 'POST' && p === '/api/dp/ponto/ajustes') return ok({ id: 'a1' }, 201);
  return [404, { title: 'Não encontrado.', status: 404, code: 'NAO_ENCONTRADO' }];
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
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }) }));
  // Lista do Mensal: ativos e inativos do cadastro (candidato e cancelado ficam fora).
  await s.route(/\/api\/dp\/colaboradores$/, (r) => r.fulfill({ status: modo === 'sem' ? 403 : 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { colaboradores: [
    { id: 'c1', nome: 'Ana Ponto Teste', situacao: 'ativo' }, { id: 'c9', nome: 'Davi Desligado', situacao: 'inativo' }, { id: 'c8', nome: 'Caio Candidato', situacao: 'candidato' },
  ] } }) }));
  await s.route('**/api/dp/ponto/**', async (r) => {
    const req = r.request();
    const url = new URL(req.url());
    const corpo = req.postData() ? req.postDataJSON() : null;
    pedidos.push({ metodo: req.method(), caminho: url.pathname, busca: url.search, corpo });
    if (atraso) await new Promise((ok) => setTimeout(ok, atraso));
    const [status, resposta] = atender(req.method(), url, corpo || {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof window.showPontoEletronico === 'function' && typeof menuBack === 'function' && window.CicluzComprasUI);
  ok(await s.evaluate(() => !window.CicluzPonto && !window.CicluzPontoConferencia), 'o ponto antigo (ponto.js, ponto-conferencia.js) não carrega mais');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

  // O cartão em Lançamentos Colaboradores abre a tela nova.
  await s.evaluate(() => menuBack(2, 'Lançamentos Colaboradores')());
  await s.getByText('DES - Ponto Eletrônico Importação', { exact: true }).first().click();
  const tela = s.locator('#ponto-eletronico');
  await tela.getByText('Ana Ponto Teste').first().waitFor();
  ok(true, 'o cartão abre a tela nova, lendo do servidor');
  const texto = await tela.innerText();
  ok(/Previsto/i.test(texto) && /Realizado/i.test(texto) && /Ajustado/i.test(texto), 'três linhas por pessoa: previsto, realizado e ajustado');
  ok(/Origem: relógio/.test(texto), 'mostra a origem do dia (relógio)');
  ok(/Ambíguo/.test(texto) && /Sem marcação/.test(texto), 'Ana fica ambígua, com a entrada sem marcação');
  ok(/Tolerância: 5 min por marcação · 10 min no dia/.test(texto), 'tolerância dos parâmetros, só para ler');
  ok(/Pendências do dia/.test(texto) && /Ana Ponto Teste\s*—\s*Ambíguo/.test(texto) && !/Bia Ponto Teste\s*—/.test(texto), 'pendências do dia: só a Ana');
  // Resumo do dia, filtro e busca (10/12/2026): só escondem linhas; a situação vira selo.
  ok(/Resumo de/.test(texto) && /Escalados no dia/.test(texto) && /Sem marcação/.test(texto), 'resumo do dia no alto');
  ok((await tela.locator('.ponto-estado-texto .pill').count()) > 0, 'situação de cada pessoa em selo');
  await tela.getByRole('button', { name: /^Pendências \(/ }).click();
  const soPend = await tela.locator('.ponto-dia th.folha-pessoa').allInnerTexts();
  ok(soPend.length > 0 && soPend.every((t) => /Ana Ponto Teste/i.test(t)), 'chip Pendências: só a Ana ' + JSON.stringify(soPend));
  ok(/Mostrando 1 colaborador de/.test(await tela.innerText()), 'mostrando N de M');
  await tela.getByRole('button', { name: 'Todos', exact: true }).click();
  // O site (layout-review) recolhe a busca num botão redondo: abre e digita.
  await tela.getByRole('button', { name: 'Abrir busca: Buscar colaborador no ponto do dia' }).click();
  const busca = tela.getByRole('searchbox', { name: 'Buscar colaborador no ponto do dia' });
  await busca.fill('bia');
  ok((await tela.locator('.ponto-dia th.folha-pessoa').allInnerTexts()).every((t) => /Bia Ponto Teste/i.test(t)), 'busca pelo nome sem diferenciar maiúscula');
  await busca.fill('');
  ok(/•••\.444\.333-••/.test(texto) && !/\d{3}\.\d{3}\.\d{3}-\d{2}|\b\d{11}\b/.test(texto), 'batida sem cadastro com o CPF mascarado; nenhum CPF inteiro na tela');

  // Navegar o dia relê do servidor.
  const antes = pedidos.length;
  await tela.getByRole('button', { name: 'Dia anterior' }).click();
  await s.waitForFunction((n) => true, antes);
  await tela.getByText('Ana Ponto Teste').first().waitFor();
  ok(pedidos.slice(antes).some((p) => p.caminho === '/api/dp/ponto/dia'), 'dia anterior relê o dia do servidor');

  // Ajuste: camada à parte, com motivo.
  await tela.getByRole('button', { name: /^Ajustar o ponto de Ana Ponto Teste/ }).click();
  let dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Ajustar ponto — Ana Ponto Teste' }).waitFor();
  ok(/Batidas do dia \(não mudam\): 09:05 · 09:32 · 15:03/.test(await dlg.innerText()), 'a janela mostra as batidas brutas, que não mudam');
  await dlg.getByLabel('Ajuste', { exact: true }).selectOption('sem_marcacao');
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  ok(/Escreva o motivo/.test(await dlg.innerText()), 'sem motivo, não grava');
  await dlg.getByLabel('Motivo', { exact: true }).fill('Esqueceu de bater a entrada');
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  await tela.getByText('Ajuste registrado. A batida original não muda.').waitFor();
  const aj = pedidos.findLast((p) => p.caminho === '/api/dp/ponto/ajustes');
  ok(aj && aj.corpo.colaboradorId === 'c1' && aj.corpo.posicao === 1 && aj.corpo.tipo === 'sem_marcacao' && aj.corpo.batidaId === null && aj.corpo.motivo === 'Esqueceu de bater a entrada', 'POST do ajuste: posição 1, sem marcação, com o motivo');

  // Mensal: um colaborador por vez.
  await tela.getByRole('button', { name: 'Mensal', exact: true }).click();
  await tela.getByText(/Ponto — Ana Ponto Teste ·/).waitFor();
  ok(pedidos.some((p) => /\/api\/dp\/ponto\/colaboradores\/c1\/mes/.test(p.caminho)), 'visão mensal lê o mês da pessoa');
  const opcoes = await tela.getByLabel('Colaborador', { exact: true }).locator('option').allTextContents();
  ok(opcoes.includes('Davi Desligado (inativo)') && !opcoes.some((x) => /Caio/.test(x)), 'Mensal lista também o inativo (rescisão) e não o candidato');

  // Importações: sem relógio cadastrado não importa; cadastra o relógio (0068) e o AFD vai lido em ISO-8859-1, com o relógio escolhido.
  await tela.getByRole('button', { name: 'Importações', exact: true }).click();
  await tela.getByText('Nenhum arquivo importado.').waitFor();
  ok(await tela.getByRole('button', { name: 'Importar AFD', exact: true }).isDisabled(), 'sem relógio cadastrado, "Importar AFD" fica desligado');
  ok(await tela.getByText('Nenhum relógio cadastrado.').isVisible(), 'a seção Relógios diz que não há relógio');
  await tela.getByRole('button', { name: 'Cadastrar relógio', exact: true }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Cadastrar relógio' }).waitFor();
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  ok(/Dê um nome ao relógio/.test(await dlg.innerText()), 'sem nome, não cadastra');
  await dlg.getByLabel('Nome', { exact: true }).fill('Relógio Centro');
  await dlg.getByLabel('Documento do empregador', { exact: true }).fill('12.345.678/0001-95');
  await dlg.getByLabel('Número do REP', { exact: true }).fill('12345');
  await dlg.getByLabel('Lugar', { exact: true }).selectOption('a1');
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  await tela.getByText('Relógio cadastrado: Relógio Centro.').waitFor();
  const rel = pedidos.findLast((p) => p.metodo === 'POST' && p.caminho === '/api/dp/ponto/relogios');
  ok(rel && rel.corpo.empregadorDoc === '12345678000195' && rel.corpo.repNumero === '12345' && rel.corpo.localId === 'a1', 'POST do relógio: CNPJ só com dígitos, REP e lugar');
  await tela.getByRole('cell', { name: 'Loja Centro', exact: true }).waitFor();
  ok((await tela.getByLabel('Relógio do arquivo', { exact: true }).locator('option').allTextContents()).includes('Relógio Centro · Loja Centro'), 'o relógio novo aparece na escolha do arquivo');
  const afd = Buffer.from('0000000001AFD de teste com ç e ã\r\n', 'latin1');
  await tela.getByLabel('Arquivo AFD do relógio').setInputFiles({ name: 'AFD-REP.txt', mimeType: 'text/plain', buffer: afd });
  // exact: sem ele, "Nenhum arquivo importado." (a lista ainda vazia) tambem serve e a conferencia roda antes do POST.
  await tela.getByText('Arquivo importado.', { exact: true }).waitFor();
  const imp1 = pedidos.findLast((p) => p.metodo === 'POST' && p.caminho === '/api/dp/ponto/importacoes');
  ok(imp1 && imp1.corpo.nome === 'AFD-REP.txt' && imp1.corpo.conteudo.includes('com ç e ã') && imp1.corpo.relogioId === relogios[0].id, 'POST do AFD com o texto lido em ISO-8859-1 e o relógio escolhido (recebido: ' + JSON.stringify(imp1?.corpo) + '; relógio: ' + relogios[0]?.id + ')');
  await tela.getByText(/Linha 4/).waitFor();
  ok(/Linha 4:\s*Data e hora inválidas\./.test(await tela.innerText()), 'mostra as linhas com erro (número e motivo, sem CPF)');
  ok(/Relógio/.test(await tela.getByRole('table').last().innerText()), 'a importação aparece na lista com a origem Relógio');

  // Gerar e apagar o exemplo.
  ok(await tela.getByRole('button', { name: 'Apagar exemplo', exact: true }).isDisabled(), 'sem exemplo, "Apagar exemplo" fica desligado');
  await tela.getByRole('button', { name: 'Gerar exemplo', exact: true }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByLabel('De', { exact: true }).fill('01/12/2026');
  await dlg.getByLabel('Até', { exact: true }).fill('05/12/2026');
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  await tela.getByText(/Exemplo gerado/).waitFor();
  const ex = pedidos.findLast((p) => p.caminho === '/api/dp/ponto/exemplo' && p.metodo === 'POST');
  ok(ex && ex.corpo.de === '2026-12-01' && ex.corpo.ate === '2026-12-05', 'POST do exemplo com o período');
  ok(/Arquivo de exemplo/.test(await tela.getByRole('table').last().innerText()), 'o exemplo aparece marcado como "Arquivo de exemplo"');
  await tela.getByRole('button', { name: 'Apagar exemplo', exact: true }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  await tela.getByText(/Exemplo apagado: 20 batida/).waitFor();
  ok(pedidos.some((p) => p.metodo === 'DELETE' && p.caminho === '/api/dp/ponto/exemplo'), 'DELETE do exemplo');
  ok(/Relógio Centro/.test(await tela.getByRole('table').last().innerText()) && /até 10:00/.test(await tela.innerText()), 'a lista mostra o relógio e o período até a hora da geração');

  // Desativar o relógio (com confirmação): sai da escolha e "Importar AFD" volta a ficar desligado.
  await tela.getByRole('button', { name: 'Desativar', exact: true }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Desativar relógio — Relógio Centro' }).waitFor();
  await dlg.locator('form.account-editor button.round-action[type=submit]').click();
  await tela.getByText(/Relógio desativado/).waitFor();
  ok(pedidos.some((p) => p.metodo === 'POST' && p.caminho === `/api/dp/ponto/relogios/${relogios[0].id}/desativar`), 'POST de desativar o relógio');
  await tela.getByText('Desativado', { exact: true }).waitFor();
  ok(await tela.getByRole('button', { name: 'Importar AFD', exact: true }).isDisabled(), 'relógio desativado: sem relógio ativo, não importa');

  // Teclado: as visões, o navegador do dia e o ajuste funcionam sem mouse; Esc fecha a janela.
  await tela.getByRole('button', { name: 'Diária', exact: true }).focus();
  await s.keyboard.press('Enter');
  await tela.getByText('Ana Ponto Teste').first().waitFor();
  ok(await tela.getByRole('button', { name: 'Diária', exact: true }).getAttribute('aria-pressed') === 'true', 'teclado: Enter no chip troca a visão (aria-pressed)');
  await tela.getByRole('button', { name: 'Próximo dia' }).focus();
  await s.keyboard.press('Enter');
  await tela.getByText('Ana Ponto Teste').first().waitFor();
  await tela.getByRole('button', { name: /^Ajustar o ponto de Ana Ponto Teste/ }).focus();
  await s.keyboard.press('Enter');
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Ajustar ponto — Ana Ponto Teste' }).waitFor();
  await s.waitForTimeout(300);
  ok(await dlg.evaluate((d) => d.contains(document.activeElement) && document.activeElement !== d), 'teclado: a janela de ajuste abre com o foco num campo');
  await s.keyboard.press('Escape');
  await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  ok((await s.locator('dialog[open]').count()) === 0, 'teclado: Esc fecha a janela sem gravar');
  ok((await tela.locator('table th[scope=rowgroup]').count()) > 0 && (await tela.locator('table th[scope=row]').count()) > 0, 'leitor de tela: a pessoa e as linhas (previsto, realizado, ajustado) são cabeçalhos da tabela');

  // Estados: carregando, falha com "Tentar de novo", e vazio. O bloco Parâmetros do fim da tela tem o próprio "Tentar de novo" (a API dos parâmetros não é fingida aqui): este é o do Ponto.
  const tentarPonto = tela.locator('button:not(.parametros-dp-caixa *)', { hasText: 'Tentar de novo' });
  atraso = 600;
  await tela.getByRole('button', { name: 'Dia anterior' }).click();
  ok(await tela.getByText('Carregando…').isVisible(), 'estado carregando');
  await tela.getByText('Ana Ponto Teste').first().waitFor();
  atraso = 0;
  modo = 'falha';
  await tela.getByRole('button', { name: 'Dia anterior' }).click();
  await tela.getByText('O servidor não respondeu.').waitFor();
  ok(await tentarPonto.isVisible(), 'estado de falha com "Tentar de novo"');
  modo = 'vazio';
  await tentarPonto.click();
  await tela.getByText('Nenhum colaborador ativo.').waitFor();
  ok(/Nenhuma batida neste dia/.test(await tela.innerText()), 'estado vazio: sem colaborador e sem batida');
  modo = 'edita';
  await tela.getByRole('button', { name: 'Próximo dia' }).click();
  await tela.getByText('Ana Ponto Teste').first().waitFor();

  // 390, 768, 1024 e 1440 px: sem rolagem para o lado (as tabelas rolam dentro do quadro).
  const larguras = [390, 768, 1024, 1440].flatMap((l) => ['Diária', 'Mensal', 'Importações'].map((v) => [v, l]));
  for (const [visao, largura] of larguras) {
    await s.setViewportSize({ width: largura, height: 800 });
    await tela.getByRole('button', { name: visao, exact: true }).click();
    await s.waitForTimeout(150);
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px, ${visao}: sem rolagem para o lado (${sobra})`);
    if (process.env.PRINTS) await s.screenshot({ path: `${process.env.PRINTS}/ponto-${visao}-${largura}.png`, fullPage: true });
  }
  await s.setViewportSize({ width: 1280, height: 900 });

  // Sem acesso.
  modo = 'sem';
  await tela.getByRole('button', { name: 'Diária', exact: true }).click();
  await tela.getByText(/Você não tem acesso ao ponto/).waitFor();
  ok(true, 'sem acesso: diz qual permissão pedir');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
if (falhas) {
  console.error(falhas + ' verificação(ões) falharam.');
  process.exit(1);
}
console.log('ponto-telas: tudo certo');
process.exit(0);
