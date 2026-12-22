// Caixa (VND - Grupos de Vendas › Abertura, Turno e Fechamento; VND - Fechamentos de Caixa; VND - Gerência de Caixas; CNT - Tesouraria), no
// navegador. Base da migração de dist/caixa/ (JavaScript puro) para React (22/12/2026): escrito contra as telas antigas, tem de passar igual
// nas novas. A API de vendas é FINGIDA aqui (/api/vendas-pdv/primeira e /api/vendas-pdv/totais-do-caixa) e tem o modo fora do ar (500), em
// que a demonstração simula a primeira venda.
// Confere: os cartões do menu, o grupo de vendas (o PDV, as 3 etapas, o grupo sem posto), a Abertura até abrir o caixa (pendências,
// maquininha, lacre errado, malote que não confere), o Turno (Ver como, sangria, recebimento sem lacre, despesa e mercadoria, PDV desligado,
// vendas, canceladas, comandas, encerrar), a Gerência (monitor, recebimento sem lacre, mensagem), o Fechamento nas 4 etapas (contagem, folha,
// duas maquininhas, comparativo, quebra aceita, lacre, revisão), os Fechamentos de Caixa (sem permissão, fila, dossiê, "Teve quebra",
// "Alterar status", histórico da Gerência), a Tesouraria (lista, conferir a sangria, contas e ajuste de saldo), a conta de posto, que nada é
// gravado no aparelho e 320/390/1024 no claro e no escuro sem rolagem lateral nem erro de JavaScript.
// Dados fictícios. Uso: node tests/caixa-telas.mjs   (PRINTS_CAIXA=<pasta> guarda prints e o HTML de cada estado, numerado, para comparar a
// tela antiga com a nova: o HTML tem de sair igual)
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

// "Agora" fixo (o relógio não anda: toda hora que o Caixa mostra sai igual): 22/12/2026 10:00:00 em São Paulo (terça-feira).
const AGORA = Date.parse('2026-12-22T13:00:00Z');

let modo = 'ok'; // 'ok' | 'fora'
const pedidos = [];
// A primeira venda do PDV 1 às 09:12:30 e os totais por forma do PDV (em reais, como a API entrega).
const PRIMEIRA = { dataVenda: '2026-12-22T09:12:30-03:00' };
const TOTAIS = { porFormaPagamento: [
  { formaPagamento: 'DINHEIRO', categoriaFechamentoCaixa: 'dinheiro', total: 118.6 },
  { formaPagamento: 'PIX', categoriaFechamentoCaixa: 'pix', total: 68.8 },
  { formaPagamento: 'CARTÃO DE DÉBITO', categoriaFechamentoCaixa: null, total: 37.5 },
  { formaPagamento: 'CARTÃO DE CRÉDITO', categoriaFechamentoCaixa: null, total: 89.3 },
  { formaPagamento: 'VOUCHER ALELO', categoriaFechamentoCaixa: null, total: 24.9 },
  { formaPagamento: 'FIADO', categoriaFechamentoCaixa: null, total: 5 },
] };
function atender(url) {
  if (modo === 'fora') return [500, { title: 'O servidor não respondeu.', status: 500, code: 'ERRO' }];
  if (url.pathname === '/api/vendas-pdv/primeira') return [200, { ok: true, data: PRIMEIRA }];
  if (url.pathname === '/api/vendas-pdv/totais-do-caixa') return [200, { ok: true, data: TOTAIS }];
  return [404, { title: 'Não encontrado.', status: 404, code: 'NAO_ENCONTRADO' }];
}

const limpo = (t) => String(t).replace(/\u00a0/g, ' ');
let falhas = 0;
let verificacoes = 0;
const ok = (cond, msg) => {
  verificacoes++;
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const erros = [];
const pasta = process.env.PRINTS_CAIXA;
if (pasta) fs.mkdirSync(pasta, { recursive: true });
let n = 0;
// O HTML de cada estado, para comparar a tela antiga com a nova. Os painéis prontos do site (calendário e roleta da hora) ficam de fora e os
// ids gerados são normalizados; o resto tem de sair igual.
const normalizar = (h) => h
  .replace(/vendas-pdv-popup-titulo-\d+/g, 'vendas-pdv-popup-titulo-N')
  .replace(/screen-dialog-\d+/g, 'screen-dialog-N')
  // A lupa do site anima o contorno (o deslocamento do traço muda a cada quadro): fica de fora.
  .replace(/ stroke-dashoffset="[^"]*"/g, '')
  .replace(/ (data-exemplo-visto|data-cicluz-[a-z-]+)="[^"]*"/g, '');
async function guardar(nome, local) {
  if (!pasta) return;
  n += 1;
  const html = await local.evaluate((x) => {
    const c = x.cloneNode(true);
    // O que está digitado e escolhido não é atributo: entra no retrato para a comparação também conferir os valores.
    const campos = [...x.querySelectorAll('input, select, textarea')];
    [...c.querySelectorAll('input, select, textarea')].forEach((k, i) => {
      const o = campos[i];
      if (!o) return;
      k.setAttribute('data-teste-valor', o.type === 'checkbox' || o.type === 'radio' ? String(o.checked) : o.value);
    });
    c.querySelectorAll('.compras-data-painel, .compras-hora-painel').forEach((p) => p.remove());
    return c.outerHTML;
  });
  fs.writeFileSync(`${pasta}/${String(n).padStart(2, '0')}-${nome}.html`, normalizar(html));
}

/** Os cadastros do teste (só na memória deste navegador): os computadores ligados aos subgrupos 1M…4T e duas maquininhas na Stone. */
const semear = (s) => s.evaluate(() => {
  const comp = financialGroups.computadores[0].children;
  financialGroups.vendas[0].children.forEach((c) => { c.computerId = comp[Number(c.name[0]) - 1].id; });
  financialGroups.operadoras[0].maquinas = [
    { id: 'mq-1', apelido: 'Stone PDV 1', modelo: 'S920', serie: 'SN-0001', ativa: true },
    { id: 'mq-2', apelido: 'Stone reserva', modelo: 'S920', serie: 'SN-0002', ativa: true },
    { id: 'mq-3', apelido: 'Stone desligada', modelo: 'S920', serie: 'SN-0003', ativa: false },
  ];
});
const lerArmazenamento = (s) => s.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));

async function prepararPagina(ctx, endereco = 'local.html') {
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/vendas-pdv/**', async (r) => {
    const u = new URL(r.request().url());
    pedidos.push({ caminho: u.pathname, busca: Object.fromEntries(u.searchParams) });
    const [status, resposta] = atender(u);
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  await s.goto(base + endereco);
  await s.waitForURL('**/index.html*');
  await s.waitForFunction(() => window.CicluzCaixa && window.CicluzComprasUI && window.financialGroups);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await semear(s);
  return s;
}

/** O texto à vista, sem o text-transform do CSS (os títulos das seções aparecem em maiúsculas na tela). */
const texto = async (loc) => limpo(await loc.evaluate((x) => {
  const st = document.createElement('style');
  st.textContent = '* { text-transform: none !important; }';
  document.head.append(st);
  const t = x.innerText;
  st.remove();
  return t;
})).replace(/[ \t]+\n/g, '\n');
const dlg = (s) => s.locator('dialog[open]').last();
async function salvarDialogo(s) {
  await dlg(s).locator('button[type=submit].standard-form-action').click();
}
const linhaDe = (loc, rotulo) => loc.locator('.transferencia-linha').filter({ hasText: rotulo }).first();
const esperar = (s, ms = 50) => s.waitForTimeout(ms);
/** Abre o bloco recolhível (o Turno nasce com os blocos recolhidos). */
async function expandir(loc, titulo) {
  const b = loc.locator('button.caixa-seta[aria-label^="Expandir ' + titulo + '"]');
  if (await b.count()) await b.click();
}

/** Abre o caixa 1M com o malote 001 conferido (o caminho curto, para as outras páginas do teste). */
async function abrirCaixa1M(pg) {
  await pg.evaluate(() => window.CicluzCaixa.abrir('vendas@g0'));
  const g = pg.locator('#caixa-grupo-g0');
  await g.locator('.compras-escolha-abre').click();
  await g.locator('.compras-escolha-itens button', { hasText: '1M' }).first().click();
  await g.getByRole('button', { name: /Abrir o caixa/ }).click();
  const a = pg.locator('#caixa-abertura');
  await a.getByText('Hora de abertura (primeira venda do PDV)').waitFor();
  await a.locator('select').first().selectOption('operator-0/mq-1');
  await a.locator('.caixa-malote-lacre input').fill('001');
  await a.getByText('Composição declarada do malote', { exact: true }).waitFor({ timeout: 5000 });
  await a.getByRole('button', { name: 'Sim, confere' }).click();
  await a.getByRole('button', { name: 'Conferir e abrir caixa' }).click();
  await pg.locator('#caixa-turno').getByText('Resumo da operação').waitFor();
}

