// Verificação de navegador do módulo Compras (Playwright + Chromium, isolado, sem dados reais).
// Rodar: npm run test:telas
// 1) Fluxo completo pela interface: agenda → pedido → envio → resposta na página do fornecedor
//    → decisão na cotação → recebimento → estoque.
// 2) Matriz de layout: todas as telas de Compras em 320, 390 e 1024 px, temas claro e escuro:
//    sem erro de página, sem rolagem lateral, cabeçalho e um único rodapé visíveis.
import { abrirNavegador } from './navegador.mjs';
import assert from 'node:assert/strict';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const { servidor, url } = await iniciar();
const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };

async function abrirPagina(largura) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 844 } });
  // Porteiro da main (base/sessao/porteiro.ts): sessão de aba de teste, sem chaves sincronizadas.
  await contexto.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => erros.push(largura + 'px: ' + e.message));
  await pagina.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pagina.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await pagina.goto(url, { waitUntil: 'load' });
  await pagina.waitForFunction(() => window.CicluzCompras && window.CicluzComprasDados);
  // Contas fictícias da empresa (sem servidor não há Pessoas com Acesso; as pessoas de teste saíram, P-46).
  await pagina.evaluate(() => { CicluzAgendaDados.pessoas = () => [{ id: 'conta-jose', nome: 'José (teste)' }, { id: 'conta-rodrigo', nome: 'Rodrigo (teste)' }, { id: 'conta-ana', nome: 'Ana (teste)' }]; });
  await pagina.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return pagina;
}
// Janela no padrão do Design System: o ✓ do cabeçalho da folha (quando há uma por cima) ou o Salvar da própria janela.
const salvarJanela = async (janela) => { const folha = janela.page().locator('.compras-dialogo-folha .compras-folha-botao.confirmar').last(); if (await folha.count()) await folha.click(); else await janela.locator('.people-save-control').click(); };
const clicarTexto = (pagina, seletor, texto) => pagina.locator(seletor, { hasText: texto }).first().click();
const dialogo = (pagina) => pagina.locator('dialog.compras-dialog[open]').last();

