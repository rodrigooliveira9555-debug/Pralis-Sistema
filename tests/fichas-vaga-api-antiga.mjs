// Ficha da vaga com o site À FRENTE da API (produção, 10/12/2026: a #296 na Vercel e a API ainda no deploy da #295). O GET
// /api/dp/uniformes antigo vem sem `postos` e as rotas exames-vaga e rotina-vaga dão 404 (sem código, como o Fastify, e com o
// NOT_FOUND do app). Confere: "Ver ficha" no Quadro de Lotação abre a ficha da vaga com o resto funcionando e cada bloco novo com o
// aviso de Redeploy; um bloco que quebra (resposta num formato inesperado) vira aviso só nele (error boundary) e os outros seguem; o
// 404 com código nosso (vaga que saiu da Estrutura) continua com a mensagem dele. Dados fictícios. Uso: node tests/fichas-vaga-api-antiga.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = (() => {
  let n = 0;
  const no = (name, filhos = []) => ({ id: 'o' + ++n, identityMode: 'text', sigla: name.slice(0, 3), name, color: '#2563eb', children: filhos });
  return [no('Operação de Loja', [no('Caixa', [no('Principal')]), no('Limpeza')])];
})();
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const L = (id, paiId, nivel, nome) => ({ id, paiId, nivel, ordem: 0, nome, sigla: null, cor: null });
const LUGARES = [L('o1', null, 1, 'Operação de Loja'), L('o2', 'o1', 2, 'Caixa'), L('o4', 'o1', 2, 'Limpeza')];
let cargoCaixa = 'desconhecido';
const P = (id, localId, cargoId, cargoNome, horarioNome) => ({ id, localId, cargoId, cargoNome, horarioId: 'h-' + id, horarioNome, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 2 });
const postos = () => [P('pt-manha', 'o2', cargoCaixa, 'Operador de Caixa', 'Manhã 6x1'), P('pt-tarde', 'o2', cargoCaixa, 'Operador de Caixa', 'Tarde 6x1')];
const AVISO = 'Esta parte ainda não está no servidor. Peça para atualizar o servidor (Redeploy).';
let modo = 'antiga'; // 'antiga' (API da #295) | 'quebrada' (um bloco num formato inesperado e a vaga que saiu da Estrutura)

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
// O GET /api/dp/uniformes de antes da 0071: sem `postos`.
const uniformesAntigo = () => ({
  hoje: HOJE, podeEditar: true, podeAutorizarExcecao: false, pecas: [], movimentos: [], compras: [],
  cargos: [{ cargoChave: cargoCaixa, cargoNome: 'Operador de Caixa', itens: [{ pecaId: 'uni-01', quantidade: 2 }], versao: 1 }],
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
  await s.route('**/api/dp/postos', (r) =>
    json(r, 200, { ok: true, data: { lugares: LUGARES, postos: postos(), situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }),
  );
  await s.route((u) => u.pathname === '/api/dp/colaboradores', (r) =>
    json(r, 200, { ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: false, podeVerSaude: false, colaboradores: [pessoa()] } }),
  );
  await s.route('**/api/dp/setor-etapas/**', (r) => json(r, 200, { ok: true, data: { localId: 'o2', nome: 'Caixa', etapas: [], produtos: { transformar: [], venda: [] }, podeEditar: true } }));
  await s.route('**/api/dp/rotina-setor/**', (r) => json(r, 200, { ok: true, data: { podeEditar: true, rotinas: [] } }));
  await s.route('**/api/dp/exames-vaga/**', (r) => {
    // Rota que o servidor antigo não tem: o 404 do Fastify, sem código.
    if (modo === 'antiga') return json(r, 404, { message: 'Route GET:' + new URL(r.request().url()).pathname + ' not found', error: 'Not Found', statusCode: 404 });
    const doCargo = { cargoChave: cargoCaixa, periodicidadeMeses: 12, complementares: ['Audiometria'], observacao: '', versao: 1, atualizadoEm: HOJE };
    return json(r, 200, { ok: true, data: { postoId: 'pt-tarde', cargoChave: cargoCaixa, propria: null, deOutroCargo: false, doCargo, aptos: 0 } });
  });
  await s.route((u) => u.pathname === '/api/dp/uniformes', (r) =>
    // Quebrada: `cargos` num formato que a tela não espera (um objeto), para o bloco cair no error boundary.
    json(r, 200, { ok: true, data: modo === 'antiga' ? uniformesAntigo() : { ...uniformesAntigo(), cargos: {}, postos: [] } }),
  );
  await s.route('**/api/dp/rotina-vaga/**', (r) =>
    modo === 'antiga'
      ? json(r, 404, { title: 'Não encontrado', status: 404, code: 'NOT_FOUND' })
      : json(r, 404, { title: 'Esta vaga não está mais em DES - Área / Setor / Local.', status: 404, code: 'DP_VAGA_NAO_ENCONTRADA' }),
  );
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.CicluzJobCards && typeof jobsCurrent === 'function');
  cargoCaixa = await s.evaluate(() => (jobsCurrent().find((e) => /operador(a)? de caixa/i.test(e.j.nome)) || {}).id || '');
  ok(!!cargoCaixa, 'o cargo Operador de Caixa está no cadastro (' + cargoCaixa + ')');
  await s.reload({ waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.showQuadroLotacao && window.CicluzComprasUI);

  const card = s.locator('#job-profiles-view .profiles-card');
  const bloco = (nome) => card.locator('section', { has: s.getByRole('heading', { name: nome }) });
  const verFicha = async () => {
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showQuadroLotacao(); });
    await s.locator('#quadro-lotacao').getByRole('button', { name: 'Ver ficha da vaga: Operador de Caixa · Tarde 6x1' }).click();
    await card.getByRole('heading', { name: 'Ficha da vaga' }).waitFor();
  };

  // API antiga: a ficha abre inteira e cada bloco novo mostra o aviso de Redeploy, sem "Tentar de novo".
  await verFicha();
  for (const nome of ['Rotina desta vaga na Agenda', 'Exames desta vaga', 'Uniforme desta vaga']) {
    await bloco(nome).getByText(AVISO).waitFor();
    ok((await bloco(nome).getByRole('button', { name: 'Tentar de novo' }).count()) === 0, nome + ': API antiga mostra o aviso de Redeploy');
  }
  ok(/Operação de Loja › Caixa/.test(await card.innerText()), 'o resto da ficha da vaga aparece (o lugar do posto)');
  ok((await card.getByRole('button', { name: /ficha da vaga/ }).count()) >= 1, 'os botões da ficha da vaga continuam');
  ok(erros.length === 0, 'API antiga: nenhum erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));

  // Um bloco quebrado vira aviso só nele; o 404 com código nosso mostra a mensagem dele, não o aviso de Redeploy.
  modo = 'quebrada';
  await s.reload({ waitUntil: 'load' });
  await s.waitForFunction(() => window.showJobProfiles && window.showQuadroLotacao && window.CicluzComprasUI);
  await verFicha();
  await bloco('Uniforme desta vaga').getByText('Esta parte não abriu. O resto da ficha continua funcionando.').waitFor();
  ok((await bloco('Uniforme desta vaga').getByRole('button', { name: 'Tentar de novo' }).count()) === 1, 'bloco quebrado: só ele vira aviso, com Tentar de novo');
  await bloco('Exames desta vaga').locator('dt', { hasText: 'Exame periódico a cada' }).waitFor();
  ok(true, 'com o uniforme quebrado, os exames da vaga continuam aparecendo');
  await bloco('Rotina desta vaga na Agenda').getByText('Esta vaga não está mais em DES - Área / Setor / Local.').waitFor();
  ok(!(await bloco('Rotina desta vaga na Agenda').innerText()).includes('Redeploy'), 'vaga que saiu da Estrutura (404 com código): a mensagem dela, não o aviso de Redeploy');
  ok(/Operação de Loja › Caixa/.test(await card.innerText()), 'a ficha da vaga continua inteira');

  await ctx.close();
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
