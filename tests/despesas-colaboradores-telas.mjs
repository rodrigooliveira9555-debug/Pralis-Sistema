// DES - Despesas Colaboradores (P-98 item 5, 15/12/2026), no navegador. A API é FINGIDA aqui, com o contrato de
// servidor/api/src/lancamentos/lancamentos.controller.ts (regras e banco: servidor/tests/integracao/lancamentos.test.ts, "credor Colaborador").
// Confere: o cartão abre a tela (não a vazia), sem colaborador a lista pede a escolha, a busca por colaborador e mês, a lista e o total, o mês
// anterior, "Nova despesa" abre a DES - Despesas com o Colaborador já escolhido e o POST leva o credor, a lista relê depois de salvar, a linha
// abre o lançamento, quem não cria não vê "Nova despesa", sem acesso ao DP a tela não mostra nada, 403, 4 larguras sem rolagem lateral, tema escuro e nenhum erro de JavaScript.
// Dados fictícios. Uso: node tests/despesas-colaboradores-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const pessoa = (id, nome, situacao) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.444.777-••', whatsapp: null, email: null, nascimento: null },
  cpf: '11144477735', admissao: { periodoTeste: null, completoEm: null, ativadoEm: null, desligamento: null },
});
const colaboradores = [pessoa('c1', 'Carla Teste', 'ativo'), pessoa('c2', 'Davi Teste', 'inativo'), pessoa('c3', 'Eva Teste', 'cancelado')];
const lanc = (id, venc, obs, valor, pago = null) => ({
  id, categoria: 'despesas', dataReferencia: venc, dataVencimento: venc, dataPagamento: pago, observacao: obs, valorOriginal: valor, jurosTipo: null,
  jurosValorInformado: null, valorAcrescimo: '0.00', descontoGeralTipo: null, descontoGeralValor: null, valorDesconto: '0.00', valorTotal: valor, contaNome: null,
  grupoId: null, grupoNome: null, numeroDocumentoFiscal: null, dataDocumentoFiscal: null, credorTipo: 'colaborador', credorId: 'c1', credorNome: 'Carla Teste',
  recorrenciaId: null, recorrenciaOrdem: null, pendenteDiscriminacao: true, atualizadoEm: '2026-12-01T10:00:00.000Z',
});
let despesas = [];
let modo = 'cria'; // 'cria' | 've' | 'sem-acesso' | 'sem-dp'
const pedidos = [];
const json = (r, status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });

