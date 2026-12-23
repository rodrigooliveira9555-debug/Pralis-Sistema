// Link de cadastro do fornecedor (P-29), de ponta a ponta: navegador + API de verdade + Postgres limpo. Quem compra gera o link,
// o fornecedor (sem login, outro navegador) preenche e envia uma vez, e o cadastro só vira fornecedor quando alguém aprova.
// Dados 100% fictícios (CNPJ/CPF de exemplo). Rodar: node tests/fornecedor-link-navegador.mjs (precisa do Docker).
import { abrirNavegador, ehWebkit } from './navegador.mjs';
import assert from 'node:assert/strict';
import { iniciarApi } from './servidor-api.mjs';

const api = await iniciarApi();
const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };
const semFontes = async (alvo) => { await alvo.route('https://fonts.googleapis.com/**', (r) => r.abort()); await alvo.route('https://fonts.gstatic.com/**', (r) => r.abort()); };

const COMPRAS = {
  versao: 1, fornecedores: [{ id: 'f-1', nome: 'Fornecedor Já Cadastrado', documento: '11.444.777/0001-61', tipoPessoa: 'juridica', whatsapp: '(11) 90000-0001', categorias: ['produto'], situacao: 'ativo' }],
  produtos: [], catalogo: [], precosBase: [], historico: [], agendas: [], ocorrencias: [], solicitacoes: [], rodadas: [], convites: [], pedidos: [], movimentos: [],
  conferenciaAgendas: [], conferencias: [], unidades: [], historicoNomes: [], codigoInternoApp: 13213,
};

const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 }, permissions: ehWebkit ? [] : ['clipboard-read', 'clipboard-write'] }); // o WebKit do teste não tem essa permissão: lá o link aparece na tela para copiar
await api.entrar(contexto, { 'cicluz-compras-v1': COMPRAS });
await semFontes(contexto);
// O WhatsApp não é aberto de verdade: a janela recebe uma página vazia no lugar.
await contexto.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>wa</p>' }));
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
const textoDe = async (l) => (await l.textContent()).replace(/\s+/g, ' ');
const abrirFornecedores = async () => { await p.goto(api.url + '/novo/fornecedores', { waitUntil: 'load' }); await p.getByRole('heading', { name: 'Fornecedores', exact: true }).waitFor({ timeout: 60000 }); };
const recebidoDe = (nome) => p.getByRole('list', { name: 'Cadastros recebidos' }).getByRole('listitem').filter({ hasText: nome });
const nomes = async () => (await (await contexto.request.get(api.url + '/api/fornecedores')).json()).data.fornecedores.map((x) => x.nome);
await abrirFornecedores();

/* ---------- 1) Gerar o link (só copiar) ---------- */
async function gerarLink(canal) {
  await p.getByRole('button', { name: 'Enviar link para cadastro' }).click();
  const janela = p.getByRole('dialog', { name: 'Enviar link para cadastro' });
  await janela.getByLabel('Enviar por').selectOption(canal);
  const resposta = p.waitForResponse((r) => r.url().endsWith('/api/convites') && r.request().method() === 'POST');
  await janela.getByRole('button', { name: 'Gerar link' }).click();
  const r = await resposta;
  ok(r.status() === 200, 'O servidor gerou o convite (' + r.status() + ')');
  const token = (await r.json()).data.token;
  await janela.getByText('/novo/cadastro-fornecedor#' + token).waitFor();
  return { janela, token };
}
const fechar = (j) => j.getByRole('button', { name: 'Fechar' }).last().click();
const { janela: j1, token } = await gerarLink('link');
ok(/^[A-Za-z0-9_-]{43}$/.test(token), 'O link leva um token de 43 letras');
await fechar(j1);
await p.getByText('1 link enviado aguardando o fornecedor:').waitFor();
ok(true, 'A lista mostra o link aguardando o fornecedor');

