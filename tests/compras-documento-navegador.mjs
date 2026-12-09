// O Compras do site antigo nunca troca o documento do servidor pelos dados de exemplo (achado em 08/12/2026), com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios). Cada caso abre o site num navegador limpo (sem cópia no aparelho):
//  1) documento incompleto (só unidades e horários) e catálogo ainda no aparelho: o que tinha fica; as listas que faltavam entram vazias;
//  2) documento quebrado (uma lista que não é lista): a tela fica só para ler e nada é gravado por cima;
//  3) documento completo, como o real: continua igual e salvar funciona.
// Rodar: npm run test:telas-api  (ou node tests/compras-documento-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const LISTAS = ['fornecedores', 'produtos', 'catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const EMPRESAS = [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }, { id: 'emp-f', nomeFantasia: 'Filial Teste', vinculo: 'filial' }];
const HORARIOS = { version: 1, dias: { 1: { m: '06:00', t: '', f: '20:00' } }, atualizadoEm: '2026-12-01T10:00:00.000Z' };
const EXEMPLO = 'f-ambev'; // um fornecedor dos dados de exemplo do Compras (dist/compras/dados.js, semente)

const api = await iniciarApi();
const inicial = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(inicial, { 'cicluz-compras-v1': { empresas: EMPRESAS, horariosEmpresa: HORARIOS } });
await inicial.close();

/** Abre o site num navegador limpo, espera o Compras carregar e a fila do aparelho subir; devolve a página. */
async function abrirSite() {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await api.entrar(ctx);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await p.goto(api.url + '/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzComprasDados && window.CicluzProdutos && window.CicluzSync, null, { timeout: 60000 });
  // A transferência roda sozinha ao abrir (administrador, catálogo ainda no aparelho); dá tempo para ela e para a fila subir.
  await p.waitForTimeout(4000);
  await p.waitForFunction(() => !window.CicluzSync.pendentes(), null, { timeout: 30000 });
  return { p, ctx };
}
const doServidor = (p) => p.evaluate(async () => {
  const d = (await (await fetch('/api/documentos?chaves=cicluz-compras-v1', { credentials: 'same-origin' })).json()).data.documentos[0];
  return { versao: d.versao, valor: JSON.parse(d.valor) };
});
const gravarNoServidor = (p, valor, versaoBase) => p.evaluate(async ([v, b]) => {
  const r = await fetch('/api/documentos', { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itens: [{ chave: 'cicluz-compras-v1', valor: JSON.stringify(v), versaoBase: b }] }) });
  if (!r.ok) throw new Error('PUT documentos ' + r.status + ' ' + (await r.text()));
}, [valor, versaoBase]);

/* ---------- 1) Documento incompleto: nada vira exemplo ---------- */
{
  const { p, ctx } = await abrirSite();
  const memoria = await p.evaluate((ex) => ({ exemplo: CicluzComprasDados.dados.fornecedores.some((f) => f.id === ex), empresas: (CicluzComprasDados.dados.empresas || []).length }), EXEMPLO);
  ok(!memoria.exemplo && memoria.empresas === 2, 'Documento só com as unidades: a tela usa o que tem (2 unidades), sem os dados de exemplo');
  const s = await doServidor(p);
  ok(s.valor.empresas.length === 2 && s.valor.horariosEmpresa.dias[1].m === '06:00', 'No servidor, as unidades e os horários continuam (versão ' + s.versao + ')');
  ok(!(s.valor.fornecedores || []).some((f) => f.id === EXEMPLO) && !(s.valor.produtos || []).length, 'No servidor, nenhum fornecedor ou produto de exemplo');
  await ctx.close();
}

/* ---------- 2) Documento quebrado: só leitura, nada por cima ---------- */
{
  const { p, ctx } = await abrirSite();
  const antes = await doServidor(p);
  const quebrado = { ...antes.valor, fornecedores: 'não é uma lista' };
  await gravarNoServidor(p, quebrado, antes.versao);
  await ctx.close();
  const aberto = await abrirSite();
  const salvou = await aberto.p.evaluate(() => CicluzComprasDados.transacao((d) => { d.fornecedores = []; }));
  const depois = await doServidor(aberto.p);
  ok(salvou === false && depois.versao === antes.versao + 1 && depois.valor.fornecedores === 'não é uma lista' && depois.valor.empresas.length === 2, 'Documento quebrado: salvar é recusado e o servidor fica como estava');
  // Volta ao documento válido para o caso 3.
  await gravarNoServidor(aberto.p, { ...antes.valor }, depois.versao);
  await aberto.ctx.close();
}

/* ---------- 3) Documento completo: continua igual e salva ---------- */
{
  const preparo = await abrirSite();
  const atual = await doServidor(preparo.p);
  const completo = { versao: 1, ...Object.fromEntries(LISTAS.map((c) => [c, []])), empresas: EMPRESAS, horariosEmpresa: HORARIOS,
    fornecedores: [{ id: 'f-teste', nome: 'Fornecedor Fictício de Teste', documento: '', whatsapp: '', situacao: 'ativo', categorias: ['produto'] }] };
  await gravarNoServidor(preparo.p, completo, atual.versao);
  await preparo.ctx.close();
  const { p, ctx } = await abrirSite();
  const memoria = await p.evaluate((ex) => ({ ids: CicluzComprasDados.dados.fornecedores.map((f) => f.id), exemplo: CicluzComprasDados.dados.fornecedores.some((f) => f.id === ex) }), EXEMPLO);
  ok(memoria.ids.includes('f-teste') && !memoria.exemplo, 'Documento completo: a tela mostra o fornecedor do servidor, sem exemplo');
  const salvou = await p.evaluate(() => CicluzComprasDados.transacao((d) => { d.fornecedores.find((f) => f.id === 'f-teste').ramo = 'Teste'; }));
  await p.waitForFunction(() => !window.CicluzSync.pendentes(), null, { timeout: 30000 });
  const s = await doServidor(p);
  const f = s.valor.fornecedores.find((x) => x.id === 'f-teste');
  ok(salvou && f && f.ramo === 'Teste' && s.valor.empresas.length === 2 && !s.valor.fornecedores.some((x) => x.id === EXEMPLO), 'Salvar no documento completo grava no servidor e mantém o resto');
  await ctx.close();
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do documento do Compras passaram.`);
