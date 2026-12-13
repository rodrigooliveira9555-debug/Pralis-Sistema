// DES - Ficha de Cargos: a ficha do cargo OU da vaga (decisão do Marco em 10/12/2026), no navegador. As vagas vêm de GET /api/dp/postos,
// FINGIDA aqui com o contrato de servidor/shared/src/dp/postos.ts (o servidor está em servidor/tests/integracao/dp-postos.test.ts).
// Confere: o seletor "Ficha de" (cargo inteiro ou vaga, com o foco no seletor), a vaga sem ficha própria (tudo do cargo, o posto marcado
// Posto), criar a ficha da vaga só com o que é diferente (o item próprio substitui o do cargo, marcado Vaga), salvar sem item, replicar
// para outra vaga, a sugestão das etapas na vaga (as primárias viram próprias sem mexer no cargo), voltar a usar só a do cargo e
// reativar, CicluzJobCards.daVaga, "Ver ficha" no Quadro de Lotação e no colaborador, sem acesso e falha ao ler as vagas,
// 390/768/1024/1440 nos temas claro e escuro sem rolagem para o lado e nenhum erro de JavaScript. Entrega B (0071): a rotina da vaga na
// Agenda (levar, atualizar e tirar), os exames da vaga (definir, com o aviso dos APTO recalculados, e usar os do cargo) e o kit de
// uniforme da vaga (definir e usar o do cargo), com as rotas exames-vaga, uniformes e rotina-vaga FINGIDAS com o contrato do shared.
// Dados fictícios. Uso: node tests/fichas-vaga-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = (() => {
  let n = 0;
  const no = (name, filhos = []) => ({ id: 'o' + ++n, identityMode: 'text', sigla: name.slice(0, 3), name, color: '#2563eb', children: filhos });
  return [no('Operação de Loja', [no('Caixa', [no('Principal')]), no('Limpeza')])];
})();
const CHAVE = 'cicluz-job-profiles-v1';
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const L = (id, paiId, nivel, nome) => ({ id, paiId, nivel, ordem: 0, nome, sigla: null, cor: null });
const LUGARES = [L('o1', null, 1, 'Operação de Loja'), L('o2', 'o1', 2, 'Caixa'), L('o4', 'o1', 2, 'Limpeza')];
let cargoCaixa = 'desconhecido'; // o id do Operador de Caixa no cadastro de Cargos (lido da página)
const P = (id, localId, cargoId, cargoNome, horarioNome) => ({ id, localId, cargoId, cargoNome, horarioId: 'h-' + id, horarioNome, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 2 });
const postos = () => [
  P('pt-manha', 'o2', cargoCaixa, 'Operador de Caixa', 'Manhã 6x1'),
  P('pt-tarde', 'o2', cargoCaixa, 'Operador de Caixa', 'Tarde 6x1'),
  P('pt-limpa', 'o4', 'ref:outro', 'Auxiliar de Limpeza', 'Manhã 6x1'),
];
const ETAPAS = { o2: { nome: 'Caixa', etapas: [7], produtos: { transformar: [{ produto: 'Café', cozinha: 'Copa' }], venda: [] } } };
let modo = 'ok'; // 'ok' | 'sem-acesso' | 'falha'
// Estado fingido do servidor para a entrega B: exames, kit e rotina próprios por posto, e o que a tela mandou.
const exVaga = {};
const uniVaga = {};
const rotVaga = {};
const enviados = [];

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
const pessoa = () => ({
  id: 'c1', nome: 'Bruno Teste', situacao: 'ativo', turno: 'Tarde', versao: 1, criadoEm: '2026-12-01T10:00:00Z', cpf: '11144477735',
  posto: { postoId: 'pt-tarde', inicio: '2026-12-01', posto: postos()[1], localNome: 'Caixa' },
  contato: { cpfMascarado: '•••.444.777-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
});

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
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify({ tree: ARVORE, history: [] })]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => {
    if (modo === 'sem-acesso') return json(r, 403, { title: 'Sem permissão', status: 403, code: 'SEM_PERMISSAO' });
    if (modo === 'falha') return json(r, 500, { title: 'Erro interno.', status: 500, code: 'ERRO' });
    return json(r, 200, { ok: true, data: { lugares: LUGARES, postos: postos(), situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } });
  });
  // Só a lista (a ficha da pessoa também lê /colaboradores/:id/..., que fica sem resposta fingida).
  await s.route((u) => u.pathname === '/api/dp/colaboradores', (r) =>
    json(r, 200, { ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: false, podeVerSaude: false, colaboradores: [pessoa()] } }),
  );
  await s.route('**/api/dp/setor-etapas/**', (r) => {
    const localId = decodeURIComponent(new URL(r.request().url()).pathname.split('/').at(-1));
    const e = ETAPAS[localId] || { nome: localId, etapas: [], produtos: { transformar: [], venda: [] } };
    return json(r, 200, { ok: true, data: { localId, ...e, podeEditar: true } });
  });
  await s.route('**/api/dp/rotina-setor/**', (r) => json(r, 200, { ok: true, data: { podeEditar: true, rotinas: [] } }));
  const corpo = (r) => (r.request().postData() ? JSON.parse(r.request().postData()) : null);
  const ultimo = (r) => decodeURIComponent(new URL(r.request().url()).pathname.split('/').at(-1));
  await s.route('**/api/dp/exames-vaga/**', (r) => {
    const id = ultimo(r);
    const m = r.request().method();
    if (m === 'PUT') {
      const b = corpo(r);
      enviados.push({ rota: 'exames', id, b });
      exVaga[id] = { ...b, cargoChave: cargoCaixa, postoId: id, versao: (exVaga[id]?.versao || 0) + 1, atualizadoEm: HOJE };
    }
    if (m === 'DELETE') delete exVaga[id];
    const doCargo = { cargoChave: cargoCaixa, periodicidadeMeses: 12, complementares: ['Audiometria'], observacao: '', versao: 1, atualizadoEm: HOJE };
    return json(r, 200, { ok: true, data: { postoId: id, cargoChave: cargoCaixa, propria: exVaga[id] || null, deOutroCargo: false, doCargo, aptos: 2 } });
  });
  const uniformes = () => ({
    hoje: HOJE, podeEditar: true, podeAutorizarExcecao: false, pecas: [], movimentos: [], compras: [],
    cargos: [{ cargoChave: cargoCaixa, cargoNome: 'Operador de Caixa', itens: [{ pecaId: 'uni-01', quantidade: 2 }], versao: 1 }],
    postos: Object.values(uniVaga),
  });
  await s.route((u) => u.pathname === '/api/dp/uniformes' || u.pathname.startsWith('/api/dp/uniformes/vagas/'), (r) => {
    const id = ultimo(r);
    const m = r.request().method();
    if (m === 'PUT') {
      const b = corpo(r);
      enviados.push({ rota: 'uniformes', id, b });
      uniVaga[id] = { postoId: id, cargoChave: cargoCaixa, itens: b.itens, versao: (uniVaga[id]?.versao || 0) + 1 };
    }
    if (m === 'DELETE') delete uniVaga[id];
    return json(r, 200, { ok: true, data: uniformes() });
  });
  await s.route('**/api/dp/rotina-vaga/**', (r) => {
    const id = ultimo(r);
    if (r.request().method() === 'PUT') {
      const b = corpo(r);
      enviados.push({ rota: 'rotina', id, b });
      rotVaga[id] = b.levar ? { localId: 'o2', setor: 'Caixa', compromissoId: 'rotsetor-1', atividades: b.atividades, pessoas: 1, atualizadoEm: HOJE, hoje: HOJE, progresso: [{ usuarioId: 'u-caixa', nome: 'Pessoa Caixa', situacao: 'andamento', feitas: 1, total: b.atividades.length, dia: HOJE, concluidaEm: '' }] } : null;
    }
    return json(r, 200, { ok: true, data: { podeEditar: true, rotina: rotVaga[id] || null } });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.CicluzJobCards && window.CicluzComprasUI && typeof jobsCurrent === 'function');
  cargoCaixa = await s.evaluate(() => (jobsCurrent().find((e) => /operador(a)? de caixa/i.test(e.j.nome)) || {}).id || '');
  ok(!!cargoCaixa, 'o cargo Operador de Caixa está no cadastro (' + cargoCaixa + ')');
  // De novo, agora com o cargo certo nos postos e na pessoa que o site lê ao carregar.
  await s.reload({ waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.CicluzJobCards && window.CicluzComprasUI);

  const dados = () => s.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), CHAVE);
  const tela = s.locator('#job-profiles-view');
  const card = tela.locator('.profiles-card');
  const seletor = card.getByLabel('Ficha de');
  const dialogo = s.locator('dialog[open]');
  const abrirCaixa = async () => {
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showJobProfiles(); });
    await tela.locator('.profiles-job-link', { hasText: /Caixa/ }).first().click();
    await card.getByRole('heading', { name: /^Ficha do/ }).waitFor();
  };
  const linha = async (nome) =>
    card.locator('dl.profiles-info dt').filter({ hasText: nome }).first().evaluate((dt) => [dt.textContent.trim(), dt.nextElementSibling.textContent.trim()]);
  const d0 = await dados();
  const caixa = d0.roles.find((r) => r.jobName === 'Operador de Caixa');
  const primariasDoCargo = d0.cards[caixa.sourceId].primary;

  // O seletor: o cargo inteiro e as duas vagas do Caixa (a da Limpeza é de outro cargo e não aparece).
  await abrirCaixa();
  await seletor.locator('option', { hasText: 'Tarde 6x1' }).waitFor({ state: 'attached' });
  const opcoes = await seletor.locator('option').allTextContents();
  ok(JSON.stringify(opcoes) === JSON.stringify(['Cargo inteiro', 'Vaga: Operação de Loja › Caixa · Manhã 6x1', 'Vaga: Operação de Loja › Caixa · Tarde 6x1']), 'Ficha de: cargo inteiro e as vagas do cargo: ' + opcoes.join(' | '));
  ok((await card.getByRole('button', { name: 'Editar ficha do cargo' }).count()) === 1, 'no cargo inteiro, a ficha é a de sempre');

  // A vaga sem ficha própria: tudo do cargo, o posto marcado Posto, e o foco fica no seletor.
  await seletor.focus();
  await seletor.selectOption('pt-manha');
  await card.getByRole('heading', { name: 'Ficha da vaga' }).waitFor();
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === null && document.activeElement?.tagName === 'SELECT'), 'trocar a ficha não tira o foco do seletor');
  ok(/usa a ficha do cargo/.test(await card.innerText()), 'a vaga sem ficha própria diz que usa a do cargo');
  ok(JSON.stringify(await linha('Lugar da vaga')) === JSON.stringify(['Lugar da vaga Do posto', 'Operação de Loja › Caixa']), 'o lugar vem do posto, marcado Posto');
  ok((await linha('Horário / escala da vaga'))[1] === 'Manhã 6x1', 'o horário vem do posto');
  ok((await linha('Atividades primárias'))[0].endsWith('Do cargo'), 'as atividades vêm do cargo, marcadas Cargo');

  // Criar a ficha da vaga: salvar sem item avisa; o item próprio substitui o do cargo.
  await card.getByRole('button', { name: 'Criar ficha da vaga' }).click();
  await dialogo.waitFor();
  const herdado = dialogo.getByRole('textbox', { name: 'Atividades primárias: do cargo (só leitura)' });
  ok(!(await herdado.isEditable()), 'herdado do cargo: o campo só mostra, sem editar (e o nome diz isso)');
  ok((await herdado.inputValue()) === primariasDoCargo.join('\n'), 'herdado: mostra as primárias do cargo');
  await dialogo.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  await dialogo.getByText('Marque pelo menos um item como próprio desta vaga.').waitFor();
  ok(true, 'salvar sem item próprio avisa e não grava');
  await dialogo.getByRole('switch', { name: 'Atividades primárias: próprio desta vaga' }).click();
  const proprio = dialogo.getByRole('textbox', { name: 'Atividades primárias: desta vaga (uma por linha)' });
  ok((await proprio.isEditable()) && (await proprio.inputValue()) === primariasDoCargo.join('\n'), 'ligar "Próprio desta vaga" começa do valor do cargo');
  await proprio.fill('Abrir o caixa da manhã\nConferir o fundo de troco');
  await dialogo.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  await dialogo.waitFor({ state: 'detached' });
  await card.getByRole('button', { name: 'Editar ficha da vaga' }).waitFor();
  const v1 = (await dados()).vacancyCards['pt-manha'];
  ok(JSON.stringify(v1.itens) === JSON.stringify({ primary: ['Abrir o caixa da manhã', 'Conferir o fundo de troco'] }) && v1.cargoId === cargoCaixa && v1.sourceId === caixa.sourceId, 'grava só o item próprio, com o cargo e a ficha de origem');
  ok(JSON.stringify((await dados()).cards[caixa.sourceId].primary) === JSON.stringify(primariasDoCargo), 'a ficha do cargo não muda');
  const prim = await linha('Atividades primárias');
  ok(prim[0].endsWith('Da vaga') && prim[1] === 'Abrir o caixa da manhã · Conferir o fundo de troco', 'o item próprio vale no lugar do cargo, marcado Vaga');
  ok((await linha('Atividades secundárias'))[0].endsWith('Do cargo'), 'o resto continua do cargo');

  // Entrega B: a rotina da vaga na Agenda (as primárias próprias vão só para quem está no posto).
  const rotina = card.locator('section', { has: s.getByRole('heading', { name: 'Rotina desta vaga na Agenda' }) });
  await rotina.getByText('Fora da Agenda').waitFor();
  await rotina.getByRole('button', { name: 'Levar para a Agenda' }).click();
  await rotina.getByText('Rotina da vaga na Agenda: 1 pessoa recebe.').waitFor();
  const levou = enviados.find((e) => e.rota === 'rotina');
  ok(levou?.id === 'pt-manha' && levou.b.levar === true && JSON.stringify(levou.b.atividades) === JSON.stringify(['Abrir o caixa da manhã', 'Conferir o fundo de troco']) && levou.b.vaga === 'Operação de Loja › Caixa · Manhã 6x1', 'leva para a Agenda as primárias da vaga, com o rótulo da vaga');
  // Progresso de hoje de quem está na vaga: uma pessoa só, com o nome e como ela está.
  const progVaga = await rotina.locator('.rotina-progresso summary').innerText();
  ok(progVaga === 'Hoje, ' + HOJE.slice(8, 10) + '/' + HOJE.slice(5, 7) + ': Pessoa Caixa · Em andamento', 'progresso de hoje da vaga: ' + progVaga);
  ok(/Na Agenda, em dia com a ficha/.test(await rotina.innerText()) && (await rotina.getByRole('button', { name: 'Atualizar na Agenda' }).count()) === 1, 'depois de levar: em dia, com Atualizar');
  await rotina.getByRole('button', { name: 'Tirar da Agenda' }).click();
  await rotina.getByRole('button', { name: 'Sim, tirar da Agenda' }).click();
  await rotina.getByText(/volta a receber a do cargo/).waitFor();
  ok(enviados.filter((e) => e.rota === 'rotina').at(-1).b.levar === false, 'tirar da Agenda manda levar = false');

  // Exames da vaga: valem os do cargo até definir; definir avisa quantos APTO serão recalculados; usar os do cargo apaga.
  const exames = card.locator('section', { has: s.getByRole('heading', { name: 'Exames desta vaga' }) });
  await exames.locator('dt', { hasText: 'Exame periódico a cada' }).waitFor();
  ok(JSON.stringify(await linha('Exame periódico a cada')) === JSON.stringify(['Exame periódico a cada Do cargo', '12 meses']), 'exames: sem os da vaga, valem os do cargo');
  await exames.getByRole('button', { name: 'Definir exames desta vaga' }).click();
  await dialogo.waitFor();
  ok(/recalcula o vencimento dos 2 exames APTO/.test(await dialogo.innerText()), 'a janela avisa quantos exames APTO terão o vencimento recalculado');
  await dialogo.getByLabel('Exame periódico a cada (meses)').fill('6');
  await dialogo.locator('button[type=submit][aria-label="Salvar"]').click();
  await dialogo.waitFor({ state: 'detached' });
  await exames.getByText('Exames da vaga salvos.').waitFor();
  const ex = enviados.find((e) => e.rota === 'exames');
  ok(ex?.id === 'pt-manha' && ex.b.periodicidadeMeses === 6 && ex.b.versao === null && JSON.stringify(ex.b.complementares) === JSON.stringify(['Audiometria']), 'grava a periodicidade da vaga, começando dos sugeridos do cargo');
  ok(JSON.stringify(await linha('Exame periódico a cada')) === JSON.stringify(['Exame periódico a cada Da vaga', '6 meses']), 'exames: os da vaga valem, marcados Da vaga');
  await exames.getByRole('button', { name: 'Usar os do cargo' }).click();
  await exames.getByRole('button', { name: 'Sim, usar os do cargo' }).click();
  await exames.getByText('A vaga voltou a usar os exames do cargo.').waitFor();
  ok((await linha('Exame periódico a cada'))[0].endsWith('Do cargo'), 'usar os do cargo volta a valer o do cargo');

  // Kit de uniforme da vaga.
  const uniforme = card.locator('section', { has: s.getByRole('heading', { name: 'Uniforme desta vaga' }) });
  await uniforme.locator('dt', { hasText: 'BONÉ' }).waitFor();
  ok(JSON.stringify(await linha('BONÉ')) === JSON.stringify(['LOJA/ATENDIMENTO - BONÉ UC Do cargo', 'até 2']), 'uniforme: sem kit da vaga, vale o do cargo');
  await uniforme.getByRole('button', { name: 'Definir uniforme desta vaga' }).click();
  await dialogo.waitFor();
  await dialogo.getByLabel('Máximo da peça 1').selectOption('3');
  await dialogo.locator('button[type=submit][aria-label="Salvar"]').click();
  await dialogo.waitFor({ state: 'detached' });
  await uniforme.getByText('Uniforme da vaga salvo.').waitFor();
  const un = enviados.find((e) => e.rota === 'uniformes');
  ok(un?.id === 'pt-manha' && JSON.stringify(un.b) === JSON.stringify({ itens: [{ pecaId: 'uni-01', quantidade: 3 }], versao: null }), 'grava o kit da vaga');
  ok(JSON.stringify(await linha('BONÉ')) === JSON.stringify(['LOJA/ATENDIMENTO - BONÉ UC Da vaga', 'até 3']), 'uniforme: o kit da vaga vale, marcado Da vaga');
  await uniforme.getByRole('button', { name: 'Usar o kit do cargo' }).click();
  await uniforme.getByRole('button', { name: 'Sim, usar o kit do cargo' }).click();
  await uniforme.getByText('A vaga voltou a usar o kit do cargo.').waitFor();
  ok(!uniVaga['pt-manha'], 'usar o kit do cargo apaga o da vaga');

  // Replicar para a vaga da tarde.
  await card.getByRole('button', { name: 'Replicar para outras vagas' }).click();
  await dialogo.waitFor();
  await dialogo.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  await dialogo.getByText('Marque pelo menos uma vaga.').waitFor();
  await dialogo.getByRole('switch', { name: 'Operação de Loja › Caixa · Tarde 6x1' }).click();
  await dialogo.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  await dialogo.waitFor({ state: 'detached' });
  const tarde = (await dados()).vacancyCards['pt-tarde'];
  ok(tarde?.copiedFrom === 'pt-manha' && tarde.itens.primary[0] === 'Abrir o caixa da manhã', 'replicar copia os itens e guarda a origem');
  await card.getByRole('heading', { name: 'Ficha da vaga' }).waitFor();
  ok((await seletor.locator('option', { hasText: 'Tarde 6x1' }).textContent()).endsWith('(ficha própria)'), 'o seletor marca a vaga com ficha própria');

  // A sugestão das etapas entra na vaga (D7).
  await card.getByRole('button', { name: 'Incluir nas atividades primárias: Preparar Café' }).click();
  await card.getByText(/Abrir o caixa da manhã · Conferir o fundo de troco · Preparar Café/).waitFor();
  ok(JSON.stringify((await dados()).cards[caixa.sourceId].primary) === JSON.stringify(primariasDoCargo), 'a sugestão vai para a vaga, não para o cargo');

  // CicluzJobCards.daVaga: a da vaga quando própria; a do cargo nas outras.
  const da = await s.evaluate(([c]) => [window.CicluzJobCards.daVaga('pt-manha', c), window.CicluzJobCards.daVaga('pt-x', c)], [cargoCaixa]);
  ok(da[0].propria && da[0].ficha.primary.at(-1) === 'Preparar Café' && !da[1].propria && JSON.stringify(da[1].ficha.primary) === JSON.stringify(primariasDoCargo), 'daVaga devolve a ficha que vale');

  // Voltar a usar só a do cargo (fica guardada) e reativar.
  await card.getByRole('button', { name: 'Voltar a usar só a do cargo' }).click();
  await card.getByRole('button', { name: 'Reativar ficha da vaga' }).waitFor();
  ok((await dados()).vacancyCards['pt-manha'].active === false && (await linha('Atividades primárias'))[0].endsWith('Do cargo'), 'desativada: vale a do cargo e a da vaga fica guardada');
  ok((await card.getByRole('button', { name: 'Editar ficha da vaga' }).count()) === 0, 'desativada não se edita (primeiro reativa)');
  await card.getByRole('button', { name: 'Reativar ficha da vaga' }).click();
  await card.getByRole('button', { name: 'Voltar a usar só a do cargo' }).waitFor();
  ok((await linha('Atividades primárias'))[0].endsWith('Da vaga'), 'reativar volta a valer');

  // Larguras e temas, com a ficha da vaga aberta: sem rolagem para o lado.
  for (const largura of [390, 768, 1024, 1440]) {
    for (const escuro of [false, true]) {
      await s.setViewportSize({ width: largura, height: 800 });
      await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `ficha da vaga ${largura}px ${escuro ? 'escuro' : 'claro'} sem rolagem para o lado (${sobra})`);
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // "Ver ficha" no Quadro de Lotação: abre a Ficha de Cargos já na vaga.
  await s.evaluate(() => window.showQuadroLotacao());
  const lot = s.locator('#quadro-lotacao');
  await lot.getByRole('button', { name: 'Ver ficha da vaga: Operador de Caixa · Tarde 6x1' }).click();
  await card.getByRole('heading', { name: 'Ficha da vaga' }).waitFor();
  ok((await seletor.inputValue()) === 'pt-tarde', 'Ver ficha da lotação abre a ficha na vaga certa');
  for (const largura of [390, 768]) {
    await s.evaluate(() => window.showQuadroLotacao());
    await s.setViewportSize({ width: largura, height: 800 });
    await lot.getByRole('button', { name: /^Ver ficha da vaga/ }).first().waitFor();
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `quadro de lotação com Ver ficha em ${largura}px sem rolagem para o lado (${sobra})`);
  }
  await s.setViewportSize({ width: 1280, height: 900 });
  // Cargo da vaga fora do quadro por área: o quadro avisa.
  await s.evaluate(() => window.showQuadroLotacao());
  await lot.getByRole('button', { name: 'Ver ficha da vaga: Auxiliar de Limpeza · Manhã 6x1' }).click();
  await lot.getByRole('alert').filter({ hasText: /ainda não está no quadro por área/ }).waitFor();
  ok(await lot.getByRole('button', { name: 'Ver ficha da vaga: Auxiliar de Limpeza · Manhã 6x1' }).isVisible(), 'vaga de cargo fora do quadro: avisa na própria lotação, sem tirar a pessoa da tela');

  // "Ver ficha" no colaborador (a pessoa está na vaga da tarde, que tem ficha própria).
  await s.evaluate(() => window.showCollaborators({ personId: 'c1' }));
  const pessoaTela = s.locator('#collaborators-view');
  await pessoaTela.getByText('Ficha desta vaga: própria.').waitFor();
  await pessoaTela.getByRole('button', { name: 'Ver ficha' }).click();
  await card.getByRole('heading', { name: 'Ficha da vaga' }).waitFor();
  ok((await seletor.inputValue()) === 'pt-tarde', 'Ver ficha do colaborador abre a ficha da vaga dele');

  // Falha ao ler as vagas: alerta com Tentar de novo; sem acesso: só avisa. A ficha do cargo continua.
  modo = 'falha';
  await abrirCaixa();
  await card.getByRole('alert').waitFor();
  ok((await card.getByRole('button', { name: 'Editar ficha do cargo' }).count()) === 1, 'falha ao ler as vagas: a ficha do cargo continua');
  modo = 'ok';
  await card.getByRole('button', { name: 'Tentar de novo' }).click();
  await seletor.locator('option', { hasText: 'Tarde 6x1' }).waitFor({ state: 'attached' });
  ok(true, 'Tentar de novo traz as vagas');
  modo = 'sem-acesso';
  await abrirCaixa();
  await card.getByText(/Sem permissão|não tem acesso às vagas/).waitFor();
  ok((await card.getByRole('alert').count()) === 0, 'sem acesso às vagas: avisa sem alerta');
  modo = 'ok';

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
