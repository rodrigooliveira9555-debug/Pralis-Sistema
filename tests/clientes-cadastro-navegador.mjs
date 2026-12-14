// VND - Clientes em React (servidor/telas-site/src/telas/clientes/): o cadastro no navegador, sem login (documento do aparelho).
// Novo PF (uma página + Revisão), novo PJ em etapas (cliente mensal, quem assina = o da etapa anterior), campo obrigatório que segura o
// Avançar, editar a PJ e salvar sem mudar nada, corrigir o nome da PF pelo "Editar" da Revisão e desativar pela gaveta da linha.
// No fim, compara o que ficou gravado com o esperado (o mesmo que a tela antiga, dist/compras/clientes.js, gravava: conferido em
// 14/12/2026 rodando este teste também contra ela, com CLIENTES_DIST=<dist antigo> e CLIENTES_GRAVADOS=<arquivo>).
// Servidor de teste em porta livre (tests/servidor.mjs, nunca 8011/8012). Só dados fictícios. Consultas de CEP e CNPJ bloqueadas.
import fs from 'node:fs';
import path from 'node:path';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const agora = '2026-12-08T10:00:00.000Z';
const CLIENTES = [
  { id: 'cl-pf', tipoPessoa: 'fisica', cadastro: 'simples', situacao: 'ativo', nome: 'Ana Exemplo', whatsapp: '(31) 98888-0000', email: 'ana@exemplo.test', aniversario: '08-15',
    endereco: { cep: '36000-000', logradouro: 'Rua das Flores', numero: '10', complemento: 'Casa', bairro: 'Centro', cidade: 'Cidade Exemplo', uf: 'MG' }, criadoEm: agora, atualizadoEm: agora },
  { id: 'cl-pj', tipoPessoa: 'juridica', cadastro: 'completo', situacao: 'ativo', cnpj: '11.222.333/0001-81', razaoSocial: 'Alfa Exemplo Ltda', nomeFantasia: 'Alfa Exemplo', regimeTributario: 'simples',
    endereco: { cep: '36000-000', logradouro: 'Avenida Exemplo', numero: '200', complemento: 'Sala 1', bairro: 'Centro', cidade: 'Cidade Exemplo', uf: 'MG' },
    whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test', contatoNome: 'Bia Exemplo', contatoAniversario: '03-10',
    financeiro: { mesmo: true, nome: 'Bia Exemplo', whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test' },
    representante: { mesmo: true, nome: 'Bia Exemplo', whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test', cargo: 'financeiro', aniversario: '03-10' },
    contrato: { tem: true, clienteMensal: true, formaPagamento: 'boleto', vencimentoDia: 10 }, criadoEm: agora, atualizadoEm: agora },
];

const falhas = [];
const conferir = (ok, texto) => { console.log((ok ? 'ok   ' : 'FALHA ') + texto); if (!ok) falhas.push(texto); };
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
  p.on('pageerror', (x) => erros.push(x.message));
  await p.route(/brasilapi|viacep|receitaws|cnpj\.ws|opencep/, (r) => r.abort());
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
  // Outro dist (a tela antiga, para comparar o que se grava): os arquivos do site vêm de lá.
  if (process.env.CLIENTES_DIST) {
    await p.route(site.url.replace(/\/[^/]*$/, '/') + '**', async (r) => {
      const u = new URL(r.request().url());
      if (u.pathname.startsWith('/api/')) return r.fallback();
      let f = path.join(process.env.CLIENTES_DIST, decodeURIComponent(u.pathname));
      if (f.endsWith(path.sep) || u.pathname === '/') f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) return r.fallback();
      await r.fulfill({ status: 200, contentType: tipos[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
  }
  await p.goto(site.url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzCompras && window.CicluzComprasDados && window.CicluzComprasClientes);
  await p.evaluate((lista) => window.CicluzComprasDados.transacao((d) => { d.clientes = lista; }), CLIENTES);
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzCompras.abrir('clientes-vnd'); });
  await p.waitForFunction(() => document.querySelector('.view.show')?.textContent.includes('Alfa Exemplo'));

  const dlg = () => p.locator('dialog[open]').last();
  const campo = (rotulo) => dlg().locator(`[aria-label="${rotulo}"]`).first();
  const botao = async (texto) => {
    await p.evaluate((t) => {
      const raiz = [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('.view.show');
      const b = [...raiz.querySelectorAll('button')].find((x) => x.offsetParent && (x.getAttribute('aria-label') === t || x.textContent.trim() === t));
      if (!b) throw new Error('botão não achado: ' + t);
      b.click();
    }, texto);
    await p.waitForTimeout(250);
  };
  const etapa = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] .stepper-cartao-selo')].map((x) => x.textContent.trim()).pop() || '');
  const linha = (nome) => p.locator('.view.show .compras-linha.com-acoes', { hasText: nome });
  const gravados = () => p.evaluate(() => JSON.parse(JSON.stringify(window.CicluzComprasDados.dados.clientes)));

  /* 1. Novo PF: Avançar sem o nome segura a etapa; preenchido, Revisão e Salvar. */
  await botao('Cadastrar cliente');
  await botao('Avançar');
  const erro = await dlg().locator('.profiles-error').first().textContent();
  conferir(Boolean(erro && erro.trim()) && (await etapa()).includes('Etapa 1'), 'Novo PF: Avançar com campo obrigatório vazio mostra o erro e fica na etapa 1 (' + (erro || '').trim() + ')');
  await campo('Nome completo *').fill('Davi Exemplo');
  await campo('WhatsApp *').fill('31955554444');
  await campo('E-mail *').fill('davi@exemplo.test');
  await campo('Data de aniversário').fill('2006');
  await campo('Data de aniversário').blur();
  await botao('Avançar');
  conferir((await etapa()).includes('Etapa 2'), 'Novo PF: com tudo preenchido, Avançar leva à Revisão');
  conferir((await dlg().textContent()).includes('Davi Exemplo'), 'Novo PF: a Revisão mostra o nome digitado');
  await botao('Salvar');
  await p.waitForFunction(() => !document.querySelector('dialog[open]'));
  conferir((await gravados()).some((c) => c.nome === 'Davi Exemplo'), 'Novo PF: gravado no documento');

  /* 2. Novo PJ em etapas: dados da empresa, responsável financeiro (mensal), quem assina = o da etapa anterior. */
  await botao('Cadastrar cliente');
  await p.evaluate(() => [...document.querySelectorAll('dialog[open] .compras-tipo-cab')].find((b) => b.textContent.includes('PJ')).click());
  await p.waitForTimeout(250);
  await campo('CNPJ *').fill('11444777000161');
  await campo('Razão Social *').fill('Beta Exemplo Ltda');
  await campo('Nome Fantasia').fill('Beta Exemplo');
  await campo('Regime tributário').selectOption('mei');
  await campo('CEP').fill('36000000');
  await campo('Rua / logradouro').fill('Rua Exemplo');
  await campo('Número').fill('5');
  await campo('Complemento').fill('Loja');
  await campo('Bairro').fill('Centro');
  await campo('Cidade').fill('Cidade Exemplo');
  await campo('UF').selectOption('MG');
  await botao('Avançar');
  conferir((await etapa()).includes('Etapa 2'), 'Novo PJ: etapa 1 completa leva à etapa 2');
  await campo('Nome do responsável *').fill('Caio Responsável');
  await campo('WhatsApp *').fill('31944443333');
  await campo('E-mail (financeiro e/ou fiscal) *').fill('caio@beta.test');
  await campo('Aniversário').fill('1003');
  await campo('Aniversário').blur();
  await botao('É cliente mensal?');
  conferir(await dlg().locator('[aria-label="Vencimento"]').isVisible(), 'Novo PJ: cliente mensal mostra o vencimento já preenchido');
  await botao('Avançar');
  conferir((await etapa()).includes('Etapa 3'), 'Novo PJ: etapa 2 completa leva a Quem assina');
  await botao('O mesmo da etapa anterior (assinante)');
  conferir((await campo('Nome do assinante').inputValue()) === 'Caio Responsável', 'Novo PJ: "O mesmo da etapa anterior" copia o nome do responsável');
  await dlg().getByRole('group', { name: 'Quem assina pela empresa' }).locator('select[aria-label="Cargo na empresa"]').selectOption('socio-proprietario');
  await botao('Avançar');
  conferir((await etapa()).includes('Etapa 4'), 'Novo PJ: sem contrato, vai direto à Revisão (etapa 4)');
  await botao('Salvar');
  await p.waitForFunction(() => !document.querySelector('dialog[open]'));

  /* 3. Editar a PJ e salvar sem mudar nada; 4. corrigir o nome da PF pelo Editar da Revisão. */
  await linha('Alfa Exemplo').click();
  await linha('Alfa Exemplo').click();
  await dlg().waitFor();
  conferir((await etapa()).includes('Etapa 4'), 'Editar PJ: abre na Revisão');
  await botao('Salvar');
  await p.waitForFunction(() => !document.querySelector('dialog[open]'));
  await linha('Ana Exemplo').click();
  await linha('Ana Exemplo').click();
  await dlg().waitFor();
  await botao('Editar Dados do cliente');
  await campo('Nome completo *').fill('Ana Exemplo Souza');
  await botao('Avançar');
  await botao('Salvar');
  await p.waitForFunction(() => !document.querySelector('dialog[open]'));

  /* 5. Desativar pela gaveta da linha (confirmação; nada é apagado). */
  await p.waitForTimeout(400);
  await linha('Beta Exemplo').locator('.account-action-toggle').click();
  await botao('Desativar Beta Exemplo');
  await botao('Desativar');
  await p.waitForTimeout(300);
  const linhaBeta = await linha('Beta Exemplo').getAttribute('class');
  conferir(/\binativo\b/.test(linhaBeta || ''), 'Desativar: a linha fica inativa');
  conferir(await p.evaluate(() => {
    const svg = [...document.querySelectorAll('.view.show .account-row-actions button')].map((b) => b.innerHTML);
    return svg.length > 0 && svg.every((h) => h.includes('<path'));
  }), 'As ações da linha têm o desenho do ícone (path)');

  /* O que ficou gravado: ids e horas trocados por marcas, para comparar com a tela antiga. */
  const lista = await gravados();
  let n = 0;
  const normal = lista.map((c) => {
    const x = { ...c };
    if (!['cl-pf', 'cl-pj'].includes(x.id)) x.id = 'novo-' + ++n;
    ['criadoEm', 'atualizadoEm'].forEach((k) => { if (x[k]) x[k] = 'HORA'; });
    if (x.historico) x.historico = x.historico.map((h) => ({ ...h, em: 'HORA' }));
    return x;
  });
  const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
  const texto = JSON.stringify(ordenar(normal), null, 2);
  if (process.env.CLIENTES_GRAVADOS) fs.writeFileSync(process.env.CLIENTES_GRAVADOS, texto);
  const esperado = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'clientes-cadastro-gravado.json');
  if (!process.env.CLIENTES_DIST && fs.existsSync(esperado))
    conferir(texto === fs.readFileSync(esperado, 'utf8').replace(/\r\n/g, '\n').trimEnd(), 'O que se grava é igual ao da tela antiga (tests/clientes-cadastro-gravado.json)');
  conferir(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas.length ? '\n' + falhas.length + ' falha(s).' : '\nTudo certo.');
process.exit(falhas.length ? 1 : 0);
