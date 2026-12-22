// DES - Despesas, MER - Mercadorias e RET - Retiradas (tela nova em React, /novo/lancamentos; migração para TypeScript, 22/12/2026) no
// navegador, com a API de verdade (Playwright + Chromium + Postgres limpo, dados fictícios). Confere:
//  1. o cartão do menu abre a tela nova e o Voltar aponta para os cartões do grupo; a calculadora (1, 2, 5, 0, "=" = R$ 12,50); sem "="
//     não salva; o Salvar grava no servidor e volta ao site com o aviso;
//  2. Despesa com juros em % e dois itens discriminados (a soma bate com o valor): o servidor grava os itens e o juros convertido;
//  3. Nova Mercadoria em blocos: pagamento Realizado, total pago (juros em R$), a nota com dois itens e o desconto em todos os itens
//     (o desconto geral em R$), a observação com "Tem observação";
//  4. Retirada: o grupo e a conta da Classificação; o vencimento é a data do lançamento; editar a retirada pelo ?id=;
//  5. a porta do site: CicluzLancamentos.abrir com o colaborador pronto e editar(id) chegam à tela nova com os dados;
//  6. 320/390/1024, claro e escuro, sem rolagem lateral e sem erro de JavaScript.
// Rodar: node tests/lancamentos-navegador.mjs (precisa do Docker para o Postgres de teste e do build das telas).
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const GRUPOS = {
  despesas: [{ id: 'des-g1', name: 'ENERGIA', active: true, children: [{ id: 'des-g1s1', name: 'LUZ', active: true }] }],
  mercadorias: [{ id: 'mer-g1', name: 'INSUMOS', active: true, children: [{ id: 'mer-g1s1', name: 'FARINHAS', active: true }] }],
  retiradas: [{ id: 'ret-g1', name: 'PRÓ-LABORE', active: true }],
};
const CONTAS = { contas: ['CNT Caixa Teste', 'CNT Banco Teste'] };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-ti-groups-v1': CONTAS, 'cicluz-ti-account-details-v1': {} });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());

const lista = async (cat) => (await (await contexto.request.get(api.url + '/api/lancamentos/' + cat)).json()).data.lancamentos;
const umDe = async (id) => (await (await contexto.request.get(api.url + '/api/lancamentos/item/' + id)).json()).data;
const teclar = async (digitos) => {
  await p.locator('.lancamento-valor-tela').click();
  for (const n of digitos) await p.locator('.lancamento-tecla', { hasText: new RegExp('^' + n + '$') }).click();
  await p.getByRole('button', { name: 'Fechar o total' }).click();
};
/** A tela carregou: o título e o cartão do valor (o título aparece já no Carregando…). */
const pronta = async (titulo) => { await p.getByRole('heading', { name: titulo }).waitFor({ timeout: 30000 }); await p.locator('.lancamento-valor-tela').waitFor({ timeout: 30000 }); };
const salvar = () => p.getByRole('button', { name: 'Salvar', exact: true }).click();
const alerta = () => p.locator('.tela-conteudo > .aviso-erro[role=alert]').first();
const semLateral = () => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