/* ---------- 2) O fornecedor, sem login, preenche e envia ---------- */
const fora = await navegador.newContext({ viewport: { width: 390, height: 844 } });
await semFontes(fora);
const f = await fora.newPage();
f.on('pageerror', (e) => erros.push('página pública: ' + e.message));
await f.goto(api.url + '/cadastro-fornecedor.html#' + token, { waitUntil: 'load' });
await f.getByRole('button', { name: 'Enviar cadastro' }).waitFor();
ok((await f.locator('header').first().textContent()).includes('preencha até'), 'A página pública mostra a empresa e o prazo');
ok(f.url().endsWith('/novo/cadastro-fornecedor'), 'O token sai do endereço (histórico) assim que a página o lê: ' + f.url());
const enviar = f.getByRole('button', { name: 'Enviar cadastro' });
await enviar.click();
ok((await f.getByRole('alert').textContent()).includes('produtos'), 'Sem marcar o que oferece, não envia');
await f.getByRole('checkbox', { name: 'Vendo produtos' }).click();
await f.getByLabel('Nome fantasia *').fill('Moinho Exemplo');
await f.getByLabel('Razão social *').fill('Moinho Exemplo Ltda');
await f.getByLabel('CNPJ *').fill('11222333000182');
await f.getByLabel('Nome de quem atende *').fill('Atendente Exemplo');
await f.getByLabel('WhatsApp com DDD *').fill('11900000000');
await enviar.click();
ok((await f.getByRole('alert').textContent()).includes('CNPJ') && (await f.getByLabel('CNPJ *').inputValue()) === '11.222.333/0001-82', 'CNPJ com dígito errado é recusado na página (e aparece com máscara)');
await f.getByLabel('CNPJ *').fill('11222333000181');
await f.getByLabel('Cidade').fill('São Paulo');
await f.getByLabel('UF').selectOption('SP');
// 320 px, claro e escuro: sem rolagem lateral.
for (const esquema of ['light', 'dark']) {
  await f.emulateMedia({ colorScheme: esquema });
  await f.setViewportSize({ width: 320, height: 700 });
  const lateral = await f.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(lateral <= 0, 'Página pública em 320 px (' + esquema + '): sem rolagem lateral (' + lateral + ')');
}
await f.emulateMedia({ colorScheme: 'light' });
await enviar.click();
await f.getByText('Recebemos o seu cadastro').waitFor();
ok(true, 'O fornecedor vê a confirmação depois de enviar');
await f.goto(api.url + '/novo/cadastro-fornecedor#' + token, { waitUntil: 'load' });
await f.reload({ waitUntil: 'load' }); // só o # mudou: recarrega para a página ler o token
await f.getByText('já foi usado ou venceu').waitFor();
ok(true, 'O mesmo link não abre de novo (uso único)');
await f.goto(api.url + '/novo/cadastro-fornecedor#curto', { waitUntil: 'load' });
await f.reload({ waitUntil: 'load' }); // só o "#" mudou: o navegador não recarrega sozinho
await f.getByText('não está completo').waitFor();
ok(true, 'Link cortado avisa que não está completo');

/* ---------- 3) Quem compra aprova: vira fornecedor e abre para revisar ---------- */
await abrirFornecedores();
const recebido = recebidoDe('Moinho Exemplo');
await recebido.waitFor();
ok((await textoDe(recebido)).includes('CNPJ 11.222.333/0001-81') && !(await textoDe(recebido)).includes('Já existe'), 'O cadastro recebido aparece na fila com o CNPJ, sem aviso de repetido');
ok(!(await nomes()).includes('Moinho Exemplo'), 'Antes de aprovar, ainda não é fornecedor');
await recebido.getByRole('button', { name: 'Aprovar e revisar' }).click();
await p.getByText('Fornecedor cadastrado. Confira e complete o cadastro.').waitFor({ timeout: 20000 });
const revisao = await textoDe(p.locator('main'));
ok(['Moinho Exemplo', '11.222.333/0001-81', 'Moinho Exemplo Ltda', '(11) 90000-0000', 'São Paulo'].every((x) => revisao.includes(x)), 'Aprovado: o cadastro abre na Revisão com os dados enviados');
const doc = JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);
const criado = doc.fornecedores.find((x) => x.nome === 'Moinho Exemplo');
ok(criado.conviteId && criado.categorias.join() === 'produto' && criado.whatsappValido === true && !JSON.stringify(doc).includes('90000-0000'), 'No documento só a parte aberta; o WhatsApp foi cifrado para o servidor');
await p.getByRole('button', { name: 'Cancelar', exact: true }).click();
ok(await recebidoDe('Moinho Exemplo').count() === 0, 'Depois de aprovado, sai da fila');

