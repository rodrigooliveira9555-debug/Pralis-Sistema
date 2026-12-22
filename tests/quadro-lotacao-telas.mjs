// DES - Quadro de Lotação no site (moldura do site, 04/12/2026), no navegador. A API é FINGIDA aqui, com o contrato de
// GET /api/dp/postos (servidor/tests/integracao/dp-postos.test.ts) e GET /api/dp/colaboradores (dp-colaboradores.test.ts).
// Confere: o cartão de DES › Relatórios abre a tela no site (sem /novo/), o ocupado pelo posto aberto de quem está ativo, a
// ordem da árvore, o resumo, a projeção em falha, sem acesso, 4 larguras e o tema escuro. Dados fictícios.
// Uso: node tests/quadro-lotacao-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const L = (id, paiId, nivel, ordem, nome) => ({ id, paiId, nivel, ordem, nome, sigla: null, cor: null });
const P = (id, localId, cargoId, cargoNome, horarioId, horarioNome, vagasPrevistas) => ({ id, localId, cargoId, cargoNome, horarioId, horarioNome, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas });
const DADOS = {
  lugares: [L('a1', null, 1, 0, 'Loja'), L('s2', 'a1', 2, 1, 'Padaria'), L('s1', 'a1', 2, 0, 'Caixa')],
  postos: [
    P('m', 's1', 'ref:3', 'Operador de Caixa', 'hr-m', 'Manhã', 2),
    P('t', 's1', 'ref:3', 'Operador de Caixa', 'hr-t', 'Tarde', 1),
    P('pd', 's2', 'cg-1', null, null, null, 0),
  ],
  situacao: { assunto: 'locais', situacao: 'ok', mensagem: null },
};
let modo = 'ok'; // 'ok' | 'sem-acesso' | 'falha'
const C = (id, situacao, postoId) => ({ id, nome: 'Pessoa ' + id, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: postoId ? { postoId, inicio: '2026-12-01', posto: null, localNome: null } : null, contato: null, cpf: null });
// Ocupa quem está ATIVO com o posto aberto; inativo e candidato no mesmo posto não contam.
const PESSOAS = [C('1', 'ativo', 'm'), C('2', 'ativo', 'm'), C('3', 'ativo', 't'), C('4', 'inativo', 'm'), C('5', 'candidato', 't'), C('6', 'ativo', null)];
let pessoas = [];

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  const json = (r, status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  await s.route('**/api/dp/postos', (r) => {
    if (modo === 'sem-acesso') return json(r, 403, { title: 'Sem permissão', status: 403, code: 'FORBIDDEN' });
    return json(r, 200, { ok: true, data: modo === 'falha' ? { ...DADOS, situacao: { assunto: 'locais', situacao: 'falha', mensagem: 'Posto 1 de Caixa: id pt-1 repetido' } } : DADOS });
  });
  await s.route('**/api/dp/colaboradores', (r) => json(r, 200, { ok: true, data: { hoje: '2026-12-03', podeVer: true, podeEditar: false, colaboradores: pessoas } }));
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && window.showQuadroLotacao && window.CicluzComprasUI);

  // O cartão em DES › Relatórios abre a tela no site.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); menuBack(MENU_PESSOAS, 'Relatórios')(); });
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Quadro de Lotação' });
  ok((await cartao.count()) === 1, 'cartão DES - Quadro de Lotação em DES › Relatórios');
  ok((await cartao.locator('svg circle').count()) === 1, 'cartão com o ícone próprio');
  await cartao.click();
  const tela = s.locator('#quadro-lotacao');
  await tela.getByText('Loja › Caixa').waitFor();
  ok(!s.url().includes('/novo/'), 'continua no site');
  ok((await tela.locator('.head h2').innerText()) === 'DES - Quadro de Lotação' && /Relatórios/.test(await tela.locator('.head p').innerText()), 'título e caminho no cabeçalho');
  const caixa = tela.locator('.compras-lista[aria-label="Loja › Caixa"]');
  ok(/0 de 2 vagas ocupadas/.test(await caixa.innerText()) && /Falta 2/.test(await caixa.innerText()), 'sem colaboradores: 0 de 2, falta 2');

  // Com colaboradores: conta pelo posto aberto de cada um.
  pessoas = PESSOAS;
  await s.evaluate(() => window.showQuadroLotacao());
  await tela.getByText('Loja › Caixa').waitFor();
  await s.waitForFunction(() => /2 de 2/.test(document.querySelector('#quadro-lotacao')?.innerText || ''));
  const manha = caixa.locator('.compras-linha', { hasText: 'Manhã' });
  const tarde = caixa.locator('.compras-linha', { hasText: 'Tarde' });
  ok(/2 de 2 vagas ocupadas/.test(await manha.innerText()), 'manhã: 2 de 2 (inativo no mesmo posto não conta)');
  ok(/1 de 1 vaga ocupada/.test(await tarde.innerText()), 'tarde: 1 de 1 (candidato não conta)');
  ok((await caixa.getByText('Completo').count()) === 2, 'os dois postos do caixa completos');
  ok(await tela.getByText('Cargo fora do cadastro').isVisible() && await tela.getByText('Sem vaga prevista').isVisible(), 'cargo sem nome e posto sem vaga aparecem claros');
  const titulos = await tela.locator('.compras-secao .compras-secao-cab h3').allTextContents();
  ok(titulos.join('|') === 'Como funciona|Resumo|Loja › Caixa|Loja › Padaria', 'passo a passo, resumo e grupos na ordem da árvore: ' + titulos.join('|'));
  const resumo = tela.locator('.compras-lista[aria-label="Resumo"]');
  const numero = async (t) => (await resumo.locator('.compras-linha', { has: s.locator('.compras-linha-texto > b', { hasText: new RegExp('^' + t + '$') }) }).locator('.compras-linha-direita').innerText()).trim();
  ok((await numero('Vagas previstas')) === '3' && (await numero('Pessoas')) === '3' && (await numero('Faltam')) === '0' && (await numero('Acima do previsto')) === '0', 'resumo: 3 previstas, 3 pessoas, 0 faltam, 0 acima');
  ok(/3 postos em 2 lugares/.test(await resumo.innerText()) && /100% das vagas ocupadas/.test(await resumo.innerText()), 'resumo explica postos, lugares e a ocupação');
  ok(/3 de 3 vagas/.test(await tela.locator('.compras-secao', { hasText: 'Loja › Caixa' }).locator('.compras-secao-cab').innerText()), 'ocupação do lugar no cabeçalho do grupo');

  // Passo a passo: aberto só enquanto não há posto; o botão esconde e mostra (aria-expanded).
  const passo = tela.getByRole('button', { name: 'Ver o passo a passo' });
  ok((await passo.getAttribute('aria-expanded')) === 'false', 'com postos, o passo a passo vem fechado');
  await passo.click();
  ok(await tela.getByText('1. Ponha o cargo no setor, com as vagas').isVisible(), 'abre o passo a passo');
  await tela.getByRole('button', { name: 'Esconder o passo a passo' }).click();

  // Filtros: só os que têm falta e a busca, com a contagem anunciada.
  await tela.getByRole('combobox', { name: 'Mostrar' }).selectOption({ label: 'Só os completos' });
  ok(await tela.getByText('Mostrando 2 de 3 postos.').isVisible() && (await tela.getByText('Sem vaga prevista').count()) === 0, 'só os completos: "Mostrando 2 de 3 postos."');
  await tela.getByRole('combobox', { name: 'Mostrar' }).selectOption({ index: 0 });
  await tela.getByRole('button', { name: 'Abrir busca: Buscar posto' }).click();
  await tela.getByRole('searchbox', { name: 'Buscar posto' }).fill('zzz');
  ok(await tela.getByText('Nenhum posto com estes filtros.').isVisible(), 'busca sem achado avisa');
  await tela.getByRole('button', { name: 'Limpar os filtros' }).click();
  ok((await tela.getByRole('searchbox', { name: 'Buscar posto' }).inputValue()) === '' && (await tela.locator('.compras-lista[aria-label="Loja › Caixa"]').count()) === 1, 'Limpar os filtros volta a mostrar tudo');

  // Larguras e tema escuro: sem rolagem para o lado.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 800 });
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura}px ${escuro ? 'escuro' : 'claro'}: sem rolagem para o lado (${sobra})`);
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1024, height: 900 });

  // Projeção em falha: avisa que os dados são da última versão boa.
  modo = 'falha';
  await s.evaluate(() => window.showQuadroLotacao());
  ok(await tela.getByText('Os lugares no servidor estão na última versão boa').waitFor().then(() => true, () => false), 'falha da projeção aparece com a mensagem');

  // Sem acesso: mensagem clara, sem "Tentar de novo".
  modo = 'sem-acesso';
  await s.evaluate(() => window.showQuadroLotacao());
  await tela.getByRole('alert').waitFor();
  ok(await tela.getByText('Você não tem acesso ao quadro de lotação').isVisible(), 'sem acesso explica o que pedir');
  ok((await tela.getByRole('button', { name: 'Tentar de novo' }).count()) === 0, 'sem acesso não oferece "Tentar de novo"');
  await ctx.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