/* ---------- 1) O cartão abre a tela nova; a calculadora; salvar grava e volta ---------- */
const GRUPO_DES = '#/saidas-despesas/lancamentos';
await p.goto(api.url + '/index.html' + GRUPO_DES + '/vz-lan-des-despesas', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/lancamentos\?categoria=despesas&volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO_DES, 'O cartão DES - Despesas abre a tela nova; o Voltar aponta para os cartões do grupo');
await pronta('Nova Despesa');
ok(await p.locator('.tela-conteudo > section.bloco').first().getAttribute('aria-label') === 'Valor da despesa', 'O valor é o primeiro quadro (o cartão colado no cabeçalho)');
await p.getByLabel('Observação *').fill('Conta de luz fictícia');
await p.locator('.lancamento-valor-tela').click();
for (const n of ['1', '2', '5', '0']) await p.locator('.lancamento-tecla', { hasText: new RegExp('^' + n + '$') }).click();
await salvar();
await alerta().waitFor();
ok((await alerta().textContent()) === 'Clique em = para fechar o valor.', 'Valor aberto (sem "="): não salva e pede o "="');
await p.getByRole('button', { name: 'Fechar o total' }).click();
ok((await p.locator('.lancamento-valor-numero').textContent()).replace(/\s/g, ' ') === 'R$ 12,50', 'A calculadora: 1, 2, 5, 0 e "=" dão R$ 12,50');
await p.getByLabel('Conta', { exact: true }).selectOption('CNT Caixa Teste');
await salvar();
await p.waitForURL(/\/index\.html#\/saidas-despesas\/lancamentos$/, { timeout: 30000 });
await p.getByText('Lançamento salvo.').first().waitFor({ timeout: 15000 });
let des = await lista('despesas');
ok(des.length === 1 && des[0].valorOriginal === '12.50' && des[0].contaNome === 'CNT Caixa Teste' && des[0].observacao === 'Conta de luz fictícia', 'O servidor gravou a despesa (R$ 12,50, a conta e a observação) e o site mostra o aviso');

/* ---------- 2) Despesa com juros em % e itens discriminados ---------- */
await p.goto(api.url + '/novo/lancamentos?categoria=despesas&volta=' + encodeURIComponent('/index.html' + GRUPO_DES));
await pronta('Nova Despesa');
await teclar(['1', '0', '0', '0', '0']);
await p.getByRole('radiogroup', { name: 'Tipo do juros' }).getByRole('radio', { name: '%' }).click();
await p.getByLabel('Juros (%)').fill('2');
ok(/Total R\$\s?102,00/.test(await p.locator('.lancamento-valor-cartao > .lancamento-valor-resumo').textContent()), 'Prévia: R$ 100,00 + 2% de juros = R$ 102,00');
await p.getByLabel('Observação *').fill('Manutenção fictícia');
await p.getByRole('switch', { name: 'Discriminar itens' }).click();
await p.getByLabel('Descrição *').fill('Peça A');
await p.getByLabel('Quantidade').fill('2');
await p.getByLabel('Valor unitário (R$)').fill('30');
await p.getByRole('button', { name: 'Adicionar item' }).click();
await p.getByLabel('Descrição *').nth(1).fill('Serviço B');
await p.getByLabel('Valor unitário (R$)').nth(1).fill('20');
await p.getByText('A soma dos itens não alcança o valor em', { exact: false }).waitFor();
ok(true, 'A soma dos itens (R$ 80,00) que não bate com o valor avisa');
await p.getByLabel('Valor unitário (R$)').nth(1).fill('40');
await p.getByLabel('Grupo').nth(1).selectOption('des-g1s1');
await salvar();
await p.waitForURL(/\/index\.html#/, { timeout: 30000 });
des = await lista('despesas');
const comItens = await umDe(des.find((l) => l.observacao === 'Manutenção fictícia').id);
ok(comItens.itens.length === 2 && comItens.valorAcrescimo === '2.00' && comItens.jurosTipo === 'percentual' && comItens.itens[1].grupoId === 'des-g1s1',
  'O servidor gravou os dois itens, o grupo da linha e o juros convertido (R$ 2,00)');

/* ---------- 3) Nova Mercadoria em blocos ---------- */
const GRUPO_MER = '#/saidas-mercadorias/lancamentos';
await p.goto(api.url + '/index.html' + GRUPO_MER + '/vz-lan-mer-mercadorias', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/lancamentos\?categoria=mercadorias/, { timeout: 60000 });
await pronta('Nova Mercadoria');
const quadros = await p.locator('.tela-conteudo > section.bloco').evaluateAll((s) => s.map((x) => x.getAttribute('aria-label')));
ok(quadros.slice(0, 7).join('|') === 'Valor da mercadoria|Anexar|Datas|Pagamento|Fornecedor|Observação|Produtos', 'Os blocos da Nova Mercadoria na ordem: ' + quadros.join('|'));
await teclar(['1', '0', '0', '0', '0']);
await p.getByRole('switch', { name: 'Realizado' }).click();
await p.getByRole('switch', { name: 'Juros / Encargos' }).click();
await p.getByLabel('Valor total pago (R$)').fill('103,50');
ok(/R\$\s?3,50 · 3,50%/.test(await p.locator('.lancamento-leitura', { hasText: 'Juros / encargos' }).textContent()), 'Juros = total pago − valor (R$ 3,50 · 3,50%)');
await p.getByRole('radiogroup', { name: 'Forma de pagamento' }).getByRole('radio', { name: 'À vista' }).click();
await p.getByRole('switch', { name: 'Tem observação' }).click();
await p.getByRole('textbox', { name: 'Observação', exact: true }).fill('Compra fictícia');
await p.getByRole('switch', { name: 'Discriminar nota' }).click();
await p.getByRole('button', { name: 'Adicionar item' }).click();
await p.getByLabel('Produto *').fill('Farinha teste');
await p.getByLabel('Quantidade').fill('2');
await p.getByLabel('Valor unitário (R$)').fill('25');
await p.getByRole('button', { name: 'Salvar e criar' }).first().click();
await p.getByLabel('Produto *').fill('Açúcar teste');
await p.getByLabel('Valor unitário (R$)').fill('50');
await p.locator('.lancamento-item-aberto').getByRole('button', { name: 'Salvar', exact: true }).click();
ok(await p.getByRole('list', { name: 'Itens da nota' }).getByRole('listitem').count() === 2, 'A lista da nota tem os dois itens');
await p.getByRole('radiogroup', { name: 'Desconto ou acréscimo' }).getByRole('radio', { name: 'Desconto' }).click();
await p.getByLabel('Valor total da nota com desconto (R$)').fill('90,00');
await p.getByRole('radiogroup', { name: 'Aplicar em' }).getByRole('radio', { name: 'Todos os itens' }).click();
ok(/10,00% de desconto/.test(await p.locator('.lancamento-leitura', { hasText: 'Porcentagem em cada item' }).textContent()), 'O desconto da nota: 10,00% em cada item');
await salvar();
await p.waitForURL(/\/index\.html#\/saidas-mercadorias\/lancamentos$/, { timeout: 30000 });
const mer = await umDe((await lista('mercadorias'))[0].id);
ok(mer.valorOriginal === '100.00' && mer.valorAcrescimo === '3.50' && mer.jurosTipo === 'valor' && mer.descontoGeralTipo === 'valor' && mer.valorDesconto === '10.00' && mer.dataPagamento && mer.itens.length === 2,
  'O servidor gravou a mercadoria: juros R$ 3,50, desconto geral R$ 10,00, pago e os dois itens');

/* ---------- 4) Retirada: grupo e conta; editar pelo ?id= ---------- */
await p.goto(api.url + '/novo/lancamentos?categoria=retiradas');
await pronta('Nova Retirada');
ok(await p.getByRole('region', { name: 'Anexar' }).count() === 0, 'A Retirada não tem anexos');
await teclar(['5', '0', '0', '0']);
await p.getByLabel('Grupo').selectOption('ret-g1');
await p.getByLabel('Conta', { exact: true }).selectOption('CNT Banco Teste');
await p.getByLabel('Observação *').fill('Pró-labore fictício');
await salvar();
await p.waitForURL(/\/index\.html/, { timeout: 30000 });
const ret = (await lista('retiradas'))[0];
ok(ret.grupoId === 'ret-g1' && ret.contaNome === 'CNT Banco Teste' && ret.dataVencimento === ret.dataReferencia && ret.valorOriginal === '50.00', 'O servidor gravou a retirada com o grupo, a conta e o vencimento = data do lançamento');
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzLancamentos && window.CicluzSessao && window.CicluzSessao.perfil);
await p.evaluate((id) => window.CicluzLancamentos.editar('retiradas', id), ret.id);
await p.waitForURL(/\/novo\/lancamentos\?categoria=retiradas&id=/);
await pronta('Editar Retirada');
ok((await p.locator('.lancamento-valor-numero').textContent()).replace(/\s/g, ' ') === 'R$ 50,00' && await p.getByLabel('Grupo').inputValue() === 'ret-g1', 'editar(id) pela porta abre a retirada gravada');
await p.getByLabel('Observação *').fill('Pró-labore fictício (editado)');
await salvar();
await p.waitForURL(/\/index\.html/, { timeout: 30000 });
ok((await umDe(ret.id)).observacao === 'Pró-labore fictício (editado)', 'A edição foi gravada');

/* ---------- 5) A porta: o colaborador pronto (DES - Despesas Colaboradores) ---------- */
await p.evaluate(() => window.CicluzLancamentos.abrir('despesas', { credor: { tipo: 'colaborador', id: 'col-teste', nome: 'Pessoa Fictícia' } }));
await p.waitForURL(/\/novo\/lancamentos\?categoria=despesas&credor=colaborador%3Acol-teste/);
await pronta('Nova Despesa');
ok(await p.getByRole('radiogroup', { name: 'Tipo' }).getByRole('radio', { name: 'Colaborador' }).getAttribute('aria-checked') === 'true'
  && await p.getByLabel('Nome', { exact: true }).inputValue() === 'col-teste', 'A Nova despesa da DES - Despesas Colaboradores chega com o Colaborador escolhido');
ok(/\/index\.html/.test(new URL(p.url()).searchParams.get('volta') || ''), 'De dentro de outra tela, o Voltar leva a ela');

/* ---------- 6) Larguras e temas ---------- */
for (const tema of ['luz', 'sombra']) for (const largura of [320, 390, 1024]) {
  await p.setViewportSize({ width: largura, height: 844 });
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const cat of ['despesas', 'mercadorias', 'retiradas']) {
    await p.goto(api.url + '/novo/lancamentos?categoria=' + cat);
    await p.locator('.lancamento-valor-tela').waitFor();
    if (cat !== 'retiradas') await p.getByRole('switch', { name: /Discriminar/ }).click();
    if (cat === 'mercadorias') await p.getByRole('button', { name: 'Adicionar item' }).click();
    await p.locator('.lancamento-valor-tela').click();
    ok(await semLateral(), `${cat} ${largura} ${tema}: sem rolagem lateral (calculadora aberta e itens)`);
    // PRINTS=<pasta>: guarda a tela inteira de cada largura e tema (para a revisão do desenho).
    if (process.env.PRINTS) await p.screenshot({ path: `${process.env.PRINTS}/lancamentos-${cat}-${largura}-${tema}.png`, fullPage: true });
  }
}
await p.setViewportSize({ width: 1024, height: 900 });
ok(erros.length === 0, 'Nenhum erro de JavaScript: ' + erros.join(' | '));

console.log(`\nlancamentos-navegador: ${verificacoes} verificações, todas certas.`);
await navegador.close();
api.parar();
