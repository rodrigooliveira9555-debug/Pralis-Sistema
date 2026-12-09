// Etapas do ciclo do produto (DP bloco 14a) no DES - Estrutura, no navegador. A API é FINGIDA aqui, com o contrato de
// servidor/api/src/dp/setor-etapas.controller.ts (contrato, permissões e banco: servidor/tests/integracao/dp-setor-etapas.test.ts).
// Confere: a linha "Etapas do ciclo do produto" na janela de editar o lugar (e não na de cadastrar), o resumo, as 11 etapas,
// as atividades sugeridas mudando ao marcar (Copa + Transformar = "Preparar Café"), o PUT, quem só consulta, 390px e tema escuro.
// Dados fictícios. Uso: node tests/setor-etapas-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = { tree: [{ id: 'area-loja', name: 'Loja', color: '#2563eb', children: [{ id: 'setor-copa', name: 'Copa', children: [] }] }], history: [] };
const PRODUTOS = { transformar: [{ produto: 'Café', cozinha: 'Copa' }], venda: [{ bem: 'Balcão', produtos: ['Café', 'Água'] }] };
let etapas = [];
let modo = 'edita'; // 'edita' | 've'
const pedidos = [];

function atender(metodo, caminho, corpo) {
  const podeEditar = modo === 'edita';
  if (caminho === '/api/dp/setor-etapas') return [200, { ok: true, data: { podeEditar, setores: etapas.length ? [{ localId: 'setor-copa', etapas }] : [] } }];
  const localId = decodeURIComponent(caminho.split('/').at(-1));
  if (localId !== 'setor-copa' && localId !== 'area-loja') return [404, { title: 'Este lugar não está na Estrutura.', status: 404, code: 'DP_SETOR_NAO_ENCONTRADO' }];
  if (metodo === 'PUT') {
    pedidos.push({ metodo, localId, corpo });
    if (!podeEditar) return [403, { title: 'Sem permissão', status: 403, code: 'DP_SETOR_ETAPAS_SEM_ACESSO' }];
    etapas = corpo.etapas;
  }
  const minhas = localId === 'setor-copa' ? etapas : [];
  return [200, { ok: true, data: { localId, nome: localId === 'setor-copa' ? 'Copa' : 'Loja', etapas: minhas, podeEditar, produtos: PRODUTOS } }];
}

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
  await ctx.addInitScript(([sessao, arvore]) => {
    sessionStorage.setItem('cicluz-sync-aba', sessao);
    if (!localStorage.getItem('cicluz-org-seed-v1')) { localStorage.setItem('cicluz-location-tree-v1', arvore); localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'teste', added: 0 })); }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify(ARVORE)]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/setor-etapas**', async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()).pathname, req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof showConfig === 'function' && typeof menuBack === 'function' && window.CicluzSetorEtapas && window.CicluzSetorEtapasRegras);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

  const abrirEdicao = async () => {
    await s.evaluate(() => { menuBack(2, 'Cadastros Geral Colaboradores')(); showConfig('area', 'Cadastros Geral Colaboradores'); });
    const arvore = s.locator('#sector-content .location-tree');
    await arvore.getByRole('button', { name: 'Expandir ou recolher Loja' }).click();
    await arvore.getByRole('button', { name: 'Ações de Copa' }).click();
    await arvore.getByRole('button', { name: 'Editar Copa' }).click();
    const janela = s.locator('dialog[open]').last();
    await janela.getByRole('heading', { name: /Editar Setor/ }).waitFor();
    return janela;
  };

  // Cadastrar não tem a linha (o lugar ainda não existe no servidor).
  await s.evaluate(() => { menuBack(2, 'Cadastros Geral Colaboradores')(); showConfig('area', 'Cadastros Geral Colaboradores'); });
  await s.locator('#sector-content').getByRole('button', { name: 'Adicionar Setor em Loja' }).click();
  await s.locator('dialog[open]').getByRole('heading', { name: /Cadastrar Setor/ }).waitFor();
  ok((await s.locator('dialog[open]').getByText('Etapas do ciclo do produto').count()) === 0, 'cadastrar não mostra as etapas');
  await s.locator('dialog[open] .compras-dialog-acoes button', { hasText: 'Cancelar' }).click();

  // Editar: a linha com o resumo; abre a janela das 11 etapas.
  const lugar = await abrirEdicao();
  const linha = lugar.getByRole('button', { name: /Etapas do ciclo do produto/ });
  await linha.getByText('Nenhuma marcada').waitFor();
  ok(true, 'linha das etapas com "Nenhuma marcada"');
  await linha.click();
  const dlg = s.locator('dialog.setor-etapas[open]');
  await dlg.getByRole('heading', { name: 'Etapas do ciclo do produto' }).waitFor();
  ok(/Copa/.test(await dlg.locator('.compras-dialog-sub').innerText()), 'subtítulo com o nome do lugar');
  ok((await dlg.getByRole('checkbox').count()) === 11, '11 etapas para marcar');
  ok(/Marque as etapas/.test(await dlg.locator('.setor-etapas-sugeridas').innerText()), 'sem marcação, pede para marcar');
  ok(/nada entra sozinho/.test(await dlg.innerText()), 'avisa que só sugere');

  // Marcar Transformar e Vender: as sugestões aparecem na hora, com os produtos e o bem.
  await dlg.getByRole('checkbox', { name: /^7\. Transformar/ }).check();
  await dlg.getByRole('checkbox', { name: /^10\. Vender/ }).check();
  const sugeridas = await dlg.locator('.setor-etapas-sugeridas').innerText();
  ok(/Preparar Café/.test(sugeridas), 'Copa + Transformar sugere "Preparar Café"');
  ok(/Vender Café e Água em Balcão|Vender Água e Café em Balcão/.test(sugeridas), 'Vender sugere os produtos do balcão: ' + sugeridas.replace(/\n/g, ' | '));
  ok(pedidos.length === 0, 'nada vai ao servidor antes de Salvar');
  await dlg.locator('.compras-dialog-acoes button[type=submit]').click();
  await s.locator('dialog.setor-etapas').waitFor({ state: 'detached' });
  ok(pedidos.at(-1)?.localId === 'setor-copa' && JSON.stringify(pedidos.at(-1).corpo) === '{"etapas":[7,10]}', 'PUT com as etapas em ordem: ' + JSON.stringify(pedidos.at(-1)));
  await linha.getByText('2 de 11 marcadas').waitFor();
  ok(true, 'resumo atualiza para "2 de 11 marcadas"');
  ok((await s.locator('dialog[open]').count()) === 1, 'a janela do lugar continua aberta');

  // 390px e tema escuro: a janela das etapas sem rolagem para o lado.
  await s.setViewportSize({ width: 390, height: 900 });
  await s.evaluate(() => document.body.classList.add('dark-theme'));
  await linha.click();
  await s.locator('dialog[open]').last().getByRole('heading', { name: 'Etapas do ciclo do produto' }).waitFor();
  const sobra = await s.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); return d.scrollWidth - d.clientWidth; });
  ok(sobra <= 0, `390px, tema escuro, sem rolagem para o lado (${sobra})`);
  ok((await s.locator('dialog[open]').last().getByRole('checkbox', { name: /^7\. Transformar/ }).isChecked()), 'reabre com as etapas gravadas');
  await s.locator('dialog[open]').last().locator('.compras-dialog-acoes button', { hasText: 'Cancelar' }).click();
  await s.locator('dialog[open] .compras-dialog-acoes button', { hasText: 'Cancelar' }).click();
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1024, height: 900 });

  // Quem só consulta: caixas travadas e só Fechar.
  modo = 've';
  const lugar2 = await abrirEdicao();
  await lugar2.getByRole('button', { name: /Etapas do ciclo do produto/ }).click();
  const so = s.locator('dialog.setor-etapas[open]');
  await so.getByText(/Você só consulta/).waitFor();
  ok((await so.getByRole('checkbox', { disabled: true }).count()) === 11, 'quem só vê não marca');
  ok((await so.locator('.compras-dialog-acoes button[type=submit]').count()) === 0, 'quem só vê não tem Salvar');
  ok(pedidos.length === 1, 'nenhum PUT de quem só vê');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
