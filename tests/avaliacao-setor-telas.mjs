// Avaliação do setor (DP bloco 14c, 14.6 e 14.7) em Avaliações (React: servidor/telas-site). A API é FINGIDA, com o contrato de
// servidor/api/src/dp/avaliacao-setor.controller.ts (regras, permissões e banco: servidor/tests/integracao/dp-avaliacao-setor.test.ts).
// Confere: o menu troca "Vínculos do setor" por "Avaliação do setor"; escolher o setor traz os bens do Patrimônio; os 4 estados com
// motivo, faltando e insumo vão ao servidor; as recusas da tela; confirmar com prazo (manutenção) e descartar com motivo; o insumo abre
// o pedido urgente de Compras já preenchido e só confirma depois de enviado; quem só vê não decide; 390, 768, 1024 e 1440 px, tema escuro, sem
// rolagem para o lado e sem erro de JavaScript. O pedido urgente é espiado (a janela de Compras tem o próprio teste). Desde 10/12/2026:
// o passo a passo, o resumo em números (pendentes, bens por estado, manutenções, vencidas), os filtros, "Em andamento" com a vencida
// primeiro e o atalho para o bem no Patrimônio. Dados fictícios.
// Uso: node tests/avaliacao-setor-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const lugares = [
  { id: 'loja', paiId: null, nivel: 1, nome: 'Loja Teste' },
  { id: 'copa', paiId: 'loja', nivel: 2, nome: 'Copa' },
  { id: 'chapa', paiId: 'loja', nivel: 2, nome: 'Chapa' },
];
const bens = {
  copa: [
    { id: 'bem-cafe', nome: 'Máquina de café', numero: '12', situacao: 'ativo', lugar: 'Copa' },
    { id: 'bem-faca', nome: 'Faca', numero: null, situacao: 'ativo', lugar: 'Bancada' },
  ],
  chapa: [],
};
const insumos = [{ id: 'p-acucar', nome: 'Açúcar' }];
let pendencias = [];
let modo = 'edita';
const pedidos = [];
const erro = (status, code, title) => [status, { title, status, code }];
const resposta = () => ({ podeEditar: modo === 'edita', hoje: HOJE, lugares, insumos, pendencias });

