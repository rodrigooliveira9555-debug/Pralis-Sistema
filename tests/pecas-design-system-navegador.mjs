// Peças do Design System em React (parte 1, 22/12/2026) no navegador, com a API de verdade (Playwright + Chromium + Postgres limpo).
// O teste abre o Modelo de preenchimento do site (Desenvolvimento do Sistema › Modelos de Tela) e a página de conferência das peças React
// (/novo/pecas-design-system) e MEDE as mesmas peças nas duas: altura, canto, faixa da cor do menu, letra e cor. A peça React tem de sair
// igual à do site; se o Design System mudar no site, este teste acusa a diferença. Também confere o uso (chave, barra pelo teclado, cartões,
// data DD/MM/AA com a data errada, etapas) e 320/390/1024 claro e escuro sem rolagem lateral.
// Rodar: node tests/pecas-design-system-navegador.mjs  (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
await api.entrar(contexto, {});
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));

// As mesmas peças nos dois lados: [nome, seletor do site, seletor React, propriedades que têm de ser iguais].
const PECAS = [
  ['quadro', '.compras-fieldset', '.ds-quadro', ['borderTopLeftRadius', 'borderTopColor', 'backgroundColor']],
  ['faixa do quadro', '.compras-fieldset', '.ds-quadro', ['::after boxShadow', '::after borderTopLeftRadius']],
  ['título do quadro', '.compras-fieldset > legend', '.ds-quadro > legend', ['fontSize', 'fontWeight', 'color', 'top']],
  ['linha', '.compras-fieldset .compras-campo:not(.compras-campo-barra)', '.ds-quadro .ds-linha:not(.ds-linha-barra)', ['_h']],
  ['ícone da linha', '.compras-campo-icone', '.ds-linha-icone', ['_w', '_h', '_x', 'color']],
  ['nome da linha', '.compras-rotulo', '.ds-rotulo', ['fontSize', 'color']],
  ['redondo', '.compras-redondo', '.ds-redondo', ['_w', '_h', 'borderTopLeftRadius', 'backgroundColor', 'color']],
  ['chave', '.account-status-switch', '.ds-chave', ['_w', '_h', 'backgroundColor']],
  ['barra', '.compras-barra-escolha.barra-24', '.ds-barra', ['_h', 'borderTopLeftRadius', 'backgroundColor']],
  ['cartão de escolha', '.compras-cartao-escolha', '.ds-cartao-escolha', ['_h', 'borderTopLeftRadius', 'borderTopColor', 'backgroundColor']],
  ['ícone do cartão', '.compras-linha-icone', '.ds-cartao-icone', ['_w', '_h']],
  ['marca do cartão', '.compras-cartao-marca', '.ds-cartao-marca', ['_w', '_h', 'backgroundColor']],
  ['cartão de etapas', '.stepper-cartao', '.ds-etapas', ['borderTopLeftRadius', 'backgroundColor', 'boxShadow']],
  ['anel das etapas', '.stepper-cartao-anel', '.ds-etapas-anel', ['_w', '_h']],
  ['número da etapa atual', '.stepper-cartao-num.atual', '.ds-etapas-num.atual', ['_w', '_h', 'backgroundColor']],
];
const medir = (pecas) => p.evaluate((pecas) => {
  const o = {};
  for (const [nome, seletor, props] of pecas) {
    const e = [...document.querySelectorAll(seletor)].find((x) => x.getClientRects().length);
    if (!e) { o[nome] = null; continue; }
    const r = e.getBoundingClientRect();
    o[nome] = {};
    for (const k of props) {
      if (k === '_w') o[nome][k] = Math.round(r.width);
      else if (k === '_h') o[nome][k] = Math.round(r.height);
      else if (k === '_x') o[nome][k] = Math.round(r.left - e.closest('fieldset').getBoundingClientRect().left);
      else if (k.startsWith('::after ')) o[nome][k] = getComputedStyle(e, '::after')[k.slice(8)];
      else o[nome][k] = getComputedStyle(e)[k];
    }
  }
  return o;
}, pecas);

