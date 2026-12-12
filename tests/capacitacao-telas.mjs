// Capacitação (DP bloco 15.1) no cartão DES - Capacitação / Desenvolvimento (React: servidor/telas-site). A API é FINGIDA, com o contrato
// de servidor/api/src/dp/treinamentos.controller.ts (regras, permissões e banco: servidor/tests/integracao/dp-treinamentos.test.ts).
// Confere: o cartão não é mais vazio; cadastrar o treinamento (título, link, quiz) com as recusas da tela; lançar quem fez (a tela
// manda as respostas, não a nota); ver as respostas; a seção Capacitação na pasta do colaborador; quem só consulta; 390, 768, 1024 e
// 1440 px, tema escuro, sem rolagem para o lado e sem erro de JavaScript. Desde 10/12/2026: passo a passo, resumo, "Quem fez" dos que
// deviam fazer, "Quem falta" (lançar com a pessoa e o treinamento já escolhidos) e o vazio que ensina. Dados fictícios. Uso: node tests/capacitacao-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const agora = () => new Date().toISOString();
const pessoa = (id, nome, situacao) => ({
  id, nome, situacao, turno: 'Manhã', versao: 3, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.444.777-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf: '11144477735', admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
});
const colaboradores = [pessoa('c1', 'Carla Teste', 'ativo'), pessoa('c2', 'Davi Teste', 'candidato'), pessoa('c3', 'Eva Teste', 'cancelado')];

let treinamentos = [];
let registros = [];
let modo = 'edita'; // 'edita' | 've'
// Quantos lançamentos a lista traz (a API traz os 1000 mais recentes); o resumo `ultimas` conta todos (11/12/2026).
let limite = Infinity;
const pedidos = [];
const erro = (status, code, title) => [status, { title, status, code }];
const ordenados = () => [...registros].sort((a, b) => b.data.localeCompare(a.data) || b.registradoEm.localeCompare(a.registradoEm));
const lista = () => ({
  treinamentos: treinamentos.map((t) => ({ ...t, pessoas: new Set(registros.filter((r) => r.treinamentoId === t.id).map((r) => r.colaboradorId)).size })),
  registros: ordenados().slice(0, limite),
  ultimas: ordenados().filter((r, i, l) => l.findIndex((x) => x.treinamentoId === r.treinamentoId && x.colaboradorId === r.colaboradorId) === i)
    .map((r) => ({ treinamentoId: r.treinamentoId, colaboradorId: r.colaboradorId, nota: r.nota, data: r.data })),
  totalRegistros: registros.length,
  podeEditar: modo === 'edita',
  hoje: HOJE,
});

