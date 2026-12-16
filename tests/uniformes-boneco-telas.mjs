// Boneco do uniforme, trava do máximo, exceção e termo (DP bloco 07b) em DES - Uniformes Entrega (-) Recebimento (+). A API é FINGIDA,
// com o contrato de servidor/shared/src/dp/uniformes.ts (as regras de verdade estão em servidor/tests/integracao/dp-uniformes.test.ts).
// Confere: o boneco (a Lis) mostra "BONÉ 1 de 3 — pendente entregar 2", o % e a última entrega; troca mulher/homem; clicar na peça
// soma 1 (até o máximo) e Backspace tira 1; o movimento (+1, boné caindo, festa no 100%); escolher o número preenche a lista; acima do máximo não sai do aparelho sem administrador; o administrador grava com o
// motivo; o termo tem valor de venda e a cláusula e a data assinada vai ao servidor; 390 px sem rolagem lateral; sem erro de JS.
// Uso: node tests/uniformes-boneco-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const agora = () => new Date().toISOString();
const posto = { postoId: 'p-fax', inicio: '2026-10-01', localNome: 'Padaria', posto: { id: 'p-fax', localId: 's1', cargoId: 'ref:0', cargoNome: 'FAXINEIRO', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 1 } };
const colaboradores = [{
  id: 'c1', nome: 'Ana Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto, cpf: '52998224725',
  contato: { cpfMascarado: '•••.982.247-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
}];
// Marco, 07/12/2026: o candidato entra nos Uniformes no período de teste (Caio); sem período, não (Dora).
const candidato = (id, nome, periodoTeste) => ({ ...colaboradores[0], id, nome, situacao: 'candidato', cpf: '', admissao: { periodoTeste, completoEm: null, ativadoEm: null, desligamento: null } });
colaboradores.push(
  candidato('c2', 'Caio Candidato', { inicio: HOJE, fim: HOJE, dias: 1, cancelado: false, observacoes: '', decisao: null, decididoEm: null, versao: 1, criadoEm: agora(), atualizadoEm: agora() }),
  candidato('c3', 'Dora Candidata', null)
);
// FAXINEIRO: boné (uni-01) 3, camisa M (uni-05) 2. A Ana já recebeu 1 boné em 03/12/2026.
const srv = {
  podeAutorizarExcecao: false,
  pecas: [{ pecaId: 'uni-01', estoqueInicial: 20, custoCentavos: 900, vendaCentavos: 1500, versao: 1 }, { pecaId: 'uni-05', estoqueInicial: 20, custoCentavos: null, vendaCentavos: 3990, versao: 1 }],
  cargos: [{ cargoChave: 'ref:0', cargoNome: 'FAXINEIRO', itens: [{ pecaId: 'uni-01', quantidade: 3 }, { pecaId: 'uni-05', quantidade: 2 }], versao: 1 }],
  movimentos: [{ id: 'm0', tipo: 'entregue', data: '2026-12-03', colaboradorId: 'c1', colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: null, situacao: 'ativo', excecaoMotivo: null, termoAssinadoEm: null, versao: 1, criadoEm: agora(), atualizadoEm: agora(), itens: [{ pecaId: 'uni-01', quantidade: 1, valorUnitarioCentavos: null }] }],
  compras: [],
};
const pedidos = [];
let proximo = 1;
const estado = () => ({ hoje: HOJE, podeEditar: true, ...srv });
const okR = (extra = {}) => [200, { ok: true, data: { ...estado(), ...extra } }];
function atender(metodo, url, corpo) {
  const p = url.pathname.replace('/api/dp/uniformes', '').split('/').filter(Boolean);
  if (metodo !== 'GET') pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (metodo === 'GET' && !p.length) return okR();
  if (p[0] === 'movimentos' && metodo === 'POST' && p.length === 1) {
    const id = 'm' + proximo++;
    srv.movimentos.push({ id, tipo: corpo.tipo, data: corpo.data, colaboradorId: corpo.colaboradorId, colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: corpo.devolucaoDe, situacao: 'ativo', excecaoMotivo: corpo.excecaoMotivo, termoAssinadoEm: null, versao: 1, criadoEm: agora(), atualizadoEm: agora(), itens: corpo.itens });
    return [201, { ok: true, data: { ...estado(), id } }];
  }
  if (p[0] === 'movimentos' && p[2] === 'termo') {
    const m = srv.movimentos.find((x) => x.id === p[1]);
    m.termoAssinadoEm = corpo.data; m.versao++;
    return okR({ id: m.id });
  }
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}
const ultimo = (trecho) => [...pedidos].reverse().find((x) => x.caminho.includes(trecho));

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; };

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  // O fluxo principal roda com "reduzir movimento" (a Lis respira, e o Playwright não clica no que se mexe); o movimento é conferido
  // à parte, no fim (11).
  const abrirTela = async (reducedMotion) => {
    const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 }, reducedMotion });
    await ctx.addInitScript((sessao) => sessionStorage.setItem('cicluz-sync-aba', sessao), JSON.stringify(SESSAO_LOCAL));
    const s = await ctx.newPage();
    s.on('pageerror', (e) => erros.push(e.message));
    await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
    await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
    await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
    await s.route('**/api/dp/colaboradores', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores } }) }));
    await s.route(/\/api\/dp\/uniformes/, async (r) => {
      const req = r.request();
      const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
      await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
    });
    await s.goto(site.url, { waitUntil: 'load' });
    await s.waitForFunction(() => window.CicluzUniformStore?.carregado() && window.CicluzPeople.get().people.some((x) => x.name === 'Ana Teste'));
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showUniforms(); });
    return s;
  };
  // Desde 16/12/2026 o lançamento vai em etapas: na 1ª (Quem e o quê) a pessoa e o tipo; o boneco fica na 2ª (Peças).
  const avancar = (j) => j.getByRole('button', { name: 'Avançar', exact: true }).click();
  const novoEm = async (s, pessoa = 'c1', irParaPecas = true) => {
    await s.evaluate(() => document.querySelector('#uniforms-view .shortcut-circle[aria-label="Novo lançamento"]')?.click());
    const j = s.locator('dialog[open]').last();
    await j.getByLabel('Colaborador', { exact: true }).selectOption(pessoa);
    if (irParaPecas) {
      await j.getByLabel('Tipo', { exact: true }).selectOption('ENTREGUE');
      await avancar(j);
    }
    return j;
  };
  const linhaDoHistorico = (texto) => s.locator('#uniforms-view .exames-lista > .compras-linha', { hasText: texto });
  const s = await abrirTela('reduce');
  const tela = s.locator('#uniforms-view');
  const novo = () => novoEm(s);

  // 1. O boneco no lugar da lista "Referência do cargo"
  let j = await novo();
  const painel = j.locator('.boneco-painel');
  await painel.waitFor();
  ok(await painel.getByText('Uniforme do cargo FAXINEIRO').count() === 1, 'o boneco aparece com o cargo da pessoa');
  ok(!(await j.getByText(/Referência do cargo/).count()) && !(await j.getByRole('button', { name: 'Selecionar itens previstos' }).count()), 'a lista antiga "Referência do cargo" saiu (um caminho só)');
  const bone = painel.locator('.boneco-peca', { hasText: 'BONÉ' });
  ok(await bone.getByText('BONÉ 1 de 3 — pendente entregar 2').count() === 1, 'o cartão mostra "BONÉ 1 de 3 — pendente entregar 2"');
  ok(await bone.getByText('1 entregue em 03/12/2026').count() === 1, 'e a última entrega ("1 entregue em 03/12/2026")');
  ok((await painel.locator('.boneco-pct strong').textContent()) === '20%', 'o % entregue do cargo (1 de 5 peças = 20%)');
  ok(await painel.locator('svg .boneco-zona[data-zona="cabeca"]').count() === 1 && await painel.locator('svg .boneco-zona[data-zona="tronco"]').count() === 1, 'boné e camisa são peças clicáveis no boneco');
  ok(await painel.locator('svg .boneco-zona[data-zona="pernas"]').count() === 0, 'a calça, que o cargo não usa, fica sem clique');
  ok(await painel.locator('svg.boneco-lis image[href="assets/lis-uniforme.webp"]').count() === 1 && await painel.locator('svg .lis-bone').count() === 1, 'a mulher é a Lis, com o boné da Pralis por cima (o cargo usa boné)');
  ok(await s.evaluate(() => fetch('assets/lis-uniforme.webp').then((r) => r.ok && r.headers.get('content-type')?.includes('webp'))), 'a arte da Lis é servida');
  ok(await painel.locator('.boneco-exemplo').count() === 0, 'o uniforme da Loja (boné e camisa creme) não tem aviso de cor de exemplo');
  const variantes = await s.evaluate(() => {
    const D = window.CicluzUniformBonecoDesenho, z = (p) => ({ estado: 'pendente', rotulo: 'x', pecas: p });
    const producao = { cabeca: z(['LOJA/ATENDIMENTO - TOUCA']), tronco: z(['PRODUÇÃO/SEG + QUI - CAMISA', 'PRODUÇÃO/TER + SEX - CAMISA', 'PRODUÇÃO/QUA + SÁB - CAMISA']), pernas: z(['PRODUÇÃO - CALÇA XADREZ']) };
    const gerencia = { tronco: z(['MISTA/GERÊNCIA - CAMISA']), pernas: z(['MISTA/ADM - CALÇA SOCIAL']) };
    const tag = (modelo, zonas) => { const d = document.createElement('div'); d.innerHTML = D.svg({ modelo, zonas }); return d; };
    const lis = tag('mulher', producao), homem = tag('homem', producao), ger = tag('homem', gerencia);
    return {
      terca: D.vestir(producao, new Date(2026, 11, 8)), sabado: D.vestir(producao, new Date(2026, 11, 12)), gerencia: D.vestir(gerencia),
      lisTouca: !!lis.querySelector('.lis-touca'), lisTinta: lis.querySelectorAll('.lis-tinta').length, homemXadrez: !!homem.querySelector('path[fill$="xadrez)"]'),
      gerCor: !!ger.querySelector('stop[stop-color="' + D.VARIANTES.camisa.gerencia[0] + '"]'), exemplo: D.deExemplo(D.vestir(gerencia)),
      avisoTerca: D.aviso(D.vestir(producao, new Date(2026, 11, 8))), avisoGerencia: D.aviso(D.vestir(gerencia)),
    };
  });
  ok(variantes.avisoTerca.startsWith('Camisa de hoje (TER + SEX).') && variantes.avisoGerencia === 'Cores de exemplo até chegar a foto deste uniforme.',
    'o aviso diz qual camisa é a de hoje e que as cores são de exemplo');
  ok(variantes.terca.camisa === 'producao2' && variantes.sabado.camisa === 'producao3' && variantes.terca.cabeca === 'touca' && variantes.terca.calca === 'xadrez',
    'produção: veste a touca, a calça xadrez e a camisa do dia (terça = TER + SEX; sábado = QUA + SÁB)');
  ok(variantes.lisTouca && variantes.lisTinta === 2 && variantes.homemXadrez, 'a Lis e o homem vestem touca, camisa e calça da produção');
  ok(variantes.gerencia.camisa === 'gerencia' && variantes.gerencia.calca === 'social' && variantes.gerCor && variantes.exemplo, 'gerência: camisa e calça social na cor de exemplo, com o aviso');
  const icones = await painel.locator('.boneco-peca-icone path').evaluateAll((ps) => ps.map((p) => p.getAttribute('d') || ''));
  ok(icones.length > 0 && icones.every((d) => d && !d.includes('<')), 'o ícone de cada cartão é desenhado (o cadastro manda o <path> pronto; não vira path quebrado)');

  // 2. Mulher / homem
  await painel.getByRole('button', { name: 'Homem' }).click();
  ok(await j.locator('.boneco-painel').getByRole('button', { name: 'Homem' }).getAttribute('aria-pressed') === 'true', 'troca o boneco para homem');
  const homem = j.locator('.boneco-painel svg.boneco-homem');
  ok(await homem.locator('.homem-arte').count() === 1 && await homem.locator('.lis-bone').count() === 1 && await homem.locator('.lis-corpo').count() === 1,
    'o homem é desenhado no estilo da Lis, com o mesmo boné e o mesmo movimento');
  const qtdBoneHomem = () => j.getByLabel('Quantidade de LOJA/ATENDIMENTO - BONÉ UC', { exact: true }).inputValue();
  await homem.locator('.boneco-zona[data-zona="cabeca"]').click();
  ok(await qtdBoneHomem() === '1', 'clicar no boné do homem também soma 1');
  await s.keyboard.press('Backspace');
  ok(await j.getByLabel('Quantidade de LOJA/ATENDIMENTO - BONÉ UC', { exact: true }).count() === 0, 'e o Backspace tira (o boné sai da lista)');
  await j.locator('.boneco-painel').getByRole('button', { name: 'Mulher' }).click();

  // 3. Clicar na peça do boneco soma 1; no máximo do cargo, avisa e não soma; Backspace tira 1
  const qtdBone = () => j.getByLabel('Quantidade de LOJA/ATENDIMENTO - BONÉ UC', { exact: true }).inputValue();
  const zonaBone = () => j.locator('svg .boneco-zona[data-zona="cabeca"]');
  await zonaBone().click();
  ok(await qtdBone() === '1', 'clicar no boné da Lis põe 1 boné na lista');
  ok(await j.evaluate(() => document.activeElement?.dataset.zona === 'cabeca'), 'o foco continua no boné (dá para seguir clicando ou usar o teclado)');
  await zonaBone().click();
  ok(await qtdBone() === '2' && await j.locator('.boneco-marcador[data-zona="cabeca"]').textContent() === '3/3', 'clicar de novo soma: 2 bonés, marcador "3/3"');
  await zonaBone().click();
  ok(await qtdBone() === '2', 'no máximo do cargo o clique não soma (quem não é administrador)');
  ok(await j.locator('.boneco-figura .boneco-balao').getByText('Máximo 3 de BONÉ para o cargo; acima disso, só um administrador autoriza.').count() === 1, 'e avisa o máximo do cargo junto da Lis');
  await j.locator('.boneco-fala', { hasText: 'Máximo 3 de BONÉ' }).waitFor({ state: 'attached' });
  ok(await j.locator('.boneco-fala[role="status"]').count() === 1, 'o aviso também vai para o leitor de tela (uma região só, dentro do diálogo)');
  await s.keyboard.press('Backspace');
  ok(await qtdBone() === '1', 'Backspace na peça tira 1');
  ok(await j.locator('.boneco-folha, .boneco-mais').count() === 0, 'com "reduzir movimento", nada se mexe');

  // 4. Dar o número: preenche a lista do lançamento
  await j.locator('.boneco-peca', { hasText: 'BONÉ' }).getByRole('button', { name: 'Entregar 2', exact: true }).click();
  ok(await j.getByLabel('Tipo', { exact: true }).inputValue() === 'ENTREGUE', 'o tipo escolhido na 1ª etapa continua Entrega');
  ok(await j.getByLabel('Quantidade de LOJA/ATENDIMENTO - BONÉ UC', { exact: true }).inputValue() === '2', 'o boné vai para a lista com quantidade 2');
  ok(await j.locator('.boneco-peca', { hasText: 'BONÉ' }).getByRole('button', { name: /Entregar 3/ }).isDisabled(), 'o 3º boné (acima do máximo) fica travado para quem não é administrador');

  // 5. Acima do máximo, sem administrador: não sai do aparelho
  const antes = pedidos.length;
  await j.getByLabel('Quantidade de LOJA/ATENDIMENTO - BONÉ UC', { exact: true }).fill('5');
  await j.locator('.uniforms-excecao').getByText(/Máximo 3 de LOJA\/ATENDIMENTO - BONÉ para o cargo; já está com o colaborador 1/).waitFor();
  ok(await j.getByLabel('Motivo da entrega acima do máximo').count() === 0 || !(await j.getByLabel('Motivo da entrega acima do máximo').isVisible()), 'quem não é administrador não vê o campo de motivo');
  await avancar(j);
  await j.locator('.profiles-error', { hasText: /Só um administrador autoriza/ }).first().waitFor();
  ok(pedidos.length === antes, 'a entrega acima do máximo é barrada na etapa das peças, antes de enviar');

  // 6. Dentro do máximo grava, sem exceção
  await j.getByLabel('Quantidade de LOJA/ATENDIMENTO - BONÉ UC', { exact: true }).fill('2');
  await avancar(j);
  await j.locator('button[type=submit]').first().click();
  await linhaDoHistorico('BONÉ').nth(1).waitFor();
  const mov = ultimo('/movimentos');
  ok(mov?.corpo.tipo === 'entregue' && mov.corpo.excecaoMotivo === null && mov.corpo.itens[0].pecaId === 'uni-01' && mov.corpo.itens[0].quantidade === 2, 'a entrega de 2 bonés vai ao servidor sem exceção');

  // 7. Administrador: autoriza acima do máximo com o motivo
  srv.podeAutorizarExcecao = true;
  await s.evaluate(() => window.CicluzUniformStore.carregar());
  j = await novo();
  await j.locator('.boneco-peca', { hasText: 'BONÉ' }).getByRole('button', { name: /Entregar 1/ }).click();
  ok(await j.locator('.boneco-peca', { hasText: 'BONÉ' }).getByText('BONÉ 3 de 3 — completo').count() === 1, 'com 3 bonés, o cartão mostra "completo"');
  await j.getByLabel('Motivo da entrega acima do máximo').waitFor();
  const antes2 = pedidos.length;
  await avancar(j);
  await j.getByText(/Informe o motivo da entrega acima do máximo/).first().waitFor();
  ok(pedidos.length === antes2, 'sem o motivo, nem o administrador grava acima do máximo');
  await j.getByLabel('Motivo da entrega acima do máximo').fill('Boné rasgou na troca do forno');
  await avancar(j);
  await j.locator('button[type=submit]').first().click();
  await s.waitForFunction(() => window.CicluzUniformStore.get().movements.length === 3);
  ok(ultimo('/movimentos')?.corpo.excecaoMotivo?.toLowerCase() === 'boné rasgou na troca do forno', 'o administrador grava com o motivo da exceção');

  // 8. Termo de responsabilidade
  ok(await linhaDoHistorico('Ana Teste').first().getByText('Termo pendente').count() === 1, 'o histórico mostra "Termo pendente" na entrega');
  await linhaDoHistorico('Ana Teste').first().click();
  await s.locator('dialog[open]', { hasText: 'Lançamento — Ana Teste' }).getByRole('button', { name: 'Termo de responsabilidade' }).click();
  const termo = s.locator('dialog[open]').last();
  ok(await termo.getByText('Termo de responsabilidade — entrega de uniforme').count() === 1, 'a entrega gera o termo de responsabilidade');
  ok(await termo.getByText(/× R\$\s?15,00 = R\$\s?15,00/).count() === 1, 'com o valor de venda de cada peça');
  ok(await termo.getByText(/art\. 462, §1º, da CLT/).count() === 1, 'e a cláusula de autorização de desconto');
  ok(await termo.getByText(/autorizada por um administrador: boné rasgou/i).count() === 1, 'a exceção autorizada aparece no termo');
  await termo.getByRole('button', { name: 'Marcar termo assinado' }).click();
  await termo.getByText(/Termo assinado em/).first().waitFor();
  const t = ultimo('/termo');
  ok(t?.corpo.data === HOJE && t.corpo.versao === 1, 'a data da assinatura vai ao servidor com a versão');
  await termo.getByRole('button', { name: 'Fechar' }).click().catch(() => s.keyboard.press('Escape'));

  // 9. Candidato no período de teste aparece com o boneco; sem período, não aparece
  j = await novoEm(s, 'c1', false);
  const opcoes = await j.getByLabel('Colaborador', { exact: true }).locator('option').allTextContents();
  ok(opcoes.includes('Caio Candidato (em período de teste)'), 'o candidato no período de teste entra na lista');
  ok(!opcoes.some((o) => o.includes('Dora')), 'o candidato sem período de teste não entra');
  await j.getByLabel('Colaborador', { exact: true }).selectOption('c2');
  ok((await j.getByLabel('Situação do colaborador').inputValue()) === 'Em período de teste', 'a situação mostra "Em período de teste"');
  await j.getByLabel('Tipo', { exact: true }).selectOption('ENTREGUE');
  await avancar(j);
  ok(await j.locator('.boneco-painel').getByText('Uniforme do cargo FAXINEIRO').count() === 1, 'e o boneco do cargo aparece para ele');
  await s.keyboard.press('Escape');

  // 10. 390 px com o boneco aberto
  await s.setViewportSize({ width: 390, height: 844 });
  j = await novo();
  await j.locator('.boneco-painel').waitFor();
  const lateral = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(lateral <= 0, `390px: boneco sem rolagem para o lado (${lateral})`);

  // 11. Movimento (sem "reduzir movimento"), no Caio (nada entregue): "+1" sobe e o número pula, o boné cai na cabeça, e com o
  // uniforme completo nesta entrega a Lis dá um pulinho e solta folhinhas. LIS_FOTO=arquivo.png guarda a foto da festa.
  const m = await abrirTela('no-preference');
  const jm = await novoEm(m, 'c2');
  await jm.locator('.boneco-painel').waitFor();
  const tocar = (z) => jm.locator('svg .boneco-zona[data-zona="' + z + '"]').click({ force: true });
  await tocar('cabeca');
  await jm.locator('.boneco-mais').first().waitFor({ state: 'attached' });
  ok(await jm.locator('.boneco-marcador.is-pula[data-zona="cabeca"]').count() === 1, 'clicar na peça: sobe um "+1" e o número pula');
  ok(await jm.locator('.lis-bone.is-veste').count() === 1, 'o boné cai na cabeça da Lis');
  ok(await m.evaluate(() => { const c = getComputedStyle(document.querySelector('.lis-corpo')); return c.animationName === 'lis-respira' && c.animationIterationCount === '2'; }), 'a Lis respira ao aparecer, por menos de 5 s (não fica se mexendo sem parar)');
  await tocar('cabeca'); await tocar('cabeca'); await tocar('tronco'); await tocar('tronco');
  await jm.locator('.boneco-folha').first().waitFor({ state: 'attached' });
  ok(await jm.locator('.boneco-folha').count() === 8 && await jm.locator('svg.boneco-lis.is-festa').count() === 1, 'uniforme completo nesta entrega: a Lis dá um pulinho e solta folhinhas');
  if (process.env.LIS_FOTO) { await m.waitForTimeout(300); await jm.locator('.boneco-figura').screenshot({ path: process.env.LIS_FOTO }); }
  await m.context().close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close(); // o servidor de teste não tem fechar(): sem isto o processo não termina
}
if (falhas) { console.log(`\n${falhas} falha(s).`); process.exit(1); }
console.log('\nTudo certo.');
process.exit(0);
