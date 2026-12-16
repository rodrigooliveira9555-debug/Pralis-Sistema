// Uniformes no servidor (DP bloco 07a): DES - Uniformes Entrega (-) Recebimento (+), Estoque › DES - Uniformes, DES - Uniformes Compras e
// o vínculo cargo × peça de DES - Tipos de Uniforme leem e gravam em /api/dp/uniformes (dist/dp/uniformes-api.js). A API é FINGIDA, com
// o contrato de servidor/shared/src/dp/uniformes.ts (regras e banco em servidor/tests/integracao/dp-uniformes.test.ts). Confere: o que
// estava no navegador (cicluz-uniformes-v1) vai uma vez ao servidor e a chave local some; não há mais "Simulação local" nem Excluir
// (só Cancelar); lançamento, cancelamento, peça (com custo), vínculo do cargo e compra mandam o corpo certo; saldo insuficiente não sai
// do aparelho; erro do servidor aparece na janela; 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/uniformes-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const agora = () => new Date().toISOString();
const posto = { postoId: 'p-fax', inicio: '2026-10-01', localNome: 'Padaria', posto: { id: 'p-fax', localId: 's1', cargoId: 'ref:0', cargoNome: 'FAXINEIRO', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 1 } };
const pessoa = (id, nome, cpf) => ({
  id, nome, situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
});
const colaboradores = [pessoa('c1', 'Ana Teste', '52998224725')];
// O que ficou no navegador antes do bloco 07a: um lançamento de uma pessoa que não está no servidor e o estoque da camisa M.
const LOCAL = {
  version: 1,
  movements: [{ id: 'antigo-1', date: '2026-11-04', collaboratorId: 'demo-colab-01', collaboratorName: 'Pessoa Antiga', jobName: 'BALCONISTA', type: 'ENTREGUE', status: 'ATIVO', items: [{ uniformId: 'uni-05', quantity: 1 }] }],
  purchases: [],
  stock: { 'uni-05': { initial: 10, price: 3990 } },
  references: {},
};

