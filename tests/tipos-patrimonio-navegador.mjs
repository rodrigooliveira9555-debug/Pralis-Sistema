// RET - Tipos de Patrimônio (tela nova em React, migração entrega 3, 09/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova, a cópia única do documento antigo, cadastrar, editar e
// excluir tipos, a busca, o cadastro do bem (site antigo) lendo os tipos do servidor e larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/tipos-patrimonio-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

// Documento do Compras completo, como o real (o Compras do site antigo é carregado junto).
const LISTAS_COMPRAS = ['fornecedores', 'produtos', 'catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const COMPRAS = { versao: 1, ...Object.fromEntries(LISTAS_COMPRAS.map((c) => [c, []])), empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }] };
// RET › INVESTIMENTO com três subgrupos (um não usa no patrimônio), como a tela de grupos grava.
const GRUPOS = {
  retiradas: [{
    id: 'ret-g0', name: 'INVESTIMENTO', active: true, children: [
      { id: 'ret-g0s3', name: 'MÁQUINAS', active: true },
      { id: 'ret-g0s7', name: 'INFORMÁTICA', active: true },
      { id: 'ret-g0s13', name: 'MATERIAL DE CONSTRUÇÃO', active: true, usaPatrimonio: false },
    ],
  }],
};
// A lista antiga já tinha as sementes (marcas ligadas): vêm só estes três; a Masseira está num bem ainda do documento.
const PATRIMONIO = {
  bens: [{ id: 'bem-1', nome: 'MASSEIRA DA PRODUÇÃO', tipoId: 'tipo-masseira' }],
  tipos: [
    { id: 'tipo-masseira', nome: 'Masseira', ativo: true, grupoId: 'ret-g0s3' },
    { id: 'tipo-notebook', nome: 'Notebook', ativo: true, grupoId: 'ret-g0s7' },
    { id: 'tipo-velho', nome: 'Prensa antiga', ativo: false, grupoId: 'ret-g0s3' },
  ],
  tiposIniciais: true,
  tiposAnexoA: true,
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS, 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-patrimonio-v1': PATRIMONIO });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const linha = (texto) => p.getByRole('list', { name: 'Tipos de patrimônio' }).locator('.item', { hasText: texto });
const salvar = () => p.getByRole('button', { name: 'Salvar', exact: true }).click();

/* ---------- 1) O cartão do site abre a tela nova; a cópia do documento chegou ---------- */
const GRUPO = '#/saidas-retiradas/cadastros-geral';
await p.goto(api.url + '/index.html' + GRUPO + '/asset-tipos', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/tipos-patrimonio\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão abre a tela nova e o Voltar aponta para os cartões do grupo');
await linha('Masseira').waitFor({ timeout: 30000 });
ok((await linha('Masseira').textContent()).includes('Máquinas') && (await linha('Masseira').textContent()).includes('1 patrimônio com este tipo'), 'O tipo do documento chegou com o grupo (nome como no site) e o uso pelo bem: ' + await linha('Masseira').textContent());
ok((await linha('Prensa antiga').textContent()).includes('inativo') && await p.getByRole('list', { name: 'Tipos de patrimônio' }).locator('.item').count() === 3, 'Só os três do documento (as marcas das sementes estavam ligadas); o inativo aparece como inativo');
ok(await p.getByRole('button', { name: 'Excluir Masseira' }).count() === 0 && await p.getByRole('button', { name: 'Excluir Notebook' }).count() === 1, 'Tipo em uso não mostra Excluir; o sem uso mostra');

/* ---------- 2) Cadastrar: a regra na tela e no servidor ---------- */
await p.getByRole('button', { name: 'Novo tipo', exact: true }).click();
await p.getByLabel('Nome do tipo', { exact: true }).fill('Batedeira');
await salvar();
await p.getByText('Escolha o grupo do tipo.').waitFor({ timeout: 15000 });
ok(true, 'Sem grupo, a tela pede o grupo');
const opcoes = await p.getByLabel('Grupo', { exact: true }).locator('option').allTextContents();
ok(opcoes.includes('Material de Construção (não usa no patrimônio)') && opcoes.includes('Máquinas'), 'Os grupos são os subgrupos do Investimento, com o aviso de quem não usa no patrimônio: ' + opcoes.join(' | '));
await p.getByLabel('Nome do tipo', { exact: true }).fill('  MASSEÍRA ');
await p.getByLabel('Grupo', { exact: true }).selectOption('ret-g0s3');
await salvar();
await p.getByText('Já existe um tipo de patrimônio com o nome "MASSEÍRA".').waitFor({ timeout: 15000 });
ok(true, 'Nome repetido (maiúscula, acento e espaço diferentes) é recusado pelo servidor');
await p.getByLabel('Nome do tipo', { exact: true }).fill('Batedeira  planetária');
await salvar();
await p.getByText('Batedeira planetária salvo.').waitFor({ timeout: 15000 });
ok((await linha('Batedeira planetária').textContent()).includes('Máquinas'), 'Tipo cadastrado, com os espaços a mais tirados');

/* ---------- 3) Editar (trocar grupo e inativar), buscar e excluir ---------- */
await p.getByRole('button', { name: 'Editar Batedeira planetária' }).click();
await p.getByRole('switch', { name: 'Este tipo está ativo?' }).click();
await p.getByLabel('Grupo', { exact: true }).selectOption('ret-g0s7');
await salvar();
await p.getByText('Batedeira planetária salvo.').waitFor({ timeout: 15000 });
ok((await linha('Batedeira planetária').textContent()).includes('Informática') && (await linha('Batedeira planetária').textContent()).includes('inativo'), 'Editar troca o grupo e inativa');
await p.getByRole('searchbox', { name: 'Buscar tipo ou grupo de patrimônio' }).fill('informatica');
ok(await p.getByRole('list', { name: 'Tipos de patrimônio' }).locator('.item').count() === 2, 'A busca acha pelo grupo, sem acento (Notebook e Batedeira planetária)');
await p.getByRole('searchbox', { name: 'Buscar tipo ou grupo de patrimônio' }).fill('');
await p.getByRole('button', { name: 'Excluir Notebook' }).click();
await p.getByText('Toque em Excluir de novo para confirmar.', { exact: false }).waitFor();
await p.getByRole('button', { name: 'Excluir Notebook' }).click();
await p.getByText('Tipo de patrimônio excluído.').waitFor({ timeout: 15000 });
ok(await linha('Notebook').count() === 0, 'Excluir pede o segundo toque e exclui o tipo sem uso');

/* ---------- 4) O site lê os tipos do servidor (o nome do tipo no VND e na Produção); o documento antigo não mudou ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzPatrimonioTiposApi && window.CicluzProducaoServico, null, { timeout: 60000 });
const lidos = await p.evaluate(async () => {
  await CicluzPatrimonioTiposApi.atualizar();
  const t = CicluzPatrimonioTiposApi.guardados() || [];
  return { masseira: (t.find((x) => x.id === 'tipo-masseira') || {}).grupoId, velho: (t.find((x) => x.id === 'tipo-velho') || {}).ativo };
});
// A escolha do tipo no cadastro do bem é da tela nova desde a parte 6 (09/12/2026): o filtro por grupo é testado em patrimonio-form-navegador.mjs.
ok(lidos.masseira === 'ret-g0s3' && lidos.velho === false, 'O site guarda os tipos que vieram do servidor, com o grupo e o inativo: ' + JSON.stringify(lidos));
const doc = await p.evaluate(async () => (await (await fetch('/api/documentos?chaves=cicluz-patrimonio-v1', { credentials: 'same-origin' })).json()).data);
const patrimonio = JSON.parse(doc.documentos.find((i) => i.chave === 'cicluz-patrimonio-v1').valor);
ok(patrimonio.tipos.length === 3 && patrimonio.tipos.some((t) => t.id === 'tipo-notebook'), 'O documento antigo ficou como estava (nada é apagado)');
ok(await p.evaluate(() => !document.getElementById('producao-tipos-patrimonio') && typeof CicluzProducaoServico.salvarTipoDoBem === 'undefined'), 'A tela antiga e os salvares dela saíram (um caminho só)');

/* ---------- 5) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/tipos-patrimonio', { waitUntil: 'load' });
    await linha('Masseira').waitFor({ timeout: 30000 });
    const lista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Editar Masseira' }).click();
    await p.getByLabel('Nome do tipo', { exact: true }).waitFor();
    const form = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input')).fontSize));
    ok(lista <= 0 && form <= 0 && fonte >= 16, `Sem rolagem lateral e campo com 16 px: tipos-patrimonio ${largura}px ${tema} (lista ${lista}, formulário ${form}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Tipos de Patrimônio passaram.`);
