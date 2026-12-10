// MER - Locais de Produção (tela nova em React, migração entrega 2, 08/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova, a cópia única do documento antigo, cadastrar, editar e
// excluir cozinhas, a regra por vínculo, a equipe, a Produção do site lendo do servidor e larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/locais-producao-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

// Documento do Compras completo, como o real: o Compras do site antigo troca um documento sem as listas dele pelos dados de exemplo
// e, ao salvar, manda por cima do servidor (achado em 08/12/2026; correção à parte).
const LISTAS_COMPRAS = ['fornecedores', 'produtos', 'catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const COMPRAS = { versao: 1, ...Object.fromEntries(LISTAS_COMPRAS.map((c) => [c, []])), empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }, { id: 'emp-f', nomeFantasia: 'Filial Teste', vinculo: 'filial' }] };
const ARVORE = { tree: [{ id: 'a-loja', name: 'LOJA', children: [{ id: 's-cozinha', name: 'COZINHA', children: [] }, { id: 's-padaria', name: 'PADARIA', children: [] }] }], history: [] };
const PRODUCAO = {
  versao: 1, produtos: [], fichas: [], agendas: [], ocorrencias: [], pedidos: [], ordens: [], ingredientes: [],
  locaisProducao: [{ id: 'lp-central', nome: 'Cozinha Central', localId: 's-cozinha', empresaId: 'emp-m', modelo: 'unificada', atende: ['emp-m', 'emp-f'], ativo: true }],
  parametros: { regrasVinculo: { grupo: 'compra_venda' }, equipe: { PADEIRO: 2 } },
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS, 'cicluz-location-tree-v1': ARVORE, 'cicluz-producao-v1': PRODUCAO });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const linha = (texto) => p.getByRole('list', { name: 'Locais de produção' }).locator('.item', { hasText: texto });
const regra = (texto) => p.getByRole('list', { name: 'Regra por vínculo' }).locator('.item', { hasText: texto });
const pessoa = (texto) => p.getByRole('list', { name: 'Equipe da produção' }).locator('.item', { hasText: texto });
const aviso = () => p.locator('.aviso').first().textContent();
const salvar = () => p.getByRole('button', { name: 'Salvar', exact: true }).click();