function atender(metodo, url, corpo) {
  const c = url.pathname.replace('/api/dp/avaliacao-setor', '');
  if (metodo === 'GET' && c === '') return [200, { ok: true, data: resposta() }];
  const setor = c.match(/^\/setores\/([^/]+)$/);
  if (metodo === 'GET' && setor) return [200, { ok: true, data: { localId: setor[1], nome: setor[1], bens: bens[setor[1]] ?? [] } }];
  pedidos.push({ metodo, caminho: c, corpo });
  if (metodo === 'POST' && c === '') {
    const id = 'av' + pedidos.length;
    let n = 0;
    for (const i of corpo.itens) {
      const pendente = i.tipo === 'insumo' || i.estado !== 'funciona';
      if (!pendente) continue;
      n++;
      pendencias.push({
        id: id + '-' + n, avaliacaoId: id, localId: corpo.localId, setor: 'Copa', avaliadoEm: HOJE + 'T10:00:00.000Z', avaliadoPor: 'Ana Teste',
        tipo: i.tipo, bemId: i.bemId ?? null, produtoId: i.produtoId ?? null,
        nome: i.tipo === 'insumo' ? 'Açúcar' : i.nome || bens.copa.find((b) => b.id === i.bemId)?.nome,
        estado: i.estado ?? null, motivo: i.motivo ?? null, detalhe: i.detalhe ?? '', sugestao: i.sugestao ?? '', quantidade: i.quantidade ?? null,
        situacao: 'pendente', prazo: null, manutencaoId: null, manutencaoSituacao: '', solicitacaoRef: null, decididoPor: null, decididoEm: null, motivoDescarte: '',
      });
    }
    return [201, { ok: true, data: { id, pendentes: n } }];
  }
  if (modo !== 'edita') return erro(403, 'AVALIACAO_SETOR_SEM_ACESSO', 'Sem permissão.');
  const acao = c.match(/^\/itens\/([^/]+)\/(confirmar|descartar)$/);
  const p = acao && pendencias.find((x) => x.id === acao[1]);
  if (!p) return erro(404, 'NAO_ENCONTRADO', 'Rota não fingida.');
  if (acao[2] === 'descartar') {
    p.situacao = 'descartada';
    p.motivoDescarte = corpo.motivo;
    pendencias = pendencias.filter((x) => x !== p);
  } else {
    Object.assign(p, { situacao: 'confirmada', prazo: corpo.prazo, solicitacaoRef: corpo.solicitacaoRef });
    if (p.estado === 'parcial' || p.estado === 'nao_funciona') Object.assign(p, { manutencaoId: 'man-1', manutencaoSituacao: 'agendada' });
  }
  return [200, { ok: true, data: resposta() }];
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
  await s.route('**/api/dp/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }) }));
  await s.route('**/api/dp/avaliacao-setor**', async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof window.showAvaliacaoSetor === 'function' && typeof window.showAvaliacoes === 'function');

  // Menu Avaliações: a tela nova no lugar de "Vínculos do setor".
  const menu = await s.evaluate(() => { menuBack(MENU_PESSOAS, 'Avaliações')(); return [...document.querySelectorAll('#sector-content .section-card b')].map((b) => b.textContent.trim()); });
  ok(menu.includes('Avaliação do setor') && !menu.some((t) => /Vínculos do setor/.test(t)), 'menu: "Avaliação do setor" entra, "Vínculos do setor" sai');
  ok((await s.evaluate(() => typeof window.CicluzComprasCotacao?.pedidoUrgente)) === 'function', 'o pedido urgente de Compras está no site');
  // Espia o pedido urgente: guarda o que a tela manda e "envia" ao fornecedor.
  await s.evaluate(() => {
    window.__pedidoReal = window.CicluzComprasCotacao.pedidoUrgente;
    window.__urgente = [];
    window.CicluzComprasCotacao.pedidoUrgente = (itens, opcoes) => { window.__urgente.push({ itens, observacao: opcoes?.observacao }); opcoes?.aoEnviar?.('rod-9'); };
  });

  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showAvaliacaoSetor(); });
  const tela = s.locator('#avaliacao-setor-view');
  await tela.getByText('Escolha o setor para ver os bens do Patrimônio que ficam nele.').waitFor();
  ok(true, 'abre pedindo o setor');
  const setores = await tela.getByRole('combobox', { name: 'Setor' }).locator('option').allInnerTexts();
  ok(setores.includes('Loja Teste › Copa') && !setores.includes('Loja Teste'), 'setores pelo caminho, sem a área inteira: ' + setores.join(' | '));
  ok(await tela.getByText('Nenhuma pendência.', { exact: false }).isVisible(), 'pendências vazias');
  ok((await tela.getByRole('button', { name: 'Esconder o passo a passo' }).getAttribute('aria-expanded')) === 'true', 'sem pendência, o passo a passo vem aberto');
  ok(/Nada esperando confirmação/.test(await tela.locator('.compras-secao', { has: s.getByRole('heading', { name: 'Resumo' }) }).innerText()), 'resumo vazio: nada esperando');

  await tela.getByRole('combobox', { name: 'Setor' }).selectOption({ label: 'Loja Teste › Copa' });
  await tela.getByRole('cell', { name: /Máquina de café/ }).waitFor();
  ok(await tela.getByRole('combobox', { name: 'Motivo de Máquina de café' }).isDisabled(), 'sem estado, o motivo fica desligado');

  // Recusa na tela: parcial sem motivo.
  await tela.getByRole('combobox', { name: 'Estado de Máquina de café' }).selectOption({ label: 'Funciona parcialmente' });
  await tela.getByRole('button', { name: 'Registrar avaliação', exact: true }).click();
  await tela.getByRole('alert').filter({ hasText: 'Escolha o motivo de Máquina de café.' }).waitFor();
  ok(pedidos.length === 0, 'parcial sem motivo: recusa na tela, nada vai ao servidor');

  await tela.getByRole('combobox', { name: 'Motivo de Máquina de café' }).selectOption({ label: 'Falta peça' });
  await tela.getByRole('textbox', { name: 'Detalhe de Máquina de café' }).fill('Sem o bico de vapor');
  await tela.getByRole('combobox', { name: 'Estado de Faca' }).selectOption({ label: 'Funciona totalmente' });
  ok(await tela.getByRole('textbox', { name: 'Detalhe de Faca' }).isDisabled(), 'o que funciona não pede detalhe');
  await tela.getByRole('button', { name: 'Adicionar item que falta', exact: true }).click();
  await tela.getByRole('textbox', { name: 'Item que falta', exact: true }).fill('Amolador');
  await tela.getByRole('button', { name: 'Adicionar insumo faltando', exact: true }).click();
  await tela.getByRole('combobox', { name: 'Insumo', exact: true }).selectOption({ label: 'Açúcar' });
  await tela.getByRole('textbox', { name: 'Quantidade que falta', exact: true }).fill('2,5');
  await tela.getByRole('button', { name: 'Registrar avaliação', exact: true }).click();
  await tela.getByText(/Avaliação registrada\. 3 itens ficaram/).waitFor();
  const env = pedidos.at(-1).corpo;
  ok(env.localId === 'copa' && env.itens.length === 4 && env.itens[0].motivo === 'falta_peca' && env.itens[1].motivo === null
    && env.itens[2].bemId === null && env.itens[2].estado === 'faltando' && env.itens[3].quantidade === 2.5, 'POST com os 4 itens: ' + JSON.stringify(env).slice(0, 200));
  await tela.getByRole('row', { name: /Amolador/ }).waitFor();
  ok((await tela.getByRole('combobox', { name: 'Estado de Máquina de café' }).inputValue()) === '', 'depois de registrar o formulário recomeça');

  // Confirmar o bem parcial: janela com prazo; prazo vazio recusa.
  await tela.getByRole('button', { name: 'Abrir manutenção de Máquina de café' }).click();
  let dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Abrir manutenção — Máquina de café' }).waitFor();
  await dlg.getByRole('textbox', { name: 'Prazo' }).fill('');
  await dlg.getByRole('button', { name: 'Confirmar', exact: true }).filter({ visible: true }).first().click();
  await dlg.getByText('Informe o prazo no formato DD/MM/AAAA.').waitFor();
  await dlg.getByRole('textbox', { name: 'Prazo' }).fill('20/12/2099');
  await dlg.getByRole('button', { name: 'Confirmar', exact: true }).filter({ visible: true }).first().click();
  await tela.getByText(/Manutenção aberta no Patrimônio para Máquina de café, até 20\/12\/2099/).waitFor();
  ok(pedidos.at(-1).caminho.endsWith('/confirmar') && pedidos.at(-1).corpo.prazo === '2099-12-20' && pedidos.at(-1).corpo.solicitacaoRef === null, 'confirmar manda o prazo em AAAA-MM-DD');
  ok(/Manutenção até 20\/12\/2099/.test(await tela.getByRole('row', { name: /^\d\d\/\d\d\/\d{4} Copa Máquina de café/ }).innerText()), 'em andamento: manutenção até o prazo');

  // Insumo: pedido urgente preenchido; confirma com a rodada.
  await tela.getByRole('button', { name: 'Fazer o pedido urgente de Açúcar' }).click();
  await tela.getByText('Pedido urgente de Açúcar enviado e pendência confirmada.').waitFor();
  const urg = await s.evaluate(() => window.__urgente);
  ok(urg.length === 1 && urg[0].itens[0].produtoId === 'p-acucar' && urg[0].itens[0].quantidade === '2,5' && /Copa/.test(urg[0].observacao), 'pedido urgente com o produto, a quantidade e o setor: ' + JSON.stringify(urg));
  ok(pedidos.at(-1).corpo.solicitacaoRef === 'rod-9', 'a pendência confirma com a rodada enviada');

  // Descartar: pede motivo.
  await tela.getByRole('button', { name: 'Descartar Amolador' }).click();
  dlg = s.locator('dialog[open]').last();
  await dlg.getByRole('heading', { name: 'Descartar — Amolador' }).waitFor();
  await dlg.getByRole('textbox', { name: 'Por que não vai ser atendida?' }).fill('Já temos um na Chapa');
  await dlg.getByRole('button', { name: 'Descartar', exact: true }).filter({ visible: true }).first().click();
  await tela.getByText('Pendência de Amolador descartada.').waitFor();
  ok(pedidos.at(-1).corpo.motivo === 'Já temos um na Chapa', 'descarte com o motivo');

  // Resumo, filtros e "Em andamento": uma manutenção vencida (dado fictício) vem primeiro, em vermelho, com o atalho ao Patrimônio.
  pendencias.push({ ...pendencias[0], id: 'venc-1', localId: 'chapa', setor: 'Chapa', nome: 'Chapa elétrica', bemId: 'bem-chapa', estado: 'nao_funciona', motivo: 'defeito_desgaste',
    situacao: 'confirmada', prazo: '2026-01-05', manutencaoId: 'man-2', manutencaoSituacao: 'agendada', solicitacaoRef: null, decididoPor: 'Dora DP' });
  await s.evaluate(() => window.showAvaliacaoSetor());
  const resumoAv = tela.locator('.compras-secao', { has: s.getByRole('heading', { name: 'Resumo' }) });
  await resumoAv.getByText('Prazos vencidos').waitFor();
  const tRes = (await resumoAv.innerText()).replace(/\s+/g, ' ');
  ok(/Manutenções abertas .* 2/.test(tRes) && /Prazos vencidos Manutenção ou aquisição que passou do prazo e segue aberta\. 1/.test(tRes), 'resumo: 2 manutenções abertas e 1 vencida: ' + tRes);
  ok(await resumoAv.locator('.compras-alerta-texto', { hasText: '1' }).count() >= 1, 'a vencida fica em âmbar no resumo');
  ok((await tela.getByRole('button', { name: 'Ver o passo a passo' }).getAttribute('aria-expanded')) === 'false', 'com pendências, o passo a passo vem fechado');
  const andamento = tela.locator('.compras-secao', { has: s.getByRole('heading', { name: 'Em andamento' }) });
  const primeira = andamento.getByRole('row').nth(1);
  ok(/^05\/01\/2026\s+Chapa/.test(await primeira.innerText()) && /Manutenção vencida em 05\/01\/2026/.test(await primeira.innerText()), 'em andamento: a vencida primeiro, com o prazo');
  await primeira.getByRole('button', { name: 'Abrir Chapa elétrica no Patrimônio' }).waitFor();
  ok(true, 'em andamento: atalho para o bem no Patrimônio');
  await tela.getByRole('combobox', { name: 'Filtrar por setor' }).selectOption('copa');
  ok(!/Chapa elétrica/.test(await andamento.innerText()) && /Máquina de café/.test(await andamento.innerText()), 'filtro de setor vale para em andamento');
  await tela.getByRole('combobox', { name: 'Filtrar por tipo' }).selectOption('faltando');
  await tela.getByText('Nada com estes filtros.').first().waitFor();
  await tela.getByRole('button', { name: 'Limpar os filtros' }).first().click();
  ok(await s.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Filtrar por setor'), 'limpar os filtros devolve o foco ao filtro de setor');
  ok(/Chapa elétrica/.test(await andamento.innerText()), 'sem filtro, a vencida volta');

  // 390, 768, 1024 e 1440 px, tema escuro.
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    await s.evaluate(() => document.body.classList.add('dark-theme'));
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px, tema escuro: tela sem rolagem para o lado (${sobra})`);
    await s.screenshot({ path: `D:/DevCaches/tmp/avaliacao-setor-${largura}.png`, fullPage: true });
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1280, height: 900 });

  // Quem só vê pessoas: avalia, mas não vê as pendências.
  modo = 've';
  await s.evaluate(() => window.showAvaliacaoSetor());
  await tela.getByRole('combobox', { name: 'Setor' }).waitFor();
  ok((await tela.getByText('Pendências para confirmar').count()) === 0, 'quem só vê não tem as pendências');

  // O pedido urgente de verdade (dist/compras/telas-cotacao.js), sem a tela de Cotação aberta: a observação vem preenchida e, ao
  // enviar, aoEnviar recebe a rodada uma vez. Só o serviço de Compras é espiado (não há fornecedor no site de teste).
  await s.evaluate(() => {
    window.__sv = [];
    window.__enviou = [];
    window.CicluzComprasServico.pedidoUrgente = (a) => {
      window.__sv.push(a);
      window.CicluzComprasDados.dados.rodadas.push({ id: 'rod-real', numero: 99, status: 'aberta', expiraEm: new Date(Date.now() + 864e5).toISOString() });
      return { ok: true, rodadaId: 'rod-real' };
    };
    window.__pedidoReal([{ produtoId: 'p-teste', quantidade: '2,5' }], { observacao: 'Avaliação do setor Copa', aoEnviar: (id) => window.__enviou.push(id) });
  });
  const real0 = s.locator('dialog[open]').last();
  await real0.getByRole('heading', { name: 'Pedido urgente' }).waitFor();
  ok((await real0.locator('textarea').last().inputValue()) === 'Avaliação do setor Copa', 'pedido urgente real: observação já preenchida');
  await real0.getByRole('button', { name: 'Enviar ao fornecedor' }).filter({ visible: true }).first().click();
  await s.waitForFunction(() => window.__enviou.length > 0);
  const real = await s.evaluate(() => ({ enviou: window.__enviou, sv: window.__sv.map((x) => ({ obs: x.observacao, itens: x.itens.length })) }));
  ok(JSON.stringify(real.enviou) === '["rod-real"]' && real.sv[0].obs === 'Avaliação do setor Copa' && real.sv[0].itens === 1, 'pedido urgente real: enviar chama aoEnviar uma vez com a rodada: ' + JSON.stringify(real));
  await s.waitForTimeout(300);
  await s.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

  // Avaliação em Equipe › Produto: os produtos ativos do cadastro (antes, só os vinculados ao setor).
  await s.evaluate(() => window.showAvaliacoes('equipe'));
  await s.locator('#avaliacoes-view .avaliacoes-card[data-cat="produto"]').click();
  const selSetor = s.locator('#avaliacoes-view select').first();
  if ((await selSetor.locator('option').count()) > 1) {
    await selSetor.selectOption({ index: 1 });
    const esperado = await s.evaluate(() => window.CicluzComprasDados.dados.produtos.filter((p) => p.status !== 'inativo').length);
    const n = (await s.locator('#avaliacoes-view select').nth(1).locator('option').count()) - 1;
    ok(n === esperado, `Equipe › Produto lista os ${esperado} produtos ativos do cadastro (${n})`);
  } else {
    ok(/Escolha o setor/.test(await s.locator('#avaliacoes-view').innerText()), 'Equipe › Produto abre sem erro (o site de teste não tem setores)');
  }

  // Sem dizer qual, volta à lista das Avaliações no menu (a lista repetida de dentro da tela saiu).
  await s.evaluate(() => window.showAvaliacoes());
  const itens = await s.locator('#sector-content').innerText();
  ok(/Avaliações salvas/.test(itens) && !/Vínculos do setor/.test(itens), 'Avaliações abre a lista do menu, sem "Vínculos do setor"');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
