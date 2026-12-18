// Devolução de uniforme com estado por peça (DP bloco 07c). A API é FINGIDA, com o contrato de servidor/shared/src/dp/uniformes.ts
// (regras e banco em servidor/tests/integracao/dp-uniformes.test.ts). Confere: cada peça da devolução pede o estado; danificado e não
// devolvido pedem motivo; não devolvido não tem destino; o corpo vai ao servidor sem % nem valor (são do servidor); sem termo assinado o
// desconto aparece bloqueado; o comprovante e os detalhes mostram estado, destino, motivo e o sugerido; a peça em conserto não volta
// ao saldo; devolução antiga (sem estado) continua aparecendo; 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/uniformes-devolucao-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const agora = () => new Date().toISOString();
const posto = { postoId: 'p-fax', inicio: '2026-10-01', localNome: 'Padaria', posto: { id: 'p-fax', localId: 's1', cargoId: 'ref:0', cargoNome: 'FAXINEIRO', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 1 } };
const colaboradores = [{
  id: 'c1', nome: 'Ana Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto,
  contato: { cpfMascarado: '•••.982.247-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf: '52998224725', admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
}];
const vazio = { estado: null, destino: null, motivo: null, percentualSugerido: null, valorSugeridoCentavos: null, contestacao: null };
const mov = (id, tipo, itens, extra = {}) => ({ id, tipo, data: '2026-12-01', colaboradorId: 'c1', colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: null, situacao: 'ativo', versao: 1, criadoEm: '2026-12-01T10:00:00Z', atualizadoEm: '2026-12-01T10:00:00Z', excecaoMotivo: null, termoAssinadoEm: null, itens, ...extra });
// A entrega e-1 (sem termo assinado) tem 3 camisas M; a devolução antiga d-velha (07a, sem estado) devolveu 1 e voltou ao estoque.
const srv = {
  pecas: [{ pecaId: 'uni-05', estoqueInicial: 10, custoCentavos: null, vendaCentavos: 3990, versao: 1 }],
  cargos: [],
  movimentos: [
    mov('e-1', 'entregue', [{ pecaId: 'uni-05', quantidade: 3, valorUnitarioCentavos: null, ...vazio }]),
    mov('d-velha', 'devolvido', [{ pecaId: 'uni-05', quantidade: 1, valorUnitarioCentavos: null, ...vazio }], { devolucaoDe: 'e-1', data: '2026-12-02' }),
  ],
  compras: [],
};
const pedidos = [];
let proximo = 1;
const estado = () => ({ hoje: HOJE, podeEditar: true, podeAutorizarExcecao: true, ...srv });
function atender(metodo, url, corpo) {
  const p = url.pathname.replace('/api/dp/uniformes', '').split('/').filter(Boolean);
  if (metodo !== 'GET') pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (metodo === 'GET' && !p.length) return [200, { ok: true, data: estado() }];
  if (p[0] === 'movimentos' && metodo === 'POST' && p.length === 1) {
    const id = 'm' + proximo++;
    // O servidor fingido calcula o sugerido como o de verdade: 50% danificado, 100% não devolvido, × venda × quantidade.
    const itens = corpo.itens.map((i) => {
      const pct = i.estado === 'danificado' ? 50 : i.estado === 'nao_devolvido' ? 100 : null;
      return { ...vazio, ...i, percentualSugerido: pct, valorSugeridoCentavos: pct === null ? null : Math.round((3990 * i.quantidade * pct) / 100) };
    });
    srv.movimentos.push(mov(id, corpo.tipo, itens, { devolucaoDe: corpo.devolucaoDe, data: corpo.data }));
    return [201, { ok: true, data: { ...estado(), id } }];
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
  // Desde 16/12/2026: o histórico em linhas e o lançamento em etapas (Quem e o quê · Peças · Revisar e salvar).
  const linhaDe = (texto) => tela.locator('.exames-lista > .compras-linha', { hasText: texto }).first();
  const avancar = (j) => j.getByRole('button', { name: 'Avançar', exact: true }).click();
  const salvar = async (j) => { await avancar(j); await j.locator('button[type=submit]').first().click(); };
  await linhaDe('Ana Teste').waitFor();

  // 1. Devolução antiga (sem estado) continua no histórico e soma ao estoque
  const saldo = () => s.evaluate(() => { const st = window.CicluzUniformStore.get(); return window.CicluzUniformStock.totals(st, ['uni-05'])['uni-05']; });
  const s0 = await saldo();
  ok(s0.DEVOLVIDO === 1 && s0.balance === 8, `a devolução antiga, sem estado, voltou ao estoque (devolvidos ${s0.DEVOLVIDO}, saldo ${s0.balance})`);

  // 2. Nova devolução: a peça pede o estado
  const abrir = async () => {
    await s.evaluate(() => document.querySelector('#uniforms-view .shortcut-circle[aria-label="Novo lançamento"]')?.click());
    const j = s.locator('dialog[open]').last();
    await j.getByLabel('Colaborador', { exact: true }).selectOption('c1');
    await j.getByLabel('Tipo', { exact: true }).selectOption('DEVOLVIDO');
    await j.getByLabel('Movimentação de origem').selectOption('e-1');
    await avancar(j);
    await j.getByLabel('Selecionar LOJA/ATENDIMENTO - CAMISA M').check();
    return j;
  };
  const j = await abrir();
  const estados = j.getByRole('radio');
  ok(await estados.count() === 5, 'a peça devolvida tem os 5 estados (' + (await estados.count()) + ')');
  ok(await j.getByText('Rasgado, manchado, sem botão, zíper quebrado').count() === 1, 'cada estado mostra o critério da reunião');
  await j.getByLabel('Quantidade de LOJA/ATENDIMENTO - CAMISA M', { exact: true }).fill('2');
  ok(await j.getByText('Estado das 2 unidades de LOJA/ATENDIMENTO - CAMISA M *').count() === 1, 'com 2 unidades, a legenda diz que o estado vale para as 2');
  ok(await j.getByText(/Salve uma devolução para cada estado/).isVisible(), 'e explica o que fazer com unidades em estados diferentes');
  await j.getByLabel('Quantidade de LOJA/ATENDIMENTO - CAMISA M', { exact: true }).fill('1');
  ok(await j.getByText('Estado de LOJA/ATENDIMENTO - CAMISA M *').count() === 1, 'com 1 unidade, volta a "Estado de"');
  const antes = pedidos.length;
  await avancar(j);
  await j.getByText(/Informe o estado de LOJA\/ATENDIMENTO - CAMISA M/).first().waitFor();
  ok(pedidos.length === antes, 'sem estado não sai do aparelho');

  // 3. Danificado: destino, motivo e o bloqueio do desconto sem termo assinado
  await j.getByRole('radio', { name: 'Danificado' }).check();
  ok(await j.locator('.uniformes-devolucao-sugerido.tom-atencao', { hasText: /Desconto bloqueado: termo da entrega não assinado/ }).count() === 1, 'sem termo assinado, o desconto aparece bloqueado, em destaque, antes de salvar');
  // Trocar para "usado" e voltar devolve o motivo já escrito.
  await j.getByLabel(/Motivo de LOJA\/ATENDIMENTO - CAMISA M/).fill('Texto guardado');
  await j.getByRole('radio', { name: 'Usado' }).check();
  await j.getByRole('radio', { name: 'Danificado' }).check();
  ok(await j.getByLabel(/Motivo de LOJA\/ATENDIMENTO - CAMISA M/).inputValue() === 'Texto guardado', 'trocar de estado e voltar não perde o motivo');
  await j.getByLabel(/Destino de LOJA\/ATENDIMENTO - CAMISA M/).selectOption('conserto');
  await j.getByLabel(/Motivo de LOJA\/ATENDIMENTO - CAMISA M/).fill('curto');
  await avancar(j);
  await j.getByText(/Motivo de LOJA\/ATENDIMENTO - CAMISA M com pelo menos 10 letras/).first().waitFor();
  ok(pedidos.length === antes, 'motivo curto não sai do aparelho');
  await j.getByLabel(/Motivo de LOJA\/ATENDIMENTO - CAMISA M/).fill('Manga rasgada na costura');
  await j.getByLabel(/Contestação do colaborador/).fill('Rasgou na máquina da loja');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await j.evaluate((d) => d.scrollWidth - d.clientWidth);
    const pagina = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0 && pagina <= 0, `${largura}px: a janela da devolução sem rolagem para o lado (${sobra}/${pagina})`);
  }
  await s.setViewportSize({ width: 1024, height: 900 });
  await salvar(j);
  await tela.getByText(/Lançamento salvo: DEVOLVIDO/).first().waitFor();
  const d1 = ultimo('/movimentos');
  const item = d1?.corpo.itens[0];
  ok(d1?.corpo.tipo === 'devolvido' && d1.corpo.devolucaoDe === 'e-1', 'a devolução vai ao servidor com a origem');
  ok(item && item.estado === 'danificado' && item.destino === 'conserto' && item.motivo === 'Manga rasgada na costura' && item.contestacao === 'Rasgou na máquina da loja', 'com estado, destino, motivo e contestação ' + JSON.stringify(item));
  ok(item && !('percentualSugerido' in item) && !('valorSugeridoCentavos' in item), 'sem % nem valor sugerido (são do servidor)');
  const s1 = await saldo();
  ok(s1.balance === 8 && s1.DEVOLVIDO === 1, `a camisa em conserto não volta ao saldo (saldo ${s1.balance})`);

  // 4. Comprovante e detalhes mostram o que o servidor gravou
  const linhas = await s.evaluate(() => { const st = window.CicluzUniformStore.get(); const m = st.movements.find((x) => x.id === 'm1'); return window.CicluzUniformReceipt.lines(m).join('\n'); });
  ok(/Estado: Danificado · Destino: Conserto/.test(linhas), 'o comprovante tem o estado e o destino');
  ok(/Motivo: Manga rasgada na costura/.test(linhas) && /Contestação do colaborador: Rasgou na máquina da loja/.test(linhas), 'o comprovante tem o motivo e a contestação');
  ok(/Em contestação pelo colaborador\. Desconto bloqueado: termo da entrega não assinado\./.test(linhas), 'o comprovante mostra o desconto bloqueado e a contestação');
  await linhaDe('DEVOLVIDO').click();
  await s.locator('dialog[open]', { hasText: 'Lançamento — Ana Teste' }).getByRole('button', { name: 'Ver detalhes' }).click();
  const det = s.locator('dialog[open]').last();
  ok(await det.getByText(/Estado: Danificado · Destino: Conserto/).count() === 1, 'os detalhes mostram o estado e o destino da peça');
  await det.locator('.actions').getByRole('button', { name: 'Fechar' }).click();

  // 5. Não devolvido: sem destino
  const j2 = await abrir();
  await j2.getByRole('radio', { name: 'Não devolvido' }).check();
  ok(await j2.getByLabel(/Destino de/).count() === 0, 'não devolvido não tem destino');
  ok(await j2.getByText(/Não devolvido não tem destino/).count() === 1, 'e a tela explica por quê');
  await j2.getByLabel(/Motivo de LOJA\/ATENDIMENTO - CAMISA M/).fill('Saiu da empresa sem devolver');
  await salvar(j2);
  await tela.getByText(/Lançamento salvo: DEVOLVIDO/).first().waitFor();
  const i2 = ultimo('/movimentos')?.corpo.itens[0];
  ok(i2?.estado === 'nao_devolvido' && i2.destino === null && i2.contestacao === null, 'não devolvido vai sem destino');
  const st2 = await s.evaluate(() => window.CicluzUniformStore.get().movements.find((x) => x.id === 'm2'));
  const l2 = await s.evaluate((m) => window.CicluzUniformReceipt.lines(m).join('\n'), st2);
  ok(/Estado: Não devolvido\n/.test(l2 + '\n') && !/Destino:/.test(l2), 'o comprovante do não devolvido não tem destino');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