/* ---------- 1) O cartão do site abre a tela nova; a cópia do documento chegou ---------- */
const GRUPO = '#/saidas-mercadorias/cadastros-geral-producao';
await p.goto(api.url + '/index.html' + GRUPO + '/producao-locais', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/locais-producao\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão abre a tela nova e o Voltar aponta para os cartões do grupo');
await linha('Cozinha Central').waitFor({ timeout: 30000 });
ok((await linha('Cozinha Central').textContent()).includes('LOJA › COZINHA') && (await linha('Cozinha Central').textContent()).includes('atende Matriz Teste, Filial Teste'), 'A cozinha do documento chegou (cópia única), com onde fica e quem atende: ' + await linha('Cozinha Central').textContent());
ok((await regra('Empresa do mesmo grupo').textContent()).includes('Compra e venda') && (await regra(/^Matriz/).textContent()).includes('Transferência interna') && (await regra('Associado').textContent()).includes('A definir'), 'Regra por vínculo: a do documento por cima do padrão; o resto, padrão ou a definir');
ok((await pessoa('PADEIRO').textContent()).includes('2 pessoas'), 'A equipe do documento chegou');

/* ---------- 2) Cadastrar: a regra na tela e no servidor ---------- */
await p.getByRole('button', { name: 'Novo local', exact: true }).click();
await p.getByLabel('Nome', { exact: true }).fill('cozinha  central');
await p.getByRole('button', { name: 'Onde fica', exact: true }).click();
await p.locator('dialog.janela[open] label.arvore-item', { hasText: 'PADARIA' }).click();
await salvar();
await p.getByText('Já existe um local de produção com o nome "cozinha  central".').waitFor({ timeout: 15000 });
ok(true, 'Nome repetido (caixa e espaços diferentes) é recusado pelo servidor');
await p.getByLabel('Nome', { exact: true }).fill('Cozinha da Filial');
await p.getByRole('radio', { name: /^Unificada/ }).click();
await salvar();
await p.getByText('Marque as unidades que esta cozinha atende.').waitFor({ timeout: 15000 });
ok(true, 'Unificada sem unidades marcadas é recusada');
await p.getByRole('radio', { name: /^Individual/ }).click();
await p.getByLabel('Unidade (empresa) dona da cozinha').selectOption('emp-f');
await salvar();
await p.getByText('Cozinha da Filial salvo.').waitFor({ timeout: 15000 });
ok((await linha('Cozinha da Filial').textContent()).includes('Filial Teste') && (await linha('Cozinha da Filial').textContent()).includes('Individual'), 'Cozinha individual cadastrada, com a unidade dona');

/* ---------- 3) Editar (inativar), regra por vínculo e equipe ---------- */
await p.getByRole('button', { name: 'Editar Cozinha da Filial' }).click();
await p.getByRole('switch', { name: 'Este local está ativo?' }).click();
await salvar();
await p.getByText('Cozinha da Filial salvo.').waitFor({ timeout: 15000 });
ok((await linha('Cozinha da Filial').textContent()).includes('inativo'), 'Editar e inativar a cozinha');
await p.getByRole('button', { name: 'Editar regras' }).click();
await p.getByLabel('Empresa do mesmo grupo', { exact: true }).selectOption('transferencia');
await p.getByLabel('Associado', { exact: true }).selectOption('compra_venda');
await salvar();
await p.getByText('Regras salvas.').waitFor({ timeout: 15000 });
ok((await regra('Empresa do mesmo grupo').textContent()).includes('Transferência interna') && (await regra('Associado').textContent()).includes('Compra e venda'), 'Regra por vínculo gravada');
await p.getByRole('button', { name: 'Editar equipe' }).click();
await p.getByLabel('PADEIRO', { exact: true }).fill('3');
await salvar();
await p.getByText('Equipe salva.').waitFor({ timeout: 15000 });
ok((await pessoa('PADEIRO').textContent()).includes('3 pessoas'), 'Equipe gravada (3 padeiros)');

/* ---------- 4) Excluir: confirma com o segundo toque ---------- */
await p.getByRole('button', { name: 'Excluir Cozinha da Filial' }).click();
await p.getByText('Toque em Excluir de novo para confirmar.', { exact: false }).waitFor();
await p.getByRole('button', { name: 'Excluir Cozinha da Filial' }).click();
await p.getByText('Local de produção excluído.').waitFor({ timeout: 15000 });
ok(await linha('Cozinha da Filial').count() === 0 && await linha('Cozinha Central').count() === 1, 'Excluir pede o segundo toque e exclui a cozinha sem uso');

/* ---------- 5) A Produção do site lê do servidor; o documento antigo não mudou ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzLocaisProducaoApi && window.CicluzProducaoDados && window.CicluzProducaoServico, null, { timeout: 60000 });
const lidos = await p.evaluate(async () => {
  await CicluzLocaisProducaoApi.atualizar();
  const l = CicluzProducaoDados.localProducao('lp-central');
  return { l, todos: CicluzProducaoDados.locaisProducao().length, grupo: CicluzProducaoServico.regrasVinculo().grupo, equipe: CicluzProducaoDados.parametros().equipe };
});
ok(lidos.l && lidos.l.empresaId === 'emp-m' && lidos.l.atende.join() === 'emp-m,emp-f' && lidos.todos === 1 && lidos.grupo === 'transferencia' && lidos.equipe.PADEIRO === 3, 'A Produção usa a cozinha, a regra e a equipe do servidor: ' + JSON.stringify(lidos));
const doc = await p.evaluate(async () => (await (await fetch('/api/documentos?chaves=cicluz-producao-v1', { credentials: 'same-origin' })).json()).data);
const producao = JSON.parse(doc.documentos.find((i) => i.chave === 'cicluz-producao-v1').valor);
ok(producao.locaisProducao.length === 1 && producao.parametros.equipe.PADEIRO === 2, 'O documento antigo ficou como estava (nada é apagado)');
ok(await p.evaluate(() => !document.getElementById('producao-locais') && typeof CicluzProducaoServico.salvarLocalProducao === 'undefined'), 'A tela antiga e os salvares dela saíram (um caminho só)');

/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/locais-producao', { waitUntil: 'load' });
    await linha('Cozinha Central').waitFor({ timeout: 30000 });
    const lista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Editar Cozinha Central' }).click();
    await p.getByLabel('Nome', { exact: true }).waitFor();
    const form = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input')).fontSize));
    ok(lista <= 0 && form <= 0 && fonte >= 16, `Sem rolagem lateral e campo com 16 px: locais-producao ${largura}px ${tema} (lista ${lista}, formulário ${form}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Locais de Produção passaram.`);
