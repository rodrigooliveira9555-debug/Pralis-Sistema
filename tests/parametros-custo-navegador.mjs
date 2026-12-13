// MER - Parâmetros de Custo (tela nova em React, migração entrega 1, 08/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): o cartão do site abre a tela nova, a cópia única do documento antigo, a regra na tela,
// salvar, a Produção do site lendo do servidor e larguras 320/390/1024 nos temas claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/parametros-custo-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

// O que a tela antiga tinha guardado no documento da Produção (com a equipe, que continua no documento).
const PRODUCAO = { versao: 1, produtos: [], fichas: [], agendas: [], ocorrencias: [], pedidos: [], ordens: [], ingredientes: [], locaisProducao: [],
  parametros: { horasMes: 220, encargosPct: 80, precoKwh: 0.95, precoGasKg: null, equipe: { PADEIRO: 2 } } };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-producao-v1': PRODUCAO });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const campo = (rotulo) => p.getByLabel(rotulo, { exact: true });
const HORAS = 'Horas de trabalho por mês (h)';
const ENCARGOS = 'Encargos sobre a folha (%)';
const KWH = 'Preço do kWh (R$)';
const GAS = 'Preço do kg de gás (R$)';

/* ---------- 1) O cartão do site abre a tela nova; a cópia do documento chegou ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducao && typeof menuBack === 'function', null, { timeout: 60000 });
await p.evaluate(() => menuBack(3, 'Cadastros Geral Produção')());
ok(await p.locator('#sector-content .section-card', { hasText: 'MER - Parâmetros de Custo' }).count() === 1, 'O cartão MER - Parâmetros de Custo continua em Cadastros Geral Produção');
// O cartão chama CicluzProducao.abrir('custos') (o menu principal pode estar aberto por cima nesta largura).
await p.evaluate(() => CicluzProducao.abrir('custos'));
await p.waitForURL(/\/novo\/parametros-custo\?volta=/, { timeout: 30000 });
await campo(HORAS).waitFor({ timeout: 30000 });
ok(true, 'Cadastros Geral Produção → MER - Parâmetros de Custo abre a tela nova (/novo/parametros-custo)');
ok(await campo(HORAS).inputValue() === '220' && await campo(ENCARGOS).inputValue() === '80' && await campo(KWH).inputValue() === '0,95' && await campo(GAS).inputValue() === '',
  'O que estava no documento chegou (cópia única): 220 h, 80%, R$ 0,95 o kWh e o gás vazio');
ok(await p.getByText(/Trazido do cadastro anterior em/).count() === 1, 'A tela diz que os números vieram do cadastro anterior');
ok(await p.getByRole('heading', { name: 'Como o custo da ficha é calculado' }).count() === 1 && await p.getByText('Mão de obra = tempo de equipe', { exact: false }).count() === 1, 'As fórmulas aparecem embaixo');

/* ---------- 2) A regra na tela (a mesma do servidor) ---------- */
await campo(HORAS).fill('0');
await campo(KWH).fill('0,12345');
await campo(GAS).fill('abc');
await p.getByRole('button', { name: 'Salvar parâmetros' }).click();
await p.getByText('Confira os campos marcados.').waitFor();
ok(await p.getByText('As horas por mês devem ser maiores que zero.').count() === 1, 'Horas zero: recusado no campo');
ok(await p.getByText('Preço do kWh: até 4 casas depois da vírgula.').count() === 1, 'kWh com 5 casas: recusado no campo');
ok(await p.getByText('Preço do kg de gás: informe um número.').count() === 1, 'Texto no gás: recusado no campo');