try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.clock.setFixedTime(AGORA);
  const s = await prepararPagina(ctx);
  const guardado = await lerArmazenamento(s);

  /* ---------- 1. Os cartões do menu ---------- */
  const deVendas = await s.evaluate(() => window.CicluzCaixa.cardsDeVendas());
  ok(JSON.stringify(deVendas) === JSON.stringify([
    ['VND - CAIXA PDV', '1M, 1T, 2M, 2T, 3M, 3T, 4M, 4T', 'caixa:vendas@g0'],
    ['VND - NFE', 'EMPRESAS', 'caixa:vendas@g1'],
    ['VND - DELIVERY', 'IFOOD', 'caixa:vendas@g2'],
  ]), 'Criar / Lançar: um cartão por grupo ativo de VND - Grupos de Vendas, com os subgrupos: ' + JSON.stringify(deVendas));
  const relatorios = await s.evaluate(() => window.CicluzCaixa.cards('relatorios'));
  ok(JSON.stringify(relatorios) === JSON.stringify([['VND - Fechamentos de Caixa', 'Fila, histórico, dossiê e conferência', 'caixa:fechamentos']]), 'Relatórios: VND - Fechamentos de Caixa');
  ok(JSON.stringify(await s.evaluate(() => window.CicluzCaixa.cards())) === JSON.stringify([['VND - Gerência de Caixas', 'Monitor, recebimento e mensagens', 'caixa:gerencia']])
    && JSON.stringify(await s.evaluate(() => window.CicluzCaixa.cards('tesouraria'))) === JSON.stringify([['CNT - Tesouraria', 'Transferências, lacres, conferência e saldo das contas', 'caixa:tesouraria']]), 'cards() de Lançamentos e da Tesouraria continuam respondendo');
  ok(/<svg[^>]*>.*<path d="/.test(await s.evaluate(() => window.CicluzCaixa.icone())), 'icone() devolve o desenho do computador');
  ok(await s.evaluate(() => Object.keys(window).filter((k) => k.startsWith('CicluzCaixa')).join() === 'CicluzCaixa'), 'só window.CicluzCaixa é publicado (as telas em React importam as regras; não sobrou ponte do JavaScript antigo)');

  /* ---------- 2. Grupo de vendas ---------- */
  await s.evaluate(() => window.CicluzCaixa.abrir('vendas@g1'));
  const g1 = s.locator('#caixa-grupo-g1');
  await g1.waitFor();
  ok((await g1.locator('.head h2').innerText()) === 'VND - NFE' && /Criar \/ Lançar \/ VND - NFE$/.test(await g1.locator('.head p').innerText()), 'o grupo NFE: título e caminho');
  ok(/Subgrupo de vendas \*\s*Escolha o subgrupo/.test(await texto(g1)), 'grupo sem posto: o campo se chama Subgrupo de vendas');
  await g1.locator('.compras-escolha-abre').click();
  await g1.locator('.compras-escolha-itens button', { hasText: 'EMPRESAS' }).first().click();
  await g1.getByText('ainda está em construção').waitFor();
  ok(/O lançamento de VND - NFE › EMPRESAS ainda está em construção\./.test(await texto(g1)) && (await g1.locator('button', { hasText: 'Abrir o caixa' }).count()) === 0, 'grupo sem posto: em construção, sem as etapas do caixa');
  await guardar('grupo-sem-posto', g1);

  await s.evaluate(() => window.CicluzCaixa.abrir('vendas@g0'));
  const g0 = s.locator('#caixa-grupo-g0');
  await g0.waitFor();
  ok(/Demonstração: dados fictícios, nada é gravado\.\s*PDV\s*Abrir PDV \*\s*Escolha o PDV/.test(await texto(g0)), 'CAIXA PDV: o aviso de demonstração e o campo Abrir PDV');
  await guardar('grupo-sem-pdv', g0);
  await g0.locator('.compras-escolha-abre').click();
  const opcoesPdv = await g0.locator('.compras-escolha-itens button').evaluateAll((x) => x.map((b) => b.textContent.trim()));
  ok(JSON.stringify(opcoesPdv) === JSON.stringify(['VND1M', 'VND1T', 'VND2M', 'VND2T', 'VND3M', 'VND3T', 'VND4M', 'VND4T']), 'a lista dos PDVs: ' + JSON.stringify(opcoesPdv));
  await guardar('grupo-lista-pdv', g0);
  await g0.locator('.compras-escolha-itens button', { hasText: '1M' }).first().click();
  await g0.getByRole('button', { name: /Abrir o caixa/ }).waitFor();
  const etapas = await g0.locator('.transferencia-linha-acao').evaluateAll((x) => x.map((b) => [b.querySelector('.transferencia-linha-rotulo').textContent, b.querySelector('.compras-situacao').textContent, b.getAttribute('aria-current') || '']));
  ok(JSON.stringify(etapas) === JSON.stringify([['Abrir o caixa', 'Atual', 'step'], ['Ver o turno', 'A seguir', ''], ['Fechar o caixa', 'A seguir', '']]), 'as 3 etapas: Abertura atual, Turno e Fechamento a seguir: ' + JSON.stringify(etapas));
  ok(/1 · Abertura de caixa[\s\S]*Conferir o malote pelo lacre e abrir o turno\.[\s\S]*2 · Turno do caixa[\s\S]*Resumo, sangria, PDV e vendas do turno\.[\s\S]*3 · Fechamento de caixa[\s\S]*Contagem, folha, maquininha e lacre\./.test(await texto(g0)), 'os textos das etapas');
  await guardar('grupo-1m', g0);

  /* ---------- 3. Turno e Fechamento antes de abrir ---------- */
  await g0.getByRole('button', { name: /Ver o turno/ }).click();
  const turno = s.locator('#caixa-turno');
  await turno.getByText('Caixa ainda não aberto').waitFor();
  ok(/O turno só existe depois da abertura\./.test(await texto(turno)), 'Turno sem caixa: o aviso e o botão da Abertura');
  await guardar('turno-sem-caixa', turno);
  await s.evaluate(() => window.CicluzCaixa.abrir('fechamento'));
  const fech = s.locator('#caixa-fechamento');
  await fech.getByText('Fechamento ainda não iniciado').waitFor();
  ok((await fech.getByRole('button', { name: 'Ir para a Abertura' }).count()) === 1, 'Fechamento sem caixa: o botão da Abertura');
  await guardar('fechamento-sem-caixa', fech);

  /* ---------- 4. Abertura ---------- */
  await fech.getByRole('button', { name: 'Ir para a Abertura' }).click();
  const ab = s.locator('#caixa-abertura');
  await ab.getByText('Hora de abertura (primeira venda do PDV)').waitFor();
  ok((await ab.locator('.head h2').innerText()) === 'VND - Abertura de Caixa' && /VND - CAIXA PDV \/ Abertura de Caixa$/.test(await ab.locator('.head p').innerText()), 'Abertura: título e caminho');
  let t = await texto(ab);
  ok(/Grupo de vendas\s*CAIXA PDV\s*Subgrupo de vendas\s*1M\s*Usuário logado\s*Revisão local\s*Hardware\s*TNP-PC-CXPDV-1\s*Horário de funcionamento\s*Terça-feira: sem horário cadastrado\s*Data\s*22\/12\/2026\s*Hora de abertura \(primeira venda do PDV\)\s*09:12:30/.test(t), 'identificação: grupo, subgrupo, usuário, hardware, horário, data e a primeira venda lida da API');
  const pv = pedidos.filter((p) => p.caminho === '/api/vendas-pdv/primeira');
  ok(pv.length === 1 && pv[0].busca.pdvNome === 'TNP-PC-CXPDV-1' && pv[0].busca.data === '2026-12-22' && !pv[0].busca.apartirDe, 'a primeira venda é pedida pelo nome do PDV e pelo dia: ' + JSON.stringify(pv));
  const maqs = await ab.locator('select').first().evaluate((x) => [...x.options].map((o) => o.textContent));
  ok(JSON.stringify(maqs) === JSON.stringify(['Escolha…', 'Stone · Stone PDV 1 · S920 · série SN-0001', 'Stone · Stone reserva · S920 · série SN-0002']), 'maquininhas ativas das operadoras: ' + JSON.stringify(maqs));
  ok((await ab.locator('.caixa-malote-lacre').count()) === 0, 'sem maquininha, nada de lacre');
  await guardar('abertura', ab);
  await ab.getByRole('button', { name: 'Conferir e abrir caixa' }).click();
  await ab.locator('.caixa-pendencias li').first().waitFor();
  ok(JSON.stringify(await ab.locator('.caixa-pendencias li').allTextContents()) === JSON.stringify(['Escolha a maquininha de cartão.']), 'abrir sem maquininha: a pendência');
  await guardar('abertura-pendencias', ab);
  await ab.locator('select').first().selectOption('operator-0/mq-1');
  await ab.locator('.caixa-malote-lacre input').waitFor();
  ok(JSON.stringify(await ab.locator('.caixa-pendencias li').allTextContents()) === JSON.stringify(['Informe o lacre do malote de abertura.']), 'com a maquininha: pede o lacre');
  await ab.locator('.caixa-malote-lacre input').fill('999');
  await ab.getByText('Lacre inexistente. Confira o número no malote.').waitFor({ timeout: 5000 });
  ok(true, 'lacre que não existe: recusado');
  await guardar('abertura-lacre-errado', ab);
  await ab.locator('.caixa-malote-lacre input').fill('001');
  await ab.getByText('Composição declarada do malote', { exact: true }).waitFor({ timeout: 5000 });
  t = await texto(ab);
  ok(/Malote declarado\s*R\$ 350,00\s*Dinheiro\s*R\$ 300,00\s*Moedas\s*R\$ 50,00\s*Lacre para sangria 1\s*SNG-014\s*Lacre para sangria 2\s*SNG-015\s*Lacre para fechar o caixa\s*FCH-001/.test(t), 'o malote 001: valor, dinheiro, moedas e os lacres: ' + JSON.stringify(t.slice(0, 1500)));
  ok(await s.evaluate(() => document.activeElement && document.activeElement.closest('.caixa-malote-lacre') !== null), 'o foco continua no lacre depois de achar o malote');
  await guardar('abertura-malote', ab);
  await ab.getByRole('button', { name: 'Não confere' }).click();
  await linhaDe(ab, 'Dinheiro físico contado').locator('input').fill('30000');
  await linhaDe(ab, 'Moedas contadas').locator('input').fill('4000');
  await ab.locator('.caixa-diferenca').waitFor();
  ok(limpo(await ab.locator('.caixa-diferenca').innerText()) === '▼ Falta de R$ 10,00 em relação ao declarado.' && (await ab.locator('.caixa-diferenca').getAttribute('class')) === 'caixa-diferenca falta', 'não confere: falta com sinal e palavra');
  await ab.getByRole('button', { name: 'Conferir e abrir caixa' }).click();
  await esperar(s);
  ok(JSON.stringify(await ab.locator('.caixa-pendencias li').allTextContents()) === JSON.stringify(['Explique o motivo da divergência.']), 'falta sem motivo: a pendência');
  await guardar('abertura-nao-confere', ab);
  await ab.getByRole('button', { name: 'Sim, confere' }).click();
  await ab.getByRole('button', { name: 'Conferir e abrir caixa' }).click();
  await turno.getByText('Resumo da operação').waitFor();
  ok(await s.evaluate(() => window.CicluzCaixa.estado.status === 'aberto' && window.CicluzCaixa.estado.abertura.codigo === 'CX-20261222-1M-001' && window.CicluzCaixa.estado.abertura.abertoEm === '09:12:30'), 'caixa CX-20261222-1M-001 aberto às 09:12:30 (a primeira venda)');

  // Com o caixa aberto: o grupo prende o PDV e mostra as etapas; a Abertura mostra o resumo do caixa.
  await s.evaluate(() => window.CicluzCaixa.abrir('vendas'));
  await g0.getByText('Caixa aberto neste PDV: para trocar, feche o caixa antes.').waitFor();
  ok(JSON.stringify(await g0.locator('.transferencia-linha-acao .compras-situacao').allTextContents()) === JSON.stringify(['Feita', 'Atual', 'A seguir']) && (await g0.locator('.compras-escolha-abre').count()) === 0, 'caixa aberto: o PDV fica só para leitura; Abertura feita, Turno atual');
  await guardar('grupo-caixa-aberto', g0);
  await g0.getByRole('button', { name: /Abrir o caixa/ }).click();
  await ab.getByText('Caixa aberto · TNP-PC-CXPDV-1 · Manhã').waitFor();
  t = await texto(ab);
  ok(/Situação\s*Aberto às 09:12:30/.test(t) && /Identificador do caixa\s*CX-20261222-1M-001/.test(t) && /Grupo › subgrupo\s*CAIXA PDV › 1M/.test(t), 'a Abertura com o caixa aberto: a situação, o identificador e o posto');
  ok((await ab.getByRole('button', { name: 'Ir para o turno' }).count()) === 1 && (await ab.getByRole('button', { name: 'Recomeçar a demonstração' }).count()) === 1, 'e os botões Ir para o turno e Recomeçar');
  await guardar('abertura-caixa-aberto', ab);
  await ab.getByRole('button', { name: 'Ir para o turno' }).click();
  await turno.getByText('Resumo da operação').waitFor();

  /* ---------- 5. Turno ---------- */
  t = await texto(turno);
  ok((await turno.locator('.head h2').innerText()) === 'VND - Turno do Caixa', 'Turno: título');
  ok(/Demonstração: dados fictícios, nada é gravado\. O operador não vê o saldo esperado até o fechamento\.\s*Ver como\s*Operador\s*Gerente/.test(t), 'a faixa de demonstração e o Ver como (Operador e Gerente)');
  ok(!/Saldo do caixa/.test(t) && !/DRE do caixa/.test(t), 'às cegas: o operador não vê o saldo nem o DRE');
  ok(/Entradas\s*R\$ 339,10\s*Vendas do PDV neste turno · 15 vendas · desde 09:12:30 \(primeira venda do PDV\)/.test(t), 'Entradas: as vendas do turno desde a primeira venda');
  ok(/Dinheiro\s*7 vendas\s*R\$ 118,60\s*Pix\s*4 vendas\s*R\$ 68,80\s*Débito\s*2 vendas\s*R\$ 37,50\s*Crédito\s*2 vendas\s*R\$ 89,30\s*Voucher\s*1 venda\s*R\$ 24,90/.test(t), 'vendas por forma de pagamento');
  ok(/Recebimentos pendentes\s*1[\s\S]*R\$ 150,00\s*De Cofre Principal · enviado por Patrícia Souza \(Gerente\) · 09:12:30\s*Físico R\$ 100,00 · Moedas R\$ 50,00\s*Reforço de troco para o movimento\./.test(t), 'o reforço sem lacre da Gerência espera a confirmação');
  ok(/Fechamento travado: há dinheiro sem lacre aguardando sua confirmação em Recebimentos pendentes\./.test(t) && await turno.getByRole('button', { name: 'Fechar caixa' }).isDisabled(), 'com recebimento pendente o fechamento fica travado');
  ok((await turno.locator('.caixa-recolhivel').count()) >= 5 && (await turno.locator('.caixa-recolhida').count()) >= 4, 'os blocos nascem recolhidos (o resumo nasce aberto)');
  await guardar('turno', turno);
  await turno.locator('.caixa-perfil button', { hasText: 'Gerente' }).click();
  await turno.getByText('Saldo do caixa').waitFor();
  t = await texto(turno);
  ok(/Saldo do caixa\s*R\$ 468,60\s*Saldo físico do turno/.test(t) && /DRE do caixa\s*Valor inicial \(malote\)\s*R\$ 350,00\s*Recebimentos sem lacre\s*R\$ 0,00\s*Vendas em dinheiro\s*R\$ 118,60\s*Entradas em dinheiro\s*R\$ 468,60/.test(t), 'Ver como Gerente: o saldo e o DRE do caixa');
  ok((await turno.locator('.compras-situacao', { hasText: 'Quem enviou não confirma' }).count()) === 1, 'a Gerência não confirma o que ela mesma enviou');
  await guardar('turno-gerente', turno);
  await turno.locator('.caixa-perfil button', { hasText: 'Operador' }).click();
  await turno.getByRole('button', { name: 'Confirmar recebimento' }).waitFor();

  for (const b of ['Controle do PDV', 'Comandas', 'Sangrias', 'Despesas, Mercadorias e Retiradas', 'Alertas de comandas · todos os caixas']) await expandir(turno, b);
  await guardar('turno-expandido', turno);
  t = await texto(turno);
  ok(/Alertas de comandas · todos os caixas\s*4/.test(t) && /▼ 2 comandas com tempo excedido/.test(t), 'comandas: 2 excedidas neste caixa e 4 alertas para o Caixa 1: ' + JSON.stringify(t.slice(t.indexOf('Comandas'), t.indexOf('Comandas') + 600)));
  // Recebimento sem lacre: confirmar.
  await turno.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await turno.getByText('Recebimentos confirmados neste turno').waitFor();
  ok(/Transferências recebidas\s*Recebimentos confirmados neste turno\s*R\$ 150,00/.test(await texto(turno)) && (await turno.getByText('Recebimentos pendentes').count()) === 0, 'Confirmar recebimento: entra nas transferências recebidas');

  // Nova sangria.
  await turno.getByRole('button', { name: 'Nova sangria' }).click();
  await dlg(s).waitFor();
  ok(/Nova sangria/.test(await dlg(s).innerText()) && /Valor total \*/.test(await dlg(s).innerText()) && /Responsável pela sangria\s*Revisão local/.test(limpo(await dlg(s).innerText())), 'Nova sangria: valor, lacre, responsável e observação');
  ok(JSON.stringify(await dlg(s).locator('select').first().evaluate((x) => [...x.options].map((o) => o.textContent))) === JSON.stringify(['Escolha…', 'SNG-014', 'SNG-015']), 'os lacres livres do malote');
  await guardar('dialogo-sangria', dlg(s));
  await dlg(s).locator('select').first().selectOption('SNG-014');
  await salvarDialogo(s);
  await dlg(s).getByText('Informe o valor total da sangria, maior que zero.').waitFor();
  ok(true, 'sangria sem valor: recusada');
  await guardar('dialogo-sangria-erro', dlg(s));
  await dlg(s).locator('input.transferencia-calc-tela').fill('100000');
  await salvarDialogo(s);
  await dlg(s).getByText('Valor acima do disponível no caixa.').waitFor();
  ok(true, 'sangria acima do disponível: recusada sem dizer o número');
  await dlg(s).locator('input.transferencia-calc-tela').fill('5000');
  await salvarDialogo(s);
  await turno.getByText('R$ 50,00 · lacre SNG-014').waitFor();
  ok(/aguardando a conferência da Tesouraria/.test(await texto(turno)) && /Lacres disponíveis: SNG-015/.test(await texto(turno)), 'a sangria entra na lista e o lacre sai dos disponíveis');

  // Despesa (dinheiro do caixa) e mercadoria (outra forma).
  await turno.getByRole('button', { name: 'Nova despesa' }).click();
  await dlg(s).waitFor();
  await guardar('dialogo-despesa', dlg(s));
  await dlg(s).locator('input.transferencia-calc-tela').fill('1250');
  await linhaDe(dlg(s), 'Descrição').locator('input').fill('Material de limpeza');
  await linhaDe(dlg(s), 'Pago com').locator('select').selectOption('dinheiro');
  await salvarDialogo(s);
  await turno.getByText('Despesa · Material de limpeza').waitFor();
  await turno.getByRole('button', { name: 'Nova mercadoria' }).click();
  await dlg(s).waitFor();
  await dlg(s).locator('input.transferencia-calc-tela').fill('3000');
  await linhaDe(dlg(s), 'Descrição').locator('input').fill('Ov');
  await linhaDe(dlg(s), 'Pago com').locator('select').selectOption('outra');
  await salvarDialogo(s);
  await dlg(s).getByText('Descreva o lançamento (de 3 a 120 letras).').waitFor();
  await linhaDe(dlg(s), 'Descrição').locator('input').fill('Ovos do fornecedor');
  await salvarDialogo(s);
  await turno.getByText('Mercadoria · Ovos do fornecedor').waitFor();
  t = await texto(turno);
  ok(/Despesas, Mercadorias e Retiradas\s*2/.test(t) && /Pago com o dinheiro do caixa: R\$ 12,50\. Só esse valor desconta do saldo do turno\./.test(t), 'despesa e mercadoria: só a paga em dinheiro desconta');
  ok(/10:00:00 · Dinheiro do caixa · Revisão local/.test(t) && /10:00:00 · Outra forma \(fora do caixa\) · Revisão local/.test(t), 'cada lançamento com a hora, a forma e quem lançou');

  // PDV desligado e o retorno.
  await turno.getByRole('button', { name: 'Registrar PDV desligado' }).click();
  await dlg(s).waitFor();
  await guardar('dialogo-pdv-desligado', dlg(s));
  await salvarDialogo(s);
  await dlg(s).getByText('Marque pelo menos um motivo.').waitFor();
  await dlg(s).getByRole('switch', { name: 'Internet caiu' }).click();
  await salvarDialogo(s);
  await turno.getByText('Parado desde 10:00:00').waitFor();
  ok(/PDV desligado/.test(await texto(turno)) && /Motivos: Internet caiu\./.test(await texto(turno)), 'PDV desligado: o motivo e desde quando');
  await guardar('turno-pdv-desligado', turno);
  await turno.getByRole('button', { name: 'Computador voltou' }).click();
  await dlg(s).waitFor();
  await salvarDialogo(s);
  await turno.getByText('1 parada registrada neste turno.').waitFor();
  ok(true, 'Computador voltou: a parada fica no histórico');

  // Vendas do caixa e canceladas.
  await turno.locator('button.caixa-cartao').click();
  await dlg(s).waitFor();
  t = limpo(await dlg(s).innerText());
  ok(/Vendas do caixa/.test(t) && /Consulta do turno atual · TNP-PC-CXPDV-1 · de 09:12:30 até agora/.test(t) && /Vendas encontradas\s*15/.test(t), 'Vendas do caixa: o período e as 15 vendas');
  await guardar('dialogo-vendas', dlg(s));
  await linhaDe(dlg(s), 'Produto').locator('input').fill('pao');
  await dlg(s).getByText(/Vendas encontradas\s*/).first().waitFor();
  await esperar(s, 100);
  ok(/Vendas encontradas\s*8/.test(limpo(await dlg(s).innerText())), 'busca sem acento: "pao" acha as vendas com pão: ' + (limpo(await dlg(s).innerText()).match(/Vendas encontradas\s*\d+/) || [''])[0]);
  await linhaDe(dlg(s), 'Forma de pagamento').locator('select').selectOption('Pix');
  await esperar(s, 100);
  ok(/Vendas encontradas\s*2/.test(limpo(await dlg(s).innerText())), 'pão no Pix (pão de queijo e pão de forma)');
  await guardar('dialogo-vendas-filtrado', dlg(s));
  await dlg(s).getByRole('button', { name: 'Limpar filtros' }).click();
  await esperar(s, 100);
  ok(/Vendas encontradas\s*15/.test(limpo(await dlg(s).innerText())), 'Limpar filtros volta às 15');
  await s.keyboard.press('Escape');
  await esperar(s, 100);
  await turno.locator('.compras-linha', { hasText: 'Vendas canceladas' }).click();
  await dlg(s).waitFor();
  t = limpo(await dlg(s).evaluate((x) => x.textContent));
  ok(/Vendas canceladas/.test(t) && /CRE-000231/.test(t) && /CRE-000236/.test(t) && /Autorizado por\s*Marcos Lima/.test(t), 'Vendas canceladas: as duas, com quem autorizou');
  await guardar('dialogo-canceladas', dlg(s));
  await s.keyboard.press('Escape');
  await esperar(s, 100);

  /* ---------- 6. Gerência (com o caixa aberto) ---------- */
  await s.evaluate(() => window.CicluzCaixa.abrir('gerencia'));
  const ger = s.locator('#caixa-gerencia');
  await ger.waitFor();
  ok(/Sem permissão/.test(await texto(ger)), 'Gerência como Operador: sem permissão');
  await guardar('gerencia-sem-permissao', ger);
  await ger.locator('.caixa-perfil button', { hasText: 'Gerente' }).click();
  await ger.getByText('Caixas abertos agora').waitFor();
  t = await texto(ger);
  ok(/Caixas abertos agora\s*3/.test(t) && /TNP-PC-CXPDV-1 - Revisão local \(desde 09:12:30\)/.test(t), 'monitor: os 3 caixas abertos, o nosso com a primeira venda');
  await guardar('gerencia', ger);
  await ger.getByRole('button', { name: /TNP-PC-CXPDV-1 - Revisão local/ }).click();
  await ger.getByText('Caixa · TNP-PC-CXPDV-1 · Manhã · Revisão local').waitFor();
  ok((await ger.getByRole('button', { name: /TNP-PC-CXPDV-1 - Revisão local/ }).getAttribute('class')).includes('ativo'), 'tocar no caixa abre o detalhe dele e marca o caixa');
  await guardar('gerencia-caixa', ger);
  await ger.getByRole('button', { name: 'Enviar ao caixa' }).click();
  await esperar(s);
  await guardar('gerencia-envio-pendencias', ger);
  await linhaDe(ger, 'Origem').locator('select').selectOption('troco');
  await linhaDe(ger, 'Destino (caixa aberto)').locator('select').selectOption('cx-1m');
  await linhaDe(ger, 'Dinheiro físico').locator('input').fill('2000');
  await linhaDe(ger, 'Moedas').locator('input').fill('500');
  await ger.getByRole('button', { name: 'Enviar ao caixa' }).click();
  await ger.getByText('Pendente: aguarda o operador').first().waitFor();
  ok((await ger.getByText('R$ 25,00').count()) >= 1, 'recebimento de R$ 25,00 enviado ao Caixa 1M');
  await guardar('gerencia-enviado', ger);
  await ger.getByRole('button', { name: 'Nova mensagem' }).click();
  await dlg(s).waitFor();
  await guardar('dialogo-mensagem', dlg(s));
  await salvarDialogo(s);
  await dlg(s).getByText('Informe o título da mensagem.').waitFor();
  await linhaDe(dlg(s), 'Título').locator('input').fill('Troco reforçado');
  await linhaDe(dlg(s), 'Mensagem').locator('input, textarea').first().fill('Confiram o troco antes do almoço.');
  await salvarDialogo(s);
  await ger.getByText('Troco reforçado').waitFor();
  ok(/Mensagens para os caixas\s*1/.test(await texto(ger)), 'a mensagem entra na lista');
  await guardar('gerencia-mensagem', ger);
  await ger.locator('.caixa-perfil button', { hasText: 'Operador' }).click();

  // De volta ao Turno: o recebimento da Gerência chega e é recusado ("Não recebi").
  await s.evaluate(() => window.CicluzCaixa.abrir('turno'));
  await turno.getByRole('button', { name: 'Não recebi' }).waitFor();
  await turno.getByRole('button', { name: 'Não recebi' }).click();
  await dlg(s).waitFor();
  ok(/Não recebeu R\$ 25,00\?/.test(limpo(await dlg(s).innerText())), 'Não recebi: pergunta o valor');
  await guardar('dialogo-nao-recebi', dlg(s));
  await salvarDialogo(s);
  await turno.getByText('Recebimentos pendentes').waitFor({ state: 'detached' });
  ok(true, 'Não recebi: a transferência some dos pendentes');

  // Encerrar o turno.
  const fechar = turno.getByRole('button', { name: 'Fechar caixa' });
  ok(await fechar.isDisabled(), 'Fechar caixa desligado até responder se há mais valor');
  await linhaDe(turno, 'Há mais algum valor a lançar?').locator('select').selectOption('Sim');
  ok(await fechar.isDisabled() && await turno.getByText('Lance o que falta (sangria, recebimento ou despesa)').isVisible(), 'Sim: continua desligado e diz o que fazer');
  await linhaDe(turno, 'Há mais algum valor a lançar?').locator('select').selectOption('Não');
  ok(!(await fechar.isDisabled()), 'Não: Fechar caixa liga');
  await guardar('turno-encerrar', turno);
  await fechar.click();

  /* ---------- 7. Fechamento ---------- */
  await fech.getByText('1 · Contagem do dinheiro').waitFor();
  ok(await s.evaluate(() => window.CicluzCaixa.estado.status === 'em_fechamento'), 'Encerrar vendas: o caixa vai para o fechamento');
  t = await texto(fech);
  ok(/Etapa do fechamento\s*1\s*2\s*3\s*4\s*1 · Vendas/.test(t), 'as 4 etapas, na 1 (Vendas)');
  ok(/Aqui nada vem do sistema\./.test(t) && /Abertura \(primeira venda do PDV\)\s*09:12:30\s*Corte das vendas\s*10:00:00\s*Vendas deste caixa\s*15\s*Vendas do PDV sem caixa\s*Nenhuma/.test(t), 'contagem às cegas e o início das vendas');
  ok(await fech.getByRole('button', { name: 'Conferir maquininha' }).isDisabled() && JSON.stringify(await fech.locator('.caixa-lista-pend li').allTextContents()) === JSON.stringify(['Anexe o relatório de fechamento do PDV.', 'Informe cédulas e moedas na contagem do dinheiro.']), 'etapa 1: as pendências');
  await guardar('fechamento-1', fech);
  await s.evaluate(() => window.CicluzCaixa.abrir('turno'));
  await turno.getByText('Vendas encerradas · TNP-PC-CXPDV-1 · Manhã').waitFor();
  ok(/Aguardando conferência/.test(await texto(turno)) && (await turno.getByRole('button', { name: 'Ir para o Fechamento' }).count()) === 1, 'Turno com as vendas encerradas: aguardando conferência e o caminho do Fechamento');
  await guardar('turno-encerrado', turno);
  await s.evaluate(() => window.CicluzCaixa.abrir('abertura'));
  await ab.getByText('Vendas encerradas · TNP-PC-CXPDV-1 · Manhã').waitFor();
  ok((await ab.getByRole('button', { name: 'Ir para o turno' }).count()) === 0, 'Abertura em fechamento: sem o Ir para o turno');
  await s.evaluate(() => window.CicluzCaixa.abrir('vendas'));
  await esperar(s);
  ok(JSON.stringify(await g0.locator('.transferencia-linha-acao .compras-situacao').allTextContents()) === JSON.stringify(['Feita', 'Feita', 'Atual']), 'grupo em fechamento: Abertura e Turno feitos, Fechamento atual');
  await guardar('grupo-em-fechamento', g0);
  await g0.getByRole('button', { name: /Fechar o caixa/ }).click();
  await fech.getByText('1 · Contagem do dinheiro').waitFor();
  const esperado = await s.evaluate(() => window.CicluzCaixa.resumo().saldo);
  ok(esperado === 55610, 'o esperado do sistema (em centavos): ' + esperado);
  // Conta R$ 5,00 a menos: falta (quebra).
  const contado = esperado - 500;
  await linhaDe(fech, 'Cédulas').locator('input').fill(String(contado - 1000));
  await linhaDe(fech, 'Moedas').locator('input').fill('1000');
  await fech.getByRole('button', { name: 'Anexar relatório (simulado)' }).click();
  await fech.getByText('Valores lidos da folha (R$)').waitFor();
  ok(pedidos.some((p) => p.caminho === '/api/vendas-pdv/totais-do-caixa' && p.busca.pdvNome === 'TNP-PC-CXPDV-1' && p.busca.horaInicio === '09:12'), 'a folha simulada lê os totais do PDV na API, desde a primeira venda (HH:MM)');
  t = await texto(fech);
  ok(/Total contado\s*R\$ 551,10/.test(t) && /Relatório anexado\s*relatorio-fechamento-tnp-pc-cxpdv-1\.jpg/.test(t), 'o total contado e o relatório anexado' + ' :: ' + JSON.stringify(t.replace(/\n/g, '|').slice(0, 2500)));
  await guardar('fechamento-1-folha', fech);
  await fech.getByRole('button', { name: 'Corrigir manualmente' }).click();
  await fech.getByText('Correção manual da folha').waitFor();
  ok(await fech.getByRole('button', { name: 'Conferir maquininha' }).isDisabled(), 'corrigir a folha pede o motivo');
  await linhaDe(fech, 'Por que o valor mudou?').locator('input').fill('Folha impressa borrada');
  await esperar(s);
  ok(!(await fech.getByRole('button', { name: 'Conferir maquininha' }).isDisabled()), 'com o motivo, segue');
  await guardar('fechamento-1-correcao', fech);
  await fech.getByRole('button', { name: 'Conferir maquininha' }).click();
  await fech.getByText('Maquininhas deste caixa').waitFor();
  t = await texto(fech);
  ok(/2 · Maquininha/.test(t) && /Relatórios anexados\s*0 de 1/.test(t), 'etapa 2: a maquininha da abertura, sem relatório');
  ok(await fech.getByRole('button', { name: 'Ver relatório final' }).isDisabled(), 'sem relatório da maquininha não segue');
  await guardar('fechamento-2', fech);
  await fech.getByRole('button', { name: 'Adicionar outra maquininha' }).click();
  await dlg(s).waitFor();
  await guardar('dialogo-maquininha', dlg(s));
  await linhaDe(dlg(s), 'Maquininha').locator('select').selectOption('operator-0/mq-2');
  await salvarDialogo(s);
  await dlg(s).getByText('Informe o motivo da troca.').waitFor();
  ok(true, 'outra maquininha sem motivo: recusada');
  await linhaDe(dlg(s), 'Motivo').locator('input').fill('Bateria acabou');
  await salvarDialogo(s);
  await fech.getByText('Maquininha 2 · Stone · Stone reserva').waitFor();
  const anexar = fech.getByRole('button', { name: 'Anexar relatório (simulado)' });
  await anexar.first().click();
  await anexar.first().click();
  await fech.getByText('Relatórios anexados').waitFor();
  await esperar(s);
  t = await texto(fech);
  ok(/Relatórios anexados\s*2 de 2/.test(t) && /Em uso desde\s*10:00\s*Motivo da troca\s*Bateria Acabou/.test(t), 'as duas maquininhas com relatório; a segunda com a hora e o motivo');
  await guardar('fechamento-2-duas', fech);
  await fech.getByRole('button', { name: 'Ver relatório final' }).click();
  await fech.getByText('Folha × PDV × Maquininha').waitFor();
  t = await texto(fech);
  ok(/3 · Relatório final/.test(t) && /Valores do PDV: API de vendas/.test(t) && /Maquininha = soma dos relatórios de Stone · Stone PDV 1 · S920 · série SN-0001 \+ Stone · Stone reserva · S920 · série SN-0002\./.test(t), 'etapa 3: o comparativo com os valores da API e a soma das maquininhas');
  ok((await fech.locator('.caixa-comp-linha').count()) >= 8 && (await fech.locator('.caixa-comp-cab').count()) === 2, 'o comparativo: formas de pagamento e outros campos');
  ok(/Correção manual da folha: Folha impressa borrada/i.test(t), 'a correção manual aparece no relatório' + ' :: ' + JSON.stringify(t.replace(/\n/g, '|').slice(0, 2500)));
  await guardar('fechamento-3', fech);
  await fech.getByRole('button', { name: 'Ir para fechamento' }).click();
  await fech.getByText('Esperado × contado').waitFor();
  t = await texto(fech);
  ok(/4 · Fechamento/.test(t) && /Esperado \(sistema\)\s*R\$ 556,10\s*Contado\s*R\$ 551,10\s*Diferença\s*-R\$ 5,00/.test(t) && /▼ A falta de R\$ 5,00 gera quebra de caixa/.test(t), 'etapa 4: esperado × contado com a falta' + ' :: ' + JSON.stringify(t.replace(/\n/g, '|').slice(0, 2500)));
  const pend4 = (await fech.locator('.caixa-pendencias li').allTextContents()).map(limpo);
  ok(JSON.stringify(pend4) === JSON.stringify(['Informe o lacre de fechamento.', 'Aceite a quebra de R$ 5,00 (será descontada da sua folha de pagamento).', 'Explique a falta na observação.', 'Anexe a foto da folha de fechamento.']), 'etapa 4: as pendências: ' + JSON.stringify(pend4) + ' :: ' + JSON.stringify(t.replace(/\n/g, '|').slice(0, 2500)));
  ok(/Situação\s*Confirmado: Revisão local/.test(t) && /Administrador: assume como gerente responsável/.test(t), 'sem organograma, o administrador assume como gerente');
  await guardar('fechamento-4', fech);
  await fech.getByRole('button', { name: 'Aceitar' }).click();
  await fech.getByText('Quebra aceita por Revisão local às 10:00:00').waitFor();
  await fech.getByRole('button', { name: 'Anexar folha de fechamento do malote (simulado)' }).click();
  await linhaDe(fech, 'Lacre de fechamento').locator('select').selectOption('FCH-001');
  await linhaDe(fech, 'Observação da divergência').locator('input').fill('Faltou uma nota de R$ 5,00.');
  await esperar(s);
  ok((await fech.locator('.caixa-pendencias li').count()) === 0 && (await fech.getByRole('button', { name: 'Encerrar com divergência' }).count()) === 1, 'tudo resolvido: Encerrar com divergência');
  await guardar('fechamento-4-pronto', fech);
  await fech.getByRole('button', { name: 'Encerrar com divergência' }).click();
  await dlg(s).waitFor();
  t = limpo(await dlg(s).innerText());
  ok(/Revisar fechamento do caixa/.test(t) && /Total contado\s*R\$ 551,10/.test(t) && /Lacre de fechamento\s*FCH-001/.test(t), 'a revisão antes de encerrar' + ' :: ' + JSON.stringify(t.replace(/\n/g, '|').slice(0, 2500)));
  await guardar('dialogo-revisao', dlg(s));
  await salvarDialogo(s);
  await fech.getByText('Caixa fechado · TNP-PC-CXPDV-1 · Manhã').waitFor();
  t = await texto(fech);
  ok(/Situação\s*Com quebra/.test(t) && /Esperado\s*R\$ 556,10\s*Contado\s*R\$ 551,10\s*Diferença\s*-R\$ 5,00/.test(t) && /Retorno final ao Cofre: R\$ 551,10/.test(t) && /Quebra aceita por Revisão local às 10:00:00\. Lançada em DES - Quebra de caixa/.test(t), 'caixa fechado: com quebra, o retorno ao Cofre e a quebra lançada' + ' :: ' + JSON.stringify(t.replace(/\n/g, '|').slice(0, 2500)));
  ok(await s.evaluate(() => window.CicluzCaixa.estado.status === 'fechado' && window.CicluzCaixa.estado.despesasColaborador.length === 1 && window.CicluzCaixa.estado.despesasColaborador[0].valor === 500), 'a quebra de R$ 5,00 vira despesa de colaborador');
  await guardar('fechamento-fechado', fech);

  // O grupo de vendas com o caixa fechado volta à Abertura.
  await s.evaluate(() => window.CicluzCaixa.abrir('vendas'));
  await esperar(s);
  ok(JSON.stringify(await g0.locator('.transferencia-linha-acao .compras-situacao').allTextContents()) === JSON.stringify(['Atual', 'A seguir', 'A seguir']), 'caixa fechado: o grupo volta à Abertura');

  /* ---------- 8. Fechamentos de Caixa ---------- */
  await s.evaluate(() => window.CicluzCaixa.abrir('fechamento'));
  await fech.getByRole('button', { name: 'Ir para Fechamentos de Caixa' }).click();
  const fs2 = s.locator('#caixa-fechamentos');
  await fs2.waitFor();
  ok((await fs2.locator('.head h2').innerText()) === 'VND - Fechamentos de Caixa' && /Relatórios \/ VND - Fechamentos de Caixa$/.test(await fs2.locator('.head p').innerText()), 'Fechamentos de Caixa: título e caminho');
  ok(/Sem permissão/.test(await texto(fs2)), 'como Operador: sem permissão');
  await guardar('fechamentos-sem-permissao', fs2);
  await fs2.locator('.caixa-perfil button', { hasText: 'Tesoureiro' }).click();
  await fs2.getByText('Para conferir (').waitFor();
  t = await texto(fs2);
  ok(/Para conferir \(3\)\s*Já conferidos \(1\)/.test(t), 'a fila: 3 para conferir, 1 conferido');
  const linhas = fs2.locator('.compras-tabela tbody tr');
  ok((await linhas.count()) === 3 && /22\/12\/2026\s*TNP-PC-CXPDV-1 · Manhã\s*Revisão local\s*R\$ 556,10\s*R\$ 551,10\s*▼ Falta R\$ 5,00\s*Com quebra/.test(limpo(await linhas.first().innerText())), 'o caixa novo no topo da fila, com a falta: ' + limpo(await linhas.first().innerText()).replace(/\s+/g, ' '));
  await guardar('fechamentos', fs2);
  await linhaDe(fs2, 'Turno').locator('select').selectOption('Tarde');
  await esperar(s);
  ok((await linhas.count()) === 1 && /TNP-PC-CXPDV-2 · Tarde/.test(await linhas.first().innerText()), 'filtro do turno: só a tarde');
  await fs2.getByRole('button', { name: 'Limpar filtros' }).click();
  await esperar(s);
  ok((await linhas.count()) === 3, 'Limpar filtros');
  await linhas.first().click();
  await fs2.getByText('Decisão da Tesouraria').waitFor();
  t = await texto(fs2);
  ok(/Teve quebra/.test(t) && (await fs2.getByRole('button', { name: 'Fechou certo' }).count()) === 0, 'com falta só cabe "Teve quebra"');
  await guardar('fechamentos-dossie', fs2);
  await fs2.getByRole('button', { name: 'Teve quebra' }).click();
  await dlg(s).waitFor();
  await guardar('dialogo-teve-quebra', dlg(s));
  await salvarDialogo(s);
  await dlg(s).getByText('Informe o motivo da quebra.').waitFor();
  await linhaDe(dlg(s), 'Motivo da quebra').locator('input').fill('Nota de R$ 5,00 faltando no malote.');
  await salvarDialogo(s);
  await fs2.getByText('Para conferir (2)').waitFor();
  ok(/Já conferidos \(2\)/.test(await texto(fs2)), 'Teve quebra: o caixa sai da fila');
  await guardar('fechamentos-quebra', fs2);
  await fs2.getByRole('button', { name: /Já conferidos/ }).click();
  await esperar(s);
  await linhas.first().click();
  await fs2.getByRole('button', { name: 'Alterar status da conferência' }).waitFor();
  await fs2.getByRole('button', { name: 'Alterar status da conferência' }).click();
  await dlg(s).waitFor();
  t = limpo(await dlg(s).innerText());
  ok(/Novo status\s*Conferido\s*Divergência\s*Motivo da alteração \*/.test(t) && (await dlg(s).locator('.compras-chip.ativo').innerText()) === 'Conferido', 'Alterar status: o novo status já vem no contrário do atual (Conferido)' + ' :: ' + JSON.stringify(t.replace(/\n/g, '|').slice(0, 2500)));
  await guardar('dialogo-alterar-status', dlg(s));
  await salvarDialogo(s);
  await dlg(s).getByText('Informe o motivo da alteração de status.').waitFor();
  await linhaDe(dlg(s), 'Motivo da alteração').locator('input').fill('A nota apareceu no cofre');
  await salvarDialogo(s);
  await dlg(s).getByText('Há transferência pendente de conferência pela Tesouraria.').waitFor();
  ok(true, 'Conferido não vale com o retorno do caixa ainda pendente na Tesouraria');
  await dlg(s).getByRole('button', { name: 'Divergência', exact: true }).click();
  await linhaDe(dlg(s), 'Motivo da alteração').locator('input').fill('Falta confirmada na contagem do cofre');
  await salvarDialogo(s);
  await dlg(s).waitFor({ state: 'detached', timeout: 5000 });
  ok(await s.evaluate(() => { const h = window.CicluzCaixa.estado.fechamentos[0]; return h.conferencias.length === 2 && h.conferencias[1].resultado === 'divergente' && window.CicluzCaixa.situacaoDe(h) === 'divergencia_confirmada_tesouraria'; }), 'Alterar status: a decisão nova entra e a anterior fica no histórico');
  await guardar('fechamentos-alterado', fs2);
  await fs2.getByRole('button', { name: /Para conferir/ }).click();
  await esperar(s);
  await fs2.locator('.compras-tabela tbody tr', { hasText: 'Bruna Costa' }).click();
  await fs2.getByRole('button', { name: 'Fechou certo' }).waitFor();
  ok(await fs2.getByRole('button', { name: 'Fechou certo' }).isDisabled() && (await fs2.getByRole('button', { name: 'Fechou certo' }).getAttribute('title')) === 'Confira o retorno em CNT - Tesouraria antes.', 'Fechou certo travado até a Tesouraria receber o retorno do caixa');
  ok((await fs2.locator('.compras-tabela tbody tr.selecionada').count()) === 1, 'a linha escolhida fica marcada');
  await guardar('fechamentos-retorno-pendente', fs2);
  await fs2.locator('.caixa-perfil button', { hasText: 'Gerente' }).click();
  await fs2.getByText('Histórico de caixas').waitFor();
  t = await texto(fs2);
  ok(/Histórico de caixas\s*6/.test(t) && !/Esperado/.test(t) && /Total do filtro/.test(t), 'Gerência: o histórico de todos os caixas, sem a contagem');
  await guardar('fechamentos-gerente', fs2);
  await fs2.locator('.caixa-perfil button', { hasText: 'Financeiro' }).click();
  await fs2.getByText('Fechamentos de caixa').first().waitFor();
  await fs2.locator('.compras-tabela tbody tr').first().click();
  await fs2.getByText('Decisão da Tesouraria').waitFor();
  ok(/Consulta: a conferência \(“Fechou certo” ou “Teve quebra”\) é decidida pela Tesouraria\./.test(await texto(fs2)) && (await fs2.getByRole('button', { name: 'Teve quebra' }).count()) === 0, 'Financeiro: consulta o dossiê, sem decidir');
  await guardar('fechamentos-financeiro', fs2);

  /* ---------- 9. Tesouraria ---------- */
  await s.evaluate(() => window.CicluzCaixa.abrir('tesouraria'));
  const tes = s.locator('#caixa-tesouraria');
  await tes.waitFor();
  await tes.locator('.caixa-perfil button', { hasText: 'Operador' }).click();
  await tes.getByText('Sem permissão').waitFor();
  ok(/Sem permissão/.test(await texto(tes)), 'Tesouraria como Operador: sem permissão');
  await guardar('tesouraria-sem-permissao', tes);
  await tes.locator('.caixa-perfil button', { hasText: 'Tesoureiro' }).click();
  await tes.getByText('Transferências').first().waitFor();
  t = await texto(tes);
  ok((await tes.locator('.head h2').innerText()) === 'CNT - Tesouraria' && /Transferências\s*Nova transferência\s*Contas e saldos/.test(t), 'Tesouraria: as três abas');
  await guardar('tesouraria', tes);
  ok((await tes.locator('tr', { hasText: 'Sangria' }).count()) >= 1, 'a sangria do turno chega pendente');
  await tes.locator('tr', { hasText: 'Sangria' }).first().getByRole('button', { name: 'Conferir' }).click();
  await dlg(s).waitFor();
  await guardar('dialogo-conferir-sangria', dlg(s));
  await linhaDe(dlg(s), 'Dinheiro físico contado').locator('input').fill('5000');
  await linhaDe(dlg(s), 'Moedas contadas').locator('input').fill('000');
  await linhaDe(dlg(s), 'Lacre conferido').locator('input').fill('SNG-014');
  ok(limpo(await dlg(s).locator('output.transferencia-valor-total').innerText()) === 'R$ 50,00', 'o total contado soma na hora (o declarado não aparece)');
  // O lacre fica como foi digitado ao sair do campo (até 22/12/2026 o site o punha em "nome próprio", Sng-014, e a conferência estrita
  // recusava todo lacre com letra). Com outro lacre, a confirmação é recusada e o caminho é a recusa.
  await s.keyboard.press('Tab');
  ok((await linhaDe(dlg(s), 'Lacre conferido').locator('input').inputValue()) === 'SNG-014', 'o lacre fica como foi digitado ao sair do campo (SNG-014)');
  await linhaDe(dlg(s), 'Lacre conferido').locator('input').fill('SNG-999');
  await s.keyboard.press('Tab');
  await salvarDialogo(s);
  await dlg(s).getByText('Conferência divergente: registre a recusa com o motivo.').waitFor();
  ok(true, 'a conferência estrita recusa (o lacre não bate letra por letra)');
  await guardar('dialogo-conferir-divergente', dlg(s));
  await dlg(s).getByRole('button', { name: 'Registrar recusa…' }).click();
  await dlg(s).getByText('Motivo da recusa').waitFor();
  ok((await linhaDe(dlg(s), 'Dinheiro físico contado').locator('input').inputValue()) === 'R$ 50,00' && (await linhaDe(dlg(s), 'Lacre informado').locator('input').inputValue()) === 'SNG-999', 'a recusa já vem com o que foi contado');
  await guardar('dialogo-recusa', dlg(s));
  await salvarDialogo(s);
  await dlg(s).getByText('Informe o motivo da recusa.').waitFor();
  await linhaDe(dlg(s), 'Motivo da recusa').locator('input').fill('Lacre com letras minúsculas');
  await dlg(s).getByRole('switch', { name: 'Encerrar a divergência' }).click();
  await salvarDialogo(s);
  await dlg(s).waitFor({ state: 'detached', timeout: 5000 });
  ok(await s.evaluate(() => { const t = window.CicluzCaixa.estado.transferencias.find((x) => x.tipo === 'sangria'); return t.situacao === 'divergente' && t.valorRecebido === 5000 && t.recusas.length === 1; }), 'recusa encerrada: a sangria fica divergente com o contado (sem falta, sem quebra)');
  await guardar('tesouraria-conferida', tes);
  await tes.getByRole('button', { name: 'Contas e saldos' }).click();
  await tes.getByText('Ajuste de saldo auditado').waitFor();
  t = await texto(tes);
  ok(/Contas e saldos\s*10/.test(t) && /Cofre Troco\s*Cofre\s*R\$ 5\.000,00\s*R\$ 5\.000,00/.test(t), 'Contas e saldos: as 10 contas com o fundo e o saldo atual');
  await guardar('tesouraria-contas', tes);
  await tes.locator('tr', { hasText: 'Cofre Troco' }).getByRole('button', { name: 'Ajustar saldo' }).click();
  await dlg(s).waitFor();
  await guardar('dialogo-ajustar-saldo', dlg(s));
  await dlg(s).locator('input.transferencia-calc-tela').fill('510000');
  ok(/▲ Aumenta R\$ 100,00/.test(limpo(await dlg(s).locator('.transferencia-calc-resumo').innerText())), 'o ajuste diz quanto muda, com sinal e palavra');
  await linhaDe(dlg(s), 'Justificativa').locator('input').fill('abc');
  await salvarDialogo(s);
  await dlg(s).getByText('Informe uma justificativa com pelo menos 5 caracteres.').waitFor();
  await linhaDe(dlg(s), 'Justificativa').locator('input').fill('Contagem do cofre de troco');
  await salvarDialogo(s);
  await dlg(s).waitFor({ state: 'detached', timeout: 5000 });
  await esperar(s, 100);
  ok(/Cofre Troco\s*Cofre\s*R\$ 5\.000,00\s*R\$ 5\.100,00/.test(await texto(tes)), 'ajuste registrado: o saldo do Cofre Troco vai a R$ 5.100,00');
  await guardar('tesouraria-ajustada', tes);
  await tes.getByRole('button', { name: 'Nova transferência' }).click();
  await tes.getByText('Total da transferência').waitFor();
  await guardar('tesouraria-nova', tes);
  await linhaDe(tes, 'Origem / Saída').locator('select').selectOption('cofre');
  await linhaDe(tes, 'Destino / Entrada').locator('select').selectOption('troco');
  await esperar(s);
  await linhaDe(tes, 'Dinheiro físico').locator('input').fill('10000');
  await linhaDe(tes, 'Moedas').locator('input').fill('0');
  await esperar(s);
  ok((await tes.locator('.transferencia-linha', { hasText: 'Lacre do malote de abertura' }).count()) === 0, 'Cofre → Cofre não é malote: sem lacres');
  await guardar('tesouraria-nova-preenchida', tes);
  await tes.locator('button.standard-form-action', { hasText: 'Salvar' }).click();
  await dlg(s).waitFor();
  t = limpo(await dlg(s).innerText());
  ok(/Valor total enviado\s*R\$ 100,00/.test(t) && /Origem → destino\s*Cofre Principal · Cofre Troco/.test(t) && /Sem lacre: quem recebe confirma o recebimento\./.test(t), 'a confirmação antes de registrar a saída');
  await guardar('dialogo-confirmar-transferencia', dlg(s));
  await salvarDialogo(s);
  await dlg(s).waitFor({ state: 'detached', timeout: 5000 });
  await tes.locator('tr', { hasText: 'Cofre Principal → Cofre Troco' }).first().waitFor();
  ok(await s.evaluate(() => window.CicluzCaixa.estado.transferencias.some((x) => x.tipo === 'comum' && x.valor === 10000 && x.situacao === 'pendente')), 'a transferência comum nasce pendente');
  await tes.locator('tr', { hasText: 'Cofre Principal → Cofre Troco' }).first().getByRole('button', { name: 'Conferir' }).click();
  await dlg(s).waitFor();
  ok(/A Tesouraria pode confirmar a transferência comum \(R-189\)\./.test(limpo(await dlg(s).innerText())), 'transferência comum: a Tesouraria confirma sem contar');
  await guardar('dialogo-confirmar-comum', dlg(s));
  await salvarDialogo(s);
  await dlg(s).waitFor({ state: 'detached', timeout: 5000 });
  ok(await s.evaluate(() => window.CicluzCaixa.estado.transferencias.some((x) => x.tipo === 'comum' && x.situacao === 'recebida') && window.CicluzCaixa.saldoConta('troco') === 520000), 'confirmada: o Cofre Troco recebe os R$ 100,00 (R$ 5.200,00)');
  await guardar('tesouraria-lista-final', tes);
  // O lacre certo, com letras, confirma o recebimento (retorno final do caixa 2T: FCH-090, R$ 412,00).
  await tes.locator('tr', { hasText: 'Caixa 2T → Cofre Principal' }).first().getByRole('button', { name: 'Conferir' }).click();
  await dlg(s).waitFor();
  await linhaDe(dlg(s), 'Dinheiro físico contado').locator('input').fill('41200');
  await linhaDe(dlg(s), 'Lacre conferido').locator('input').fill('FCH-090');
  await s.keyboard.press('Tab');
  await salvarDialogo(s);
  await dlg(s).waitFor({ state: 'detached', timeout: 5000 });
  ok(await s.evaluate(() => { const t = window.CicluzCaixa.estado.transferencias.find((x) => x.id === 'tr-090'); return t.situacao === 'recebida' && t.valorRecebido === 41200; }), 'lacre certo com letras (FCH-090): o recebimento é confirmado');

  /* ---------- 10. Recomeçar ---------- */
  await s.evaluate(() => window.CicluzCaixa.reiniciar());
  ok(await s.evaluate(() => window.CicluzCaixa.estado.status === 'fechado' && window.CicluzCaixa.estado.fechamentos.length === 3 && window.CicluzCaixa.estado.perfil === 'operador'), 'Recomeçar a demonstração: tudo volta ao começo');

  /* ---------- 11. Nada gravado ---------- */
  ok((await lerArmazenamento(s)) === guardado, 'nada do Caixa foi gravado no aparelho (localStorage igual)');

  /* ---------- 12. Larguras e temas (Turno aberto) ---------- */
  const s5 = await prepararPagina(ctx);
  await abrirCaixa1M(s5);
  for (const escuro of [false, true]) {
    await s5.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s5.setViewportSize({ width: largura, height: 900 });
      await s5.waitForTimeout(80);
      const sobra = await s5.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `Turno ${largura} px ${escuro ? 'escuro' : 'claro'}: sem rolagem lateral (sobra ${sobra})`);
      if (pasta) await s5.screenshot({ path: `${pasta}/turno-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
    }
  }
  await s5.evaluate(() => document.body.classList.remove('dark-theme'));
  await s5.setViewportSize({ width: 1280, height: 900 });

  /* ---------- 13. API fora do ar: a demonstração simula a primeira venda ---------- */
  modo = 'fora';
  const s3 = await prepararPagina(ctx);
  // Fechamento NORMAL (não às cegas), escolhido no cadastro do subgrupo 1M.
  await s3.evaluate(() => { window.financialGroups.vendas[0].children[0].aCegas = false; });
  await s3.evaluate(() => window.CicluzCaixa.abrir('vendas@g0'));
  const g3 = s3.locator('#caixa-grupo-g0');
  await g3.locator('.compras-escolha-abre').click();
  await g3.locator('.compras-escolha-itens button', { hasText: '1M' }).first().click();
  await g3.getByRole('button', { name: /Abrir o caixa/ }).click();
  const ab3 = s3.locator('#caixa-abertura');
  await ab3.getByText('(simulada na demonstração)').waitFor();
  ok(/Hora de abertura \(primeira venda do PDV\)\s*09:10:00 \(simulada na demonstração\)/.test(await texto(ab3)), 'API fora do ar: a primeira venda simulada, 50 min antes de agora, e a tela diz');
  await guardar('abertura-api-fora', ab3);
  await ab3.locator('select').first().selectOption('operator-0/mq-1');
  await ab3.locator('.caixa-malote-lacre input').fill('001');
  await ab3.getByText('Composição declarada do malote', { exact: true }).waitFor({ timeout: 5000 });
  await ab3.getByRole('button', { name: 'Sim, confere' }).click();
  await ab3.getByRole('button', { name: 'Conferir e abrir caixa' }).click();
  const t3 = s3.locator('#caixa-turno');
  await t3.getByText('Resumo da operação').waitFor();
  t = await texto(t3);
  ok(/Saldo do caixa\s*R\$ 468,60/.test(t) && /DRE do caixa/.test(t), 'fechamento normal: o operador vê o saldo e o DRE');
  ok(/Vendas do PDV neste turno · 15 vendas · desde 09:10:00 \(primeira venda do PDV\)/.test(t), 'as vendas desde a primeira venda simulada');
  await guardar('turno-normal', t3);
  await t3.getByRole('button', { name: 'Confirmar recebimento' }).click();
  await linhaDe(t3, 'Há mais algum valor a lançar?').locator('select').selectOption('Não');
  await t3.getByRole('button', { name: 'Fechar caixa' }).click();
  const f3 = s3.locator('#caixa-fechamento');
  await f3.getByText('1 · Contagem do dinheiro').waitFor();
  t = await texto(f3);
  ok(/Fechamento normal: conte as cédulas/.test(t) && /Esperado \(sistema\): R\$ 618,60\./.test(t), 'fechamento normal: o esperado aparece já na contagem');
  ok(/Abertura \(primeira venda do PDV\)\s*09:10:00 \(simulada\)/.test(t) && /Vendas deste caixa\s*15\s*Vendas do PDV sem caixa\s*Nenhuma/.test(t), 'o início das vendas simulado, dito na tela');
  await guardar('fechamento-normal-1', f3);
  const esperado3 = await s3.evaluate(() => window.CicluzCaixa.resumo().saldo);
  ok(esperado3 === 61860, 'esperado do fechamento normal: ' + esperado3);
  await linhaDe(f3, 'Cédulas').locator('input').fill('60000');
  await linhaDe(f3, 'Moedas').locator('input').fill('1860');
  await f3.getByRole('button', { name: 'Anexar relatório (simulado)' }).click();
  await f3.getByText('Valores lidos da folha (R$)').waitFor();
  ok(pedidos.filter((x) => x.caminho === '/api/vendas-pdv/totais-do-caixa').length >= 2, 'os totais do PDV foram pedidos à API (fora do ar)');
  await f3.getByRole('button', { name: 'Conferir maquininha' }).click();
  await f3.getByText('Maquininhas deste caixa').waitFor();
  ok((await f3.getByRole('button', { name: 'Adicionar outra maquininha' }).count()) === 1, 'etapa 2 do fechamento normal');
  await f3.getByRole('button', { name: 'Anexar relatório (simulado)' }).click();
  await f3.getByRole('button', { name: 'Ver relatório final' }).click();
  await f3.getByText('Folha × PDV × Maquininha').waitFor();
  t = await texto(f3);
  ok(/Valores do PDV simulados na demonstração \(a API de vendas não respondeu\)\./.test(t), 'API fora do ar: os valores do PDV simulados, e a tela diz');
  ok(/Tudo confere/.test(t), 'a folha simulada e a maquininha batem com o PDV');
  await guardar('fechamento-normal-3', f3);
  await f3.getByRole('button', { name: 'Ir para fechamento' }).click();
  await f3.getByText('Esperado × contado').waitFor();
  t = await texto(f3);
  ok(/✓ Confere com o sistema\./.test(t) && /Observação do fechamento/.test(t) && (await f3.getByRole('button', { name: 'Aceitar' }).count()) === 0, 'contagem certa: confere, observação opcional e nada de quebra');
  await f3.getByRole('button', { name: 'Anexar folha de fechamento do malote (simulado)' }).click();
  await linhaDe(f3, 'Lacre de fechamento').locator('select').selectOption('FCH-001');
  await esperar(s3);
  ok((await f3.getByRole('button', { name: 'Encerrar e enviar à Tesouraria' }).count()) === 1 && !(await f3.getByRole('button', { name: 'Encerrar e enviar à Tesouraria' }).isDisabled()), 'sem diferença: Encerrar e enviar à Tesouraria');
  await guardar('fechamento-normal-4', f3);
  await f3.getByRole('button', { name: 'Encerrar e enviar à Tesouraria' }).click();
  await dlg(s3).waitFor();
  ok(/Diferença\s*Conferência: bateu/.test(limpo(await dlg(s3).innerText())), 'a revisão diz que a conferência bateu');
  await salvarDialogo(s3);
  await f3.getByText('Caixa fechado · TNP-PC-CXPDV-1 · Manhã').waitFor();
  t = await texto(f3);
  ok(/Situação\s*Fechado sem pendências/.test(t), 'caixa fechado sem diferença: Fechado sem pendências');
  ok(/✓ Contagem bateu|bateu/i.test(t) && !/Quebra aceita/.test(t), 'sem quebra: nenhuma despesa de colaborador');
  await guardar('fechamento-normal-fechado', f3);
  modo = 'ok';

  /* ---------- 14. Conta de posto: só o próprio caixa ---------- */
  const s4 = await prepararPagina(ctx, 'local.html?posto=2M');
  ok(JSON.stringify(await s4.evaluate(() => window.CicluzCaixa.cardsDeVendas())) === JSON.stringify([['VND - CAIXA PDV', '2M', 'caixa:vendas@g0']]), 'conta de posto 2M: só o grupo e o subgrupo dela');
  await s4.evaluate(() => window.CicluzCaixa.abrir('vendas@g0'));
  const g4 = s4.locator('#caixa-grupo-g0');
  await g4.locator('.compras-escolha-abre').click();
  ok(JSON.stringify(await g4.locator('.compras-escolha-itens button').evaluateAll((x) => x.map((b) => b.textContent.trim()))) === JSON.stringify(['VND2M']), 'conta de posto: na lista só o PDV dela');
  await guardar('grupo-posto', g4);
  await s4.evaluate(() => window.CicluzCaixa.abrir('turno'));
  const t4 = s4.locator('#caixa-turno');
  await t4.getByText('Conta do posto PDV2 · Manhã').waitFor();
  ok((await t4.locator('.caixa-perfil').count()) === 0, 'conta de posto: sem o Ver como');
  await guardar('turno-posto', t4);

  ok(erros.length === 0, 'sem erro de JavaScript: ' + JSON.stringify(erros));
} catch (e) {
  falhas++;
  console.error(e);
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`caixa-telas: ${verificacoes} verificações, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