function atender(metodo, url, corpo) {
  const caminho = url.pathname;
  if (caminho === '/api/dp/colaboradores' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores } }];
  const daPasta = caminho.match(/^\/api\/dp\/colaboradores\/([^/]+)\/treinamentos$/);
  if (daPasta) return [200, { ok: true, data: { registros: lista().registros.filter((r) => r.colaboradorId === daPasta[1]) } }];
  if (caminho === '/api/dp/treinamentos' && metodo === 'GET') return [200, { ok: true, data: lista() }];
  if (!caminho.startsWith('/api/dp/treinamentos')) return erro(404, 'NOT_FOUND', 'Rota não fingida.');
  pedidos.push({ metodo, caminho, corpo });
  if (modo !== 'edita') return erro(403, 'TREINAMENTOS_SEM_ACESSO', 'Sem permissão.');
  if (caminho === '/api/dp/treinamentos/registros') {
    const t = treinamentos.find((x) => x.id === corpo.treinamentoId);
    if (!t || t.versao !== corpo.versao) return erro(409, 'TREINAMENTO_VERSAO', 'O treinamento mudou.');
    const itens = t.perguntas.map((p) => ({ enunciado: p.enunciado, alternativas: p.alternativas, correta: p.correta, escolhida: corpo.respostas.find((r) => r.perguntaId === p.id).escolhida }));
    const acertos = itens.filter((x) => x.escolhida === x.correta).length;
    const id = 'r' + (registros.length + 1);
    registros.push({
      id, colaboradorId: corpo.colaboradorId, colaboradorNome: colaboradores.find((c) => c.id === corpo.colaboradorId).nome, treinamentoId: t.id,
      treinamentoTitulo: t.titulo, data: corpo.data, acertos, total: itens.length, nota: Math.round((acertos * 100) / itens.length), itens,
      registradoPorNome: 'Dora DP', registradoEm: agora(),
    });
    return [201, { ok: true, data: { ...lista(), id } }];
  }
  const id = caminho === '/api/dp/treinamentos' ? null : decodeURIComponent(caminho.split('/').at(-1));
  if (id === null) {
    const novo = { ...corpo, id: 't' + (treinamentos.length + 1), versao: 1, atualizadoEm: agora() };
    treinamentos.push(novo);
    return [201, { ok: true, data: { ...lista(), id: novo.id } }];
  }
  const t = treinamentos.find((x) => x.id === id);
  if (!t) return erro(404, 'TREINAMENTO_NAO_ENCONTRADO', 'Treinamento não encontrado.');
  if (t.versao !== corpo.versao) return erro(409, 'TREINAMENTO_VERSAO', 'Outra pessoa alterou.');
  Object.assign(t, { ...corpo, versao: t.versao + 1, atualizadoEm: agora() });
  return [200, { ok: true, data: { ...lista(), id } }];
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
  s.on('pageerror', (e) => erros.push(e.message + (process.env.PILHA ? ' @ ' + e.stack : '')));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  // O resto da API do DP (a pasta busca exames, checklist…): vazio ou "não fingida", sem quebrar a tela.
  await s.route('**/api/dp/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }) }));
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route(/\/api\/dp\/exames(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { hoje: HOJE, exames: [] } }) }));
  await s.route('**/api/dp/checklist**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { itens: [], responsaveis: [] } }) }));
  await s.route(/\/api\/dp\/(colaboradores|treinamentos)/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && typeof window.showCapacitacao === 'function' && window.CicluzPeople.get().people.some((x) => x.name === 'Carla Teste'));

  ok(await s.evaluate(() => !/vz\('DES - Capacitação \/ Desenvolvimento'/.test(document.documentElement.innerHTML)), 'o cartão DES - Capacitação / Desenvolvimento não é mais vazio');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showCapacitacao(); });
  const tela = s.locator('#capacitacao-view');
  await tela.getByText('Nenhum treinamento cadastrado ainda.').waitFor();
  ok(true, 'abre com o vazio que ensina');
  ok((await tela.getByRole('button', { name: 'Esconder o passo a passo' }).getAttribute('aria-expanded')) === 'true', 'sem treinamento, o passo a passo vem aberto (aria-expanded)');
  ok(await tela.getByText(/Ninguém fez treinamento ainda/).isVisible(), 'quem fez vazio');
  ok((await tela.getByRole('button', { name: /^(Lançar quem fez|Novo treinamento)$/ }).count()) === 0, 'vazio: um botão só para começar (sem Novo e sem Lançar)');
  ok((await tela.getByRole('heading', { name: 'Resumo' }).count()) === 0 && (await tela.getByRole('heading', { name: 'Quem falta' }).count()) === 0, 'vazio: sem resumo e sem quem falta');

  // Novo treinamento: a tela recusa o que falta antes de ir ao servidor.
  await tela.getByRole('button', { name: 'Cadastrar o primeiro treinamento', exact: true }).click();
  let dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Novo treinamento' }).waitFor();
  await dlg.getByRole('textbox', { name: 'Título' }).fill('Boas-Vindas');
  await dlg.getByRole('textbox', { name: 'Link do vídeo' }).fill('http://video.teste/x');
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await dlg.getByText(/começando com https:\/\//).waitFor();
  ok(pedidos.length === 0, 'link sem https e quiz vazio: recusa na tela, nada vai ao servidor');
  ok(/escreva a pergunta/.test(await dlg.innerText()) && /marque a alternativa certa/.test(await dlg.innerText()), 'pede o texto da pergunta e a alternativa certa');

  await dlg.getByRole('textbox', { name: 'Link do vídeo' }).fill('https://video.teste/boas-vindas');
  await dlg.getByRole('textbox', { name: 'Texto da pergunta 1' }).fill('Lavar as mãos antes de começar?');
  await dlg.getByRole('textbox', { name: 'Pergunta 1, alternativa A' }).fill('Sim');
  await dlg.getByRole('textbox', { name: 'Pergunta 1, alternativa B' }).fill('Não');
  await dlg.getByRole('combobox', { name: 'Alternativa certa da pergunta 1' }).selectOption({ label: 'Alternativa A' });
  await dlg.getByRole('button', { name: 'Incluir pergunta', exact: true }).click();
  await dlg.getByRole('textbox', { name: 'Texto da pergunta 2' }).fill('Onde fica o uniforme?');
  await dlg.getByRole('button', { name: 'Incluir alternativa', exact: true }).nth(1).click();
  await dlg.getByRole('textbox', { name: 'Pergunta 2, alternativa A' }).fill('No armário');
  await dlg.getByRole('textbox', { name: 'Pergunta 2, alternativa B' }).fill('Em casa');
  await dlg.getByRole('textbox', { name: 'Pergunta 2, alternativa C' }).fill('No balcão');
  await dlg.getByRole('combobox', { name: 'Alternativa certa da pergunta 2' }).selectOption({ label: 'Alternativa A' });
  ok((await dlg.getByRole('textbox', { name: 'Texto da pergunta 1' }).inputValue()) === 'Lavar as mãos antes de começar?', 'incluir pergunta não apaga o que já foi escrito');
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  await tela.getByText('Treinamento Boas-Vindas salvo.').waitFor();
  const criado = pedidos.at(-1);
  ok(criado.metodo === 'POST' && criado.caminho === '/api/dp/treinamentos' && criado.corpo.versao === null && criado.corpo.perguntas.length === 2
    && criado.corpo.perguntas[1].alternativas.length === 3 && criado.corpo.perguntas[0].correta === 0 && criado.corpo.cargos.length === 0, 'POST com o quiz (2 perguntas, 3 alternativas na 2ª) e sem cargos: ' + JSON.stringify(criado.corpo).slice(0, 160));
  const linhaT = tela.getByRole('row', { name: /^Boas-Vindas/ });
  ok(/2 perguntas/.test(await linhaT.innerText()) && /Todos os cargos/.test(await linhaT.innerText()) && /0 de 1/.test(await linhaT.innerText()), 'linha: 2 perguntas, todos os cargos, 0 de 1 (a única ativa)');
  ok((await linhaT.getByRole('link', { name: 'Abrir o vídeo' }).getAttribute('href')) === 'https://video.teste/boas-vindas', 'link do vídeo na linha');
  ok((await tela.getByRole('button', { name: 'Ver o passo a passo' }).getAttribute('aria-expanded')) === 'false', 'com treinamento, o passo a passo vem fechado');
  const resumo = tela.locator('.compras-secao', { has: s.getByRole('heading', { name: 'Resumo' }) });
  const tResumo = (await resumo.innerText()).replace(/\s+/g, ' ');
  ok(/Treinamentos ativos .*1 de 1/.test(tResumo) && /somando 1 pessoa\. 1 /.test(tResumo), 'resumo: 1 de 1 ativo e 1 por fazer: ' + tResumo);
  const falta = tela.locator('.compras-secao', { has: s.getByRole('heading', { name: 'Quem falta' }) });
  ok(/Carla Teste/.test(await falta.innerText()) && !/Davi|Eva/.test(await falta.innerText()), 'quem falta: só a ativa (sem candidato e cancelado)');

  // Lançar quem fez: só ativo e candidato; a tela manda as respostas, o servidor devolve a nota.
  await tela.getByRole('button', { name: 'Lançar quem fez', exact: true }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Lançar quem fez' }).waitFor();
  const opcoes = await dlg.getByRole('combobox', { name: 'Colaborador' }).locator('option').allInnerTexts();
  ok(opcoes.includes('Carla Teste') && opcoes.includes('Davi Teste (candidato)') && !opcoes.some((o) => /Eva/.test(o)), 'escolha: ativo e candidato, sem cancelado: ' + opcoes.join(' | '));
  ok((await dlg.getByRole('combobox', { name: 'Colaborador' }).inputValue()) === '', 'pelo botão geral, ninguém vem escolhido');
  await dlg.getByRole('button', { name: 'Cancelar', exact: true }).filter({ visible: true }).first().click();
  await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

  // Pelo "Quem falta": a pessoa e o treinamento já vêm escolhidos.
  await falta.getByRole('button', { name: 'Lançar Boas-Vindas de Carla Teste' }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Lançar quem fez' }).waitFor();
  ok((await dlg.getByRole('combobox', { name: 'Colaborador' }).inputValue()) === 'c1' && (await dlg.getByRole('combobox', { name: 'Treinamento' }).inputValue()) === 't1', 'quem falta: Carla e Boas-Vindas já escolhidos');
  await dlg.getByRole('link', { name: 'abrir o vídeo de Boas-Vindas' }).waitFor();
  await dlg.getByRole('radio', { name: 'A) Sim' }).check();
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await dlg.getByText('Responda todas as perguntas (falta: 2).').waitFor();
  ok(pedidos.length === 1, 'pergunta sem resposta: recusa na tela');
  await dlg.getByRole('radio', { name: 'B) Em casa' }).check();
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await tela.getByText('Boas-Vindas de Carla Teste salvo: nota 50 (1 de 2).').waitFor();
  const lancado = pedidos.at(-1);
  ok(lancado.caminho === '/api/dp/treinamentos/registros' && lancado.corpo.colaboradorId === 'c1' && lancado.corpo.versao === 1 && lancado.corpo.data === HOJE
    && lancado.corpo.nota === undefined && JSON.stringify(lancado.corpo.respostas.map((r) => r.escolhida)) === '[0,1]', 'POST com as respostas, a data de hoje e a versão, sem nota');
  const linhaR = tela.getByRole('row', { name: /Carla Teste/ });
  ok(/50 \(1 de 2\)/.test(await linhaR.innerText()) && /Dora DP/.test(await linhaR.innerText()), 'quem fez: nota e quem lançou');
  ok(/Todos \(1\)/.test(await linhaT.innerText()) && /\b50\b/.test(await linhaT.innerText()), 'o treinamento: todos (1) fizeram, nota média 50');
  await falta.getByText('Todos os colaboradores ativos fizeram os treinamentos do cargo.').waitFor();
  ok(true, 'quem falta esvazia depois do lançamento');

  // Resumo do servidor: com a lista cortada no lançamento mais recente (como os 1000 da API), a Carla some de Quem fez, mas
  // continua contando em Quem fez do treinamento, na nota média e em Quem falta.
  registros.push({ id: 'r-davi', colaboradorId: 'c2', colaboradorNome: 'Davi Teste', treinamentoId: 't1', treinamentoTitulo: 'Boas-Vindas',
    data: HOJE, acertos: 2, total: 2, nota: 100, itens: [], registradoPorNome: 'Dora DP', registradoEm: agora() });
  limite = 1;
  await s.evaluate(() => window.showCapacitacao());
  await tela.getByText('A lista mostra o lançamento mais recente de 2. Quem fez, Quem falta e a nota média contam todos; o histórico inteiro de cada pessoa fica na pasta dela.').waitFor();
  ok((await tela.getByRole('row', { name: /Carla Teste/ }).count()) === 0, 'lista cortada: a Carla não está em Quem fez');
  ok(/Todos \(1\)/.test(await linhaT.innerText()), 'lista cortada: o treinamento continua com todos (1) — a Carla conta pelo resumo');
  await falta.getByText('Todos os colaboradores ativos fizeram os treinamentos do cargo.').waitFor();
  ok(true, 'lista cortada: quem falta continua vazio');
  registros.pop();
  limite = Infinity;
  await s.evaluate(() => window.showCapacitacao());
  await linhaR.waitFor();

  // Ver respostas.
  await linhaR.getByRole('button', { name: 'Ver respostas de Carla Teste' }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Respostas — Carla Teste' }).waitFor();
  ok((await dlg.getByText('Acertou').count()) === 1 && (await dlg.getByText('Errou').count()) === 1, 'respostas: 1 acerto e 1 erro');
  await dlg.getByRole('button', { name: 'Fechar', exact: true }).filter({ visible: true }).first().click();
  await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

  // Busca (o site recolhe a busca num botão redondo da barra).
  await tela.getByRole('button', { name: 'Abrir busca: Buscar por pessoa ou treinamento' }).click();
  await tela.getByLabel('Buscar por pessoa ou treinamento', { exact: true }).fill('zzz');
  await tela.getByText('Nada encontrado nesta busca.').waitFor();
  await tela.getByLabel('Buscar por pessoa ou treinamento', { exact: true }).fill('carla');
  ok(await linhaR.isVisible(), 'busca sem acento acha "Carla"');

  // Editar: muda o título e desativa, com a versão lida.
  await linhaT.getByRole('button', { name: 'Editar Boas-Vindas' }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Treinamento — Boas-Vindas' }).waitFor();
  ok((await dlg.getByRole('textbox', { name: 'Pergunta 2, alternativa C' }).inputValue()) === 'No balcão', 'editar abre com o quiz gravado');
  await dlg.getByRole('combobox', { name: 'Situação' }).selectOption('inativo');
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).filter({ visible: true }).first().click();
  await tela.getByText('Treinamento Boas-Vindas salvo.').waitFor();
  ok(pedidos.at(-1).metodo === 'PUT' && pedidos.at(-1).caminho === '/api/dp/treinamentos/t1' && pedidos.at(-1).corpo.versao === 1 && pedidos.at(-1).corpo.ativo === false, 'PUT com a versão e ativo=false');
  ok(/Inativo/.test(await linhaT.innerText()) && (await tela.getByRole('button', { name: 'Lançar quem fez', exact: true }).count()) === 0, 'inativo: selo e sem "Lançar quem fez"');
  ok((await tela.getByRole('heading', { name: 'Quem falta' }).count()) === 0, 'sem treinamento ativo, sem "Quem falta"');
  await tela.getByRole('combobox', { name: 'Situação do treinamento' }).selectOption('ativos');
  await tela.getByText('Nenhum treinamento com estes filtros.').waitFor();
  await tela.getByRole('button', { name: 'Limpar os filtros' }).click();
  await linhaT.waitFor();
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Cargo'), 'limpar os filtros devolve o foco ao filtro de cargo');

  // 390px e tema escuro: tela e janela sem rolagem para o lado.
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    await s.evaluate(() => document.body.classList.add('dark-theme'));
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px, tema escuro: tela sem rolagem para o lado (${sobra})`);
    await tela.getByRole('button', { name: 'Novo treinamento', exact: true }).click();
    const nova = s.locator('dialog[open]').last();
    await nova.getByRole('heading', { name: 'Novo treinamento' }).waitFor();
    const sobraJ = await s.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); return Math.max(d.scrollWidth - d.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth); });
    ok(sobraJ <= 0, `${largura}px, tema escuro: janela do treinamento sem rolagem para o lado (${sobraJ})`);
    await nova.getByRole('button', { name: 'Cancelar', exact: true }).filter({ visible: true }).first().click();
    await s.locator('dialog[open]').waitFor({ state: 'detached' }).catch(() => {});
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Pasta do colaborador: seção Capacitação, lida do servidor.
  await s.evaluate(() => window.showCollaborators({ personId: 'c1' }));
  const secao = s.locator('section, .ficha-secao, div', { has: s.getByRole('heading', { name: 'Capacitação', exact: true }) }).last();
  await s.getByRole('heading', { name: 'Capacitação', exact: true }).first().waitFor();
  await secao.getByText('50 (1 de 2)').first().waitFor();
  ok(/Boas-Vindas/.test(await secao.innerText()), 'a pasta de Carla mostra o treinamento com a nota');
  ok(pedidos.filter((p) => p.metodo === 'GET').length === 0, 'leituras não contam como gravação');

  // Quem só consulta: listas sem botões.
  modo = 've';
  await s.evaluate(() => window.showCapacitacao());
  await tela.getByRole('row', { name: /Carla Teste/ }).waitFor();
  ok((await tela.getByRole('button', { name: /Novo treinamento|Lançar quem fez|Editar / }).count()) === 0, 'quem só vê não tem Novo, Lançar nem Editar');
  ok(await tela.getByRole('button', { name: 'Ver respostas de Carla Teste' }).isVisible(), 'quem só vê ainda vê as respostas');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