const SITE = '/index.html#/desenvolvimento-do-sistema/arquitetura-de-design-design-system/acessos-ds-grupo-modelos/acessos-ds-modelo-preenchimento';
await p.goto(api.url + SITE, { waitUntil: 'load' });
await p.locator('.stepper-cartao-anel:visible').first().waitFor({ timeout: 60000 });
await p.waitForTimeout(500);
const doSite = await medir(PECAS.map(([n, s, , pr]) => [n, s, pr]));
await p.goto(api.url + '/novo/pecas-design-system', { waitUntil: 'load' });
await p.locator('.ds-etapas-anel').waitFor({ timeout: 30000 });
await p.waitForTimeout(400);
const doReact = await medir(PECAS.map(([n, , s, pr]) => [n, s, pr]));
const diferentes = [];
for (const [nome] of PECAS) {
  ok(doSite[nome] && doReact[nome], `${nome}: a peça existe no site e no React`);
  const igual = JSON.stringify(doSite[nome]) === JSON.stringify(doReact[nome]);
  console.log((igual ? 'ok  ' : 'DIF ') + `${nome}: React ${JSON.stringify(doReact[nome])}${igual ? '' : ' x site ' + JSON.stringify(doSite[nome])}`);
  if (!igual) diferentes.push(nome);
}
ok(diferentes.length === 0, 'Todas as peças iguais às do site (diferentes: ' + diferentes.join(', ') + ')');
// Uso das peças.
const chave = p.getByRole('switch', { name: 'Situação' });
await chave.click();
ok((await chave.getAttribute('aria-checked')) === 'false' && (await chave.textContent()).includes('Inativo'), 'A chave troca para Inativo');
const juridica = p.getByRole('radio', { name: 'Pessoa jurídica Cadastro por CNPJ' });
await juridica.click();
ok((await juridica.getAttribute('aria-checked')) === 'true', 'O cartão de escolha marca um só');
const fisica = p.getByRole('radiogroup', { name: 'Tipo de pessoa' }).getByRole('radio', { name: 'Física' });
await fisica.focus();
await p.keyboard.press('ArrowRight');
ok((await p.getByRole('radiogroup', { name: 'Tipo de pessoa' }).getByRole('radio', { name: 'Jurídica' }).getAttribute('aria-checked')) === 'true', 'A barra troca pela seta do teclado');
const nasc = p.getByRole('textbox', { name: 'Data de nascimento' });
await nasc.fill('310227');
ok((await nasc.inputValue()) === '31/02/27' && await p.getByRole('alert').count() === 1, 'Data: as barras entram sozinhas e a data que não existe avisa');
await nasc.fill('150990');
ok((await nasc.inputValue()) === '15/09/90' && await p.getByRole('alert').count() === 0, 'Data certa: sem aviso');
const cpf = p.getByRole('textbox', { name: 'CPF' });
await cpf.fill('12345678901');
ok((await cpf.inputValue()) === '123.456.789-01', 'CPF com a máscara');
ok(await p.locator('.ds-entrada').evaluateAll((l) => l.every((x) => getComputedStyle(x).fontSize === '16px')), 'Campos de 16 px (o iPhone não amplia)');
await p.getByRole('button', { name: 'Avançar' }).click();
ok((await p.locator('.ds-etapas-texto strong').textContent()) === 'Contato' && (await p.locator('.ds-etapas-num.atual').textContent()) === '2', 'Avançar leva à etapa 2 (Contato) e o cartão acompanha');
await p.getByRole('button', { name: 'Etapa 1: Dados' }).click();
ok((await p.locator('.ds-etapas-texto strong').textContent()) === 'Dados', 'Tocar no número volta à etapa');

for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/pecas-design-system', { waitUntil: 'load' });
    await p.locator('.ds-quadro').first().waitFor({ timeout: 30000 });
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(sobra <= 0, `Sem rolagem lateral: ${largura}px ${tema} (${sobra})`);
  }
}

/** Traz o botão para o meio da tela antes de tocar (embaixo, a barra flutuante cobre a última linha, como no celular). */
const tocarNoMeio = async (b) => { await b.evaluate((x) => x.scrollIntoView({ block: 'center' })); await b.click(); };

