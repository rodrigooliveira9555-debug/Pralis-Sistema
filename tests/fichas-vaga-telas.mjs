// DES - Ficha de Cargos: a ficha do cargo OU da vaga (decisão do Marco em 10/12/2026), no navegador. As vagas vêm de GET /api/dp/postos,
// FINGIDA aqui com o contrato de servidor/shared/src/dp/postos.ts (o servidor está em servidor/tests/integracao/dp-postos.test.ts).
// Confere: o seletor "Ficha de" (cargo inteiro ou vaga, com o foco no seletor), a vaga sem ficha própria (tudo do cargo, o posto marcado
// Posto), criar a ficha da vaga só com o que é diferente (o item próprio substitui o do cargo, marcado Vaga), salvar sem item, replicar
// para outra vaga, a sugestão das etapas na vaga (as primárias viram próprias sem mexer no cargo), voltar a usar só a do cargo e
// reativar, CicluzJobCards.daVaga, "Ver ficha" no Quadro de Lotação e no colaborador, sem acesso e falha ao ler as vagas,
// 390/768/1024/1440 nos temas claro e escuro sem rolagem para o lado e nenhum erro de JavaScript.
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
  ok(/Rotina do setor na Agenda: ainda usa as atividades primárias da ficha do cargo/.test(await card.innerText()), 'avisa que a rotina na Agenda ainda é a do cargo');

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
