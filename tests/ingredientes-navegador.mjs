// MER - Ingredientes Ficha Técnica / Tabela TACO (tela nova em React, migração entrega 5, 10/12/2026) no navegador, com a API de verdade
// (Playwright + Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova, a cópia única do documento antigo, cadastrar
// (TACO, produtos ligados e marca principal), editar, excluir, consultar e importar a Tabela TACO, a Ficha do site lendo do servidor e
// larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/ingredientes-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const LISTAS_COMPRAS = ['fornecedores', 'produtos', 'catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const COMPRAS = { versao: 1, ...Object.fromEntries(LISTAS_COMPRAS.map((c) => [c, []])), empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }] };
// A tela antiga já tinha um ingrediente, ligado à TACO (código 1) e a um produto.
const producaoDoc = (fermento) => ({ versao: 1, ingredientes: [{ id: 'ing-doc', nome: 'Fermento do documento', tacoCodigo: 1, ativo: true, produtoIds: [fermento], produtoPrincipalId: fermento }] });

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS });
// Produtos fictícios em MER - Produtos (o ingrediente liga produtos pelo id).
for (const [id, nome] of [['p-fermento', 'Fermento teste'], ['p-farinha-a', 'Farinha teste A'], ['p-farinha-b', 'Farinha teste B']]) {
  const r = await contexto.request.post(api.url + '/api/produtos', { data: { id, nome, descricao: nome.toUpperCase(), tipo: 'revenda', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, dados: {} }, headers: { origin: api.url } });
  if (!r.ok()) throw new Error('Produto de teste não entrou: ' + r.status() + ' ' + (await r.text()));
}
const idDe = async (nome) => (await (await contexto.request.get(api.url + '/api/produtos/resumo')).json()).data.produtos.find((x) => x.nome === nome.toUpperCase() || x.descricao === nome.toUpperCase()).id;
const P = { fermento: await idDe('Fermento teste'), a: await idDe('Farinha teste A'), b: await idDe('Farinha teste B') };
// O documento antigo da Produção, gravado antes da primeira leitura da tela (o servidor copia na primeira vez).
const imp = await contexto.request.put(api.url + '/api/documentos', { data: { itens: [{ chave: 'cicluz-producao-v1', valor: JSON.stringify(producaoDoc(P.fermento)), versaoBase: 0 }] }, headers: { origin: api.url } });
if (!imp.ok()) throw new Error('Documento de teste não entrou: ' + imp.status() + ' ' + (await imp.text()));
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const doServidor = async () => (await (await contexto.request.get(api.url + '/api/producao/ingredientes')).json()).data;
const linha = (texto) => p.getByRole('list', { name: 'Ingredientes' }).locator('.item', { hasText: texto });
const salvar = () => p.getByRole('button', { name: 'Salvar', exact: true }).click();
const aviso = (texto) => p.getByText(texto, { exact: false }).first().waitFor({ timeout: 15000 });

/* ---------- 1) O cartão do site abre a tela nova; a cópia do documento chegou ---------- */
await p.goto(api.url + '/index.html#/saidas-mercadorias/cadastros-geral-producao', { waitUntil: 'load' });
await p.locator('#sector-content .section-card', { hasText: 'MER - Ingredientes Ficha Técnica / Tabela TACO' }).click();
await p.waitForURL(/\/novo\/ingredientes/, { timeout: 30000 });
ok(true, 'O cartão MER - Ingredientes abre a tela nova (/novo/ingredientes)');
// P-97, entrega 1: o nome comum é o da TACO; o do documento ("Fermento do documento", TACO 1) passou a ser o nome do alimento.
const DOC = 'Arroz, integral, cozido';
await linha(DOC).waitFor({ timeout: 30000 });
ok((await linha(DOC).innerText()).includes('TACO 1 · Arroz, integral, cozido') && (await linha(DOC).locator('strong').first().innerText()) === DOC, 'O ingrediente da tela antiga veio do documento, com o nome do alimento da TACO');

