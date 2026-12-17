// P-97, entrega 6, parte 1 (0087): agendamentos, pedidos e ordens da Produção no servidor, de ponta a ponta: navegador + API de verdade +
// Postgres limpo. O site antigo lê e grava pela porta producao/pedidos-api.js (as telas de Pedidos, Agenda, Mapa, Abastecimento e Relatório
// passaram a ser novas, em React, nas entregas 6 a 8; a porta continua, e a leitura dela faz nascer os pedidos agendados). Dados 100% fictícios. Rodar: node tests/producao-pedidos-servidor-navegador.mjs (precisa do Docker).
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const api = await iniciarApi();
const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, {});
const pedir = async (metodo, caminho, data) => {
  const r = await contexto.request.fetch(api.url + '/api' + caminho, { method: metodo, ...(data ? { data } : {}), headers: { origin: api.url } });
  if (!r.ok()) throw new Error(caminho + ': ' + r.status() + ' ' + (await r.text()));
  return r.status() === 204 ? null : (await r.json()).data;
};
await pedir('POST', '/produtos', { nome: 'Pao de teste', descricao: 'PAO DE TESTE', tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, dados: {} });
const PAO = (await pedir('GET', '/produtos/resumo')).produtos.find((x) => x.descricao === 'PAO DE TESTE').id;

// O que o site guardava no documento antes desta versão (formato de hoje): um pedido enviado com a ordem dele.
const etapa = (numero, processo) => ({ etapaId: 'e' + numero, numero, processo, parte: '', localId: '', instrucao: '', ingredientes: [], kg: 3, lotes: 1, tempo: 12, tempoEquipe: 12, recursos: [], inicio: null, fim: null, responsavelId: null });
const antigo = {
  versao: 1,
  pedidos: [{ id: 'pp-antigo', numero: 1, origem: 'extra', status: 'enviado', dataEntrega: '2026-12-16', janelaDe: '06:00', janelaAte: '08:00', responsavelId: '', unidadeId: '', itens: [{ produtoId: PAO, quantidade: 30, doEstoque: 0, produzir: 30, comEstoque: false, conferencia: 'nenhuma', localProducaoId: '', tratamento: '' }], eventos: [{ tipo: 'enviado', em: '2026-12-15T10:00:00.000Z' }], criadoEm: '2026-12-15T10:00:00.000Z', enviadoEm: '2026-12-15T10:00:00.000Z' }],
  ordens: [{ id: 'op-antiga', numero: 1, pedidoId: 'pp-antigo', origem: 'pedido', aprovadoPor: null, produtoId: PAO, fichaId: null, quantidade: 30, dataEntrega: '2026-12-16', janelaDe: '06:00', janelaAte: '08:00', status: 'ativa', localProducaoId: '', unidadeId: '', tratamento: '', criadaEm: '2026-12-15T10:00:00.000Z', etapas: [etapa(1, 'Misturar'), etapa(2, 'Assar')] }],
  agendas: [], ocorrencias: [],
};
await pedir('PUT', '/documentos', { itens: [{ chave: 'cicluz-producao-v1', valor: JSON.stringify(antigo), versaoBase: 0 }] });

const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducaoDados && window.CicluzPedidosProducaoApi);

// Espera de verdade: avalia na página (síncrona ou assíncrona) até dar verdadeiro, por até 15 s.
async function espere(fn, arg) {
  const fim = Date.now() + 15000;
  for (;;) {
    if (await p.evaluate(fn, arg).catch(() => false)) return;
    if (Date.now() > fim) throw new Error('Esperou 15 s e não aconteceu: ' + fn.toString().slice(0, 160));
    await new Promise((r) => setTimeout(r, 200));
  }
}
const transacao = (fn, arg) => p.evaluate(([f, a]) => CicluzProducaoDados.producao.transacao((d) => new Function('d', 'a', f)(d, a)), [fn, arg]);

