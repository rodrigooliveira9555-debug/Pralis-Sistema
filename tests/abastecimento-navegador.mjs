// MER - Abastecimento (tela nova em React, P-97 entrega 6 parte 5) no navegador, com a API de verdade (Playwright + Chromium + Postgres
// limpo, dados fictícios): abastecer com conferência e "só a curva A", conferir na loja por outra pessoa, fechar com sobra e descarte, ver
// a folha, o estoque do Compras mudando junto (no servidor), o cartão do site abrindo a tela nova e as larguras 320/390/1024 nos dois temas.
// Rodar: node tests/abastecimento-navegador.mjs (precisa do Docker).
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const GRUPOS = {
  mercadorias: [{ id: 'g10', name: 'FAB. PRÓPRIA PROD FINAL', papelProducao: 'final', active: true, icon: 0, children: [] }],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [], _papelProducao: true,
};
const COMPRAS = { empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }], produtos: [], movimentos: [] };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-compras-v1': COMPRAS });
// A segunda pessoa (fictícia): a chegada na loja é conferida por outra pessoa, não por quem conferiu a saída.
const loja = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Conferente Loja Teste', email: 'conferente.' + Date.now() + '@exemplo.test', senha: 'T-' + randomBytes(12).toString('hex'), papel: 'usuario' }, headers: { origin: api.url } });
if (!loja.ok()) throw new Error('Criar a segunda pessoa: ' + loja.status() + ' ' + (await loja.text()));
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/novo/', { waitUntil: 'load' });
const chamar = (metodo, caminho, corpo) => p.evaluate(async ([m, c, b]) => {
  const r = await fetch('/api' + c, { method: m, credentials: 'same-origin', headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(m + ' ' + c + ': ' + j.title + ' ' + JSON.stringify(j.details || ''));
  return j.data;
}, [metodo, caminho, corpo]);

// O pão pede ao estoque (o que vai para a loja sai do saldo); o bolo é direto da produção (não mexe no estoque).
const fabricado = (nome, comoSePede) => chamar('POST', '/produtos', {
  nome, descricao: nome, tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN' },
  comoSePede: { papel: 'final', montagem: true, baseDoEstoque: true, ...comoSePede },
});
const pao = await fabricado('PÃO TESTE', { modelo: 'estoque', modoEstoque: 'manual' });
const bolo = await fabricado('BOLO TESTE', { modelo: 'direto' });
// O estado da loja no Compras (como o site grava): o pão tem 100 no saldo e é o que mais vende (curva A).
const docCompras = async () => { const r = await chamar('GET', '/documentos'); return (Array.isArray(r) ? r : r.documentos).find((d) => d.chave === 'cicluz-compras-v1'); };
{
  const d = await docCompras();
  await chamar('PUT', '/documentos', { itens: [{ chave: 'cicluz-compras-v1', valor: JSON.stringify({ ...COMPRAS, produtos: [{ id: pao.id, saldo: 100, vendas3m: 50, compras3m: 0, lucro3m: 0 }] }), versaoBase: d.versao }] });
}
const saldo = async () => JSON.parse((await docCompras()).valor).produtos.find((x) => x.id === pao.id).saldo;
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
// Um pedido pronto (as etapas foram feitas no Mapa), com conferência em 2 etapas.
const pronto = (id, numero, janelaDe) => ({
  id, numero, origem: 'extra', status: 'pronto', dataEntrega: hoje, janelaDe, janelaAte: '23:00', eventos: [],
  itens: [{ produtoId: pao.id, quantidade: 60, comEstoque: true, conferencia: '2' }, { produtoId: bolo.id, quantidade: 10, comEstoque: false, conferencia: '1' }],
});
await chamar('POST', '/producao/pedidos/lote', { agendas: [], ocorrencias: [], ordens: [], pedidos: [{ registro: pronto('pp-ab-1', 1, '06:00'), versao: null }, { registro: pronto('pp-ab-2', 2, '07:00'), versao: null }] });
const pessoas = (await chamar('GET', '/agenda/pessoas')).pessoas;
const [quem, outra] = [pessoas.find((x) => x.nome !== 'Conferente Loja Teste'), pessoas.find((x) => x.nome === 'Conferente Loja Teste')];

const aviso = () => p.locator('.aviso').first();
const avisoOk = (texto) => p.locator('.aviso-ok', { hasText: texto }).waitFor({ timeout: 30000 });
const abrir = async () => { await p.goto(api.url + '/novo/abastecimento?volta=' + encodeURIComponent('/index.html'), { waitUntil: 'load' }); await p.getByText('Prontos para abastecer (', { exact: false }).waitFor({ timeout: 30000 }); };

/* ---------- 1) As listas ---------- */
await abrir();
ok((await p.getByText('Prontos para abastecer (2)').count()) === 1 && (await p.getByRole('list', { name: 'Prontos para abastecer' }).textContent()).includes('Conferência em 2 etapas'), 'Os pedidos prontos aparecem com a conferência mais forte dos itens');

/* ---------- 2) Abastecer: quem conferiu, só a curva A, o real ---------- */
await p.getByRole('button', { name: 'Abastecer o pedido nº 1' }).click();
ok((await p.getByLabel('Real (foi para a loja) de PÃO TESTE').inputValue()) === '60', 'O real começa com o que foi pedido');
await p.getByRole('button', { name: 'Registrar abastecimento' }).click();
ok((await aviso().textContent()) === 'Este pedido tem conferência: escolha quem conferiu.', 'Com conferência, pede quem conferiu a saída');
await p.getByLabel('Conferido por (saída)').selectOption(quem.id);
await p.getByRole('radio', { name: /Só a curva A/ }).check();
await p.getByLabel('Real (foi para a loja) de PÃO TESTE').fill('');
await p.getByRole('button', { name: 'Registrar abastecimento' }).click();
ok((await aviso().textContent()).includes('Informe quanto foi de PÃO TESTE'), 'Sem o real, não sai (pode ser 0)');
await p.getByLabel('Real (foi para a loja) de PÃO TESTE').fill('58');
await p.getByRole('button', { name: 'Registrar abastecimento' }).click();
await avisoOk('falta a conferência na loja');
ok((await p.getByText('Conferir na loja (1)').count()) === 1, '2 etapas: o pedido vai para "Conferir na loja"');
ok((await saldo()) === 42, 'O servidor baixou do saldo do Compras o que foi para a loja (100 − 58 = 42)');

/* ---------- 3) Conferir na loja: outra pessoa, só a curva A ---------- */
await p.getByRole('button', { name: 'Conferir chegada o pedido nº 1' }).click();
ok((await p.getByRole('table', { name: 'Produtos do pedido' }).locator('tbody tr').count()) === 1, 'Só a curva A: a loja confere só o pão (o bolo chega como saiu)');
await p.getByLabel('Conferido na loja por').selectOption(quem.id);
await p.getByLabel('Chegou de PÃO TESTE').fill('57');
await p.getByRole('button', { name: 'Confirmar chegada' }).click();
await p.locator('.aviso-erro').waitFor({ timeout: 15000 });
ok((await aviso().textContent()).includes('outra pessoa'), 'Quem conferiu a saída não confere a chegada');
await p.getByLabel('Conferido na loja por').selectOption(outra.id);
await p.getByRole('button', { name: 'Confirmar chegada' }).click();
await avisoOk('Chegada conferida');
ok((await p.getByText('Fechar: sobra e descarte (1)').count()) === 1, 'Conferido: o pedido vai para "Fechar"');

/* ---------- 4) Fechar: sobra e descarte ---------- */
await p.getByRole('button', { name: 'Fechar o pedido nº 1' }).click();
await p.getByLabel('Sobra de PÃO TESTE').fill('50');
await p.getByLabel('Descarte de PÃO TESTE').fill('10');
await p.getByRole('button', { name: 'Fechar pedido' }).click();
await p.locator('.aviso-erro').waitFor({ timeout: 15000 });
ok((await aviso().textContent()).includes('não podem passar'), 'Sobra + descarte não passam do que chegou');
await p.getByLabel('Sobra de PÃO TESTE').fill('5');
await p.getByLabel('Descarte de PÃO TESTE').fill('2');
await p.getByRole('button', { name: 'Fechar pedido' }).click();
await avisoOk('Pedido fechado');
ok((await saldo()) === 47, 'A sobra do pão voltou ao saldo do Compras (42 + 5); o descarte só fica registrado');
{ const movs = JSON.parse((await docCompras()).valor).movimentos.map((m) => m.tipo + ':' + m.entrada); ok(JSON.stringify(movs) === JSON.stringify(['saida_abastecimento:-58', 'sobra_retorno:5']), 'Os movimentos do Compras, um de cada, com o pedido: ' + movs.join(', ')); }

/* ---------- 5) A folha ---------- */
await p.getByRole('button', { name: 'Ver folha o pedido nº 1' }).click();
{
  const t = (await p.getByRole('table', { name: 'Folha do pedido' }).textContent()).replace(/\s+/g, ' ');
  ok(t.includes('PÃO TESTE') && t.includes('57') && t.includes('5') && t.includes('2'), 'A folha mostra o pedido, o que chegou, a sobra e o descarte: ' + t.slice(0, 160));
  ok((await p.getByText('Saída conferida por ' + quem.nome + ' · chegada por Conferente Loja Teste.').count()) === 1, 'A folha diz quem conferiu a saída e a chegada');
}
await p.getByRole('button', { name: 'Fechar', exact: true }).click();

/* ---------- 6) O cartão do site abre a tela nova; o caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducao && window.CicluzPedidosProducaoApi);
ok(await p.evaluate(() => !document.getElementById('producao-abastecimento') && !('abastecer' in CicluzProducaoServico) && !('fecharFolha' in CicluzProducaoServico)), 'A tela antiga e o abastecer do site saíram (um caminho só)');
await Promise.all([p.waitForURL('**/novo/abastecimento**', { timeout: 30000 }), p.evaluate(() => CicluzProducao.abrir('abastecimento'))]);
ok(p.url().includes('/novo/abastecimento'), 'O cartão MER - Abastecimento do site abre a tela nova: ' + p.url());

/* ---------- 7) Larguras e temas: a lista e o formulário de abastecer ---------- */
let combinacoes = 0;
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await abrir();
    const lista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Abastecer o pedido nº 2' }).click();
    await p.getByLabel('Real (foi para a loja) de PÃO TESTE').waitFor();
    const form = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(lista <= 0 && form <= 0, `Sem rolagem para o lado: ${largura}px ${tema} (lista ${lista}, abastecer ${form})`);
    combinacoes++;
  }
}

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações do Abastecimento (tela nova + servidor) passaram (' + combinacoes + ' combinações de largura × tema)');
