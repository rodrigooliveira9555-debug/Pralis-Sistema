// DES - Ficha de Cargos: atividades sugeridas pelas etapas dos setores (DP bloco 14b), no navegador. A API das etapas é FINGIDA aqui,
// com o contrato de servidor/api/src/dp/setor-etapas.controller.ts (banco e permissões: servidor/tests/integracao/dp-setor-etapas.test.ts).
// Confere: o bloco na ficha da "FICHA Caixa" semeada, as sugestões dos setores da ficha (lugar fora da Estrutura é pulado), incluir UMA
// nas atividades primárias (grava no aparelho, com histórico, e some da lista), sem acesso, 390px e nenhum erro de JavaScript.
// Dados fictícios. Uso: node tests/fichas-sugestoes-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = (() => {
  let n = 0;
  const no = (name, filhos = []) => ({ id: 'o' + ++n, identityMode: 'text', sigla: name.slice(0, 3), name, color: '#2563eb', children: filhos });
  return [no('Operação de Loja', [no('Caixa', [no('Principal')]), no('Limpeza')])];
})();
const CHAVE = 'cicluz-job-profiles-v1';
const ETAPAS = {
  o1: { nome: 'Operação de Loja', etapas: [], produtos: { transformar: [], venda: [] } },
  o2: { nome: 'Caixa', etapas: [7, 10], produtos: { transformar: [{ produto: 'Café', cozinha: 'Copa' }], venda: [{ bem: 'PDV 1', produtos: ['Café'] }] } },
};
let modo = 'ok'; // 'ok' | 'sem-acesso' | 'falha-o1'
const pedidos = [];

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
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify({ tree: ARVORE, history: [] })]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/setor-etapas/**', async (r) => {
    const req = r.request();
    const localId = decodeURIComponent(new URL(req.url()).pathname.split('/').at(-1));
    pedidos.push({ metodo: req.method(), localId });
    const [status, corpo] = modo === 'sem-acesso'
      ? [403, { title: 'Sem permissão', status: 403, code: 'DP_SETOR_ETAPAS_SEM_ACESSO' }]
      : modo === 'falha-o1' && localId === 'o1'
        ? [500, { title: 'Erro interno.', status: 500, code: 'ERRO' }]
      : ETAPAS[localId]
        ? [200, { ok: true, data: { localId, ...ETAPAS[localId], podeEditar: false } }]
        : [404, { title: 'Este lugar não está na Estrutura.', status: 404, code: 'DP_SETOR_NAO_ENCONTRADO' }];
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.CicluzJobCards && window.CicluzComprasUI);
  const dados = () => s.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), CHAVE);
  const tela = s.locator('#job-profiles-view');
  const abrirCaixa = async () => {
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showJobProfiles(); });
    await tela.locator('.profiles-job-link', { hasText: /Caixa/ }).first().click();
    await tela.getByRole('heading', { name: 'Atividades sugeridas pelas etapas' }).waitFor();
    return tela.locator('.profiles-sugestoes');
  };

  const d0 = await dados();
  const caixa = d0.roles.find((r) => r.jobName === 'Operador de Caixa');
  const ficha0 = d0.cards[caixa.sourceId];
  ok(Array.isArray(ficha0.unitIds) && ficha0.unitIds.includes('o2'), 'a ficha semeada tem os setores (' + ficha0.unitIds + ')');

  const bloco = await abrirCaixa();
  await bloco.getByText('Preparar Café').waitFor();
  const texto = await bloco.innerText();
  ok(/Preparar Café · Caixa · Transformar/.test(texto), 'sugestão com o lugar e a etapa');
  ok(/Vender Café em PDV 1/.test(texto), 'Vender pelos produtos do bem de venda');
  ok(new Set(pedidos.map((p) => p.localId)).size === ficha0.unitIds.length && pedidos.every((p) => p.metodo === 'GET'), 'um GET por setor da ficha, nada gravado no servidor');
  ok(!/não está na Estrutura/.test(texto), 'lugar fora da Estrutura é pulado sem erro');
  const primeiras = (await dados()).cards[caixa.sourceId].primary || [];
  ok(!primeiras.includes('Preparar Café'), 'nada entra sozinho na ficha');

  // Incluir uma: vai para o fim das primárias, com histórico, e some das sugestões, sem buscar de novo e com o foco na próxima.
  const antesDeIncluir = pedidos.length;
  await bloco.getByRole('button', { name: 'Incluir nas atividades primárias: Preparar Café' }).click();
  await tela.locator('.profiles-card .profiles-info').getByText(/Preparar Café/).waitFor();
  ok(pedidos.length === antesDeIncluir, 'incluir não busca as etapas de novo');
  ok((await s.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Incluir nas atividades primárias: Vender Café em PDV 1', 'o foco vai para a próxima sugestão');
  const ficha1 = (await dados()).cards[caixa.sourceId];
  ok(ficha1.primary.at(-1) === 'Preparar Café' && ficha1.primary.length === primeiras.length + 1, 'incluída no fim das atividades primárias');
  ok((ficha1.history || []).length === (ficha0.history || []).length + 1, 'a versão anterior foi para o histórico');
  ok((await tela.locator('.profiles-sugestoes').getByText('Preparar Café').count()) === 0, 'a incluída sai das sugestões');
  ok(/Preparar Café/.test(await tela.locator('.profiles-card .profiles-info').innerText()), 'a ficha mostra a atividade nova');

  // 390px: sem rolagem para o lado.
  await s.setViewportSize({ width: 390, height: 900 });
  const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(sobra <= 0, `390px sem rolagem para o lado (${sobra})`);
  await s.setViewportSize({ width: 1280, height: 900 });

  // Um setor falha: as sugestões dos outros ficam, com o aviso e Tentar de novo.
  modo = 'falha-o1';
  const bloco3 = await abrirCaixa();
  await bloco3.getByText(/Alguns setores não responderam/).waitFor();
  ok((await bloco3.getByText('Vender Café em PDV 1').count()) === 1, 'setor que falha não apaga as sugestões dos outros');
  modo = 'ok';
  await bloco3.getByRole('button', { name: 'Tentar de novo' }).click();
  await bloco3.getByText(/Alguns setores não responderam/).waitFor({ state: 'detached' });
  ok(true, 'Tentar de novo busca outra vez e o aviso sai');

  // Sem acesso às etapas: diz isso e não quebra a ficha.
  modo = 'sem-acesso';
  const bloco2 = await abrirCaixa();
  await bloco2.getByText('Você não tem acesso às etapas do setor.').waitFor();
  ok(true, 'sem acesso: avisa no bloco');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