/* ---------- 2) Novo ingrediente: TACO, produtos ligados e marca principal ---------- */
await p.getByRole('button', { name: 'Novo ingrediente' }).click();
await p.getByLabel('Nome comum *', { exact: true }).fill('Farinha de trigo');
await p.getByLabel('Buscar na Tabela TACO (nome ou código)', { exact: true }).fill('farinha trigo');
const achados = p.getByRole('list', { name: 'Alimentos encontrados na TACO' });
await achados.locator('.item').first().waitFor();
ok((await achados.locator('.item').allInnerTexts()).every((t) => /farinha/i.test(t) && /trigo/i.test(t)), 'A busca na TACO acha pelos pedaços do nome, sem acento');
await achados.getByRole('button', { name: /^Ligar / }).first().click();
const NOME_F = await p.getByLabel('Nome comum *', { exact: true }).inputValue();
ok(/^Farinha, de trigo/.test(NOME_F) && (await p.getByLabel('Nome comum *', { exact: true }).getAttribute('readonly')) !== null, 'Com o alimento da TACO ligado, o nome comum é o dele e não se digita (P-97): ' + NOME_F);
const ligado = p.getByRole('definition').first();
await ligado.waitFor();
ok(await p.getByText('Valor energético').count() > 0 && await p.getByText('Alimento ligado · informação nutricional por 100 g').count() === 1, 'O alimento ligado mostra a informação nutricional por 100 g');
await p.getByLabel('Ligar produto do estoque', { exact: true }).selectOption(P.a);
ok(await p.getByLabel('Marca principal', { exact: true }).count() === 0, 'Com um produto só, não pede a marca principal');
await p.getByLabel('Ligar produto do estoque', { exact: true }).selectOption(P.b);
ok((await p.getByLabel('Ligar produto do estoque', { exact: true }).locator('option').allTextContents()).every((t) => !t.includes('FERMENTO TESTE')), 'O produto que já está noutro ingrediente não aparece para ligar');
await p.getByLabel('Marca principal', { exact: true }).selectOption(P.b);
await salvar();
await aviso('Ingrediente salvo.');
let s = await doServidor();
let farinha = s.ingredientes.find((x) => x.nome === NOME_F);
ok(farinha && farinha.tacoCodigo > 0 && JSON.stringify(farinha.produtoIds) === JSON.stringify([P.a, P.b]) && farinha.produtoPrincipalId === P.b, 'Salvo no servidor: código TACO, os dois produtos na ordem e a marca principal');
// Nome repetido (sem acento e caixa): recusado na tela.
await p.getByRole('button', { name: 'Novo ingrediente' }).click();
await p.getByLabel('Nome comum *', { exact: true }).fill(NOME_F.toUpperCase().replace('TRIGO', 'TRÍGO'));
await salvar();
await aviso('Já existe um ingrediente com este nome.');
ok(true, 'Nome repetido (sem acento e caixa) é recusado');
await p.getByRole('button', { name: 'Cancelar' }).click();

/* ---------- 3) Editar: tirar o vínculo e um produto, inativar ---------- */
await p.getByRole('button', { name: 'Editar ' + NOME_F }).click();
await p.getByRole('button', { name: 'Tirar o vínculo' }).click();
await p.getByRole('button', { name: 'Tirar FARINHA TESTE A do ingrediente' }).click();
await p.getByRole('switch', { name: 'Situação do ingrediente' }).click();
await salvar();
await aviso('Ingrediente salvo.');
s = await doServidor();
farinha = s.ingredientes.find((x) => x.nome === NOME_F);
ok(farinha.tacoCodigo === null && JSON.stringify(farinha.produtoIds) === JSON.stringify([P.b]) && farinha.produtoPrincipalId === P.b && farinha.ativo === false && farinha.versao === 2, 'Editado: sem vínculo, um produto, inativo, versão 2');
ok((await linha(NOME_F).innerText()).includes('Sem vínculo com a Tabela TACO') && (await linha(NOME_F).getAttribute('class')).includes('item-inativo'), 'A lista mostra o ingrediente sem vínculo e inativo');

