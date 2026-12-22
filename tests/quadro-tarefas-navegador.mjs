// Desenvolvimento do Sistema › Equipe de Desenvolvedores: Quadro de Tarefas e Processo de Desenvolvimento (o protótipo visual, em React desde
// a migração frente 2, entrega 25, 22/12/2026) no navegador, com a API de verdade (Playwright + Chromium + Postgres limpo): os cartões
// abrem as telas novas com o Voltar para os cartões do grupo; o quadro abre recolhido, expande, filtra; o check duplo (a máquina primeiro,
// o manual depois) pelo "envio de código" simulado; a verificação da máquina; a troca de responsável; a tela nova simulada entra no quadro;
// o painel do processo soma os passos; o protótipo antigo saiu; 320/390/1024 claro e escuro sem rolagem lateral.
// Rodar: node tests/quadro-tarefas-navegador.mjs  (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, {});
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());

const GRUPO = '#/desenvolvimento-do-sistema/equipe-de-desenvolvedores';
for (const [cartao, rota, titulo] of [['desenvolvimento-quadro', 'quadro-tarefas', 'Quadro de Tarefas'], ['desenvolvimento-processo', 'processo-desenvolvimento', 'Processo de Desenvolvimento']]) {
  await p.goto(api.url + '/index.html' + GRUPO + '/' + cartao, { waitUntil: 'load' });
  await p.waitForURL(new RegExp('/novo/' + rota + '\\?volta='), { timeout: 60000 });
  ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, `O cartão ${titulo} abre a tela nova e o Voltar aponta para a Equipe de Desenvolvedores`);
  await p.getByRole('heading', { level: 1, name: titulo }).waitFor({ timeout: 30000 });
  ok((await p.locator('.tela-topo p').textContent()) === 'Desenvolvimento do Sistema · Equipe de Desenvolvedores' && await p.locator('.tela-selo svg').count() === 1, `${titulo}: o caminho e o desenho do cartão no cabeçalho`);
  ok((await p.locator('.qt-aviso-prototipo').textContent()).includes('Protótipo visual.'), `${titulo}: o aviso de protótipo (nada é salvo)`);
}

// Processo de Desenvolvimento: o geral e as seis fases.
ok(await p.locator('.qt-fase').count() === 6 && /^\d+%$/.test(await p.locator('.qt-geral-topo b').textContent()), 'Processo: o percentual geral e as seis fases');
const geralAntes = await p.locator('.qt-geral-topo span').textContent();

// Quadro: abre recolhido (só os menus do primeiro plano), expande e filtra.
await p.goto(api.url + '/novo/quadro-tarefas', { waitUntil: 'load' });
await p.locator('.qt-tabela').waitFor({ timeout: 30000 });
ok(await p.locator('tr.qt-grupo-linha').count() === 6 && await p.locator('tr.qt-tela-linha').count() === 0, 'Quadro: abre recolhido, com os 6 menus do primeiro plano');
await p.getByRole('button', { name: 'Expandir tudo' }).click();
ok(await p.locator('tr.qt-tela-linha').count() > 50, 'Expandir tudo mostra as telas: ' + await p.locator('tr.qt-tela-linha').count());
await p.locator('#q-menu').selectOption('ret');
ok(await p.locator('tr.qt-grupo-linha').count() === 1 && (await p.locator('tr.qt-grupo-linha').textContent()).includes('Saídas · Retiradas / Investimentos'), 'O filtro de menu deixa só RET');

// Check duplo: sem a máquina, o manual fica travado; o envio aprovado libera; marcar conclui a fase.
const manual = (estado) => p.getByRole('button', { name: `Fase 1, Telas novas (React + TypeScript), RET - Retiradas: manual ${estado}` }).first();
ok(await manual('bloqueado, a máquina precisa estar verde').isDisabled(), 'Fase 1 de RET - Retiradas: manual travado com a máquina sem rodar');
await p.getByRole('button', { name: 'Um envio de código' }).click();
const dlg = p.locator('dialog.qt-dlg[open]');
await dlg.getByLabel('Menu').selectOption({ label: 'Saídas · Retiradas / Investimentos' });
await dlg.getByRole('button', { name: 'Simular envio' }).click();
await p.locator('.qt-acao-aviso', { hasText: 'A máquina aprovou a fase 1 de “RET - Retiradas”' }).waitFor({ timeout: 10000 });
ok(await dlg.count() === 0, 'O envio de código aprovado fecha a janela e avisa');
await manual('pendente, pode marcar').click();
ok(await manual('feito').count() === 1, 'Com a máquina verde, o manual marca e a fase fica concluída');
await p.getByRole('button', { name: /Fase 1, Telas novas \(React \+ TypeScript\), RET - Retiradas: máquina verde/ }).first().click();
ok((await dlg.locator('.qt-dlg-info').first().textContent()).includes('todos os itens passaram') && await dlg.locator('.qt-verif-item').count() === 6, 'A verificação da máquina mostra os 6 itens da fase 1');
await dlg.getByRole('button', { name: 'Fechar' }).click();

// Troca de responsável da tela.
await p.getByRole('button', { name: 'Trocar o responsável da tela RET - Retiradas (hoje Zé)' }).first().click();
await dlg.getByLabel('Novo responsável').selectOption('Marcos');
await dlg.getByRole('button', { name: 'Trocar' }).click();
ok(await p.getByRole('button', { name: 'Trocar o responsável da tela RET - Retiradas (hoje Marcos)' }).count() === 1, 'A troca de responsável vale só para aquela tela');

// O sistema cria uma tela: entra sozinha no quadro, em destaque.
await p.getByRole('button', { name: 'Uma tela nova' }).click();
await dlg.getByLabel('Menu').selectOption({ label: 'Saídas · Retiradas / Investimentos' });
await dlg.getByRole('button', { name: 'Simular criação' }).click();
ok((await dlg.locator('.qt-dlg-erro').textContent()) === 'Informe o nome da tela.', 'Tela nova sem nome: o aviso dentro da janela');
await dlg.getByLabel('Nome da tela').fill('RET - Teste do protótipo');
await dlg.getByRole('button', { name: 'Simular criação' }).click();
ok(await p.locator('tr.qt-tela-linha.qt-destaque', { hasText: 'RET - Teste do protótipo' }).count() === 1, 'A tela nova entra no quadro em destaque');

// Telas estreitas: cada tela vira um cartão; nada rola para o lado.
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    for (const rota of ['quadro-tarefas', 'processo-desenvolvimento']) {
      await p.goto(api.url + '/novo/' + rota, { waitUntil: 'load' });
      await p.locator('.qt-quadro').waitFor({ timeout: 30000 });
      if (rota === 'quadro-tarefas') await p.getByRole('button', { name: 'Expandir tudo' }).click();
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(sobra <= 0, `Sem rolagem lateral: ${rota} ${largura}px ${tema} (${sobra})`);
    }
  }
}
ok(geralAntes.includes('passos concluídos (máquina + manual)'), 'Processo: o texto do geral');

await p.goto(api.url + '/index.html', { waitUntil: 'load' });
ok(await p.evaluate(() => !document.getElementById('quadro-tarefas-view') && !document.querySelector('iframe.quadro-moldura')), 'O quadro antigo (iframe do protótipo) saiu do site');
const antigo = await p.request.get(api.url + '/prototipo-quadro/index.html');
ok(antigo.status() === 404 || !(await antigo.text()).includes('Quadro de Tarefas · protótipo visual'), 'A página antiga do protótipo saiu');

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações do Quadro de Tarefas passaram.`);
