// MER - Pedidos de Produção (tela nova em React, P-97 entrega 6 parte 4) no navegador, com a API de verdade (Playwright + Chromium +
// Postgres limpo, dados fictícios): fazer o pedido agendado (regra da Ficha conferida na hora e o motor de ciclo calculado no servidor),
// ver e cancelar, o pedido extra, a reposição com o aval, o cartão do site abrindo a tela nova e as larguras 320/390/1024 nos dois temas.
// Rodar: node tests/pedidos-producao-navegador.mjs (precisa do Docker).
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
  if (!r.ok) throw new Error(m + ' ' + c + ': ' + j.title + ' ' + JSON.stringify(j.errors || j.detail || j.campos || j));
  return j.data;
}, [metodo, caminho, corpo]);

// A cozinha: o forno turbo assa 2 a 8 assadeiras 70x60 por ciclo; o pão vai de 30 em 30 (30 por assadeira) e tem a ficha técnica padrão
// (50 g por pão, 1,5 kg de farinha para 30). A broa pede ao estoque, semiautomático (a reposição espera o aval), com mínimo 60 e máximo 120.
const bem = (id, extra) => chamar('POST', '/patrimonio/bens', { id, numero: null, nome: id, categoria: 'MAC', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
await bem('bem-6060', { categoria: 'UTS', nome: 'ASSADEIRA 70X60' });
await bem('bem-forno', { nome: 'FORNO TURBO', processoIds: ['proc-assar'], utensilioIds: ['bem-6060'], dados: { energia: 'gas', consumoGas: { valor: 1, unidade: 'kg/h' }, ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-6060', minimo: 2, maximo: 8, tempoMin: 25, tempoPor: 'ciclo' }] } });
const farinha = await chamar('POST', '/produtos', { nome: 'Farinha teste', descricao: 'FARINHA TESTE', tipo: 'revenda', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, dados: { unidade: 'KG' } });
const fabricado = (nome, comoSePede, dados = {}) => chamar('POST', '/produtos', {
  nome, descricao: nome, tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN', ...dados },
  comoSePede: { papel: 'final', processoId: 'proc-assar', equipamentoId: 'bem-forno', utensilios: [{ utensilioId: 'bem-6060', quantidade: 30 }], minimo: 30, utensilioPadraoId: 'bem-6060', multiplo: true, maximo: 600, modelo: 'direto', modoEstoque: null, ...comoSePede },
});
const fichaTecnica = (produtoId) => chamar('POST', '/producao/fichas-tecnicas', {
  produtoId, nome: 'Do zero', padrao: true, ativa: true, rende: 30, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: 50, porcaoG: null,
  estrutura: [{ id: 'x1', componenteId: 'comp-ingrediente', produtoId: farinha.id, quantidade: 1.5, unidade: 'KG' }],
  etapas: [{ id: 'e1', automatica: null, processoId: 'proc-assar', processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: 'Assar', faixaDe: null, faixaAte: null,
    gargalo: true, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, cargoKey: null, cargoNome: null, cargosAlternativos: [],
    // Demanda de 21/12, entrega 4: o forno (25 min por ciclo, parcial com 5 presos) e os ingredientes são sub-etapas.
    subetapas: [
      { id: 'sub-forno', tipo: 'patrimonio', nivel: null, tarefas: [], tempoMin: 25, tempoModo: 'por_ciclo', acompanhamento: 'parcial', minutosPresos: 5, juntoAnterior: false, observacao: null, itens: [{ bemId: 'bem-forno', produtoId: null, estruturaId: null, quantidade: null, unidade: null, principal: true }] },
      { id: 'sub-ing', tipo: 'ingredientes', nivel: null, tarefas: [], tempoMin: 0, tempoModo: 'fixo', acompanhamento: 'com', minutosPresos: null, juntoAnterior: false, observacao: null, itens: [{ bemId: null, produtoId: null, estruturaId: 'x1', quantidade: null, unidade: null, principal: false }] }
    ] }],
});
const pao = await fabricado('PÃO DE SAL TESTE', {});
await fichaTecnica(pao.id);
const broa = await fabricado('BROA TESTE', { modelo: 'estoque', modoEstoque: 'semiautomatico' }, { estoqueMin: 60, estoqueMax: 120 });
await fichaTecnica(broa.id);
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const quem = (await chamar('GET', '/agenda/pessoas')).pessoas[0];
// O pedido agendado (a Agenda de Produção gera; tests/agenda-producao-navegador.mjs) chega "para fazer".
const agenda = await chamar('POST', '/producao/agendas', { produtoIds: [pao.id], quantidades: { [pao.id]: 90 }, inicio: dia(1), hora: '18:00', regra: { tipo: 'diaria' }, termino: { tipo: 'nunca' }, janelaDe: '06:00', janelaAte: '08:00', entrega: 'seguinte', responsavelId: quem.id, unidadeId: 'emp-f' });
await chamar('POST', `/producao/agendas/${agenda.id}/gerar`, { previsto: dia(1) });

const aviso = () => p.locator('.aviso').first();
const avisoOk = (texto) => p.locator('.aviso-ok', { hasText: texto }).waitFor({ timeout: 30000 });
const secao = (titulo) => p.getByRole('list', { name: titulo });
const abrir = async () => { await p.goto(api.url + '/novo/pedidos-producao?volta=' + encodeURIComponent('/index.html'), { waitUntil: 'load' }); await p.getByText('Para fazer (', { exact: false }).waitFor({ timeout: 30000 }); };

/* ---------- 1) A lista: a reposição e o pedido agendado ---------- */
await abrir();
ok((await p.getByText('Para fazer (1)').count()) === 1 && (await secao('Para fazer').textContent()).includes('Agendado'), 'O pedido agendado aparece em "Para fazer"');
{ const t = (await secao('Repor estoque').textContent()).replace(/\s+/g, ' '); ok(t.includes('BROA TESTE') && t.includes('mínimo 60') && t.includes('sugerido produzir 120') && t.includes('aguarda o aval'), 'A broa abaixo do mínimo aparece em "Repor estoque", até o máximo, esperando o aval: ' + t.slice(0, 200)); }

/* ---------- 2) Fazer o pedido: a regra da Ficha confere na hora; o motor vem do servidor ---------- */
await p.getByRole('button', { name: 'Fazer o pedido nº 1' }).click();
const qtdPao = p.getByLabel('Quantidade de PÃO DE SAL TESTE');
ok((await qtdPao.inputValue()) === '90' && (await p.getByLabel('Unidade que pede').inputValue()) === 'emp-f', 'O pedido abre com a quantidade e a unidade do agendamento');
ok((await p.getByRole('table', { name: 'Quantidades do pedido' }).textContent()).includes('De 30 em 30 un · máximo 600 · ASSADEIRA 70X60'), 'Cada produto mostra como se pede, pela Ficha');
await qtdPao.fill('45');
ok((await p.locator('.texto-erro').first().textContent()).includes('múltiplos de 30'), 'Fora dos múltiplos da Ficha avisa na hora');
await qtdPao.fill('20');
ok((await p.locator('.texto-erro').first().textContent()).includes('menor que o mínimo (30)'), 'Abaixo do mínimo da Ficha avisa na hora');
await qtdPao.fill('60');
const motor = p.getByRole('group', { name: 'Motor de ciclo' });
await motor.getByText('3 kg', { exact: false }).waitFor({ timeout: 15000 });
ok((await motor.textContent()).includes('FORNO TURBO'), 'O motor de ciclo (servidor) mostra a massa (60 × 50 g = 3 kg) e o ciclo do forno: ' + (await motor.textContent()));
await p.getByRole('button', { name: 'Enviar à produção' }).click();
await avisoOk('Pedido nº 1 enviado à produção');
ok((await p.getByText('Na produção (1)').count()) === 1 && (await p.getByText('Para fazer (0)').count()) === 1, 'Enviado: o pedido passa para "Na produção"');
{ const d = await chamar('GET', '/producao/pedidos'); ok(d.pedidos[0].status === 'enviado' && d.pedidos[0].itens[0].quantidade === 60 && d.ordens.length === 1 && d.ordens[0].quantidade === 60, 'No servidor: o pedido enviado com 60 e a ordem de produção de 60'); }

/* ---------- 3) Ver e cancelar ---------- */
await p.getByRole('button', { name: 'Ver o pedido nº 1' }).click();
{ const t = (await p.getByRole('table', { name: 'Itens do pedido' }).textContent()).replace(/\s+/g, ' '); ok(t.includes('PÃO DE SAL TESTE') && t.includes('Nº 1 · Aguardando'), 'Ver: os itens com a ordem e a situação: ' + t.slice(0, 200)); }
ok((await p.getByRole('definition').allTextContents()).includes('Filial Teste'), 'Ver: a unidade que pediu');
await p.getByRole('button', { name: 'Cancelar pedido' }).click();
ok((await aviso().textContent()).includes('Toque de novo'), 'Cancelar pede confirmação');
await p.getByRole('button', { name: 'Cancelar pedido' }).click();
await avisoOk('Pedido cancelado');
ok((await secao('Recentes').textContent()).includes('Nº 1'), 'Cancelado: o pedido vai para "Recentes"');
{ const d = await chamar('GET', '/producao/pedidos'); ok(d.pedidos[0].status === 'cancelado' && d.ordens[0].status === 'cancelada', 'No servidor: o pedido e a ordem cancelados'); }

/* ---------- 4) Pedido extra ---------- */
await p.getByRole('button', { name: 'Pedido extra' }).click();
await p.getByLabel('Quem está pedindo').selectOption(quem.id);
await p.getByLabel('Quantidade de PÃO DE SAL TESTE').fill('30');
await p.getByRole('button', { name: 'Enviar à produção' }).click();
ok((await aviso().textContent()) === 'Escolha a unidade que pede.', 'Sem a unidade (duas cadastradas), a tela diz o que falta');
await p.getByLabel('Unidade que pede').selectOption('emp-m');
await p.getByRole('button', { name: 'Enviar à produção' }).click();
await avisoOk('Pedido extra enviado');
ok((await secao('Na produção').textContent()).includes('Pedido extra'), 'O pedido extra vai direto para "Na produção"');

/* ---------- 5) Reposição com o aval ---------- */
await p.getByRole('button', { name: 'Aprovar e produzir BROA TESTE' }).click();
ok((await p.getByLabel('Quantidade a produzir (un)').inputValue()) === '120', 'A reposição abre com o sugerido (até o máximo)');
await p.getByRole('button', { name: 'Aprovar e produzir' }).click();
ok((await aviso().textContent()) === 'Escolha quem aprovou.', 'Sem quem aprovou, não sai e a tela diz o que falta');
await p.getByLabel('Quem aprovou').selectOption(quem.id);
await p.getByRole('button', { name: 'Aprovar e produzir' }).click();
await avisoOk('Reposição de BROA TESTE aprovada');
ok((await p.getByRole('list', { name: 'Repor estoque' }).count()) === 0, 'Com a reposição em andamento, a sugestão some');
{ const o = (await chamar('GET', '/producao/pedidos')).ordens.find((x) => x.origem === 'reposicao'); ok(o && o.produtoId === broa.id && o.quantidade === 120 && o.aprovadoPor === quem.id, 'No servidor: a ordem de reposição de 120 com quem aprovou'); }

/* ---------- 6) O cartão do site abre a tela nova ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducao && window.CicluzPedidosProducaoApi);
ok(await p.evaluate(() => !document.getElementById('producao-pedidos') && !('enviarPedido' in CicluzProducaoServico) && !('reporAutomatico' in CicluzProducaoServico)), 'A tela antiga e o envio do site saíram (um caminho só)');
await Promise.all([p.waitForURL('**/novo/pedidos-producao**', { timeout: 30000 }), p.evaluate(() => CicluzProducao.abrir('pedidos'))]);
ok(p.url().includes('/novo/pedidos-producao'), 'O cartão MER - Pedidos de Produção do site abre a tela nova: ' + p.url());

/* ---------- 7) Larguras e temas: sem rolagem para o lado (a lista e o pedido extra com o motor) ---------- */
let combinacoes = 0;
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await abrir();
    const lista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Pedido extra' }).click();
    await p.getByLabel('Quantidade de PÃO DE SAL TESTE').fill('60');
    await motor.getByText('3 kg', { exact: false }).waitFor({ timeout: 15000 });
    const extra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(lista <= 0 && extra <= 0, `Sem rolagem para o lado: ${largura}px ${tema} (lista ${lista}, pedido extra ${extra})`);
    combinacoes++;
  }
}

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações dos Pedidos de Produção (tela nova + servidor) passaram (' + combinacoes + ' combinações de largura × tema)');
