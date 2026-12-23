// MER - Contagem de Estoque e MER - Grupo Mercadorias (telas novas em React, migração entrega 13, 21/12/2026) no navegador, com a API de
// verdade (Playwright + Chromium + Postgres limpo, dados fictícios): os cartões abrem as telas novas; agendar, gerar a contagem, contar às
// cegas (o servidor não manda o saldo), guardar e continuar, recontar o que não bateu (motivo obrigatório), outra pessoa aprova e o estoque
// é ajustado (movimento no extrato); recusar não mexe no estoque; o estoque por produto e o extrato; o site antigo vê o saldo novo e o
// caminho antigo saiu; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/contagem-estoque-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const AMANHA = new Date(Date.parse(HOJE + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');
const curta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4);
const COCA = 'REFRIGERANTE COLA TESTE 2 LT';
const AGUA = 'AGUA MINERAL TESTE 500 ML';
const GRUPOS = {
  mercadorias: [
    { id: 'g3', name: 'BEBIDAS', active: true, icon: 0, children: [{ id: 'g3s0', name: 'REFRIGERANTES', active: true, children: [] }] },
    { id: 'g1', name: 'PADARIA', active: true, icon: 0, children: [] },
  ],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [],
};
const LISTAS = ['agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'conferenciaAgendas', 'conferencias', 'catalogo', 'precosBase', 'historico'];
const COMPRAS = {
  versao: 1,
  ...Object.fromEntries(LISTAS.map((c) => [c, []])),
  empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }],
  unidades: [{ id: 'un-un', sigla: 'UN', nome: 'Unidade', ativa: true }],
  fornecedores: [],
  // Os ids não são os dos produtos de exemplo do site antigo (p-agua, p-coca2l…), que não vão para o servidor.
  produtos: [
    // 49,20 a embalagem com 6: cada unidade custa 8,20. No mínimo (16 ≤ 20) depois do ajuste.
    { id: 'p-coca', descricao: COCA, status: 'ativo', unidade: 'UN', grupoId: 'g3', subgrupoId: 'g3s0', setorEstoque: 'BEBIDAS', localVenda1: 'Geladeira', custo: 49.2, qtdEmbalagem: 6, estoqueMin: 20, estoqueMax: 40, saldo: 18 },
    { id: 'p-agua-teste', descricao: AGUA, status: 'ativo', unidade: 'UN', grupoId: 'g3', subgrupoId: 'g3s0', setorEstoque: 'BEBIDAS', localVenda1: 'Geladeira', custo: 12, qtdEmbalagem: 12, saldo: 5 },
    { id: 'p-pao', descricao: 'PAO FRANCES TESTE', status: 'ativo', unidade: 'UN', grupoId: 'g1', localVenda1: 'Balcão', custo: 1, qtdEmbalagem: 1, estoqueMin: 5, estoqueMax: 50, saldo: 30 },
  ],
  pedidos: [{ id: 'ped-1', numero: 41, fornecedorId: 'f-x', status: 'recebido', criadoEm: '2026-12-01T10:00:00.000Z', itens: [] }],
  movimentos: [{ id: 'mov-1', em: '2026-12-02T10:00:00.000Z', produtoId: 'p-coca', tipo: 'recebimento_compra', pedidoId: 'ped-1', entrada: 12, saldoAnterior: 6, saldoPosterior: 18, conferente: 'Recebedor Teste' }],
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS, 'cicluz-financial-hierarchy-v1': GRUPOS });
// A segunda pessoa (fictícia): quem contou não aprova a própria conferência.
const segunda = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: 'Conferente Estoque Teste', email: 'conferente.' + Date.now() + '@exemplo.test', senha: 'T-' + randomBytes(12).toString('hex'), papel: 'usuario' }, headers: { origin: api.url } });
if (!segunda.ok()) throw new Error('Criar a segunda pessoa: ' + segunda.status() + ' ' + (await segunda.text()));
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
const pessoas = (await chamar('GET', '/agenda/pessoas')).pessoas;
const ADMIN = pessoas.find((x) => x.nome === 'Administrador de Teste').id;
const CONFERENTE = pessoas.find((x) => x.nome === 'Conferente Estoque Teste').id;
const docCompras = async () => JSON.parse((await chamar('GET', '/documentos?chaves=cicluz-compras-v1')).documentos[0].valor);
const saldo = async (id) => (await docCompras()).produtos.find((x) => x.id === id).saldo;
const mostrar = (nome) => p.getByRole('radio', { name: new RegExp('^' + nome) }).check();
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const mensagem = (t) => p.getByText(t, { exact: true }).waitFor({ timeout: 20000 });
const abrirConferencia = () => p.getByRole('list', { name: 'Conferências' }).getByRole('button', { name: `Abrir a conferência de ${curta(AMANHA)} (Geladeira)` }).first().click();