let falhas = 0;
const ok = (cond, msg, visto) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}${cond || visto === undefined ? '' : ' (visto: ' + JSON.stringify(visto) + ')'}`); if (!cond) falhas++; };
const mesDe = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const agora = new Date(); const MES = mesDe(agora); const ANTES = mesDe(new Date(agora.getFullYear(), agora.getMonth() - 1, 1));

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];

async function abrirPagina(largura, tema = 'luz') {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: 900 } });
  const permissoes = modo === 'cria' ? ['lancamentos_visualizar', 'lancamentos_criar', 'lancamentos_editar', 'pessoas_visualizar']
    : modo === 'sem-dp' ? ['lancamentos_visualizar', 'lancamentos_criar'] : ['lancamentos_visualizar', 'pessoas_visualizar'];
  const sessao = { ...SESSAO_LOCAL, perfil: { ...SESSAO_LOCAL.perfil, papel: 'usuario', permissoes } };
  await ctx.addInitScript(([s, t]) => { sessionStorage.setItem('cicluz-sync-aba', s); localStorage.setItem('cicluz-tema', t); }, [JSON.stringify(sessao), tema]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/colaboradores', (r) => json(r, 200, { ok: true, data: { hoje: '2026-12-15', podeVer: true, podeEditar: false, podeVerSaude: false, colaboradores } }));
  await s.route('**/api/financeiro/grupos**', (r) => json(r, 200, { ok: true, data: { grupos: [] } }));
  await s.route('**/api/contas', (r) => json(r, 200, { ok: true, data: { contas: [{ nome: 'CNT Cofre', situacao: 'ATIVA' }] } }));
  await s.route('**/api/lancamentos/**', async (r) => {
    const q = r.request(); const u = new URL(q.url());
    pedidos.push({ metodo: q.method(), caminho: u.pathname, busca: Object.fromEntries(u.searchParams), corpo: q.postData() ? JSON.parse(q.postData()) : null });
    if (modo === 'sem-acesso') return json(r, 403, { title: 'Sem permissão para ver lançamentos.', status: 403, code: 'INSUFFICIENT_PERMISSION' });
    if (q.method() === 'GET' && u.pathname.startsWith('/api/lancamentos/item/')) return json(r, 200, { ok: true, data: { ...despesas.find((l) => l.id === u.pathname.split('/').pop()), itens: [] } });
    if (q.method() === 'GET') {
      const ini = u.searchParams.get('dataInicio'); const fim = u.searchParams.get('dataFim');
      const lista = despesas.filter((l) => l.credorId === u.searchParams.get('credorId') && l.dataVencimento >= ini && l.dataVencimento <= fim);
      const soma = lista.reduce((t, l) => t + Math.round(Number(l.valorTotal) * 100), 0);
      return json(r, 200, { ok: true, data: { lancamentos: lista, total: lista.length, page: 1, pageSize: 100, valorTotal: (soma / 100).toFixed(2) } });
    }
    const c = JSON.parse(q.postData());
    despesas.push(lanc('d' + (despesas.length + 1), c.dataVencimento, c.observacao, c.valorOriginal));
    return json(r, 201, { ok: true, data: { id: 'd' + despesas.length } });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && window.CicluzDespesasColaboradores && window.CicluzLancamentos && window.CicluzTransferencias);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return { ctx, s };
}
const semLateral = (s) => s.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

try {
  despesas = [lanc('d1', MES + '-05', 'Hora extra de novembro', '120.50', MES + '-06'), lanc('d2', MES + '-10', 'Vale', '50.00'), lanc('d0', ANTES + '-20', 'Adiantamento', '200.00')];
  {
    const { ctx, s } = await abrirPagina(1024);
    // O cartão abre a tela (não a tela vazia "em definição").
    await s.evaluate(() => menuBack(2, 'Lançamentos Colaboradores')());
    const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Despesas Colaboradores' });
    ok((await cartao.count()) === 1, 'um cartão só das Despesas Colaboradores');
    await cartao.click();
    const tela = s.locator('#despesas-colaboradores');
    await tela.waitFor({ state: 'visible' });
    ok((await tela.locator('.head h2').innerText()) === 'DES - Despesas Colaboradores', 'título no cabeçalho');
    ok(/Saídas · Despesas \/ .*Colaboradores \/ DES - Despesas Colaboradores$/.test(await tela.locator('.head p').textContent()), 'caminho no cabeçalho', await tela.locator('.head p').textContent());
    ok(/Escolha o colaborador/.test(await tela.locator('.compras-vazio').innerText()), 'sem colaborador: pede a escolha');
    ok(await tela.getByRole('button', { name: /Nova despesa/ }).isDisabled(), '"Nova despesa" travada sem colaborador');
    ok(!pedidos.some((p) => p.caminho.startsWith('/api/lancamentos')), 'sem colaborador: nenhuma busca');
    const sel = tela.getByLabel('Colaborador', { exact: true });
    await s.waitForFunction(() => document.querySelectorAll('#despesas-colaboradores select option').length >= 3);
    const opcoes = await sel.locator('option').allInnerTexts();
    ok(opcoes.includes('Carla Teste') && opcoes.includes('Davi Teste (desligado)') && !opcoes.some((o) => /Eva/.test(o)), 'ativo e desligado na lista; cancelado fora', opcoes);

    // Escolhe a Carla: busca do mês pelo credor e mostra a lista e o total.
    await sel.selectOption('c1');
    await tela.locator('.compras-tabela tbody tr').first().waitFor();
    const busca = pedidos.filter((p) => p.metodo === 'GET' && p.caminho === '/api/lancamentos/despesas').at(-1);
    ok(busca && busca.busca.credorTipo === 'colaborador' && busca.busca.credorId === 'c1' && busca.busca.dataInicio === MES + '-01' && busca.busca.dataFim.startsWith(MES), 'GET por colaborador e mês', busca && busca.busca);
    ok((await tela.locator('.compras-tabela tbody tr').count()) === 2, 'duas despesas no mês');
    const texto = await tela.innerText();
    ok(/Hora extra de novembro/.test(texto) && /Pago em 06\//.test(texto) && /Pendente/.test(texto), 'observação e situação na lista');
    ok(/R\$\s?170,50/.test(await tela.locator('.despesas-colab-total').innerText()), 'total do mês R$ 170,50', await tela.locator('.despesas-colab-total').innerText());
    // Mês anterior.
    await tela.getByRole('button', { name: 'Mês anterior' }).click();
    await s.waitForFunction(() => /Adiantamento/.test(document.querySelector('#despesas-colaboradores').innerText));
    ok((await tela.locator('.compras-tabela tbody tr').count()) === 1, 'mês anterior: uma despesa');
    await tela.getByRole('button', { name: 'Próximo mês' }).click();
    await s.waitForFunction(() => document.querySelectorAll('#despesas-colaboradores .compras-tabela tbody tr').length === 2);

    // Nova despesa: abre a DES - Despesas com o Colaborador já escolhido; o POST leva o credor; a lista relê.
    await tela.getByRole('button', { name: /Nova despesa/ }).click();
    const d = s.locator('dialog[open]'); await d.waitFor(); await s.waitForTimeout(500);
    ok((await d.locator('h2').first().innerText()).trim() === 'Nova Despesa', 'abre a Nova Despesa');
    const credor = await d.evaluate((dlg) => { const l = [...dlg.querySelectorAll('label.compras-campo')].find((x) => x.querySelector('.compras-rotulo')?.textContent === 'Nome'); const sel = l && l.querySelector('select'); return sel ? { valor: sel.value, texto: sel.options[sel.selectedIndex]?.textContent } : null; });
    ok(credor && credor.valor === 'c1' && credor.texto === 'Carla Teste', 'credor Colaborador já escolhido', credor);
    ok(/O credor Colaborador é gravado/.test(await d.innerText()), 'aviso: o Colaborador é gravado');
    await d.locator('.lancamento-valor-tela').click();
    for (const n of ['3', '0', '0', '0']) await d.locator('.lancamento-tecla', { hasText: new RegExp('^' + n + '$') }).click();
    await d.locator('.lancamento-tecla.igual').click();
    await d.getByLabel('Observação *').fill('Hora extra de dezembro');
    const antes = pedidos.length;
    await d.locator('button[type=submit].standard-form-action').last().click();
    await s.waitForFunction(() => !document.querySelector('dialog[open]'));
    const post = pedidos.slice(antes).find((p) => p.metodo === 'POST');
    ok(post && post.caminho === '/api/lancamentos/despesas' && post.corpo.credor && post.corpo.credor.tipo === 'colaborador' && post.corpo.credor.id === 'c1' && post.corpo.valorOriginal === '30.00', 'POST com o credor e o valor', post && post.corpo);
    await s.waitForFunction(() => document.querySelectorAll('#despesas-colaboradores .compras-tabela tbody tr').length === 3);
    ok(pedidos.slice(antes).filter((p) => p.metodo === 'GET' && p.caminho === '/api/lancamentos/despesas').length >= 1, 'depois de salvar, a lista relê');

    // A linha abre o lançamento.
    await tela.locator('.compras-tabela tbody tr', { hasText: 'Vale' }).click();
    await d.waitFor(); await s.waitForTimeout(400);
    ok(pedidos.some((p) => p.caminho === '/api/lancamentos/item/d2'), 'a linha abre o lançamento');
    const credorEd = await d.evaluate((dlg) => [...dlg.querySelectorAll('label.compras-campo')].find((x) => x.querySelector('.compras-rotulo')?.textContent === 'Nome')?.querySelector('select')?.value);
    ok(credorEd === 'c1', 'na edição, o credor gravado aparece escolhido', credorEd);
    await s.evaluate(() => document.querySelectorAll('dialog[open]').forEach((x) => x.close()));
    ok(erros.length === 0, 'sem erro de JavaScript', erros.splice(0));
    await ctx.close();
  }

  // Larguras e tema escuro.
  for (const [largura, tema] of [[390, 'luz'], [768, 'luz'], [1440, 'luz'], [390, 'sombra']]) {
    const { ctx, s } = await abrirPagina(largura, tema);
    await s.evaluate(() => window.CicluzDespesasColaboradores.abrir({ colaboradorId: 'c1' }));
    await s.locator('#despesas-colaboradores .compras-tabela tbody tr').first().waitFor();
    ok(await semLateral(s), `${largura} ${tema}: sem rolagem lateral`);
    const cores = await s.evaluate(() => { const t = document.querySelector('.despesas-colab-total'); const c = getComputedStyle(t); return [c.color, getComputedStyle(document.body).backgroundColor]; });
    ok(cores[0] !== cores[1], `${largura} ${tema}: total legível`, cores);
    ok(erros.length === 0, `${largura} ${tema}: sem erro de JavaScript`, erros.splice(0));
    await ctx.close();
  }

  // Quem só consulta não vê "Nova despesa"; sem permissão, o aviso.
  modo = 've';
  {
    const { ctx, s } = await abrirPagina(1024);
    await s.evaluate(() => window.CicluzDespesasColaboradores.abrir({ colaboradorId: 'c1' }));
    await s.locator('#despesas-colaboradores .compras-tabela tbody tr').first().waitFor();
    ok((await s.locator('#despesas-colaboradores').getByRole('button', { name: /Nova despesa/ }).count()) === 0, 'só consulta: sem "Nova despesa"');
    await ctx.close();
  }
  modo = 'sem-acesso';
  {
    const { ctx, s } = await abrirPagina(1024);
    await s.evaluate(() => window.CicluzDespesasColaboradores.abrir({ colaboradorId: 'c1' }));
    await s.locator('#despesas-colaboradores [role=alert]').waitFor();
    ok(/não tem permissão/.test(await s.locator('#despesas-colaboradores [role=alert]').innerText()), '403: avisa sem permissão');
    ok((await s.getByRole('button', { name: 'Tentar de novo' }).count()) === 1, '403: "Tentar de novo"');
    ok(erros.length === 0, 'sem erro de JavaScript', erros.splice(0));
    await ctx.close();
  }
  // Sem acesso ao DP (Marco, 15/12/2026): a tela avisa e não busca nada; o servidor também recusa (CREDOR_SO_DP, teste de integração).
  modo = 'sem-dp';
  {
    const { ctx, s } = await abrirPagina(1024);
    const antes = pedidos.length;
    await s.evaluate(() => window.CicluzDespesasColaboradores.abrir({ colaboradorId: 'c1' }));
    await s.locator('#despesas-colaboradores .compras-vazio').waitFor();
    ok(/Só quem tem acesso ao DP/.test(await s.locator('#despesas-colaboradores .compras-vazio').innerText()), 'sem DP: avisa que só o DP vê');
    ok(!pedidos.slice(antes).some((p) => p.caminho === '/api/lancamentos/despesas'), 'sem DP: nenhuma busca por colaborador');
    ok(erros.length === 0, 'sem erro de JavaScript', erros.splice(0));
    await ctx.close();
  }
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
