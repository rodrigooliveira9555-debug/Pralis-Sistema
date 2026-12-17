// MER - Produção, os relatórios (tela nova em React, P-97 entrega 7) no navegador, com a API de verdade (Playwright + Chromium + Postgres
// limpo, dados fictícios): o Mapa de Produção grava quem fez cada etapa (a conta logada; P-97, pergunta 9), e o relatório mostra por
// produto, por dia, por profissional e as estimativas, com o custo pela ficha. Também o cartão do site e as larguras 320/390/1024 nos dois
// temas. Rodar: node tests/relatorio-producao-navegador.mjs (precisa do Docker).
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
const COMPRAS = { empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }], produtos: [], movimentos: [] };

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
  if (!r.ok) throw new Error(m + ' ' + c + ': ' + j.title + ' ' + JSON.stringify(j.details || ''));
  return j.data;
}, [metodo, caminho, corpo]);

// A cozinha: o forno assa 2 a 8 assadeiras por ciclo; o pão vai de 30 em 30, com a ficha técnica (50 g por pão, 1,5 kg de farinha para 30).
const bem = (id, extra) => chamar('POST', '/patrimonio/bens', { id, numero: null, nome: id, categoria: 'MAC', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
await bem('bem-6060', { categoria: 'UTS', nome: 'ASSADEIRA 70X60' });
await bem('bem-forno', { nome: 'FORNO TURBO', processoIds: ['proc-assar'], utensilioIds: ['bem-6060'], dados: { energia: 'gas', consumoGas: { valor: 1, unidade: 'kg/h' }, ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-6060', minimo: 2, maximo: 8, tempoMin: 25, tempoPor: 'ciclo' }] } });
const farinha = await chamar('POST', '/produtos', { nome: 'Farinha teste', descricao: 'FARINHA TESTE', tipo: 'revenda', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, custo: 5, dados: { unidade: 'KG' } });
const pao = await chamar('POST', '/produtos', {
  nome: 'PÃO DE SAL TESTE', descricao: 'PÃO DE SAL TESTE', tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN' },
  comoSePede: { papel: 'final', processoId: 'proc-assar', equipamentoId: 'bem-forno', utensilios: [{ utensilioId: 'bem-6060', quantidade: 30 }], minimo: 30, utensilioPadraoId: 'bem-6060', multiplo: true, maximo: 600, modelo: 'direto', modoEstoque: null },
});
await chamar('POST', '/producao/fichas-tecnicas', {
  produtoId: pao.id, nome: 'Do zero', padrao: true, ativa: true, rende: 30, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: 50, porcaoG: null,
  estrutura: [{ id: 'x1', componenteId: 'comp-ingrediente', produtoId: farinha.id, quantidade: 1.5, unidade: 'KG' }],
  etapas: [{ id: 'e1', automatica: null, processoId: 'proc-assar', processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: 'Assar', faixaDe: null, faixaAte: null,
    gargalo: true, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 0, acompanhamento: 'com', minutosPresos: null, nivelMinimo: 'intermediario',
    cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: ['x1'], apoio: [],
    bens: [{ bemId: 'bem-forno', papel: 'equipamento', principal: true, tempoMin: 25, tempoModo: 'por_ciclo', acompanhamento: 'parcial', minutosPresos: 5 }] }],
});
const eu = (await chamar('GET', '/sessao')).perfil;
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const extra = (quantidade, janelaDe) => chamar('POST', '/producao/pedidos/extra', { dataEntrega: hoje, janelaDe, janelaAte: '23:00', itens: [{ produtoId: pao.id, quantidade }], responsavelId: eu.usuarioId, observacao: '', unidadeId: 'emp-m' });
await extra(60, '06:00');
await extra(30, '07:00');

/* ---------- 1) O Mapa grava quem fez cada etapa (a conta logada) ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducao && window.CicluzPedidosProducaoApi && window.CicluzProducaoDados.producao.dados.ordens.length === 2, null, { timeout: 60000 });
await p.evaluate(() => CicluzProducao.abrir('mapa'));
const mapa = p.locator('#producao-mapa');
ok((await mapa.getByLabel('Quem está fazendo', { exact: true }).inputValue()) === eu.usuarioId, 'O Mapa já vem com a pessoa da conta logada em "Quem está fazendo"');
// Faz as etapas da ordem de 60 (a primeira da janela 06:00), uma por vez: Iniciar e Concluir (o clique vai direto ao botão: o aviso da
// ação anterior fica por cima dos cartões por uns segundos).
for (let i = 0; i < 10; i++) {
  const cartao = mapa.locator('.producao-tarefa', { hasText: '60 un' }).filter({ hasText: 'Concluir' }).first();
  if (!(await cartao.count())) break;
  if (await cartao.locator('button', { hasText: 'Iniciar' }).count()) await cartao.locator('button', { hasText: 'Iniciar' }).dispatchEvent('click');
  await p.waitForTimeout(300);
    await mapa.locator('.producao-tarefa', { hasText: '60 un' }).filter({ hasText: 'Concluir' }).first().locator('button', { hasText: 'Concluir' }).dispatchEvent('click');
  await p.waitForTimeout(300);
}
await p.waitForFunction(() => { const o = CicluzProducaoDados.producao.dados.ordens.find((x) => x.quantidade === 60); return o && o.etapas.every((e) => e.fim); }, null, { timeout: 30000 });
await p.waitForTimeout(1500); // o lote vai ao servidor
const gravada = (await chamar('GET', '/producao/pedidos')).ordens.find((o) => o.quantidade === 60);
ok(gravada.etapas.every((e) => e.fim && e.responsavelId === eu.usuarioId), 'No servidor: cada etapa da ordem com o fim e quem fez (a conta logada)');

/* ---------- 2) O relatório ---------- */
const abrir = async () => { await p.goto(api.url + '/novo/relatorio-producao?volta=' + encodeURIComponent('/index.html'), { waitUntil: 'load' }); await p.getByRole('radio', { name: /Por produto/ }).waitFor({ timeout: 30000 }); await p.getByRole('table', { name: 'Relatório por produto' }).waitFor({ timeout: 30000 }); };
await abrir();
{ const t = (await p.getByRole('table', { name: 'Relatório por produto' }).textContent()).replace(/\s+/g, ' '); ok(t.includes('PÃO DE SAL TESTE') && t.includes('90') && t.includes('60'), 'Por produto: pedido 90 (os dois pedidos) e produzido 60: ' + t.slice(0, 200)); }
await p.getByRole('radio', { name: /Por dia/ }).check();
{
  const dia = p.getByRole('region', { name: hoje.slice(8, 10) + '/' + hoje.slice(5, 7) + '/' + hoje.slice(2, 4), exact: true });
  ok((await dia.getByRole('list').textContent()).includes('PÃO DE SAL TESTE — 60'), 'Por dia: hoje ficaram prontos 60 pães');
  const custo = (await dia.getByRole('table').textContent()).replace(/\s+/g, ' ');
  ok(custo.includes('R$ 15,00'), 'Por dia: o custo dos ingredientes pela ficha (3 kg × R$ 5 = R$ 15,00): ' + custo);
}
await p.getByRole('radio', { name: /Por profissional/ }).check();
{
  const pessoa = p.getByRole('region', { name: eu.nome, exact: true });
  ok((await pessoa.count()) === 1 && (await pessoa.getByRole('table', { name: 'Etapas de ' + eu.nome, exact: true }).locator('tbody tr').count()) === gravada.etapas.length, 'Por profissional: as etapas que a conta logada fez no Mapa');
}
await p.getByRole('radio', { name: /Estimativas/ }).check();
{
  const t = (await p.locator('main').textContent()).replace(/\s+/g, ' ');
  ok(t.includes('(hoje)') && t.includes('1 ordem(ns) aberta(s)') && t.includes('FARINHA TESTE') && t.includes('1,5 kg') && t.includes('Profissional intermediário'), 'Estimativas: a ordem de 30 ainda aberta pede 1,5 kg de farinha e o tempo do profissional intermediário: ' + t.slice(0, 260));
}

/* ---------- 3) O cartão do site abre a tela nova; o relatório antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducao && window.CicluzPedidosProducaoApi);
ok(await p.evaluate(() => !document.getElementById('producao-relatorios')), 'O relatório antigo saiu do site (um caminho só)');
await Promise.all([p.waitForURL('**/novo/relatorio-producao**', { timeout: 30000 }), p.evaluate(() => CicluzProducao.abrir('relatorios'))]);
ok(p.url().includes('/novo/relatorio-producao'), 'O cartão MER - Produção do site abre a tela nova: ' + p.url());

/* ---------- 4) Larguras e temas: as quatro vistas sem rolagem para o lado ---------- */
let combinacoes = 0;
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await abrir();
    const medidas = [];
    for (const v of [/Por produto/, /Por dia/, /Por profissional/, /Estimativas/]) {
      await p.getByRole('radio', { name: v }).check();
      await p.waitForTimeout(60);
      medidas.push(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth));
    }
    ok(medidas.every((m) => m <= 0), `Sem rolagem para o lado nas quatro vistas: ${largura}px ${tema} (${medidas.join(', ')})`);
    combinacoes++;
  }
}

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações dos relatórios da produção (tela nova + servidor + Mapa) passaram (' + combinacoes + ' combinações de largura × tema)');
