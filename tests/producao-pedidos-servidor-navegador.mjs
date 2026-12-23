// Pedidos de produção: o que o SITE ainda faz (servidor/telas-site/src/base/producao/pedidos-agendados.ts), de ponta a ponta: navegador + API de
// verdade + Postgres limpo. As telas são as novas (/novo) e gravam direto no servidor; ao abrir, o site (1) manda o lote que um aparelho sem
// internet deixou na fila e (2) lê os pedidos, o que faz nascer os agendados. Também prova que o documento antigo é copiado e fica intacto.
// Dados 100% fictícios. Rodar: node tests/producao-pedidos-servidor-navegador.mjs (precisa do Docker).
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

// O que o site guardava no documento antes dos pedidos irem para o servidor: um pedido enviado com a ordem dele.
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
const FILA = 'cicluz-producao-pedidos-v1';
const guardado = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), FILA);
const porNaFila = (g) => p.evaluate(([k, v]) => localStorage.setItem(k, v), [FILA, JSON.stringify(g)]);
const doServidor = () => pedir('GET', '/producao/pedidos');
const pedidoDoServidor = async (id) => (await doServidor()).pedidos.find((x) => x.id === id);
async function espere(oque, fn) {
  const fim = Date.now() + 15000;
  while (!(await fn())) {
    if (Date.now() > fim) throw new Error('Esperou 15 s e não aconteceu: ' + oque);
    await new Promise((r) => setTimeout(r, 200));
  }
}
/** Abre o site e devolve o que ele leu de /api/producao/pedidos. */
async function abrirSite() {
  const lida = p.waitForResponse((r) => new URL(r.url()).pathname === '/api/producao/pedidos' && r.request().method() === 'GET', { timeout: 60000 });
  await p.goto(api.url + '/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzProducao);
  return (await (await lida).json()).data;
}
const novo = (extra = {}) => ({ id: 'pp-novo', numero: 1, origem: 'extra', status: 'rascunho', dataEntrega: '2026-12-17', janelaDe: '06:00', janelaAte: '08:00', responsavelId: '', unidadeId: '', itens: [{ produtoId: PAO, quantidade: 12 }], eventos: [], criadoEm: '2026-12-16T10:00:00.000Z', ...extra });

try {
  /* ---------- 1) O documento antigo é copiado para as tabelas e continua guardado ---------- */
  const lido = await abrirSite();
  ok(lido.pedidos.length === 1 && lido.pedidos[0].id === 'pp-antigo' && lido.pedidos[0].itens[0].produzir === 30 && lido.ordens[0].etapas.length === 2 && lido.ordens[0].etapas[0].inicio === null, 'abrir o site lê os pedidos do servidor, com itens e etapas como estavam no documento');
  const documento = JSON.parse((await pedir('GET', '/documentos?chaves=cicluz-producao-v1')).documentos.find((d) => d.chave === 'cicluz-producao-v1').valor);
  assert.deepEqual(documento, antigo);
  ok(true, 'o documento antigo ficou exatamente como estava (nada apagado)');

  /* ---------- 2) Fila que ficou no aparelho: vai ao abrir o site ---------- */
  await porNaFila({ em: '2026-12-16T10:00:00.000Z', pedidos: [novo()], ordens: [], agendas: [], ocorrencias: [], versoes: {}, fila: [['pedidos:pp-novo']] });
  const depois = await abrirSite();
  ok(depois.pedidos.some((x) => x.id === 'pp-novo' && x.numero === 2), 'o pedido da fila chegou ao servidor, com o próximo número (o 1 já era de outro)');
  let g = await guardado();
  ok(g.fila.length === 0 && g.pedidos[0].numero === 2 && g.versoes['pedidos:pp-novo'] === 1, 'a fila ficou vazia e o aparelho guardou o número e a versão do servidor');

  /* ---------- 3) Sem internet, a fila espera; quando volta, vai ---------- */
  await contexto.setOffline(true);
  g.pedidos[0].observacao = 'feita sem internet';
  g.fila = [['pedidos:pp-novo']];
  await porNaFila(g);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.waitForTimeout(1000);
  ok((await guardado()).fila.length === 1, 'sem internet, a mudança continua na fila');
  await contexto.setOffline(false);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await espere('a mudança chegar', async () => (await pedidoDoServidor('pp-novo')).observacao === 'feita sem internet');
  await espere('a fila esvaziar', async () => (await guardado()).fila.length === 0);
  ok(true, 'a internet voltou: a mudança chegou ao servidor e saiu da fila');

  /* ---------- 4) Outro aparelho mudou antes: vale o que está no servidor ---------- */
  const { versao, ...registro } = await pedidoDoServidor('pp-novo');
  await pedir('POST', '/producao/pedidos/lote', { pedidos: [{ registro: { ...registro, observacao: 'do outro aparelho' }, versao }] });
  g = await guardado();
  g.pedidos[0].observacao = 'deste aparelho';
  g.fila = [['pedidos:pp-novo']];
  await porNaFila(g);
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await espere('a fila esvaziar', async () => (await guardado()).fila.length === 0);
  ok((await pedidoDoServidor('pp-novo')).observacao === 'do outro aparelho', 'versão velha: o servidor recusa e não perde a mudança do outro aparelho');

  /* ---------- 5) Abrir o site faz nascer o pedido agendado ---------- */
  await pedir('POST', '/producao/pedidos/lote', { agendas: [{ versao: null, registro: { id: 'agp-teste', status: 'ativa', produtoIds: [PAO], quantidades: { [PAO]: 24 }, inicio: '2026-12-01', hora: '00:00', regra: { tipo: 'diaria' }, termino: { tipo: 'nunca' }, excecoes: {}, janelaDe: '06:00', janelaAte: '08:00', entrega: 'seguinte', responsavelId: '', unidadeId: '', criadoEm: '2026-12-01T10:00:00.000Z' } }] });
  const comAgenda = await abrirSite();
  ok(comAgenda.pedidos.some((x) => x.agendaId === 'agp-teste' && x.origem === 'agendamento' && x.status === 'rascunho' && x.itens[0].quantidade === 24), 'abrir o site faz nascer o pedido agendado, para fazer, com a quantidade programada');

  ok(erros.length === 0, 'sem erro de script na página: ' + erros.join(' | '));
  console.log(verificacoes + ' verificações dos pedidos de produção no servidor passaram.');
} finally {
  await navegador.close();
  api.parar();
}
