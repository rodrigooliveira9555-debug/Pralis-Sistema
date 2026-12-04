// DES - Ponto Eletrônico Importação lê a "Tolerância por marcação" oficial de DES - Parâmetros do DP (API /dp/parametros), e o
// cartão DES - Parâmetros do DP em Cadastros Geral Colaboradores abre a tela nova (/novo/parametros-dp) com uma volta que não
// reabre o cartão. A API é FINGIDA (Playwright route); dados fictícios. Uso: node tests/ponto-tolerancia-oficial.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const { servidor, url } = await iniciar();
const navegador = await abrirNavegador();
const erros = [];
let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });

async function pagina(largura, api) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(largura + 'px: ' + e.message));
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
  if (api) await p.route('**/api/dp/parametros', api);
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof menuBack === 'function' && window.showPontoEletronico);
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return { ctx, p };
}

async function ponto(api, largura = 1024) {
  const { ctx, p } = await pagina(largura, api);
  await p.evaluate(() => window.showPontoEletronico());
  await p.locator('.ponto-tolerancia strong').filter({ hasNotText: 'carregando' }).waitFor();
  const texto = (await p.locator('.ponto-tolerancia').textContent()) || '';
  const campoAntigo = await p.getByLabel('Tolerância (min)').count();
  const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await ctx.close();
  return { texto, campoAntigo, sobra };
}

const TOLERANCIA = {
  chave: 'tolerancia_marcacao_min',
  padrao: 5,
  atual: { valor: 5, vigenteDesde: null },
  proxima: { valor: 4, vigenteDesde: '2099-01-01' },
  historico: [{ valor: 4, vigenteDesde: '2099-01-01', motivo: 'Teste', criadoPor: 'Pessoa Teste', criadoEm: '2026-12-03T12:00:00.000Z' }],
};

try {
  // 1) Com a API: mostra o valor oficial de hoje e a próxima mudança; o campo antigo não existe mais.
  for (const largura of [390, 1024]) {
    const r = await ponto((rota) => json(rota, 200, { ok: true, data: { hoje: '2026-12-03', podeEditar: true, parametros: [TOLERANCIA] } }), largura);
    ok(r.texto.includes('Tolerância: 5 min por marcação'), `${largura}px: mostra a tolerância oficial de hoje`);
    ok(r.texto.includes('Muda para 4 min em 01/01/2099'), `${largura}px: mostra a próxima mudança agendada`);
    ok(r.campoAntigo === 0, `${largura}px: o campo "Tolerância (min)" do aparelho saiu`);
    ok(r.sobra <= 0, `${largura}px: sem rolagem horizontal`);
  }

  // 2) Sem acesso e sem rede: conta com 0 (tudo sinalizado) e avisa o motivo.
  const semAcesso = await ponto((rota) => json(rota, 403, { title: 'Sem permissão', status: 403, code: 'FORBIDDEN' }));
  ok(semAcesso.texto.includes('Sem acesso a DES - Parâmetros do DP. Contando com 0 min.'), 'sem acesso: avisa e conta com 0');
  const semRede = await ponto((rota) => rota.abort());
  ok(semRede.texto.includes('Sem conexão com o servidor. Contando com 0 min.'), 'sem rede: avisa e conta com 0');

  // 3) Vigência futura: a barra mostra quando a tolerância muda (cada dia da conferência usa o valor que valia nele).
  {
    const { ctx, p } = await pagina(1024, (rota) => json(rota, 200, { ok: true, data: { hoje: '2026-12-03', podeEditar: true, parametros: [{ ...TOLERANCIA, historico: [{ ...TOLERANCIA.historico[0], valor: 10, vigenteDesde: '2026-12-10' }] }] } }));
    await p.evaluate(() => window.showPontoEletronico());
    await p.locator('.ponto-tolerancia strong').filter({ hasNotText: 'carregando' }).waitFor();
    ok((await p.locator('.ponto-tolerancia').textContent()).includes('Muda para 10 min em 10/12/2026'), 'mudança futura aparece com a data');
    await ctx.close();
  }

  // 4) Cartão no menu de DES › Cadastros Geral Colaboradores: abre a tela nova e a volta não reabre o cartão.
  {
    const { ctx, p } = await pagina(1024);
    await p.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
    const cartao = p.locator('#sector-content .section-card', { hasText: 'DES - Parâmetros do DP' });
    ok((await cartao.count()) === 1, 'cartão DES - Parâmetros do DP em Cadastros Geral Colaboradores');
    ok((await cartao.locator('svg circle').count()) === 3, 'cartão com o ícone de controles');
    await p.route('**/novo/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>tela nova</p>' }));
    await cartao.click();
    await p.waitForURL(/\/novo\/parametros-dp/);
    const volta = new URL(p.url()).searchParams.get('volta');
    ok(volta === '/#/saidas-despesas/cadastros-geral-colaboradores', 'a volta é a lista do menu, não o cartão: ' + volta);
    await p.unroute('**/novo/**');
    await p.goto(url + volta, { waitUntil: 'load' });
    await p.locator('.view.show h2', { hasText: 'Cadastros Geral Colaboradores' }).waitFor();
    ok(!new URL(p.url()).pathname.startsWith('/novo/'), 'voltar fica no site (sem laço)');
    await ctx.close();
  }

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