try {
  /* ---------- 1) Cópia do documento: o site passa a ler do servidor ---------- */
  await espere(() => CicluzProducaoDados.producao.noServidor && CicluzProducaoDados.producao.dados.pedidos.length === 1 && Boolean(JSON.parse(localStorage.getItem('cicluz-producao-pedidos-v1') || '{}').em));
  const lido = await p.evaluate(() => { const d = CicluzProducaoDados.producao.dados; return { ped: d.pedidos[0], ord: d.ordens[0] }; });
  ok(lido.ped.id === 'pp-antigo' && lido.ped.itens[0].produzir === 30 && lido.ord.etapas.length === 2 && lido.ord.etapas[0].inicio === null, 'o pedido e a ordem do documento vieram do servidor, com itens e etapas como estavam');
  const doc = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-producao-v1')));
  ok(doc.pedidos.length === 1 && doc.ordens.length === 1, 'o documento antigo ficou como estava (nada apagado)');

  /* ---------- 2) Mudar a etapa pela porta do site vai para o servidor ---------- */
  const r1 = await transacao("d.ordens.find((x) => x.id === 'op-antiga').etapas[0].inicio = new Date().toISOString();");
  ok(r1 === true, 'etapa 1 iniciada pela porta do site')
  await espere(async () => Boolean((await CicluzSync.api('/producao/pedidos')).ordens[0].etapas[0].inicio));
  ok(true, 'o início da etapa chegou ao servidor (producao_ordem_etapas)');

  /* ---------- 3) Pedido novo com número já usado: o servidor dá o próximo e a tela passa a mostrar ---------- */
  ok(await transacao("d.pedidos.push({ id: 'pp-novo', numero: 1, origem: 'extra', status: 'rascunho', dataEntrega: '2026-12-17', janelaDe: '06:00', janelaAte: '08:00', responsavelId: '', unidadeId: '', itens: [{ produtoId: a, quantidade: 12 }], eventos: [], criadoEm: new Date().toISOString() });", PAO), 'pedido novo gravado pela transação');
  await espere(() => (CicluzProducaoDados.producao.dados.pedidos.find((x) => x.id === 'pp-novo') || {}).numero === 2);
  const noServidor = await p.evaluate(async () => (await CicluzSync.api('/producao/pedidos')).pedidos.map((x) => [x.id, x.numero]));
  ok(JSON.stringify(noServidor) === JSON.stringify([['pp-antigo', 1], ['pp-novo', 2]]), 'o número repetido virou o 2 no servidor e na tela: ' + JSON.stringify(noServidor));

  /* ---------- 4) Duas mudanças seguidas no mesmo pedido: vão em ordem, com a versão certa ---------- */
  await transacao("d.pedidos.find((x) => x.id === 'pp-novo').observacao = 'primeira';");
  await transacao("d.pedidos.find((x) => x.id === 'pp-novo').observacao = 'segunda';");
  await espere(async () => (await CicluzSync.api('/producao/pedidos')).pedidos.find((x) => x.id === 'pp-novo').observacao === 'segunda');
  ok(true, 'duas mudanças seguidas chegaram em ordem, sem conflito de versão');

  /* ---------- 5) Outro aparelho mudou antes: o servidor recusa e a tela volta ao que está lá ---------- */
  const v = await p.evaluate(async () => (await CicluzSync.api('/producao/pedidos')).pedidos.find((x) => x.id === 'pp-novo').versao);
  const outro = await p.evaluate(async () => (await CicluzSync.api('/producao/pedidos')).pedidos.find((x) => x.id === 'pp-novo'));
  delete outro.versao;
  await pedir('POST', '/producao/pedidos/lote', { pedidos: [{ registro: { ...outro, observacao: 'do outro aparelho' }, versao: v }] });
  await transacao("d.pedidos.find((x) => x.id === 'pp-novo').observacao = 'deste aparelho';");
  await espere(() => (CicluzProducaoDados.producao.dados.pedidos.find((x) => x.id === 'pp-novo') || {}).observacao === 'do outro aparelho');
  ok(true, 'versão velha: o servidor recusou e a tela voltou ao que está salvo (o do outro aparelho)');

  /* ---------- 6) Sem conexão com o servidor, não grava e diz por quê ---------- */
  const semRede = await p.evaluate(() => {
    const s = window.CicluzSessao.perfil; const guardado = s.usuarioId; s.usuarioId = 'local';
    const r = CicluzProducaoDados.producao.transacao((d) => { d.pedidos[0].observacao = 'x'; });
    const motivo = CicluzProducaoDados.producao.motivoFalha; s.usuarioId = guardado; return { r, motivo };
  });
  ok(semRede.r === false && /só salvam conectados/.test(semRede.motivo), 'sem conexão: recusa com o motivo (' + semRede.motivo + ')');

  /* ---------- 7) As regras do relatório leem as tabelas (a tela é a nova: tests/relatorio-producao-navegador.mjs) ---------- */
  const rel = await p.evaluate(() => CicluzProducaoDominio.relatorio(CicluzProducaoDados.producao.dados.pedidos, CicluzProducaoDados.producao.dados.ordens, '2026-12-01', '2026-12-31'));
  ok(rel && typeof rel === 'object', 'o relatório da Produção continua calculando com os dados do servidor');

  ok(erros.length === 0, 'sem erro de script na página: ' + erros.join(' | '));
  console.log(verificacoes + ' verificações dos pedidos de produção no servidor passaram.');
} finally {
  await navegador.close();
  api.parar();
}
