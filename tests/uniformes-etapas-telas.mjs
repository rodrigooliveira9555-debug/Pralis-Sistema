// DES - Uniformes Entrega (-) Recebimento (+) por etapas (Marco, 16/12/2026: "trabalhar por etapa", "muita informação em todas as
// páginas"; o molde de DES - Exames Ocupacionais). Confere: as abas Lançamentos / Por colaborador; o "Para fazer agora"; o histórico em
// linhas (sem a tabela de dez colunas nem os ícones por linha) e a linha que abre o lançamento com as ações por extenso; o lançamento em
// 3 etapas com o anel (uma por vez, o Avançar para na etapa com erro, a revisão com "Editar" por bloco, o Salvar só na última); o aviso de
// salvo na página; a edição abrindo na revisão (PUT com a versão); 390/768/1024/1440 sem rolagem para o lado; sem erro de JavaScript.
// A API é FINGIDA, com o contrato de uniformes-telas.mjs. Dados fictícios.
// Uso: node tests/uniformes-etapas-telas.mjs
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

const srv = {
  pecas: [{ pecaId: 'uni-05', estoqueInicial: 10, custoCentavos: null, vendaCentavos: 3990, versao: 1 }],
  cargos: [{ cargoChave: 'ref:0', cargoNome: 'FAXINEIRO', itens: [{ pecaId: 'uni-05', quantidade: 2 }], versao: 1 }],
  movimentos: [{ id: 'e-1', tipo: 'entregue', data: '2026-12-01', colaboradorId: 'c1', colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: null, situacao: 'ativo', versao: 1, criadoEm: agora(), atualizadoEm: agora(), itens: [{ pecaId: 'uni-05', quantidade: 1, valorUnitarioCentavos: null }] }],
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
    srv.movimentos.push({ id, tipo: corpo.tipo, data: corpo.data, colaboradorId: corpo.colaboradorId, colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: corpo.devolucaoDe, situacao: 'ativo', versao: 1, criadoEm: agora(), atualizadoEm: agora(), itens: corpo.itens });
    return [201, { ok: true, data: { ...estado(), id } }];
  }
  if (p[0] === 'movimentos' && metodo === 'PUT' && p.length === 2) {
    const m = srv.movimentos.find((x) => x.id === p[1]);
    Object.assign(m, { data: corpo.data, itens: corpo.itens, situacao: 'corrigido', versao: m.versao + 1, atualizadoEm: agora() });
    return okR({ id: m.id });
  }
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}
const ultimo = (trecho) => [...pedidos].reverse().find((x) => x.caminho.includes(trecho));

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
  const tela = s.locator('#uniforms-view');
  const lista = tela.locator('#uniforms-panel-launch .exames-lista');
  const linhaDe = (texto) => lista.locator('> .compras-linha', { hasText: texto }).first();
  await linhaDe('Ana Teste').waitFor();

  // 1. Abas, "Para fazer agora" e o histórico em linhas
  const abas = tela.getByRole('tablist', { name: 'Uniformes' });
  ok((await abas.getByRole('tab').allInnerTexts()).join(' | ') === 'Lançamentos | Por colaborador', 'duas abas: Lançamentos e Por colaborador');
  ok(await tela.getByText('Para fazer agora', { exact: true }).count() >= 1, 'a aba Lançamentos abre com "Para fazer agora"');
  ok(await tela.getByLabel('Colaborador em destaque').isVisible() === false, 'o colaborador em destaque fica na outra aba (uma coisa por vez)');
  ok(await tela.locator('#uniforms-panel-launch .uniforms-history table').count() === 0, 'a tabela de dez colunas saiu do histórico');
  ok(await lista.getByRole('button', { name: 'Cancelar lançamento' }).count() === 0, 'sem os ícones de ação em cada linha');
  ok(/Termo pendente/.test(await linhaDe('Ana Teste').innerText()), 'a linha mostra o termo pendente');

  // 2. A linha abre o lançamento com as ações por extenso
  await linhaDe('Ana Teste').click();
  const det = s.locator('dialog[open]', { hasText: 'Lançamento — Ana Teste' });
  await det.waitFor();
  const acoes = await det.getByRole('group', { name: /O que fazer com o lançamento de Ana Teste/ }).getByRole('button').allInnerTexts();
  ok(acoes.join(' · ') === 'Termo de responsabilidade · Ver detalhes · Editar lançamento · Cancelar lançamento', 'a janela traz as ações: ' + acoes.join(' · '));
  await det.getByRole('button', { name: 'Fechar' }).first().click();
  await det.waitFor({ state: 'detached' });

  // 3. Novo lançamento: 3 etapas com o anel, uma por vez
  await s.evaluate(() => document.querySelector('#uniforms-view .shortcut-circle[aria-label="Novo lançamento"]')?.click());
  const j = s.locator('dialog[open]').last();
  const form = j.locator('form.uniformes-guia');
  await form.waitFor();
  const rodape = form.locator('.compras-etapas-nav');
  const botoes = () => rodape.getByRole('button').allInnerTexts();
  const etapaVisivel = () => form.locator('> .compras-etapa:visible').getAttribute('aria-label');
  const avancar = () => rodape.getByRole('button', { name: 'Avançar', exact: true }).click();
  ok(await form.locator('.stepper-anel').count() === 1, 'o lançamento tem o cartão de etapas de anel');
  ok(await etapaVisivel() === 'Etapa 1 de 3: Quem e o quê' && await form.locator('> .compras-etapa:visible').count() === 1, 'começa na etapa 1, uma por vez');
  ok((await botoes()).map((t) => t.trim()).join(' | ') === 'Cancelar | Avançar', 'na 1ª etapa: Cancelar e Avançar (sem Voltar nem Salvar)');
  ok(await form.locator('.uniforms-wide.actions').count() === 0, 'a fileira Cancelar/Salvar antiga saiu');
  const antes = pedidos.length;
  await avancar();
  ok(await etapaVisivel() === 'Etapa 1 de 3: Quem e o quê' && (await form.locator('.profiles-error').first().textContent()).trim().length > 0, 'Avançar sem nada: fica na etapa 1 e diz o que falta');
  await j.getByLabel('Colaborador', { exact: true }).selectOption('c1');
  await j.getByLabel('Tipo', { exact: true }).selectOption('ENTREGUE');
  await avancar();
  ok(await etapaVisivel() === 'Etapa 2 de 3: Peças', 'com pessoa e tipo, vai para Peças');
  ok(await j.locator('.boneco-painel').isVisible(), 'o bonequinho do cargo fica na etapa das peças');
  await avancar();
  ok(await etapaVisivel() === 'Etapa 2 de 3: Peças' && /peça|item|uniforme/i.test(await form.locator('.profiles-error').first().textContent()), 'sem peça, não passa da etapa 2');
  await j.getByLabel('Selecionar LOJA/ATENDIMENTO - CAMISA M').check();
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await j.evaluate((d) => d.scrollWidth - d.clientWidth);
    const pagina = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0 && pagina <= 0, `${largura}px: a etapa das peças sem rolagem para o lado (${sobra}/${pagina})`);
  }
  await s.setViewportSize({ width: 1024, height: 900 });
  await avancar();
  ok(await etapaVisivel() === 'Etapa 3 de 3: Revisar e salvar', 'chega à revisão');
  const revisao = await form.locator('> .compras-etapa:visible').innerText();
  ok(/Ana Teste/.test(revisao) && /ENTREGUE/.test(revisao) && /CAMISA M/.test(revisao) && /1 un\./.test(revisao), 'a revisão mostra a pessoa, o tipo e as peças');
  ok((await botoes()).map((t) => t.trim()).join(' | ') === 'Voltar | Cancelar | Salvar', 'na revisão: Voltar, Cancelar e Salvar');
  await form.getByRole('button', { name: 'Editar Peças' }).click();
  ok(await etapaVisivel() === 'Etapa 2 de 3: Peças', '"Editar" do bloco volta à etapa das peças');
  await avancar();
  ok(pedidos.length === antes, 'nada foi ao servidor antes do Salvar');
  await rodape.locator('button[type=submit]').click();
  await tela.locator('.uniformes-aviso-salvo', { hasText: /Lançamento salvo: ENTREGUE/ }).waitFor();
  const mov = ultimo('/movimentos');
  ok(mov?.metodo === 'POST' && mov.corpo.tipo === 'entregue' && mov.corpo.itens[0].pecaId === 'uni-05', 'Salvar grava o mesmo POST de antes');
  ok(await s.locator('dialog[open] form.uniformes-guia').count() === 0, 'a janela fecha e o aviso fica na página');

  // 4. Editar abre na revisão; o Salvar já está à vista e manda a versão
  await linhaDe('Ana Teste').click();
  await s.locator('dialog[open]', { hasText: 'Lançamento — Ana Teste' }).getByRole('button', { name: 'Editar lançamento' }).click();
  await form.waitFor();
  ok(await etapaVisivel() === 'Etapa 3 de 3: Revisar e salvar', 'editar abre na revisão');
  await form.locator('.stepper-anel').getByRole('button', { name: /Etapa 1/ }).click();
  ok(await etapaVisivel() === 'Etapa 1 de 3: Quem e o quê' && await rodape.locator('button[type=submit]').count() === 1, 'editando, o anel leva a qualquer etapa e o Salvar fica em todas');
  await rodape.locator('button[type=submit]').click();
  await tela.locator('.uniformes-aviso-salvo', { hasText: /Lançamento corrigido/ }).waitFor();
  const ed = ultimo('/movimentos/');
  ok(ed?.metodo === 'PUT' && typeof ed.corpo.versao === 'number', 'a edição vai como PUT com a versão');

  // 5. Aba Por colaborador
  await abas.getByRole('tab', { name: 'Por colaborador' }).click();
  ok(await tela.getByLabel('Colaborador em destaque').isVisible(), 'a aba Por colaborador mostra o colaborador em destaque');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    for (const aba of ['Por colaborador', 'Lançamentos']) {
      await abas.getByRole('tab', { name: aba }).click();
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px, aba ${aba}: sem rolagem para o lado (${sobra})`);
    }
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