/* ---------- 1) Fluxo pela interface ---------- */
{
  const p = await abrirPagina(1024);
  // Menu de Mercadorias (vídeo do Rodrigo, 06/11/2026): sem o item "Compras (revisar)"; rotina em Lançamentos,
  // cadastros em Cadastros Geral, estoque e contagem em Estoques; o agendamento abre os Lançamentos (Zé, 23/11/2026);
  // submenu API por último em todas as origens (escolha do Rodrigo, main c5df814).
  const subMercadorias = await p.evaluate(() => sections[3][1].join('|'));
  ok(subMercadorias === 'Lançamentos|Lançamentos Produção|Relatórios|Cadastros Geral|Cadastros Geral Produção|Estoques|Pastas Documentos|API', 'Mercadorias sem "Compras (revisar)": ' + subMercadorias);
  const cardsDe = async (sub) => { await p.evaluate((x) => menuBack(3, x)(), sub); return p.locator('#sector-content .section-card b').allTextContents(); };
  const lanc = await cardsDe('Lançamentos');
  ok(lanc.join('|') === 'MER - Mercadorias|MER - Agenda de Pedidos|MER - Pedido de Compra|MER - Cotação por Fornecedor|MER - Pedidos a Receber', 'Lançamentos: agenda → pede → cota → recebe: ' + lanc.join('|'));
  const cad = await cardsDe('Cadastros Geral');
  ok(cad.join('|') === 'MER - Grupos de Mercadorias|MER - Fornecedores|MER - Produtos|Unidades de Medida|MER - Catálogo e Preço-Base', 'Cadastros Geral com o Catálogo e Preço-Base: ' + cad.join('|'));
  ok((await cardsDe('Estoques')).join('|') === 'MER - Grupo Mercadorias|MER - Contagem de Estoque', 'Estoques com o estoque e a contagem');
  ok(await p.locator('#sector-content .card-inherited-icon.revisar').count() === 0, 'Nenhuma exclamação de revisar nas linhas de Mercadorias');
  const agendaBotao = await p.evaluate(() => [...document.querySelectorAll('.nav button')].map((b) => b.textContent.trim()).filter((t) => t.includes('Agenda de Pedidos')));
  ok(agendaBotao.length === 0, 'O agendamento saiu do menu Agenda (um caminho só, pelos Lançamentos): ' + agendaBotao.join());

  // "+" fixo do menu rápido aciona a criação da tela (header-add-circle)
  // MER - Produtos: o cartão abre a lista na tela nova (React, /novo/produtos), com a volta para o menu. O cadastro e o "Novo
  // produto" moram lá (tests/produtos-servidor-navegador.mjs e produto-react-navegador.mjs).
  {
    await p.evaluate(() => menuBack(3, 'Cadastros Geral')());
    // A ida é barrada aqui (o teste segue nesta página): basta ver que o cartão pediu o endereço certo.
    await p.route('**/novo/produtos**', (r) => r.fulfill({ status: 204 })); // 204: o navegador fica na página
    const [pedido] = await Promise.all([p.waitForRequest(/\/novo\/produtos\?volta=/, { timeout: 15000 }), p.locator('#sector-content .section-card', { hasText: 'MER - Produtos' }).click()]);
    await p.unroute('**/novo/produtos**');
    ok(new URL(pedido.url()).searchParams.get('volta').startsWith('/'), 'Cartão MER - Produtos abre a lista na tela nova (/novo/produtos), com a volta para o site');
  }
  // O botão de cadastrar fica no cartão da lista (Fornecedores 15/11, Unidades 18/11 e, no Design System de 11/12/2026, as telas de Compras).
  // Unidades de Medida é tela nova (React, /novo/unidades-medida, migração entrega 11, 21/12/2026): o cartão leva para lá; a tela é testada em
  // tests/unidades-medida-navegador.mjs.
  // (A ida de verdade, com a volta, é conferida lá; aqui só o destino, sem sair da página.)
  const destinoUnidades = await p.evaluate(() => { const U = CicluzComprasUI; const ida = U.abrirTelaNova; let destino = ''; U.abrirTelaNova = (c) => { destino = c; }; try { CicluzCompras.abrir('unidades'); } finally { U.abrirTelaNova = ida; } return destino; });
  ok(destinoUnidades === '/novo/unidades-medida', 'Unidades de Medida: o cartão abre a tela nova (' + destinoUnidades + ')');
  // MER - Catálogo e Preço-Base é tela nova (React, /novo/catalogo-preco-base, migração entrega 12): o cartão leva para lá.
  const destinoCatalogo = await p.evaluate(() => { const U = CicluzComprasUI; const ida = U.abrirTelaNova; let destino = ''; U.abrirTelaNova = (c) => { destino = c; }; try { CicluzCompras.abrir('cadastro'); } finally { U.abrirTelaNova = ida; } return destino; });
  ok(destinoCatalogo === '/novo/catalogo-preco-base', 'MER - Catálogo e Preço-Base: o cartão abre a tela nova (' + destinoCatalogo + ')');
  // MER - Contagem de Estoque e MER - Grupo Mercadorias (o estoque e o extrato) são telas novas (React, /novo/contagem-estoque e
  // /novo/estoque-mercadorias, migração entrega 13): os cartões levam para lá; as telas são testadas em tests/contagem-estoque-navegador.mjs.
  // MER - Agenda de Pedidos também (React, /novo/agenda-pedidos, migração entrega 14): testada em tests/agenda-pedidos-navegador.mjs.
  for (const [tela, destino] of [['fornecedores', '/novo/fornecedores'], ['fornecedores-des', '/novo/fornecedores-servico'], ['cotacao', '/novo/cotacao'], ['conferencias', '/novo/contagem-estoque'], ['estoque', '/novo/estoque-mercadorias'], ['solicitacao', '/novo/pedido-compra'], ['pedidos', '/novo/pedidos-receber'], ['agendamento', '/novo/agenda-pedidos']]) {
    const ida = await p.evaluate((n) => { const U = CicluzComprasUI; const original = U.abrirTelaNova; let d = ''; U.abrirTelaNova = (c) => { d = c; }; try { CicluzCompras.abrir(n); } finally { U.abrirTelaNova = original; } return d; }, tela);
    ok(ida === destino, 'O cartão ' + tela + ' abre a tela nova (' + ida + ')');
  }
  // MER e DES - Fornecedores: tela nova (React), testada em tests/fornecedores-navegador.mjs e tests/fornecedor-link-navegador.mjs. Aqui ficam só
  // as passagens do dado antigo que o site ainda faz ao abrir.
  ok(await p.evaluate(() => CicluzComprasDados.fornecedor('f-ambev').ramo === 'Bebidas' && !CicluzComprasDados.dados.fornecedores.some((f) => 'categoria' in f)), 'O texto livre antigo virou o ramo');
  ok(await p.evaluate(() => CicluzComprasDados.dados.fornecedores.every((f) => ((f.categorias || []).join() === 'produto') === (CicluzComprasDominio.vinculosComProdutos(CicluzComprasDados.dados, f.id) > 0))), 'Fornecedor antigo ligado a produto virou Produto; sem vínculo, fica sem categoria');
  // (MER - Catálogo e Preço-Base e o estoque com o Extrato completo são telas novas: React, testadas em tests/catalogo-preco-base-navegador.mjs
  // e tests/contagem-estoque-navegador.mjs.)
  // (MER - Pedidos a Receber também: tela nova desde a entrega 16, tests/pedidos-receber-navegador.mjs.)
  // O fluxo do pedido (agenda, pedido, cotação, página do fornecedor e recebimento) é todo de telas novas, com o servidor:
  // tests/agenda-pedidos-navegador.mjs, pedido-compra-navegador.mjs, cotacao-navegador.mjs e pedidos-receber-navegador.mjs.

  // Cartão de etapas com anel (modelo B, Rodrigo 11/12/2026): PILOTO só no cadastro de cliente.
  await p.evaluate(() => CicluzComprasClientes.abrir());
  await p.locator('.view.show .compras-titulo-botao', { hasText: 'Novo Cliente' }).first().click();
  const dcli = p.locator('dialog.compras-dialog[open]').last();
  await dcli.locator('.compras-tipo-cab', { hasText: 'PJ' }).click();
  const okTipo = p.locator('.compras-dialogo-folha .compras-folha-botao.confirmar').last(); if (await okTipo.count()) await okTipo.click();
  ok((await dcli.locator('.stepper-anel .stepper-cartao-selo').textContent()).includes('Etapa 1 de') && await dcli.locator('.stepper-anel .stepper-cartao-num').count() > 1 && await dcli.locator('.stepper-cartao-barra').count() === 0, 'Cadastro de cliente com o cartão de etapas modelo B (selo, bolinhas numeradas, sem barrinhas)');
  await dcli.evaluate((d) => d.close());


  // O recebimento (Recebi tudo, em caixa, a devolução) é a MER - Pedidos a Receber, tela nova desde a entrega 16 (React, /novo/pedidos-receber;
  // tests/pedidos-receber-navegador.mjs): o pedido "Comprado" acima é o que ela recebe.
  await p.close();
}

