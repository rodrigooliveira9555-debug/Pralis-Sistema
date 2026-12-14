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
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
const abrirFornecedores = () => p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); CicluzCompras.abrir('fornecedores'); });
await p.waitForFunction(() => window.CicluzComprasDados && window.CicluzCompras && window.CicluzSessao && window.CicluzSessao.perfil && window.CicluzSessao.perfil.usuarioId);
await abrirFornecedores();
await p.locator('#compras-fornecedores.show').waitFor();

/* ---------- 1) Gerar o link (só copiar) ---------- */
async function gerarLink(acao) {
  await p.locator('.view.show button[aria-label="Enviar link para cadastro"]').click();
  const painel = p.locator('.view.show .compras-enviar-painel');
  const resposta = p.waitForResponse((r) => r.url().endsWith('/api/convites') && r.request().method() === 'POST');
  await acao(painel);
  const r = await resposta;
  ok(r.status() === 200, 'O servidor gerou o convite (' + r.status() + ')');
  const token = (await r.json()).data.token;
  await painel.locator('p[role=status]', { hasText: 'Link' }).waitFor();
  return { painel, token };
}
const { painel, token } = await gerarLink((x) => x.getByRole('button', { name: 'Só gerar e copiar o link' }).click());
ok(/^[A-Za-z0-9_-]{43}$/.test(token), 'O link leva um token de 43 letras');
{ const t = await painel.locator('p[role=status]').textContent(); ok(/vale até/i.test(t) || (ehWebkit && t.includes('cadastro-fornecedor.html')), 'A tela diz até quando o link vale (ou mostra o link para copiar): ' + t); }
await painel.locator('button[aria-label="Fechar"]').click();
await p.locator('.view.show .compras-convites', { hasText: '1 link enviado aguardando' }).waitFor();
ok(true, 'A lista mostra o link aguardando o fornecedor');

/* ---------- 2) O fornecedor, sem login, preenche e envia ---------- */
const fora = await navegador.newContext({ viewport: { width: 390, height: 844 } });
await semFontes(fora);
const f = await fora.newPage();
f.on('pageerror', (e) => erros.push('página pública: ' + e.message));
await f.goto(api.url + '/cadastro-fornecedor.html#' + token, { waitUntil: 'load' });
await f.getByRole('button', { name: 'Enviar cadastro' }).waitFor();
ok((await f.locator('#subtitulo').textContent()).includes('preencha até'), 'A página pública mostra a empresa e o prazo');
ok(!f.url().includes('#'), 'O token sai do endereço (histórico) assim que a página o lê: ' + f.url());
const enviar = f.getByRole('button', { name: 'Enviar cadastro' });
await enviar.click();
ok((await f.locator('.cf-erro').textContent()).includes('produtos'), 'Sem marcar o que oferece, não envia');
await f.getByLabel('Vendo produtos').check();
await f.getByLabel('Nome fantasia *').fill('Moinho Exemplo');
await f.getByLabel('Razão social *').fill('Moinho Exemplo Ltda');
await f.getByLabel('CNPJ *').fill('11222333000182');
await f.getByLabel('Nome de quem atende *').fill('Atendente Exemplo');
await f.getByLabel('WhatsApp com DDD *').fill('11900000000');
await enviar.click();
ok((await f.locator('.cf-erro').textContent()).includes('CNPJ') && (await f.getByLabel('CNPJ *').inputValue()) === '11.222.333/0001-82', 'CNPJ com dígito errado é recusado na página (e aparece com máscara)');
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
await f.goto(api.url + '/cadastro-fornecedor.html#' + token, { waitUntil: 'load' });
await f.reload({ waitUntil: 'load' }); // só o # mudou: recarrega para a página ler o token
await f.getByText('já foi usado ou venceu').waitFor();
ok(true, 'O mesmo link não abre de novo (uso único)');
await f.goto(api.url + '/cadastro-fornecedor.html#curto', { waitUntil: 'load' });
await f.reload({ waitUntil: 'load' }); // só o "#" mudou: o navegador não recarrega sozinho
await f.getByText('não está completo').waitFor();
ok(true, 'Link cortado avisa que não está completo');

/* ---------- 3) Quem compra aprova: vira fornecedor e abre para revisar ---------- */
await abrirFornecedores();
const recebido = p.locator('.view.show .compras-recebido', { hasText: 'Moinho Exemplo' });
await recebido.waitFor();
ok((await recebido.textContent()).includes('CNPJ 11.222.333/0001-81') && !(await recebido.textContent()).includes('Já existe'), 'O cadastro recebido aparece na fila com o CNPJ, sem aviso de repetido');
ok(await p.evaluate(() => !CicluzComprasDados.dados.fornecedores.some((x) => x.nome === 'Moinho Exemplo')), 'Antes de aprovar, ainda não é fornecedor');
await recebido.getByRole('button', { name: 'Aprovar e revisar' }).click();
await p.locator('dialog.compras-dialog[open]').waitFor();
const criado = await p.evaluate(() => CicluzComprasDados.dados.fornecedores.find((x) => x.nome === 'Moinho Exemplo'));
ok(criado && criado.documento === '11.222.333/0001-81' && criado.razaoSocial === 'Moinho Exemplo Ltda' && criado.whatsapp === '(11) 90000-0000' && criado.categorias.join() === 'produto' && criado.situacao === 'ativo' && criado.endereco.cidade === 'São Paulo' && Boolean(criado.conviteId),
  'Aprovado: o fornecedor nasce com os dados enviados: ' + JSON.stringify(criado));