/* ---------- 4) WhatsApp abre com a mensagem e o link; repetido avisa; recusar; cancelar ---------- */
const g2 = await gerarLink('whatsapp');
const wa = decodeURIComponent(await g2.janela.getByRole('link', { name: 'Abrir no WhatsApp' }).getAttribute('href'));
ok(wa.startsWith('https://wa.me/?text=') && wa.includes('/novo/cadastro-fornecedor#' + g2.token) && wa.includes('Prazo para preencher: até'), 'O WhatsApp abre com a mensagem, o prazo e o link');
await fechar(g2.janela);
const f2 = await fora.newPage();
await f2.goto(api.url + '/novo/cadastro-fornecedor#' + g2.token, { waitUntil: 'load' });
await f2.getByRole('radio', { name: 'Pessoa física (CPF)' }).click();
ok(await f2.getByLabel('Razão social *').count() === 0 && await f2.getByLabel('CPF *').isVisible(), 'Pessoa física: pede CPF e esconde a razão social');
await f2.getByRole('checkbox', { name: 'Presto serviços' }).click();
await f2.getByLabel('Nome completo *').fill('Prestador Exemplo');
await f2.getByLabel('CPF *').fill('52998224725');
await f2.getByLabel('Nome de quem atende *').fill('Prestador Exemplo');
await f2.getByLabel('WhatsApp com DDD *').fill('11900000002');
await f2.getByRole('button', { name: 'Enviar cadastro' }).click();
await f2.getByText('Recebemos o seu cadastro').waitFor();
ok(true, 'Pessoa física com CPF enviada');
await abrirFornecedores();
const pf = recebidoDe('Prestador Exemplo');
await pf.waitFor();
ok((await pf.textContent()).includes('CPF 529.982.247-25') && (await pf.textContent()).includes('Serviço'), 'Na fila: CPF e Serviço');
await pf.getByRole('button', { name: 'Recusar' }).click();
await p.getByRole('dialog', { name: 'Recusar cadastro' }).getByRole('button', { name: 'Recusar', exact: true }).click();
await p.getByText('Cadastro recusado. Os dados enviados foram apagados.').waitFor();
await pf.waitFor({ state: 'detached' });
ok(!(await nomes()).includes('Prestador Exemplo'), 'Recusado: não vira fornecedor e sai da fila');

// Um terceiro link, repetindo o CNPJ de quem já está cadastrado: a fila avisa. Depois, um link aberto é cancelado.
const g3 = await gerarLink('link');
await fechar(g3.janela);
const f3 = await fora.newPage();
await f3.goto(api.url + '/novo/cadastro-fornecedor#' + g3.token, { waitUntil: 'load' });
await f3.getByRole('checkbox', { name: 'Vendo produtos' }).click();
await f3.getByLabel('Nome fantasia *').fill('Repetido Exemplo');
await f3.getByLabel('Razão social *').fill('Repetido Exemplo Ltda');
await f3.getByLabel('CNPJ *').fill('11444777000161');
await f3.getByLabel('Nome de quem atende *').fill('Atendente');
await f3.getByLabel('WhatsApp com DDD *').fill('11900000003');
await f3.getByRole('button', { name: 'Enviar cadastro' }).click();
await f3.getByText('Recebemos o seu cadastro').waitFor();
await abrirFornecedores();
const rep = recebidoDe('Repetido Exemplo');
await rep.waitFor();
ok((await rep.textContent()).includes('Já existe fornecedor com este documento: Fornecedor Já Cadastrado'), 'CNPJ que já é de um fornecedor: a fila avisa antes de aprovar');

const g4 = await gerarLink('link');
await fechar(g4.janela);
const aberto = p.getByRole('list', { name: 'Links aguardando' }).getByRole('listitem');
await aberto.first().waitFor();
await aberto.first().getByRole('button', { name: 'Cancelar link' }).click();
await aberto.first().waitFor({ state: 'detached' });
const f4 = await fora.newPage();
await f4.goto(api.url + '/novo/cadastro-fornecedor#' + g4.token, { waitUntil: 'load' });
await f4.getByText('já foi usado ou venceu').waitFor();
ok(true, 'Link cancelado não abre mais');

// A lista em 390 e 320 px, claro e escuro, com a fila: sem rolagem lateral.
for (const largura of [390, 320]) {
  for (const escuro of [false, true]) {
    await p.evaluate((e) => localStorage.setItem('cicluz-tema', e ? 'sombra' : 'luz'), escuro);
    await p.setViewportSize({ width: largura, height: 800 });
    await abrirFornecedores();
    const lateral = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(lateral <= 0, 'Fornecedores com a fila em ' + largura + ' px ' + (escuro ? 'escuro' : 'claro') + ': sem rolagem lateral (' + lateral + ')');
  }
}

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações do link de cadastro do fornecedor (navegador + API) passaram');