/* ---------- 2) Matriz de layout ---------- */
// MER - Produtos, Unidades de Medida, Catálogo e Preço-Base, Contagem de Estoque, o estoque, a Agenda de Pedidos e o Pedido de Compra são telas
// novas (React, /novo/...): as larguras delas são conferidas em tests/produtos-servidor-navegador.mjs, tests/unidades-medida-navegador.mjs,
// tests/catalogo-preco-base-navegador.mjs, tests/contagem-estoque-navegador.mjs, tests/agenda-pedidos-navegador.mjs,
// tests/pedido-compra-navegador.mjs e tests/pedidos-receber-navegador.mjs.
// Sobrou no site antigo o VND - Clientes (e o MER - Fornecedores é /novo/fornecedores desde 22/12/2026).
const telas = ['clientes-vnd'];
let combinacoes = 0;
for (const largura of [320, 390, 1024]) {
  const p = await abrirPagina(largura);
  for (const escuro of [false, true]) {
    await p.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const t of telas) {
      await p.evaluate((nome) => CicluzCompras.abrir(nome), t);
      await p.waitForTimeout(80);
      const m = await p.evaluate(() => {
        const v = document.querySelector('.view.show');
        const visivel = (el) => el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none';
        return {
          id: v && v.id,
          lateral: document.documentElement.scrollWidth - innerWidth,
          cabecalho: visivel(v && v.querySelector('.head')),
          rodapes: v ? [...v.querySelectorAll('.people-bottom-header')].filter(visivel).length : 0,
        };
      });
      const rotulo = t + ' ' + largura + 'px ' + (escuro ? 'escuro' : 'claro');
      ok(m.id === 'vnd-clientes', 'Tela aberta: ' + rotulo);
      ok(m.lateral <= 0, 'Sem rolagem lateral: ' + rotulo + ' (' + m.lateral + 'px)');
      ok(m.cabecalho, 'Cabeçalho visível: ' + rotulo);
      ok(m.rodapes === 1, 'Um rodapé: ' + rotulo + ' (' + m.rodapes + ')');
      combinacoes++;
    }
  }
  await p.close();
}

await navegador.close();
servidor.close();
assert.deepEqual(erros, [], 'Erros de página: ' + erros.join(' | '));
console.log(verificacoes + ' verificações de Compras no navegador passaram (fluxo + ' + combinacoes + ' combinações de tela × largura × tema)');