ok(await p.locator('dialog.compras-dialog[open]').textContent().then((t) => t.includes('Moinho Exemplo')), 'O cadastro abre para conferir e completar');
await p.keyboard.press('Escape');
await p.waitForFunction(() => !document.querySelector('dialog.compras-dialog[open]'));
await p.locator('.view.show .compras-recebido').first().waitFor({ state: 'detached' }).catch(() => {});
ok(await p.locator('.view.show .compras-recebido').count() === 0, 'Depois de aprovado, sai da fila');

/* ---------- 4) WhatsApp abre com a mensagem e o link; repetido avisa; recusar; cancelar ---------- */
const janela = contexto.waitForEvent('page');
const g2 = await gerarLink((x) => x.locator('button[aria-label="Enviar por WhatsApp"]').click());
const wa = await janela;
await wa.waitForLoadState();
const endereco = decodeURIComponent(wa.url());
ok(endereco.startsWith('https://wa.me/?text=') && endereco.includes('/cadastro-fornecedor.html#' + g2.token) && endereco.includes('Prazo para preencher: até'), 'WhatsApp abre com a mensagem, o prazo e o link');
await wa.close();
await g2.painel.locator('button[aria-label="Fechar"]').click();
const f2 = await fora.newPage();
await f2.goto(api.url + '/cadastro-fornecedor.html#' + g2.token, { waitUntil: 'load' });
await f2.getByLabel('Pessoa física (CPF)').check();
ok(await f2.getByLabel('Razão social *').isHidden() && await f2.getByLabel('CPF *').isVisible(), 'Pessoa física: pede CPF e esconde a razão social');
await f2.getByLabel('Presto serviços').check();
await f2.getByLabel('Nome completo *').fill('Prestador Exemplo');
await f2.getByLabel('CPF *').fill('52998224725');
await f2.getByLabel('Nome de quem atende *').fill('Prestador Exemplo');
await f2.getByLabel('WhatsApp com DDD *').fill('11900000002');
await f2.getByRole('button', { name: 'Enviar cadastro' }).click();
await f2.getByText('Recebemos o seu cadastro').waitFor();
ok(true, 'Pessoa física com CPF enviada');
await abrirFornecedores();
const pf = p.locator('.view.show .compras-recebido', { hasText: 'Prestador Exemplo' });
await pf.waitFor();
ok((await pf.textContent()).includes('CPF 529.982.247-25') && (await pf.textContent()).includes('Serviço'), 'Na fila: CPF e Serviço');
await pf.getByRole('button', { name: 'Recusar' }).click();
await p.locator('dialog.compras-dialog[open]').getByRole('button', { name: 'Recusar' }).click();
await pf.waitFor({ state: 'detached' });
ok(await p.evaluate(() => !CicluzComprasDados.dados.fornecedores.some((x) => x.nome === 'Prestador Exemplo')), 'Recusado: não vira fornecedor e sai da fila');

// Um terceiro link, repetindo o CNPJ de quem já está cadastrado: a fila avisa. Depois, um link aberto é cancelado.
const g3 = await gerarLink((x) => x.getByRole('button', { name: 'Só gerar e copiar o link' }).click());
await g3.painel.locator('button[aria-label="Fechar"]').click();
const f3 = await fora.newPage();
await f3.goto(api.url + '/cadastro-fornecedor.html#' + g3.token, { waitUntil: 'load' });
await f3.getByLabel('Vendo produtos').check();
await f3.getByLabel('Nome fantasia *').fill('Repetido Exemplo');
await f3.getByLabel('Razão social *').fill('Repetido Exemplo Ltda');
await f3.getByLabel('CNPJ *').fill('11444777000161');
await f3.getByLabel('Nome de quem atende *').fill('Atendente');
await f3.getByLabel('WhatsApp com DDD *').fill('11900000003');
await f3.getByRole('button', { name: 'Enviar cadastro' }).click();
await f3.getByText('Recebemos o seu cadastro').waitFor();
await abrirFornecedores();
const rep = p.locator('.view.show .compras-recebido', { hasText: 'Repetido Exemplo' });
await rep.waitFor();
ok((await rep.textContent()).includes('Já existe fornecedor com este documento: Fornecedor Já Cadastrado'), 'CNPJ que já é de um fornecedor: a fila avisa antes de aprovar');

const g4 = await gerarLink((x) => x.getByRole('button', { name: 'Só gerar e copiar o link' }).click());
await g4.painel.locator('button[aria-label="Fechar"]').click();
const aberto = p.locator('.view.show .compras-recebido-aberto');
await aberto.first().waitFor();
await aberto.first().getByRole('button', { name: 'Cancelar link' }).click();
await aberto.first().waitFor({ state: 'detached' });
const f4 = await fora.newPage();
await f4.goto(api.url + '/cadastro-fornecedor.html#' + g4.token, { waitUntil: 'load' });
await f4.getByText('já foi usado ou venceu').waitFor();
ok(true, 'Link cancelado não abre mais');

// A lista em 390 e 320 px, claro e escuro, com a fila: sem rolagem lateral.
for (const largura of [390, 320]) {
  for (const escuro of [false, true]) {
    await p.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    await p.setViewportSize({ width: largura, height: 800 });
    const lateral = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(lateral <= 0, 'Fornecedores com a fila em ' + largura + ' px ' + (escuro ? 'escuro' : 'claro') + ': sem rolagem lateral (' + lateral + ')');
  }
}

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações do link de cadastro do fornecedor (navegador + API) passaram');