/* ---------- 1) O cartão abre a tela nova ---------- */
const GRUPO = '#/saidas-mercadorias/estoques';
await p.goto(api.url + '/index.html' + GRUPO + '/compras-conferencias', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/contagem-estoque\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão da Contagem de Estoque abre a tela nova e o Voltar aponta para os cartões de Estoques');
await p.getByText('Nenhuma conferência agendada.').waitFor({ timeout: 30000 });

/* ---------- 2) Agendar e gerar a contagem ---------- */
await botao('Agendar conferência').click();
await p.getByLabel('Local de venda').selectOption('Geladeira');
await botao('Salvar').click();
await mensagem('Escolha quem conta.');
await p.getByLabel('Quem conta *').selectOption(ADMIN);
ok(await p.getByLabel('Primeira conferência em *').inputValue() === AMANHA && await p.getByLabel('Hora *').inputValue() === '07:00', 'O agendamento começa amanhã às 07:00, como antes');
await botao('Salvar').click();
await mensagem('Conferência agendada.');
const agendas = p.getByRole('list', { name: 'Agendamentos de conferência' });
ok((await texto(agendas)).includes('Geladeira') && (await texto(agendas)).includes(curta(AMANHA) + ' 07:00') && (await texto(agendas)).includes('Quem conta: Administrador de Teste'), 'O agendamento mostra o recorte, a próxima data DD/MM/AA e quem conta');
await p.getByRole('button', { name: `Gerar agora a contagem de ${curta(AMANHA)} (Geladeira)` }).click();
await botao('Gerar a contagem agora').click();
await mensagem('Contagem gerada.');
const lista = p.getByRole('list', { name: 'Conferências' });
await lista.waitFor({ timeout: 15000 });
ok((await texto(lista)).includes('0/2 contados'), 'A contagem nasce com os 2 produtos do recorte (o pão do balcão fica fora): ' + (await texto(lista)));
let doc = await docCompras();
ok(doc.conferencias.length === 1 && doc.conferencias[0].itens.map((i) => i.produtoId + ':' + i.saldoSistema).join('|') === 'p-coca:18|p-agua-teste:5', 'O servidor congelou o saldo do sistema no documento do Compras, no formato de sempre');

/* ---------- 3) Contagem cega, guardar e continuar, recontagem com motivo ---------- */
const conferencias = await chamar('GET', '/compras/conferencias');
ok(!JSON.stringify(conferencias.conferencias).includes('saldoSistema'), 'Contagem cega: enquanto se conta, o servidor não manda o saldo do sistema');
await abrirConferencia();
await p.getByRole('table', { name: 'Produtos a contar' }).waitFor({ timeout: 15000 });
ok((await p.getByRole('table', { name: 'Produtos a contar' }).locator('th').allTextContents()).join('|') === 'Produto|Contado', 'A tela de contar só tem o produto e o contado (sem o saldo do sistema)');
await p.getByLabel(`Contado de ${COCA}`).fill('-1');
await botao('Guardar e continuar depois').click();
await mensagem(`Quantidade inválida em ${COCA}.`);
await p.getByLabel(`Contado de ${COCA}`).fill('15');
await botao('Guardar e continuar depois').click();
await mensagem('Contagem guardada.');
await abrirConferencia();
ok(await p.getByLabel(`Contado de ${COCA}`).inputValue() === '15', 'Guardar e continuar depois: o número guardado volta');
await botao('Concluir contagem').click();
await mensagem('Conte todos os produtos para concluir (faltam 1).');
await p.getByLabel(`Contado de ${COCA}`).fill('16');
await p.getByLabel(`Contado de ${AGUA}`).fill('5');
await botao('Concluir contagem').click();
await mensagem('1 produto(s) não bateram: faça a recontagem.');
const recontar = p.getByRole('table', { name: 'Produtos a recontar' });
ok((await texto(recontar)).includes(COCA) && !(await texto(recontar)).includes(AGUA) && await p.getByLabel(`Recontagem de ${COCA}`).inputValue() === '', 'Só o que não bateu volta para a recontagem, sem a 1ª contagem');
await p.getByLabel(`Recontagem de ${COCA}`).fill('16');
await botao('Concluir recontagem').click();
await mensagem(`A recontagem continua diferente do sistema. Explique o motivo de: ${COCA}.`);
await p.getByLabel(`Motivo da diferença de ${COCA}`).fill('Duas garrafas quebradas');
await botao('Concluir recontagem').click();
await mensagem('Conferência concluída. Falta a aprovação de outra pessoa.');
ok(await saldo('p-coca') === 18, 'Concluída, o estoque ainda não muda');

/* ---------- 4) Outra pessoa aprova e o estoque é ajustado ---------- */
await abrirConferencia();
const resumo = p.getByRole('list', { name: 'Resumo da conferência' });
ok((await texto(resumo)).includes('1 de 2 com diferença') && (await texto(resumo)).includes('16,40'), 'O resumo mostra a diferença e a falta de R$ 16,40 (2 × 49,20 ÷ 6)');
const sistema = await texto(p.getByRole('table', { name: 'Sistema x contado' }));
ok(sistema.includes('18 UN') && sistema.includes('-2') && sistema.includes('Duas garrafas quebradas') && sistema.includes('1ª contagem: 16'), 'Sistema x contado: o saldo, a diferença, o motivo e a 1ª contagem');
const aprovadores = await p.getByLabel('Quem aprova *').locator('option').allTextContents();
ok(aprovadores.join('|') === 'Selecione|Conferente Estoque Teste', 'Quem contou não aparece entre quem aprova');
await botao('Aprovar e ajustar o estoque').click();
await mensagem('Escolha quem aprova.');
await p.getByLabel('Quem aprova *').selectOption(CONFERENTE);
await botao('Aprovar e ajustar o estoque').click();
await mensagem('Conferência aprovada: 1 produto(s) ajustado(s) no estoque.');
doc = await docCompras();
const ajuste = doc.movimentos.find((m) => m.tipo === 'ajuste_conferencia');
ok(doc.produtos.find((x) => x.id === 'p-coca').saldo === 16 && ajuste.entrada === -2 && ajuste.saldoAnterior === 18 && ajuste.saldoPosterior === 16 && ajuste.aprovadorId === CONFERENTE && ajuste.motivo === 'Duas garrafas quebradas', 'Aprovada: o saldo vai a 16 e o ajuste entra nos movimentos do Compras');
ok(doc.conferencias[0].status === 'aprovada' && doc.conferencias[0].resultado.faltas === -16.4, 'A conferência fica aprovada com o resultado em reais, como antes');
ok((await texto(lista)).includes('Aprovada'), 'A aprovada vai para "Feitas"');

/* ---------- 5) Agendar pelo grupo da árvore; recusar: o estoque não muda ---------- */
await botao('Agendar conferência').click();
ok((await p.getByRole('button', { name: 'Grupo', exact: true }).textContent()).includes('Todos os grupos'), 'Sem escolha, o grupo diz "Todos os grupos"');
await p.getByRole('button', { name: 'Grupo', exact: true }).click();
const janela = p.locator('dialog.janela[open]');
await janela.getByRole('searchbox', { name: 'Buscar' }).fill('REFRIGERANTES');
await janela.locator('label.arvore-item', { hasText: 'BEBIDAS › REFRIGERANTES' }).first().click();
await p.getByLabel('Quem conta *').selectOption(CONFERENTE);
await p.getByLabel('Hora *').fill('08:00');
await botao('Salvar').click();
await mensagem('Conferência agendada.');
const agenda2 = (await docCompras()).conferenciaAgendas.at(-1);
ok(agenda2.filtro.grupoId === 'g3' && agenda2.filtro.subgrupoId === 'g3s0' && agenda2.responsavelId === CONFERENTE && agenda2.hora === '08:00', 'O agendamento grava o grupo e o subgrupo escolhidos na árvore (pelo id), como antes');
const previsto = (await chamar('GET', '/compras/conferencias')).agendas.find((a) => a.id === agenda2.id).proximas[0].previsto;
await chamar('POST', `/compras/conferencias/agendas/${agenda2.id}/gerar`, { previsto });
const c2 = (await chamar('GET', '/compras/conferencias')).conferencias.find((c) => c.agendaId === agenda2.id);
await chamar('PUT', `/compras/conferencias/${c2.id}/contagem`, { valores: { 'p-coca': 16, 'p-agua-teste': 5 }, motivos: {}, concluir: true });
await p.reload({ waitUntil: 'load' });
await mostrar('Para aprovar');
await p.getByRole('list', { name: 'Conferências' }).getByRole('button', { name: `Abrir a conferência de ${curta(AMANHA)} (BEBIDAS › REFRIGERANTES)` }).click();
await p.getByText('Todos os produtos bateram com o sistema.').waitFor({ timeout: 15000 });
await p.getByLabel('Quem aprova *').selectOption(ADMIN);
await botao('Recusar').click();
await botao('Recusar conferência').click();
await mensagem('Explique por que a conferência foi recusada.');
await p.getByLabel('Motivo da recusa *').fill('Contagem feita fora do horário');
await botao('Recusar conferência').click();
await mensagem('Conferência recusada. O estoque não mudou.');
doc = await docCompras();
ok(doc.conferencias.find((c) => c.id === c2.id).status === 'recusada' && doc.produtos.find((x) => x.id === 'p-coca').saldo === 16 && doc.movimentos.length === 2, 'Recusada: o estoque e os movimentos não mudam');

/* ---------- 6) O estoque por produto e o extrato ---------- */
await p.goto(api.url + '/index.html' + GRUPO + '/compras-estoque', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/estoque-mercadorias\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão do estoque (MER - Grupo Mercadorias) abre a tela nova');
const saldos = p.getByRole('table', { name: 'Saldo por produto' });
await saldos.waitFor({ timeout: 30000 });
const linhaCoca = await texto(saldos.locator('tr', { hasText: COCA }));
ok(linhaCoca.includes('16 UN') && linhaCoca.includes('No mínimo') && linhaCoca.includes('BEBIDAS › REFRIGERANTES'), 'O saldo novo, a situação e o grupo aparecem na lista');
await p.getByRole('button', { name: /No mínimo$/ }).click();
ok((await saldos.locator('tbody tr').count()) === 1, 'O indicador "No mínimo" filtra a lista');
await botao('Limpar filtros').click();
await p.getByRole('button', { name: `Extrato de ${COCA}` }).click();
const extrato = p.getByRole('table', { name: 'Extrato do estoque' });
await extrato.waitFor({ timeout: 15000 });
const linhas = await extrato.locator('tbody tr').allTextContents();
ok(linhas.length === 2 && linhas[0].includes(`ajuste da conferência de ${curta(AMANHA)} (Duas garrafas quebradas)`) && linhas[0].includes('aprovou Conferente Estoque Teste') && linhas[0].includes('-2') && linhas[1].includes('pedido nº 41'), 'O extrato do produto: o ajuste (mais novo) e o recebimento, com a origem e quem aprovou');
await p.getByLabel('Até').fill('2026-12-02');
await botao('Filtrar').click();
await p.waitForFunction(() => document.querySelectorAll('table[aria-label="Extrato do estoque"] tbody tr').length === 1, null, { timeout: 15000 });
ok(true, 'O filtro de data do extrato funciona');

/* ---------- 7) O site antigo vê o saldo novo; o caminho antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.produtos, null, { timeout: 60000 });
const saldoAntigo = () => p.evaluate(() => CicluzComprasDados.dados.produtos.find((x) => x.id === 'p-coca').saldo);
if (await saldoAntigo() !== 16) {
  // Este aparelho tinha o documento de antes. O site confere as versões a cada minuto e quando a aba volta a ficar visível: simula a volta.
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.getByRole('button', { name: 'Atualizar', exact: true }).click({ timeout: 30000 });
  await p.waitForURL(/\/index\.html/, { timeout: 60000 });
  await p.waitForFunction(() => window.CicluzComprasDados && CicluzComprasDados.dados.produtos, null, { timeout: 60000 });
}
ok(await saldoAntigo() === 16, 'O site antigo (recebimento, Produção) lê o saldo que o servidor ajustou');
ok(await p.evaluate(() => {
  const S = window.CicluzComprasServico || {};
  return !S.salvarContagem && !S.aprovarConferencia && !S.recusarConferencia && !S.salvarAgendaConferencia && !S.processarConferencias && !document.getElementById('compras-conferencias') && !document.getElementById('compras-estoque');
}), 'As telas antigas e o caminho antigo de gravar saíram (um caminho só)');

/* ---------- 8) Larguras e temas: sem rolagem para o lado ---------- */
const medir = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
// Campos de digitar e escolher (16 px evita o zoom do iPhone); caixinhas de marcar e opções não entram.
const fonte = () => p.evaluate(() => Math.min(...[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), select, textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/contagem-estoque', { waitUntil: 'load' });
    await p.getByRole('list', { name: 'Agendamentos de conferência' }).waitFor({ timeout: 30000 });
    const naLista = await medir();
    await mostrar('Feitas');
    await abrirConferencia();
    await p.getByRole('table', { name: 'Sistema x contado' }).waitFor({ timeout: 15000 });
    const naRevisao = await medir();
    await botao('Fechar').click();
    await botao('Agendar conferência').click();
    await p.getByLabel('Quem conta *').waitFor();
    const noForm = await medir();
    const fonteForm = await fonte();
    await p.goto(api.url + '/novo/estoque-mercadorias', { waitUntil: 'load' });
    await p.getByRole('table', { name: 'Saldo por produto' }).waitFor({ timeout: 30000 });
    const noEstoque = await medir();
    const fonteEstoque = await fonte();
    await botao('Extrato completo').click();
    await p.getByRole('table', { name: 'Extrato do estoque' }).waitFor({ timeout: 15000 });
    const noExtrato = await medir();
    const f = Math.min(fonteForm, fonteEstoque);
    ok([naLista, naRevisao, noForm, noEstoque, noExtrato].every((x) => x <= 0) && f >= 16, `Sem rolagem lateral e campos com 16 px: contagem e estoque ${largura}px ${tema} (${naLista}/${naRevisao}/${noForm}/${noEstoque}/${noExtrato}, fonte ${f})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Contagem de Estoque e do estoque passaram.`);
