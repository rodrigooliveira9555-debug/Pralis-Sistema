// Unidades de Medida (tela nova em React, migração entrega 11, 21/12/2026) no navegador, com a API de verdade (Playwright + Chromium +
// Postgres limpo, dados fictícios): o cartão abre a tela nova, a cópia única do documento antigo, cadastrar, editar, buscar e excluir, a
// sigla em uso que não se troca, o site antigo lendo as siglas do servidor e larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/unidades-medida-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

// Documento do Compras completo, como o real (o Compras do site antigo é carregado junto), com a lista de unidades da tela antiga.
const LISTAS_COMPRAS = ['fornecedores', 'produtos', 'catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const COMPRAS = {
  versao: 1,
  ...Object.fromEntries(LISTAS_COMPRAS.map((c) => [c, []])),
  // Um produto ainda no documento usa a caixa (embalagem): o servidor conta os do documento e os da tabela.
  produtos: [{ id: 'p-teste-caixa', codigoInterno: '9901', descricao: 'BISCOITO TESTE', status: 'ativo', embalagem: 'CX', medidaCompra: 'KG', unidade: 'KG' }],
  empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }],
  unidades: [
    { id: 'un-un', sigla: 'UN', nome: 'Unidade', ativa: true },
    { id: 'un-kg', sigla: 'KG', nome: 'Quilo', ativa: true },
    { id: 'un-cx', sigla: 'CX', nome: 'Caixa', ativa: true },
    { id: 'un-band', sigla: 'BAND', nome: 'Bandeja', ativa: false },
  ],
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const lista = () => p.getByRole('list', { name: 'Unidades de medida' });
const linha = (sigla) => lista().locator('.item', { has: p.locator('strong', { hasText: new RegExp('^' + sigla.replace('/', '\\/') + '$') }) });
const salvar = () => p.getByRole('button', { name: 'Salvar', exact: true }).click();
const sigla = () => p.getByLabel('Sigla', { exact: true });
const nome = () => p.getByLabel('Nome', { exact: true });

/* ---------- 1) O cartão do site abre a tela nova; a cópia do documento chegou ---------- */
const GRUPO = '#/saidas-mercadorias/cadastros-geral';
await p.goto(api.url + '/index.html' + GRUPO + '/compras-unidades', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/unidades-medida\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão abre a tela nova e o Voltar aponta para os cartões do grupo');
await linha('CX').waitFor({ timeout: 30000 });
const siglas = await lista().locator('.item strong').allTextContents();
ok(siglas.join('|') === 'CX|KG|UN|BAND', 'As quatro do documento chegaram, as ativas primeiro e cada grupo pela sigla: ' + siglas.join('|'));
ok((await linha('BAND').textContent()).includes('inativa') && (await linha('UN').textContent()).includes('Unidade · ativa'), 'A inativa aparece como inativa; o nome vem junto da sigla');
ok((await linha('CX').textContent()).includes('1 produto com esta unidade') && await p.getByRole('button', { name: 'Excluir CX - Caixa' }).count() === 0, 'Unidade em uso mostra o produto e não mostra Excluir');
ok(await p.getByRole('button', { name: 'Excluir UN - Unidade' }).count() === 1, 'Sem produto usando, a unidade mostra Excluir');

/* ---------- 2) Cadastrar: a máscara da sigla, a repetida e a nova ---------- */
await p.getByRole('button', { name: 'Nova unidade', exact: true }).click();
await sigla().fill('cx');
ok(await sigla().inputValue() === 'CX', 'A sigla vira maiúscula enquanto se digita');
await nome().fill('Caixa de novo');
await salvar();
await p.getByText('Já existe uma unidade com a sigla "CX".').waitFor({ timeout: 15000 });
ok(true, 'Sigla repetida é recusada');
await sigla().fill('un/pct-12');
ok(await sigla().inputValue() === 'UN/PCT', 'Só A–Z, 0–9 e "/", até 6: ' + await sigla().inputValue());
await nome().fill('  Pacote   com unidades ');
await salvar();
await p.getByText('Unidade salva.').waitFor({ timeout: 15000 });
ok((await linha('UN/PCT').textContent()).includes('Pacote com unidades'), 'Unidade cadastrada, com os espaços a mais tirados do nome');

/* ---------- 3) Editar (inativar), buscar e excluir ---------- */
await p.getByRole('button', { name: 'Editar UN/PCT - Pacote com unidades' }).click();
await p.getByRole('switch', { name: 'Esta unidade está ativa?' }).click();
await salvar();
await p.getByText('Unidade salva.').waitFor({ timeout: 15000 });
ok((await linha('UN/PCT').textContent()).includes('inativa'), 'Editar inativa a unidade');
await p.getByRole('searchbox', { name: 'Buscar unidade pela sigla ou pelo nome' }).fill('quilo');
ok(await lista().locator('.item').count() === 1 && await linha('KG').count() === 1, 'A busca acha pelo nome');
await p.getByRole('searchbox', { name: 'Buscar unidade pela sigla ou pelo nome' }).fill('');
await p.getByRole('button', { name: 'Excluir BAND - Bandeja' }).click();
await p.getByText('Toque em Excluir de novo para confirmar.', { exact: false }).waitFor();
await p.getByRole('button', { name: 'Excluir BAND - Bandeja' }).click();
await p.getByText('Unidade excluída.').waitFor({ timeout: 15000 });
ok(await linha('BAND').count() === 0, 'Excluir pede o segundo toque e exclui a unidade sem uso');

/* ---------- 4) Sigla em uso em produto: não se troca ---------- */
await p.getByRole('button', { name: 'Editar CX - Caixa' }).click();
ok(await sigla().evaluate((e) => e.readOnly) && (await p.getByText('Sigla em uso em produtos: não pode ser trocada.').count()) === 1, 'A sigla em uso fica só para ler, com o aviso');
await p.getByRole('button', { name: 'Cancelar', exact: true }).click();

/* ---------- 5) O site antigo lê as siglas do servidor; o documento não mudou; a tela antiga saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzUnidadesApi && window.CicluzComprasDados, null, { timeout: 60000 });
const lidas = await p.evaluate(async () => {
  await CicluzUnidadesApi.atualizar();
  return { siglas: CicluzComprasDados.unidades(), guardadas: (CicluzUnidadesApi.guardadas() || []).length };
});
ok(lidas.siglas.join('|') === 'CX|KG|UN' && lidas.guardadas === 4, 'O site antigo oferece as siglas ativas do servidor: ' + JSON.stringify(lidas));
const doc = await p.evaluate(async () => (await (await fetch('/api/documentos?chaves=cicluz-compras-v1', { credentials: 'same-origin' })).json()).data);
const compras = JSON.parse(doc.documentos.find((i) => i.chave === 'cicluz-compras-v1').valor);
ok(compras.unidades.length === 4 && compras.unidades.some((u) => u.sigla === 'BAND'), 'O documento antigo ficou como estava (nada é apagado)');
ok(await p.evaluate(() => !document.getElementById('compras-unidades')), 'A tela antiga saiu (um caminho só)');

/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/unidades-medida', { waitUntil: 'load' });
    await linha('KG').waitFor({ timeout: 30000 });
    const naLista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Editar KG - Quilo' }).click();
    await sigla().waitFor();
    const noForm = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok(naLista <= 0 && noForm <= 0 && fonte >= 16, `Sem rolagem lateral e campos com 16 px: unidades-medida ${largura}px ${tema} (lista ${naLista}, formulário ${noForm}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações das Unidades de Medida passaram.`);