// ---------- Servidor fingido ----------
const srv = { pecas: [], cargos: [{ cargoChave: 'ref:0', cargoNome: 'FAXINEIRO', itens: [{ pecaId: 'uni-05', quantidade: 2 }], versao: 1 }], movimentos: [], compras: [] };
const pedidos = [];
let proximo = 1;
let recusarProxima = false;
const estado = () => ({ hoje: HOJE, podeEditar: true, ...srv });
const okR = (extra = {}) => [200, { ok: true, data: { ...estado(), ...extra } }];
const erro = (status, code, title) => [status, { title, status, code }];
function atender(metodo, url, corpo) {
  const p = url.pathname.replace('/api/dp/uniformes', '').split('/').filter(Boolean);
  if (metodo !== 'GET') pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (metodo === 'GET' && !p.length) return okR();
  if (p[0] === 'importacao') {
    for (const m of corpo.movimentos) srv.movimentos.push({ ...m, colaboradorId: null, versao: 1, criadoEm: agora(), atualizadoEm: agora() });
    for (const x of corpo.pecas) srv.pecas.push({ pecaId: x.pecaId, estoqueInicial: x.estoqueInicial, custoCentavos: null, vendaCentavos: x.vendaCentavos, versao: 1 });
    return okR({ recebidos: { movimentos: corpo.movimentos.length, compras: corpo.compras.length, pecas: corpo.pecas.length, cargos: corpo.cargos.length }, jaExistiam: 0, semColaborador: corpo.movimentos.length });
  }
  if (p[0] === 'movimentos' && metodo === 'POST' && p.length === 1) {
    if (recusarProxima) { recusarProxima = false; return erro(409, 'UNIFORMES_SALDO', 'Saldo insuficiente de LOJA/ATENDIMENTO - CAMISA M: disponível 0.'); }
    const id = 'm' + proximo++;
    srv.movimentos.push({ id, tipo: corpo.tipo, data: corpo.data, colaboradorId: corpo.colaboradorId, colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: corpo.devolucaoDe, situacao: 'ativo', versao: 1, criadoEm: agora(), atualizadoEm: agora(), itens: corpo.itens });
    return [201, { ok: true, data: { ...estado(), id } }];
  }
  if (p[0] === 'movimentos' && p[2] === 'cancelar') {
    const m = srv.movimentos.find((x) => x.id === p[1]);
    m.situacao = 'cancelado'; m.versao++;
    return okR({ id: m.id });
  }
  if (p[0] === 'pecas' && metodo === 'PUT') {
    const id = decodeURIComponent(p[1]), antes = srv.pecas.find((x) => x.pecaId === id);
    if ((antes ? antes.versao : null) !== corpo.versao) return erro(409, 'UNIFORMES_VERSAO', 'Outro aparelho mudou esta peça agora.');
    const nova = { pecaId: id, estoqueInicial: corpo.estoqueInicial, custoCentavos: corpo.custoCentavos, vendaCentavos: corpo.vendaCentavos, versao: (corpo.versao || 0) + 1 };
    srv.pecas = [...srv.pecas.filter((x) => x.pecaId !== id), nova];
    return okR();
  }
  if (p[0] === 'cargos' && metodo === 'PUT') {
    for (const c of corpo.cargos) srv.cargos = [...srv.cargos.filter((x) => x.cargoChave !== c.cargoChave), { ...c, versao: (c.versao || 0) + 1 }];
    return okR();
  }
  if (p[0] === 'compras' && metodo === 'POST') {
    const id = 'k' + proximo++;
    srv.compras.push({ id, ...corpo, situacao: 'ativo', versao: 1, criadoEm: agora(), atualizadoEm: agora() });
    return [201, { ok: true, data: { ...estado(), id } }];
  }
  return erro(404, 'NOT_FOUND', 'Rota não fingida.');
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
  await ctx.addInitScript(([sessao, local]) => {
    sessionStorage.setItem('cicluz-sync-aba', sessao);
    if (!sessionStorage.getItem('teste-local-posto')) { localStorage.setItem('cicluz-uniformes-v1', local); sessionStorage.setItem('teste-local-posto', '1'); }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify(LOCAL)]);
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

  // 1. Transferência única do aparelho
  const imp = ultimo('/importacao');
  ok(!!imp && imp.corpo.movimentos.length === 1 && imp.corpo.movimentos[0].colaboradorNome === 'Pessoa Antiga' && imp.corpo.movimentos[0].tipo === 'entregue', 'o lançamento que estava no navegador foi transferido ao servidor');
  ok(imp?.corpo.pecas.some((p) => p.pecaId === 'uni-05' && p.estoqueInicial === 10 && p.vendaCentavos === 3990), 'o estoque inicial e o valor de venda da peça foram junto');
  ok(await s.evaluate(() => localStorage.getItem('cicluz-uniformes-v1') === null), 'depois de chegar, a chave local cicluz-uniformes-v1 foi apagada');

  // 2. Tela de lançamento
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showUniforms(); });
  const tela = s.locator('#uniforms-view');
  // Desde 16/12/2026 o histórico é uma lista de linhas que abrem o lançamento, e o lançamento vai em 3 etapas (Quem e o quê · Peças · Revisar).
  const linhaDe = (nome) => tela.locator('.exames-lista > .compras-linha', { hasText: nome }).first();
  const avancar = (j) => j.getByRole('button', { name: 'Avançar', exact: true }).click();
  await linhaDe('Pessoa Antiga').waitFor();
  ok(!(await tela.getByText(/Simulação local/).count()), 'não há mais o aviso "Simulação local"');
  ok(!(await tela.getByRole('button', { name: /Excluir lançamento/ }).count()), 'não há botão de excluir lançamento (só cancelar)');
  ok(await tela.getByText(/foram transferidos ao servidor/).count() > 0, 'a tela avisa a transferência do que estava no navegador');

  // 3. Novo lançamento: entrega da camisa M para a Ana (o cargo prevê 2)
  await s.evaluate(() => window.CicluzUniformUI && document.querySelector('#uniforms-view .shortcut-circle[aria-label="Novo lançamento"]')?.click());
  const janela = s.locator('dialog[open]').last();
  await janela.getByLabel('Colaborador', { exact: true }).selectOption('c1');
  await janela.getByLabel('Tipo', { exact: true }).selectOption('ENTREGUE');
  await avancar(janela);
  await janela.getByLabel('Selecionar LOJA/ATENDIMENTO - CAMISA M').check();
  await avancar(janela);
  await janela.locator('button[type=submit]').first().click();
  await linhaDe('Ana Teste').waitFor();
  const mov = ultimo('/movimentos');
  ok(mov?.metodo === 'POST' && mov.corpo.tipo === 'entregue' && mov.corpo.colaboradorId === 'c1' && mov.corpo.versao === null && mov.corpo.devolucaoDe === null, 'a entrega vai ao servidor (POST) sem versão e sem origem');
  ok(JSON.stringify(mov?.corpo.itens) === JSON.stringify([{ pecaId: 'uni-05', quantidade: 1, valorUnitarioCentavos: null }]), 'com a peça e a quantidade, sem valor (só a venda tem valor)');

  // 4. Saldo insuficiente não sai do aparelho; erro do servidor aparece na janela
  const antes = pedidos.length;
  await s.evaluate(() => document.querySelector('#uniforms-view .shortcut-circle[aria-label="Novo lançamento"]')?.click());
  const j2 = s.locator('dialog[open]').last();
  await j2.getByLabel('Colaborador', { exact: true }).selectOption('c1');
  await j2.getByLabel('Tipo', { exact: true }).selectOption('ENTREGUE');
  await avancar(j2);
  await j2.getByLabel('Selecionar LOJA/ATENDIMENTO - CAMISA M').check();
  await j2.getByLabel('Quantidade de LOJA/ATENDIMENTO - CAMISA M', { exact: true }).fill('50');
  await avancar(j2);
  await j2.getByText(/Saldo insuficiente/).first().waitFor();
  ok(pedidos.length === antes, 'saldo insuficiente é barrado antes de enviar (as mesmas regras do servidor), na etapa das peças');
  await j2.getByLabel('Quantidade de LOJA/ATENDIMENTO - CAMISA M', { exact: true }).fill('1');
  await avancar(j2);
  recusarProxima = true;
  await j2.locator('button[type=submit]').first().click();
  await j2.getByText(/O formulário foi mantido/).first().waitFor();
  ok(true, 'a recusa do servidor (409) aparece na janela e o formulário fica');
  await j2.getByRole('button', { name: 'Cancelar' }).click();

  // 5. Cancelar o lançamento
  await linhaDe('Ana Teste').click();
  await s.locator('dialog[open]', { hasText: 'Lançamento — Ana Teste' }).getByRole('button', { name: 'Cancelar lançamento' }).click();
  await s.locator('dialog[open]').last().getByRole('button', { name: /Confirmar cancelamento/ }).click();
  await tela.locator('.exames-lista > .compras-linha', { hasText: 'Ana Teste' }).filter({ hasText: 'Cancelado' }).first().waitFor();
  const canc = ultimo('/cancelar');
  ok(canc?.caminho.endsWith('/movimentos/m1/cancelar') && canc.corpo.versao === 1, 'cancelar manda a versão e o lançamento fica no histórico como cancelado');

  // 6. Peça: estoque inicial, custo e venda
  await s.evaluate(() => window.showUniforms('stock'));
  await tela.getByRole('button', { name: 'Configurar LOJA/ATENDIMENTO - CAMISA M' }).click();
  const cfg = s.locator('dialog[open]').last();
  ok(await cfg.getByLabel('Custo unitário').count() === 1, 'a configuração da peça tem o campo Custo unitário');
  await cfg.getByLabel('Custo unitário').fill('1250');
  await cfg.locator('button[type=submit]').first().click();
  await s.waitForFunction(() => !document.querySelector('dialog[open] [aria-label="Custo unitário"]'));
  const peca = ultimo('/pecas/');
  ok(peca?.caminho.endsWith('/pecas/uni-05') && peca.corpo.custoCentavos === 1250 && peca.corpo.estoqueInicial === 10 && peca.corpo.vendaCentavos === 3990 && peca.corpo.versao === 1, 'a peça grava custo, estoque inicial e venda com a versão');

  // 7. Vínculo cargo × peça: só o cargo que mudou, com a versão
  await s.evaluate(() => window.showUniformTypes());
  const tipos = s.locator('#uniform-types-view');
  await tipos.getByRole('button', { name: /Informar a quantidade de peças de cada uniforme por cargo/ }).first().click();
  const mat = s.locator('dialog[open]').last();
  const celula = mat.getByLabel(/LOJA\/ATENDIMENTO - BONÉ UC — FAXINEIRO: quantidade de peças/i);
  await celula.fill('2');
  await mat.locator('button[type=submit]').first().click();
  await s.waitForFunction(() => ![...document.querySelectorAll('dialog[open]')].some((d) => d.classList.contains('matriz-uniformes-janela') || d.querySelector('.matriz-uniformes')));
  const cg = ultimo('/cargos');
  const c0 = cg?.corpo.cargos;
  ok(c0?.length === 1 && c0[0].cargoChave === 'ref:0' && c0[0].versao === 1, 'o vínculo manda só o cargo que mudou, com a versão');
  ok(c0 && c0[0].itens.some((i) => i.pecaId === 'uni-01' && i.quantidade === 2) && c0[0].itens.some((i) => i.pecaId === 'uni-05' && i.quantidade === 2), 'com a peça nova e a que já estava');

  // 8. Compras: sem Excluir; nova compra vai ao servidor
  await s.evaluate(() => window.showUniformPurchases());
  const comp = s.locator('#uniform-purchases-view');
  ok(!(await comp.getByText(/Simulação local/).count()), 'compras sem o aviso "Simulação local"');
  await comp.getByRole('checkbox', { name: /LOJA\/ATENDIMENTO - CAMISA G$/ }).first().check().catch(async () => { await comp.getByText('LOJA/ATENDIMENTO - CAMISA G', { exact: true }).first().click(); });
  await comp.getByLabel('Quantidade de LOJA/ATENDIMENTO - CAMISA G', { exact: true }).fill('5');
  await comp.getByLabel('Valor unitário de LOJA/ATENDIMENTO - CAMISA G').fill('2500');
  await comp.getByRole('button', { name: 'Salvar Compra' }).click();
  await comp.locator('tbody tr', { hasText: 'CAMISA G' }).first().waitFor();
  const cp = ultimo('/compras');
  ok(cp?.metodo === 'POST' && JSON.stringify(cp.corpo.itens) === JSON.stringify([{ pecaId: 'uni-06', quantidade: 5, valorUnitarioCentavos: 2500 }]) && cp.corpo.versao === null, 'a compra vai ao servidor com peça, quantidade e valor');
  ok(!(await comp.getByRole('button', { name: /Excluir compra/ }).count()), 'não há botão de excluir compra (só cancelar)');

  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    for (const abrir of ['showUniforms', 'showUniformPurchases']) {
      await s.evaluate((f) => window[f](), abrir);
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${abrir}: sem rolagem para o lado (${sobra})`);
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