/* ---------- 4) Tabela TACO: consulta, importação do CSV e volta à oficial ---------- */
await p.getByRole('button', { name: 'Tabela TACO' }).click();
await p.getByLabel('Buscar alimento (nome ou código)', { exact: true }).fill('1');
await p.getByRole('button', { name: 'Ver Arroz, integral, cozido' }).click();
ok(await p.getByRole('list', { name: 'Ficha do alimento 1' }).count() + await p.locator('[aria-label="Ficha do alimento 1"]').count() > 0 && await p.getByText('Energia (kJ)').count() === 1, 'A consulta mostra a ficha completa do alimento');
const csv = (texto, nome) => p.getByLabel('Arquivo da Tabela TACO (CSV)', { exact: true }).setInputFiles({ name: nome, mimeType: 'text/csv', buffer: Buffer.from(texto, 'utf8') });
await csv('codigo;descricao\n', 'vazio.csv');
await aviso('Nada foi importado.');
ok(true, 'CSV sem alimento ou sem coluna de valores: nada é importado');
await csv('﻿codigo;descricao;grupo;kcal;proteina\n9001;Alimento novo;Grupo teste;50,5;Tr\n', 'minha-taco.csv');
await aviso('O arquivo "minha-taco.csv" tem 1 alimentos');
await p.getByRole('button', { name: 'Trocar a tabela' }).click();
await aviso('Tabela importada.');
s = await doServidor();
ok(s.tacoImportada && s.tacoImportada.nome === 'minha-taco.csv' && JSON.stringify(s.tacoImportada.linhas) === JSON.stringify([[9001, 'Alimento novo', 'Grupo teste', 50.5, 'Tr']]), 'A tabela importada foi para o servidor (com o traço e o decimal)');
ok(await p.getByText('Tabela em uso: minha-taco.csv · 1 alimentos', { exact: false }).count() === 1, 'A tabela em uso passa a ser a importada');
await p.getByRole('button', { name: 'Voltar aos ingredientes' }).click();
ok((await linha(DOC).innerText()).includes('Código TACO 1 não existe na tabela em uso'), 'Com a tabela importada, o código que ela não tem fica avisado na lista');

/* ---------- 5) O site não tem mais cópia dos ingredientes nem da TACO: a nutrição da ficha técnica é calculada no servidor (Bloco C, C3) ---------- */
const site = await contexto.newPage();
site.on('pageerror', (e) => erros.push('site: ' + e.message));
await site.goto(api.url + '/index.html', { waitUntil: 'load' });
await site.waitForFunction(() => window.CicluzProducaoServico, null, { timeout: 60000 });
ok(await site.evaluate(() => typeof window.CicluzIngredientesApi === 'undefined' && typeof window.CicluzTaco === 'undefined' && typeof CicluzProducaoServico.tacoEmUso === 'undefined'), 'O site não guarda mais os ingredientes nem a TACO (a nutrição é do servidor)');
ok(await site.evaluate(() => typeof window.CicluzProducaoIngredientes === 'undefined' && !document.getElementById('producao-ingredientes')), 'A tela antiga saiu (um caminho só)');
await site.close();
// Volta à oficial.
await p.getByRole('button', { name: 'Tabela TACO' }).click();
await p.getByRole('button', { name: 'Voltar à tabela oficial' }).click();
await p.getByRole('button', { name: 'Voltar à oficial' }).click();
await aviso('Tabela oficial em uso.');
ok((await doServidor()).tacoImportada === null, 'Voltar à tabela oficial tira a importada');
await p.getByRole('button', { name: 'Voltar aos ingredientes' }).click();

