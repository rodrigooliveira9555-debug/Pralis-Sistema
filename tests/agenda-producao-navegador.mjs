// MER - Agenda de Produção (tela nova em React, P-97 entrega 6 parte 3) no navegador, com a API de verdade (Playwright + Chromium + Postgres
// limpo, dados fictícios): agendar com a repetição e a unidade, gerar o pedido agora (vira "para fazer" em Pedidos de Produção), excluir uma
// data, editar a partir de uma data, encerrar, o cartão do site abrindo a tela nova e as larguras 320/390/1024 nos temas claro e escuro.
// Rodar: node tests/agenda-producao-navegador.mjs (precisa do Docker).
import assert from 'node:assert/strict';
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
const COMPRAS = { empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }, { id: 'emp-f', nomeFantasia: 'Filial Teste', vinculo: 'filial' }] };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-compras-v1': COMPRAS });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/novo/', { waitUntil: 'load' });
const chamar = (metodo, caminho, corpo) => p.evaluate(async ([m, c, b]) => {
  const r = await fetch('/api' + c, { method: m, credentials: 'same-origin', headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(m + ' ' + c + ': ' + j.title);
  return j.data;
}, [metodo, caminho, corpo]);

// Dois fabricados com o Como se pede (montados do estoque, o mais simples) e um produto base (não é pedido).
const fabricado = (nome, comoSePede) => chamar('POST', '/produtos', {
  nome, descricao: nome, tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN' },
  comoSePede: { papel: 'final', montagem: true, baseDoEstoque: true, modelo: 'direto', ...comoSePede },
});
const pao = await fabricado('PÃO DE SAL TESTE', {});
await fabricado('BISNAGA TESTE', {});
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const curta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4);
const aviso = () => p.locator('.aviso').first();

/* ---------- 1) Agendar ---------- */
await p.goto(api.url + '/novo/agenda-producao?volta=' + encodeURIComponent('/index.html'), { waitUntil: 'load' });
await p.getByText('Nenhum agendamento ativo.', { exact: false }).waitFor({ timeout: 30000 });
ok((await p.getByText('Nenhum agendamento ativo.', { exact: false }).count()) === 1, 'Sem agendamento: a lista diz que não há');
await p.getByRole('button', { name: 'Novo agendamento' }).click();
await p.getByLabel('Primeiro pedido').fill(dia(2));
await p.getByLabel('Hora do pedido').fill('18:00');
// Repetição personalizada (o mesmo padrão do Compras): toda semana, segunda e quarta; volta para todo dia.
await p.getByLabel('Repetir').selectOption('personalizada');
await p.getByLabel('Frequência').selectOption('semanal');
for (const d of ['Seg', 'Qua']) { const c = p.getByRole('group', { name: 'Dias da semana' }).getByRole('checkbox', { name: d }); if (!(await c.isChecked())) await c.check(); }
ok((await p.locator('.campo', { has: p.getByLabel('Repetir') }).textContent()).includes('semana:'), 'A repetição personalizada mostra o resumo (ex.: "Todo(a) semana: Seg, Qua")');
await p.getByLabel('Repetir').selectOption('diaria');
const quem = await p.getByLabel('Quem faz o pedido').locator('option').nth(1).getAttribute('value');
await p.getByLabel('Quem faz o pedido').selectOption(quem);
{ const g = await p.getByRole('group', { name: 'Produtos do agendamento' }).textContent(); ok(/De [\d,]+ em [\d,]+ un|Mínimo|Quantidade livre/.test(g), 'Cada produto mostra como se pede (Como se pede): ' + g.slice(0, 160)); }
await p.getByRole('group', { name: 'Produtos do agendamento' }).getByRole('checkbox', { name: /PÃO DE SAL TESTE/ }).check();
await p.getByLabel('Quantidade de PÃO DE SAL TESTE').fill('40');
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
ok((await aviso().textContent()).includes('Escolha a unidade que pede'), 'Com duas unidades cadastradas, pede a unidade');
await p.getByLabel('Unidade que pede').selectOption('emp-f');
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
const item = p.locator('.lista .item').first();
const texto = (await item.textContent()).replace(/\s+/g, ' ');
ok(texto.includes('Janela 06:00–08:00 · 1 produto') && texto.includes('Todo dia às 18:00') && texto.includes('Filial Teste') && texto.includes('PÃO DE SAL TESTE (40)'), 'O agendamento salvo aparece com a janela, a repetição, a unidade e a quantidade: ' + texto.slice(0, 220));
ok(texto.includes(curta(dia(2)) + ' às 18:00') && (await item.locator('.agenda-data').count()) === 6, 'Mostra as 6 próximas datas, a partir do primeiro pedido');

/* ---------- 2) Gerar agora: vira "para fazer" em Pedidos de Produção ---------- */
await item.getByRole('button', { name: 'Gerar agora o pedido de ' + curta(dia(2)) }).click();
await p.locator('.aviso-ok', { hasText: 'Para fazer' }).waitFor({ timeout: 30000 });
const pedidos = (await chamar('GET', '/producao/pedidos')).pedidos;
ok(pedidos.length === 1 && pedidos[0].status === 'rascunho' && pedidos[0].origem === 'agendamento' && pedidos[0].unidadeId === 'emp-f' && pedidos[0].dataEntrega === dia(3) && pedidos[0].itens[0].produtoId === pao.id && pedidos[0].itens[0].quantidade === 40,
  'O pedido nasce no servidor "para fazer", com a quantidade, a unidade e a entrega no dia seguinte: ' + JSON.stringify(pedidos[0] && { s: pedidos[0].status, e: pedidos[0].dataEntrega, i: pedidos[0].itens }));
ok(!(await p.locator('.lista .item').first().textContent()).includes(curta(dia(2)) + ' às'), 'A data que virou pedido sai das próximas');

/* ---------- 3) Excluir só uma data ---------- */
const excluir = p.getByRole('button', { name: 'Excluir só a data ' + curta(dia(3)) });
await excluir.click();
ok((await aviso().textContent()).includes('Toque de novo para confirmar'), 'Excluir uma data pede confirmação');
await excluir.click();
await p.locator('.aviso-ok', { hasText: 'excluída' }).waitFor({ timeout: 30000 });
ok(!(await p.locator('.lista .item').first().textContent()).includes(curta(dia(3)) + ' às'), 'A data excluída sai das próximas');

/* ---------- 4) Editar a partir de uma data: a série antiga termina na véspera e uma nova continua ---------- */
await p.getByRole('button', { name: 'Editar o agendamento da janela 06:00' }).click();
await p.getByLabel('Vale a partir de').fill(dia(5));
await p.getByLabel('Janela de').fill('07:00');
await p.getByLabel('Janela até').fill('09:00');
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
const itens = (await p.locator('.lista .item').allTextContents()).map((t) => t.replace(/\s+/g, ' '));
ok(itens.length === 2 && itens[0].includes('Janela 06:00–08:00') && itens[0].includes('até ' + curta(dia(4))) && itens[1].includes('Janela 07:00–09:00'), 'Editar a partir de uma data: a série antiga vai até a véspera e a nova segue com a janela nova');

/* ---------- 5) Excluir todas as futuras (encerrar) ---------- */
const encerrar = p.getByRole('button', { name: 'Excluir todas as datas futuras da janela 07:00' });
await encerrar.click();
await encerrar.click();
await p.locator('.aviso-ok', { hasText: 'encerrado' }).waitFor({ timeout: 30000 });
ok((await p.locator('.lista .item').count()) === 1, 'Encerrado: o agendamento sai da lista (os pedidos já feitos ficam)');

/* ---------- 6) O cartão do site abre a tela nova ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducao && window.CicluzPedidosProducaoApi);
await Promise.all([p.waitForURL('**/novo/agenda-producao**', { timeout: 30000 }), p.evaluate(() => CicluzProducao.abrir('agendamento'))]);
ok(p.url().includes('/novo/agenda-producao'), 'O cartão MER - Agenda de Produção do site abre a tela nova: ' + p.url());

/* ---------- 7) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/agenda-producao', { waitUntil: 'load' });
    await p.locator('.lista').waitFor({ timeout: 30000 });
    const lista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Novo agendamento' }).click();
    await p.getByLabel('Repetir').selectOption('personalizada');
    const form = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(lista <= 0 && form <= 0, `Sem rolagem lateral: agenda-producao ${largura}px ${tema} (lista ${lista}, formulário ${form})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Agenda de Produção passaram.`);
