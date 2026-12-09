// RET - Patrimônios (tela nova em React, migração entrega 4, parte 2, 09/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; a lista (busca, filtros, colunas guardadas, avisos, foto do
// aparelho); a ficha; a etiqueta com QR; a baixa pelo servidor; "Editar" e "Novo" abrem o formulário novo e voltam para cá depois de
// salvar; o link de cadastro; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/patrimonios-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const LISTAS_COMPRAS = ['fornecedores', 'produtos', 'catalogo', 'precosBase', 'historico', 'agendas', 'ocorrencias', 'solicitacoes', 'rodadas', 'convites', 'pedidos', 'movimentos', 'conferenciaAgendas', 'conferencias'];
const COMPRAS = { versao: 1, ...Object.fromEntries(LISTAS_COMPRAS.map((c) => [c, []])), fornecedores: [{ id: 'f-1', nome: 'FORNECEDOR TESTE' }], empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }] };
const GRUPOS = { retiradas: [{ id: 'ret-g0', name: 'INVESTIMENTO', active: true, children: [{ id: 'ret-g0s3', name: 'MÁQUINAS', active: true }, { id: 'ret-g0s5', name: 'UTENSÍLIOS', active: true }] }] };
const ARVORE = { tree: [{ id: 'a-loja', name: 'LOJA', children: [{ id: 's-cozinha', name: 'COZINHA', children: [] }] }], history: [] };
// Os bens já estão no servidor (marca bensNoServidor): o site antigo grava pela API.
const PATRIMONIO = {
  bens: [], bensNoServidor: '2026-12-01T00:00:00.000Z', tiposIniciais: true, tiposAnexoA: true,
  tipos: [{ id: 'tipo-masseira', nome: 'Masseira', ativo: true, grupoId: 'ret-g0s3' }, { id: 'tipo-assadeira', nome: 'Assadeira 60x70', ativo: true, grupoId: 'ret-g0s5' }],
};
const BLOCO1 = { grupoRetId: 'ret-g0', descricao: 'Bem de teste', conservacao: 'bom', situacaoPatrimonial: 'ativo', ativo: true };
const BENS = [
  { id: 'bem-masseira', numero: 'T-001', nome: 'MASSEIRA 40 KG', categoria: 'MAC', situacao: 'ativo', localId: 's-cozinha', processoIds: [], utensilioIds: [],
    dados: { ...BLOCO1, subgrupoRetId: 'ret-g0s3', tipoId: 'tipo-masseira', marca: 'MARCA A', valor: 12500,
      pecas: [{ id: 'peca-1', nome: 'CORREIA', ultimaTroca: '2026-01-10', intervaloMeses: 6, proximaTroca: '2026-07-10', quantidade: 1 }],
      revisao: { ultima: '', intervaloMeses: null, proxima: '2020-01-15' }, localizacao: { empresa: 'EMPRESA TESTE' },
      financeiro: { fornecedorId: 'f-1' }, imagens: [{ id: 'img-masseira', name: 'masseira.png', type: 'image/png', size: 68, principal: true }] } },
  { id: 'bem-assadeira', numero: 'T-002', nome: 'ASSADEIRA 60X70', categoria: 'UTS', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [],
    dados: { ...BLOCO1, subgrupoRetId: 'ret-g0s5', tipoId: 'tipo-assadeira', marca: 'MARCA B' } },
];
// PNG de 1×1 (fictício) para a foto guardada no aparelho.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS, 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-location-tree-v1': ARVORE, 'cicluz-patrimonio-v1': PATRIMONIO });
for (const b of BENS) {
  const r = await contexto.request.post(api.url + '/api/patrimonio/bens', { data: b, headers: { origin: api.url } });
  if (!r.ok()) throw new Error('Bem de teste não entrou: ' + r.status() + ' ' + (await r.text()));
}
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const lista = () => p.getByRole('list', { name: 'Patrimônios' });
const item = (nome) => lista().locator('li', { hasText: nome });