/* ---------- 5b) TBCA (P-97, entrega 2): importar por arquivo, consultar, ligar e tirar. Dados fictícios. ---------- */
await p.getByRole('button', { name: 'Tabela TBCA' }).click();
ok((await p.getByText('tbca.contato@usp.br', { exact: false }).count()) >= 1, 'A aba da TBCA avisa que ela entra por arquivo, com a autorização da USP');
await p.getByLabel('Arquivo da TBCA (CSV)', { exact: true }).setInputFiles({ name: 'tbca-teste.csv', mimeType: 'text/csv', buffer: Buffer.from('codigo;descricao;grupo;kcal;proteina\nbrc9001a;Farinha ficticia de teste;Cereais;400;10\nBRC9002B;Outro de teste;Cereais;100;1\n', 'utf8') });
await p.getByRole('button', { name: 'Importar a TBCA' }).click();
await aviso('TBCA importada.');
ok((await doServidor()).tbca?.alimentos === 2, 'A TBCA importada foi para o servidor (2 alimentos, código em maiúsculas)');
await p.getByLabel('Buscar alimento na TBCA (nome ou código)', { exact: true }).fill('brc9001a');
await p.getByRole('button', { name: 'Ver Farinha ficticia de teste na TBCA' }).click();
ok((await p.locator('[aria-label="Ficha do alimento BRC9001A"]').innerText()).includes('400 kcal'), 'A consulta da TBCA acha pelo código e mostra os valores');
await p.getByRole('button', { name: 'Voltar aos ingredientes' }).click();
await p.getByRole('button', { name: 'Editar ' + DOC }).click();
await p.getByLabel('Buscar na TBCA (nome ou código)', { exact: true }).fill('farinha ficticia');
await p.getByRole('button', { name: 'Ligar Farinha ficticia de teste da TBCA' }).click();
ok((await p.getByLabel('Nome comum *', { exact: true }).inputValue()) === 'Farinha ficticia de teste', 'Com o alimento da TBCA ligado, o nome comum é o dele (a TBCA vale primeiro)');
await salvar();
await aviso('Ingrediente salvo.');
let doDoc = (await doServidor()).ingredientes.find((x) => x.id === 'ing-doc');
ok(doDoc.tbcaCodigo === 'BRC9001A' && doDoc.nome === 'Farinha ficticia de teste', 'Salvo com o código da TBCA e o nome dela');
await p.getByRole('button', { name: 'Editar Farinha ficticia de teste' }).click();
await p.getByRole('button', { name: 'Tirar o vínculo com a TBCA' }).click();
await salvar();
await aviso('Ingrediente salvo.');
doDoc = (await doServidor()).ingredientes.find((x) => x.id === 'ing-doc');
ok(doDoc.tbcaCodigo === null && doDoc.nome === DOC, 'Sem a TBCA, o nome comum volta a ser o da TACO');

/* ---------- 6) Excluir pede o segundo toque ---------- */
await p.getByRole('button', { name: 'Excluir ' + NOME_F }).click();
await aviso('Toque em Excluir de novo para confirmar.');
await p.getByRole('button', { name: 'Excluir ' + NOME_F }).click();
await aviso('Ingrediente excluído.');
ok(!(await doServidor()).ingredientes.some((x) => x.nome === NOME_F), 'Excluir pede o segundo toque e exclui');

/* ---------- 7) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/ingredientes', { waitUntil: 'load' });
    await linha(DOC).waitFor({ timeout: 30000 });
    const lista = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Editar ' + DOC }).click();
    await p.getByLabel('Nome comum *', { exact: true }).waitFor();
    const form = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input')).fontSize));
    await p.getByRole('button', { name: 'Cancelar' }).click();
    await p.getByRole('button', { name: 'Tabela TACO' }).click();
    await p.getByRole('button', { name: 'Ver Arroz, integral, cozido' }).click();
    const taco = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await p.getByRole('button', { name: 'Voltar aos ingredientes' }).click();
    await p.getByRole('button', { name: 'Tabela TBCA' }).click();
    await p.getByRole('list', { name: 'Alimentos da TBCA' }).waitFor({ timeout: 30000 });
    const tbca = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(lista <= 0 && form <= 0 && taco <= 0 && tbca <= 0 && fonte >= 16, `Sem rolagem lateral e campo com 16 px: ingredientes ${largura}px ${tema} (lista ${lista}, formulário ${form}, TACO ${taco}, TBCA ${tbca}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações de MER - Ingredientes passaram.`);
