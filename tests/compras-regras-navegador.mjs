// Regras de Compras alinhadas ao S1, exercitadas na página real (Playwright + Chromium, isolado, sem dados reais).
// Rodar: node tests/compras-regras-navegador.mjs
// 1) Teto do estoque máximo: saldo + pedido não passa do máximo (S1: ESTOQUE_MAXIMO_ULTRAPASSADO).
// 2) Contraproposta aceita passa pela mesma regra da compra automática (referência, teto e margem).
// 3) Pendentes: "Pedido urgente com os pendentes" e "Encerrar solicitação" só com a cotação fechada;
//    fechada, a solicitação vira "comprada" ou "parcialmente comprada" (inclusive sem nada comprado).
// 4) (A conferência com controle saiu para o servidor, entrega 13: veja a nota no lugar dela.)
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const { servidor, url } = await iniciar();
const navegador = await chromium.launch();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };

const contexto = await navegador.newContext({ viewport: { width: 1024, height: 844 } });
await contexto.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(url, { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzCompras && window.CicluzComprasServico);
// Contas fictícias da empresa (sem servidor não há Pessoas com Acesso; as pessoas de teste saíram, P-46).
await p.evaluate(() => { CicluzAgendaDados.pessoas = () => [{ id: 'conta-jose', nome: 'José (teste)' }, { id: 'conta-rodrigo', nome: 'Rodrigo (teste)' }, { id: 'conta-ana', nome: 'Ana (teste)' }]; });
await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

const dialogo = () => p.locator('dialog.compras-dialog[open]').last();
const botoes = async () => dialogo().locator('button').allTextContents();
// No padrão do Design System (11/12/2026) a confirmação aberta de dentro da janela sobe como folha: o check do cabeçalho dela confirma.
const confirmar = async () => { const folha = p.locator('.compras-dialogo-folha .compras-folha-botao.confirmar').last(); if (await folha.count()) await folha.click(); else await dialogo().locator('.people-save-control').click(); };
async function abrirAcoes(rodadaId) {
  await p.evaluate(() => CicluzCompras.abrir('cotacao'));
  await p.locator('#compras-cotacao .compras-secao-rodape select').selectOption(rodadaId);
  await dialogo().waitFor();
}
async function fecharDialogos() {
  while (await p.locator('dialog.compras-dialog[open]').count()) await p.keyboard.press('Escape');
}

/* ---------- 1) Teto do estoque máximo (Coca: saldo 18, máximo 96) ---------- */
{
  const r = await p.evaluate(() => {
    const SV = CicluzComprasServico;
    return {
      acima: SV.pedidoUrgente({ fornecedorId: 'f-ambev', itens: [{ produtoId: 'p-coca2l', quantidade: 79 }] }),
      noLimite: SV.pedidoUrgente({ fornecedorId: 'f-ambev', itens: [{ produtoId: 'p-coca2l', quantidade: 78 }] }),
      semMaximo: SV.pedidoUrgente({ fornecedorId: 'f-ambev', itens: [{ produtoId: 'p-agua', quantidade: 9999 }] }),
    };
  });
  ok(/passa do estoque máximo configurado/.test(r.acima.erro || ''), 'Pedido urgente acima do máximo é recusado');
  ok(/REFRIGERANTE COLA 2 LT: pedido de 79 com saldo 18 passa do máximo 96/.test(r.acima.erro || ''), 'A mensagem diz o produto, o pedido, o saldo e o máximo');
  ok(r.noLimite.ok === true, 'Saldo + pedido igual ao máximo passa');
  ok(r.semMaximo.ok === true || !/estoque máximo/.test(r.semMaximo.erro || ''), 'Produto sem máximo não tem teto');
}

/* ---------- 2) Contraproposta e 3) pendentes com a cotação aberta x fechada ---------- */
{
  const r = await p.evaluate(() => {
    const SV = CicluzComprasServico, S = CicluzComprasDados;
    const u = SV.pedidoUrgente({ fornecedorId: 'f-ambev', itens: [
      { produtoId: 'p-coca2l', quantidade: 10 }, { produtoId: 'p-guarana2l', quantidade: 10 }, { produtoId: 'p-cerveja', quantidade: 10 },
    ] });
    const cv = () => S.dados.convites.find((c) => c.rodadaId === u.rodadaId);
    // Coca 8,00 ≤ base 8,10 → comprada sozinha; Guaraná 9,00 e Cerveja 9,00 acima da base → comprador decide.
    SV.responderConvite(cv().token, { itens: { 'p-coca2l': { valor: '8,00' }, 'p-guarana2l': { valor: '9,00' }, 'p-cerveja': { valor: '9,00' } } }, true);
    // Contraproposta abaixo da base (Guaraná base 7,00): o aceite compra sozinho.
    SV.contrapropor(cv().id, 'p-guarana2l', '6,50');
    const dentro = SV.aceitarContraproposta(cv().token, 'p-guarana2l');
    // Contraproposta ainda acima da base (Cerveja base 3,15): o aceite NÃO compra; volta para o comprador.
    SV.contrapropor(cv().id, 'p-cerveja', '5,00');
    const fora = SV.aceitarContraproposta(cv().token, 'p-cerveja');
    const sol = S.dados.solicitacoes.find((s) => s.id === S.dados.rodadas.find((x) => x.id === u.rodadaId).solicitacaoId);
    const itemGuarana = S.dados.pedidos.filter((x) => x.rodadaId === u.rodadaId).flatMap((x) => x.itens).find((i) => i.produtoId === 'p-guarana2l');
    return {
      rodadaId: u.rodadaId, solicitacaoId: sol.id, dentro, fora,
      estadoCerveja: cv().estados['p-cerveja'], cpCerveja: cv().contrapropostas['p-cerveja'].status,
      guarana: itemGuarana && { custo: itemGuarana.custo, modo: itemGuarana.modo },
      statusAberta: sol.status,
      encerrarAberta: SV.encerrarSolicitacao(sol.id),
    };
  });
  ok(r.dentro.ok && r.dentro.comprado === true, 'Contraproposta dentro da base: o aceite compra');
  ok(r.guarana && r.guarana.custo === 6.5 && r.guarana.modo === 'automatica', 'Compra pelo valor da contraproposta, pela regra automática');
  ok(r.fora.ok && r.fora.comprado === false, 'Contraproposta acima da base: o aceite não compra sozinho');
  ok(r.estadoCerveja.situacao === 'com_aumento' && r.estadoCerveja.motivo === 'acima_da_base', 'Cerveja volta para o comprador como acima da base');
  ok(r.cpCerveja === 'aceita', 'A contraproposta fica registrada como aceita');
  ok(r.statusAberta === 'parcialmente_comprada', 'Com 2 de 3 comprados, a solicitação está parcialmente comprada');
  ok(/parcialmente comprada, com a cotação já fechada/.test(r.encerrarAberta.erro || ''), 'Não encerra a solicitação com a cotação aberta');

  // Tela com a cotação aberta: só "Encerrar cotação agora" e a nota explicando por quê.
  await abrirAcoes(r.rodadaId);
  let b = await botoes();
  ok(b.includes('Encerrar cotação agora'), 'Aberta: mostra "Encerrar cotação agora"');
  ok(!b.includes('Pedido urgente com os pendentes') && !b.includes('Encerrar solicitação'), 'Aberta: esconde o urgente com os pendentes e o encerrar solicitação');
  ok(await dialogo().getByText('ficam disponíveis depois que ela fechar').count() === 1, 'Aberta: nota explica quando as ações aparecem');

  // Encerra a cotação pela tela.
  await dialogo().getByRole('button', { name: 'Encerrar cotação agora' }).click();
  await confirmar(); // ✓ do rodapé confirma
  await fecharDialogos();
  ok(await p.evaluate((id) => CicluzComprasDados.dados.solicitacoes.find((s) => s.id === id).status, r.solicitacaoId) === 'parcialmente_comprada', 'Fechada com pendente: parcialmente comprada');

  // Tela com a cotação fechada: as duas ações aparecem.
  await abrirAcoes(r.rodadaId);
  b = await botoes();
  ok(b.includes('Pedido urgente com os pendentes') && b.includes('Encerrar solicitação'), 'Fechada: mostra o urgente com os pendentes e o encerrar solicitação');
  ok(!b.includes('Encerrar cotação agora'), 'Fechada: não mostra "Encerrar cotação agora"');

  // Encerrar a solicitação pela tela.
  await dialogo().getByRole('button', { name: 'Encerrar solicitação' }).click();
  await confirmar(); // ✓ do rodapé confirma
  await fecharDialogos();
  ok(await p.evaluate((id) => CicluzComprasDados.dados.solicitacoes.find((s) => s.id === id).status, r.solicitacaoId) === 'encerrada', 'Solicitação encerrada pela tela');
  ok(/parcialmente comprada/.test(await p.evaluate((id) => CicluzComprasServico.encerrarSolicitacao(id).erro || '', r.solicitacaoId)), 'Encerrada não encerra de novo');

  await abrirAcoes(r.rodadaId);
  b = await botoes();
  ok(!b.includes('Pedido urgente com os pendentes') && !b.includes('Encerrar solicitação'), 'Encerrada: as ações somem');
  await fecharDialogos();
}

/* ---------- 3b) Fechada sem nada comprado também fica "parcialmente comprada" (S1) ---------- */
{
  const r = await p.evaluate(() => {
    const SV = CicluzComprasServico, S = CicluzComprasDados;
    const u = SV.pedidoUrgente({ fornecedorId: 'f-moinho', itens: [{ produtoId: 'p-farinha', quantidade: 10 }] });
    SV.encerrarRodada(u.rodadaId);
    const sol = S.dados.solicitacoes.find((s) => s.id === S.dados.rodadas.find((x) => x.id === u.rodadaId).solicitacaoId);
    return { rodadaId: u.rodadaId, status: sol.status };
  });
  ok(r.status === 'parcialmente_comprada', 'Fechada sem compra: parcialmente comprada');
  await abrirAcoes(r.rodadaId);
  await dialogo().getByRole('button', { name: 'Pedido urgente com os pendentes' }).click();
  const urgente = dialogo();
  ok(await urgente.getByText('Fora da agenda, para um fornecedor só.').count() === 1, 'O urgente com os pendentes abre o pedido urgente');
  ok(await urgente.locator('select').nth(1).inputValue() === 'p-farinha', 'O pendente vem preenchido no pedido urgente');
  await fecharDialogos();
}

// 4) A conferência com controle (cega, recontagem, motivo, histórico, aprovação por outra pessoa e o ajuste do estoque) saiu para o servidor
// (tela nova /novo/contagem-estoque, migração entrega 13): os mesmos casos estão em servidor/tests/unidade/compras-contagem-estoque.test.ts,
// servidor/tests/integracao/compras-contagem-estoque.test.ts e tests/contagem-estoque-navegador.mjs.

/* ---------- 5) Só grava quando muda (cada gravação vira versão nova no banco) ---------- */
{
  const r = await p.evaluate(() => {
    const original = Storage.prototype.setItem;
    let gravacoes = 0;
    Storage.prototype.setItem = function (k, v) { if (k === 'cicluz-compras-v1') gravacoes++; return original.call(this, k, v); };
    try {
      const SV = CicluzComprasServico;
      SV.fecharVencidas();
      // A Contagem de Estoque, o estoque e a Agenda de Pedidos são telas novas (React): abrir o cartão sai da página. O agendador dos
      // pedidos é do servidor (entrega 14): o Pedido de Compra só pergunta a ele, sem gravar no aparelho.
      ['solicitacao', 'cotacao', 'pedidos'].forEach((t) => CicluzCompras.abrir(t));
      const semMudanca = gravacoes;
      CicluzComprasDados.transacao((d) => { d.fornecedores[0].categoria = 'Teste de gravação'; });
      return { semMudanca, comMudanca: gravacoes - semMudanca };
    } finally { Storage.prototype.setItem = original; }
  });
  ok(r.semMudanca === 0, 'Abrir as telas e rodar os agendadores sem criar nada não grava (' + r.semMudanca + ')');
  ok(r.comMudanca === 1, 'Uma mudança de verdade grava uma vez');
}

await navegador.close();
servidor.close();
assert.deepEqual(erros, [], 'Erros de página: ' + erros.join(' | '));
console.log(verificacoes + ' verificações das regras de Compras no navegador passaram');