/* ---------- 1) O cartão abre a tela nova; a foto do aparelho aparece ---------- */
const GRUPO = '#/saidas-retiradas/cadastros-geral';
await p.goto(api.url + '/index.html' + GRUPO + '/asset', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/patrimonios\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão abre a tela nova e o Voltar aponta para os cartões do grupo');
// A foto mora só no aparelho (o mesmo banco do site): grava o arquivo e recarrega.
await p.evaluate(async (png) => {
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  await new Promise((ok2, falha) => {
    const r = indexedDB.open('cicluz-documentos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('arquivos');
    r.onsuccess = () => { const tx = r.result.transaction('arquivos', 'readwrite'); tx.objectStore('arquivos').put(new Blob([bytes], { type: 'image/png' }), 'img-masseira'); tx.oncomplete = () => { r.result.close(); ok2(); }; tx.onerror = () => falha(tx.error); };
    r.onerror = () => falha(r.error);
  });
}, PNG);
await p.reload({ waitUntil: 'load' });
await item('MASSEIRA 40 KG').waitFor({ timeout: 30000 });
await item('MASSEIRA 40 KG').locator('img').waitFor({ timeout: 10000 });
ok((await item('MASSEIRA 40 KG').locator('img').getAttribute('src')).startsWith('blob:'), 'A miniatura vem da foto guardada no aparelho');

/* ---------- 2) Lista: contador, avisos, busca, filtros e colunas guardadas ---------- */
const textoPagina = async () => (await p.locator('main, body').first().innerText()).replace(/ /g, ' ');
ok((await textoPagina()).includes('2 patrimônios ativos.'), 'Contador de ativos');
const masseira = (await item('MASSEIRA 40 KG').innerText()).replace(/ /g, ' ');
ok(masseira.includes('2 manutenções vencidas') && masseira.includes('LOJA › COZINHA') && masseira.includes('T-001') && masseira.includes('R$ 12.500,00'), 'Linha com número, setor, valor e o aviso das manutenções vencidas: ' + masseira);
await p.getByRole('searchbox', { name: 'Buscar patrimônio' }).fill('correia');
ok(await lista().locator('li').count() === 1 && await item('MASSEIRA').count() === 1, 'A busca acha o bem pelo nome da peça (sem acento e caixa)');
await p.getByRole('searchbox', { name: 'Buscar patrimônio' }).fill('');
await p.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('UTS');
ok(await lista().locator('li').count() === 1 && await item('ASSADEIRA').count() === 1, 'Filtro por categoria (só as em uso aparecem)');
await p.getByRole('combobox', { name: 'Categoria', exact: true }).selectOption('');
await p.locator('summary', { hasText: 'Colunas' }).click();
await p.locator('.colunas-menu label', { hasText: 'Marca' }).locator('input').uncheck();
ok(!(await item('MASSEIRA 40 KG').innerText()).includes('MARCA A'), 'Esconder a coluna Marca tira a marca das linhas');
await p.reload({ waitUntil: 'load' });
await item('MASSEIRA 40 KG').waitFor({ timeout: 30000 });
ok(!(await item('MASSEIRA 40 KG').innerText()).includes('MARCA A') && (await p.evaluate(() => localStorage.getItem('cicluz-patrimonios-colunas'))) === '["marca"]', 'A escolha das colunas fica guardada no aparelho (mesma chave da lista de antes)');

/* ---------- 3) Ficha e etiqueta ---------- */
await p.getByRole('button', { name: 'Ver ficha de MASSEIRA 40 KG' }).click();
await p.getByText('Peças e componentes').waitFor();
const ficha = await textoPagina();
// O site, ao abrir (passo 1), padroniza os nomes do cadastro de fornecedores (FORNECEDOR TESTE → Fornecedor Teste) e grava no servidor;
// a ficha mostra o nome gravado, então a conferência não diferencia maiúsculas.
const faltaNaFicha = ['Identificação', 'CORREIA', 'Manutenção e controle', '15/01/20', 'FORNECEDOR TESTE', 'LOJA › COZINHA', 'Nº T-001'].filter((x) => !ficha.toUpperCase().includes(x.toUpperCase()));
ok(!faltaNaFicha.length, 'A ficha mostra identificação, peça, manutenção (DD/MM/AA), fornecedor e setor' + (faltaNaFicha.length ? ' — faltou: ' + faltaNaFicha.join(', ') + ' (linha do fornecedor: ' + JSON.stringify(ficha.slice(ficha.indexOf('Fornecedor'), ficha.indexOf('Fornecedor') + 60)) + ')' : ''));
ok((await p.locator('.ficha-bem-foto img').getAttribute('src')).startsWith('blob:') && (await p.getByRole('list', { name: 'Imagens e documentos' }).innerText()).includes('masseira.png'), 'A ficha mostra a foto principal e o arquivo do aparelho');
await p.getByRole('button', { name: 'Etiqueta', exact: true }).click();
await p.locator('.etiqueta-bem-qr svg').waitFor();
ok((await p.locator('.etiqueta-bem').innerText()).includes('T-001'), 'A etiqueta tem o QR Code e o número do patrimônio');
await p.getByRole('button', { name: 'Voltar', exact: true }).click();

/* ---------- 4) Baixa pelo servidor ---------- */
await p.getByRole('button', { name: 'Baixar', exact: true }).click();
await p.getByRole('button', { name: 'Registrar baixa' }).click();
await p.getByText('Escolha o motivo da baixa.').waitFor({ timeout: 15000 });
ok(true, 'Sem motivo, o servidor recusa a baixa');
await p.getByLabel('Motivo da baixa *', { exact: true }).selectOption('descarte');
await p.getByRole('button', { name: 'Registrar baixa' }).click();
await p.getByText('Baixa registrada.').waitFor({ timeout: 15000 });
ok((await textoPagina()).includes('Baixa patrimonial') && await p.getByRole('button', { name: 'Baixar', exact: true }).count() === 0, 'Baixa registrada: a ficha mostra a baixa e não oferece Baixar de novo');
await p.getByRole('button', { name: 'Voltar', exact: true }).click();
ok(await item('MASSEIRA').count() === 0, 'O bem baixado sai da lista');
await p.getByLabel('Mostrar inativos e baixados').check();
ok((await item('MASSEIRA').innerText()).includes('Baixado'), '...e volta com "Mostrar inativos e baixados", como Baixado');

/* ---------- 5) Editar e Novo: o formulário novo (React), e a volta para a lista depois de salvar ---------- */
await item('ASSADEIRA').getByRole('link', { name: 'Editar ASSADEIRA 60X70' }).click();
await p.waitForURL(/\/novo\/patrimonios\/bem-assadeira/, { timeout: 30000 });
await p.getByLabel('Marca', { exact: true }).waitFor({ timeout: 30000 });
await p.getByLabel('Marca', { exact: true }).fill('marca nova');
await p.getByRole('button', { name: 'Salvar patrimônio' }).first().click();
await p.waitForURL(/\/novo\/patrimonios(\?|$)/, { timeout: 30000 });
await item('ASSADEIRA').waitFor({ timeout: 30000 });
ok((await textoPagina()).includes('Patrimônio salvo.'), 'Editar abre o formulário novo e salvar volta para a lista com o aviso');
await p.locator('summary', { hasText: 'Colunas' }).click();
await p.locator('.colunas-menu label', { hasText: 'Marca' }).locator('input').check();
ok((await item('ASSADEIRA').innerText()).includes('Marca Nova'), 'A marca é gravada formatada como o site faz (Marca Nova) e a lista já mostra a mudança vinda do servidor');
await p.getByRole('link', { name: 'Novo patrimônio' }).click();
await p.waitForURL(/\/novo\/patrimonios\/novo/, { timeout: 30000 });
await p.getByRole('button', { name: 'Cancelar' }).first().click();
await p.waitForURL(/\/novo\/patrimonios(\?|$)/, { timeout: 30000 });
ok(true, '"Novo patrimônio" abre o formulário novo; Cancelar volta para a lista');

/* ---------- 6) Link de cadastro (simulação de teste) ---------- */
await item('ASSADEIRA').waitFor({ timeout: 30000 });
await p.getByRole('button', { name: 'Link de cadastro' }).click();
ok((await p.getByLabel('Link', { exact: true }).inputValue()).endsWith('/index.html?cadastro-teste=patrimonio'), 'O link de cadastro é o mesmo do site (simulação: só neste navegador)');
await p.getByRole('button', { name: 'Voltar', exact: true }).click();

/* ---------- 7) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/patrimonios', { waitUntil: 'load' });
    await item('ASSADEIRA').waitFor({ timeout: 30000 });
    const l1 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input[type=search]')).fontSize));
    await p.getByRole('button', { name: 'Ver ficha de ASSADEIRA 60X70' }).click();
    await p.getByText('Identificação').waitFor();
    const l2 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(l1 <= 0 && l2 <= 0 && fonte >= 16, `Sem rolagem lateral e busca com 16 px: patrimonios ${largura}px ${tema} (lista ${l1}, ficha ${l2}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações de RET - Patrimônios passaram.`);