// Parte 2: o cartão do valor com a calculadora aberta, comparado com o do Modelo de lançamento do site.
const CALC = [
  ['tecla', '.lancamento-tecla:not(.operador):not(.igual):not(.apagar)', '.ds-tecla:not(.ds-tecla-op):not(.ds-tecla-igual)', ['_w', '_h', 'borderTopLeftRadius', 'backgroundColor', 'fontSize']],
  ['tecla de operador', '.lancamento-tecla.operador', '.ds-tecla-op', ['_w', '_h', 'backgroundColor', 'fontWeight']],
  ['tecla =', '.lancamento-tecla.igual', '.ds-tecla-igual', ['_w', '_h', 'backgroundColor', 'color']],
  ['teclado', '.lancamento-teclado', '.ds-teclado', ['_w', '_h', 'gridTemplateColumns']],
  ['Notas e Moedas', '.lancamento-calc-tipos .compras-chip', '.ds-calc-tipo', ['_w', '_h', 'borderTopLeftRadius', 'backgroundColor']],
  ['legenda', '.lancamento-calc-legenda', '.ds-calc-legenda', ['fontSize', 'lineHeight', 'textAlign']],
  ['valor', '.lancamento-valor-numero', '.ds-valor-numero', ['fontSize', 'fontWeight', 'lineHeight']],
];
await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => localStorage.setItem('cicluz-tema', 'luz'));
await p.goto(api.url + SITE.replace('preenchimento', 'financeiro'), { waitUntil: 'load' });
await p.locator('.lancamento-valor-tela:visible').first().waitFor({ timeout: 60000 });
await p.waitForTimeout(500);
await p.locator('.lancamento-valor-tela:visible').first().click();
await p.mouse.move(0, 0);
const calcSite = await medir(CALC.map(([n, s, , pr]) => [n, s, pr]));
await p.goto(api.url + '/novo/pecas-design-system?modelo=lancamento', { waitUntil: 'load' });
const telaValor = p.getByRole('button', { name: /Valor do lançamento: R\$ 0,00\. Abrir a calculadora/ });
await telaValor.click();
await p.mouse.move(0, 0);
const calcReact = await medir(CALC.map(([n, , s, pr]) => [n, s, pr]).map(([n, s, pr]) => [n, s, pr.map((k) => k)]));
const difCalc = [];
for (const [nome] of CALC) {
  const igual = JSON.stringify(calcSite[nome]) === JSON.stringify(calcReact[nome]);
  console.log((igual ? 'ok  ' : 'DIF ') + `${nome}: React ${JSON.stringify(calcReact[nome])}${igual ? '' : ' x site ' + JSON.stringify(calcSite[nome])}`);
  if (!igual) difCalc.push(nome);
}
ok(difCalc.length === 0, 'Calculadora igual à do site (diferentes: ' + difCalc.join(', ') + ')');
const t = (texto) => p.locator('.ds-teclado').getByRole('button', { name: texto, exact: true });
for (const k of ['2', '0', '0', '0']) await t(k).click();
await p.getByRole('button', { name: 'Multiplicar' }).click();
await t('5').click();
ok((await p.locator('.ds-valor-numero').textContent()) === 'R$ 20,00 × 5', 'O visor mostra o termo: R$ 20,00 × 5');
await p.locator('.ds-calc-tipo', { hasText: 'Notas' }).click();
for (const k of ['5', '0']) await t(k).click();
await tocarNoMeio(p.getByRole('button', { name: 'Salvar', exact: true }));
ok((await p.locator('.aviso-ok').textContent()).includes('Clique em = para fechar o valor.'), 'Salvar sem o "=" pede para fechar o valor');
await p.locator('.ds-valor-tela').click({ force: true });
if (!(await p.locator('.ds-calc').count())) await p.locator('.ds-valor-tela').click();
await p.locator('.ds-calc-tipo', { hasText: 'Moedas' }).click();
await p.getByRole('button', { name: 'Fechar o total' }).click();
ok((await p.locator('.ds-valor-resumo').textContent()) === 'R$ 100,00 notas + R$ 0,50 moedas = R$ 100,50' && await p.locator('.ds-calc').count() === 0, 'Notas e Moedas somam, o "=" fecha a conta e a calculadora');
await tocarNoMeio(p.getByRole('button', { name: 'Salvar', exact: true }));
ok((await p.locator('.aviso-ok').textContent()).includes('100,50'), 'Salvar com o valor fechado');
const hora = p.getByRole('textbox', { name: 'Horário' });
await hora.fill('0930');
ok((await hora.inputValue()) === '09:30', 'Hora: os dois-pontos entram sozinhos');
await hora.fill('2575');
ok(await p.getByRole('alert').filter({ hasText: 'Hora que não existe' }).count() === 1, 'Hora que não existe avisa');
for (const largura of [320, 1024]) {
  await p.setViewportSize({ width: largura, height: 800 });
  await p.goto(api.url + '/novo/pecas-design-system?modelo=lancamento', { waitUntil: 'load' });
  await p.locator('.ds-valor-tela').click();
  const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(sobra <= 0, `Modelo de lançamento com a calculadora aberta sem rolagem lateral: ${largura}px (${sobra})`);
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações das peças do Design System passaram.`);