/* ---------- 3) Salvar; reabrir mostra o salvo ---------- */
await campo(HORAS).fill('210');
await campo(KWH).fill('0.9512'); // ponto também vale como vírgula aqui
await campo(GAS).fill('8,5');
await p.getByRole('button', { name: 'Salvar parâmetros' }).click();
await p.getByText('Parâmetros salvos.').waitFor({ timeout: 30000 });
const servidor = await p.evaluate(async () => (await (await fetch('/api/producao/parametros-custo', { credentials: 'same-origin' })).json()).data);
ok(servidor.horasMes === 210 && servidor.encargosPct === 80 && servidor.precoKwh === 0.9512 && servidor.precoGasKg === 8.5 && servidor.versao === 2, 'Salvo no servidor (versão 2): ' + JSON.stringify(servidor));
await p.reload({ waitUntil: 'load' });
await campo(HORAS).waitFor();
ok(await campo(HORAS).inputValue() === '210' && await campo(KWH).inputValue() === '0,9512' && await campo(GAS).inputValue() === '8,5', 'Reaberta, a tela mostra o que foi salvo');
ok(await p.getByText(/Última alteração em/).count() === 1, 'Depois de salvar, mostra a última alteração');

/* ---------- 4) Os números do custo são só do servidor (contas da ficha técnica, Bloco C, C3); o documento antigo não mudou ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducaoDados && window.CicluzProducaoServico, null, { timeout: 60000 });
const lidos = await p.evaluate(() => ({ porta: typeof window.CicluzParametrosCustoApi, custo: typeof CicluzProducaoServico.custoDaFicha, equipe: CicluzProducaoDados.parametros().equipe }));
ok(lidos.porta === 'undefined' && lidos.custo === 'undefined' && lidos.equipe && lidos.equipe.PADEIRO === 2, 'O site não guarda mais cópia dos números do custo (a conta é do servidor) e a equipe continua a do documento: ' + JSON.stringify(lidos));const doc = await p.evaluate(async () => (await (await fetch('/api/documentos?chaves=cicluz-producao-v1', { credentials: 'same-origin' })).json()).data);
const producao = JSON.parse(doc.documentos.find((i) => i.chave === 'cicluz-producao-v1').valor);
ok(producao.parametros.horasMes === 220 && producao.parametros.precoKwh === 0.95, 'O documento antigo ficou como estava (nada é apagado)');
ok(await p.evaluate(() => !document.getElementById('producao-custos') && typeof CicluzProducaoServico.salvarParametros === 'undefined'), 'A tela antiga e o salvar dela saíram (um caminho só)');

/* ---------- 5) Voltar sem vai e volta (achado em 08/12/2026: o "voltar" apontava para a própria tela, que reabria a tela nova) ---------- */
const GRUPO = '#/saidas-mercadorias/cadastros-geral-producao';
await p.goto(api.url + '/index.html' + GRUPO + '/producao-custos', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/parametros-custo\?volta=/, { timeout: 30000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O "Voltar ao sistema" aponta para os cartões de Cadastros Geral Produção, não para a própria tela');
await campo(HORAS).waitFor();
await p.getByRole('link', { name: 'Voltar ao sistema' }).click();
await p.waitForURL((u) => u.pathname === '/index.html' && u.hash === GRUPO, { timeout: 30000 });
await p.waitForTimeout(1500);
ok(new URL(p.url()).pathname === '/index.html', 'Voltar ao sistema fica no site (não reabre a tela nova)');
await p.evaluate(() => CicluzProducao.abrir('custos'));
await p.waitForURL(/\/novo\/parametros-custo/, { timeout: 30000 });
await p.goBack({ waitUntil: 'load' });
await p.waitForTimeout(1500);
ok(new URL(p.url()).pathname === '/index.html' && new URL(p.url()).hash === GRUPO, 'O voltar do navegador também cai nos cartões do grupo: ' + p.url());

/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/parametros-custo', { waitUntil: 'load' });
    await campo(HORAS).waitFor({ timeout: 30000 });
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input')).fontSize));
    ok(sobra <= 0 && fonte >= 16, `Sem rolagem lateral e campo com 16 px: parametros-custo ${largura}px ${tema} (sobra ${sobra}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Parâmetros de Custo passaram.`);
