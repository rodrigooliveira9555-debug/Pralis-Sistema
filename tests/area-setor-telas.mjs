// DES - Área / Setor (React no site desde 09/12/2026), no navegador. A árvore fica no aparelho (cicluz-location-tree-v1) e é a
// mesma que Compras, Organograma, Uniformes e Lotação leem (CicluzLocationTree). Confere o que os prints não pegam: nova área,
// setor pelo + da linha, editar, ordenar de A a Z, mover pela seta do teclado, a busca, excluir transferindo o que está abaixo
// (com o histórico), reabrir a tela sem duplicar a barra, e nenhum erro de JavaScript. Dados fictícios.
// Uso: node tests/area-setor-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const ARVORE = (() => {
  let n = 0;
  const no = (name, filhos = []) => ({ id: 'o' + ++n, identityMode: 'text', sigla: name.slice(0, 3), name, color: '#2563eb', children: filhos });
  return [no('Operação de Loja', [no('Caixa', [no('Principal')]), no('Limpeza')]), no('Gestão de Pessoas', [no('RH')])];
})();
const CHAVE = 'cicluz-location-tree-v1';
// Quantos de cada botão da barra e da busca existem na página.
const CONTAR = () => ['Expandir todos', 'Recolher todos', 'Adicionar área', 'Histórico de transferências', 'Buscar área, setor ou subsetor'].map(
  (r) => document.querySelectorAll('[aria-label="' + r + '"],[title="' + r + '"]').length,
);

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([s, o]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!localStorage.getItem('cicluz-org-seed-v1')) {
      localStorage.setItem('cicluz-location-tree-v1', o);
      localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'teste', added: 0 }));
    }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify({ tree: ARVORE, history: [] })]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  // Vagas e pessoas (10/12/2026): um posto no Caixa (o2) com 2 vagas e uma pessoa ativa; o lugar do posto é o id da árvore.
  const json = (r, corpo) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: corpo }) });
  await s.route('**/api/dp/postos', (r) => json(r, { lugares: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null },
    postos: [{ id: 'p1', localId: 'o2', cargoId: 'ref:0', cargoNome: 'Operador', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 2 }] }));
  await s.route('**/api/dp/colaboradores', (r) => json(r, { hoje: '2026-12-10', podeVer: true, podeEditar: false, colaboradores: [
    { id: 'c1', nome: 'Pessoa Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: { postoId: 'p1', inicio: '2026-12-01', posto: null, localNome: null }, contato: null, cpf: null }] }));
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzLocationTree && window.CicluzComprasUI && window.CicluzTransferencias);
  const dados = () => s.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), CHAVE);
  const nomes = (lista) => lista.map((n) => n.name);
  const view = s.locator('#sector-view');
  const lista = s.locator('#sector-content .location-tree');
  const janela = s.locator('dialog[open]');
  const salvar = async () => { await janela.locator('button.footer-save-accent').click(); await s.waitForTimeout(200); };
  const abrir = () => s.evaluate(() => {
    if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click();
    menuBack(2, 'Cadastros Geral Colaboradores')();
    showConfig('area', 'Cadastros Geral Colaboradores');
  });
  const no = (nome) => lista.locator('.location-node').filter({ has: s.locator(':scope > .location-row .location-name', { hasText: new RegExp('^' + nome + '$') }) }).first();

  await abrir();
  await lista.waitFor();
  ok((await s.locator('#sector-title').innerText()) === 'DES - Área / Setor', 'título DES - Área / Setor');

  // Passo a passo, Resumo e vagas por área, entre a busca e a árvore.
  const painel = s.locator('#sector-content .area-painel');
  await painel.getByText('Vagas e pessoas por área').waitFor();
  const resumo = painel.locator('.compras-lista[aria-label="Resumo"]');
  const numero = async (t) => (await resumo.locator('.compras-linha', { has: s.locator('.compras-linha-texto > b', { hasText: new RegExp('^' + t + '$') }) }).locator('.compras-linha-direita').innerText()).trim();
  ok((await numero('Áreas')) === '2' && /3 setores · 1 subsetor/.test(await resumo.innerText()), 'resumo: 2 áreas, 3 setores, 1 subsetor');
  ok((await numero('Pessoas nas vagas')) === '1 de 2', 'resumo: 1 de 2 pessoas nas vagas');
  ok((await numero('Setores sem cargo')) === '2' && /Operação de Loja › Limpeza, Gestão de Pessoas › RH/.test(await resumo.innerText()), 'setores sem cargo com os nomes');
  const porArea = painel.locator('.compras-lista[aria-label="Vagas e pessoas por área"]');
  ok(/1 de 2/.test(await porArea.locator('.compras-linha', { hasText: 'Operação de Loja' }).innerText()) && /0 de 0/.test(await porArea.locator('.compras-linha', { hasText: 'Gestão de Pessoas' }).innerText()), 'vagas por área: Operação 1 de 2, Gestão 0 de 0');
  const passo = painel.getByRole('button', { name: 'Ver o passo a passo' });
  ok((await passo.getAttribute('aria-expanded')) === 'false', 'com árvore, o passo a passo vem fechado');
  await passo.click();
  ok(await painel.getByText('1. Monte a árvore em quatro níveis').isVisible(), 'abre o passo a passo');
  await painel.getByRole('button', { name: 'Esconder o passo a passo' }).click();
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 900 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px sem rolagem para o lado (${sobra})`);
  }
  await s.setViewportSize({ width: 1280, height: 900 });
  const primeira = await s.evaluate(CONTAR);
  ok((await lista.locator(':scope > .location-node').count()) === 2, 'duas áreas na raiz');
  ok((await no('Operação de Loja').locator('.location-count').first().innerText()) === '3 itens', 'contagem de itens abaixo');

  // Nova área (o botão vai para o cabeçalho como círculo).
  await view.getByRole('button', { name: 'Adicionar área', exact: true }).click();
  await janela.getByLabel(/Nome da área/).fill('Eventos');
  await salvar();
  ok(nomes((await dados()).tree).includes('Eventos'), 'nova área grava');
  ok((await lista.locator(':scope > .location-node').count()) === 3, 'nova área aparece na lista');

  // Setor pelo + da linha: a área abre e mostra o setor.
  await view.getByRole('button', { name: 'Adicionar Setor em Eventos' }).click();
  await janela.getByLabel(/Nome do setor/).fill('Buffet');
  await salvar();
  const eventos = (await dados()).tree.find((n) => n.name === 'Eventos');
  ok(nomes(eventos.children).includes('Buffet'), 'setor grava dentro da área');
  ok(await no('Buffet').isVisible(), 'a área abre e mostra o setor novo');

  // Editar pela seta de ações.
  await view.getByRole('button', { name: 'Ações de Buffet' }).click();
  await view.getByRole('button', { name: 'Editar Buffet' }).click();
  await janela.getByLabel(/Nome do setor/).fill('Buffet Externo');
  await salvar();
  ok(nomes((await dados()).tree.find((n) => n.name === 'Eventos').children).includes('Buffet Externo'), 'editar grava o nome');

  // Mover pela seta do teclado e ordenar de A a Z.
  await no('Gestão de Pessoas').locator(':scope > .location-row .location-move').press('ArrowUp');
  ok(nomes((await dados()).tree)[0] === 'Gestão de Pessoas', 'seta para cima move e grava');
  await s.evaluate(() => document.querySelector('#sector-view .view-alphabetize')?.click());
  await s.waitForTimeout(150);
  ok(nomes((await dados()).tree).join('|') === 'Eventos|Gestão de Pessoas|Operação de Loja', 'A a Z grava a ordem');

  // Busca (o site leva o campo para o rodapé).
  await s.evaluate(() => {
    const i = document.querySelector('input[aria-label="Buscar área, setor ou subsetor"]');
    i.value = 'principal';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  ok((await lista.locator('.location-name').allInnerTexts()).join('|') === 'Operação de Loja|Caixa|Principal', 'busca mostra o caminho até o achado');
  await s.evaluate(() => {
    const i = document.querySelector('input[aria-label="Buscar área, setor ou subsetor"]');
    i.value = 'nada disso';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  ok((await lista.innerText()).includes('Nenhum resultado encontrado.'), 'busca sem achado avisa');
  await s.evaluate(() => {
    const i = document.querySelector('input[aria-label="Buscar área, setor ou subsetor"]');
    i.value = '';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });

  // Excluir a Limpeza levando para o Caixa: some, e vai para o histórico.
  await s.evaluate(() => document.querySelector('#sector-view button[aria-label="Expandir todos"]').click());
  await view.getByRole('button', { name: 'Ações de Limpeza' }).click();
  await view.getByRole('button', { name: 'Excluir Limpeza' }).click();
  const transferir = s.locator('dialog.transfer-dialog[open]');
  await transferir.getByLabel('Destino da transferência').selectOption({ label: 'Operação de Loja / Caixa' }).catch(async () =>
    transferir.getByLabel('Destino da transferência').selectOption({ index: 1 }));
  await transferir.locator('button[type=submit]').click();
  if (await transferir.isVisible()) await transferir.locator('button[type=submit]').click();
  await s.waitForTimeout(200);
  const depois = await dados();
  const loja = depois.tree.find((n) => n.name === 'Operação de Loja');
  ok(!nomes(loja.children).includes('Limpeza') && depois.history.length === 1 && depois.history[0].sourceName === 'Limpeza', 'excluir transfere e guarda no histórico');

  // Reabrir não duplica a barra nem os botões do cabeçalho (o site espelha os do cabeçalho no rodapé: conta igual à da 1ª abertura).
  await abrir();
  await abrir();
  await lista.waitFor();
  const contagem = await s.evaluate(CONTAR);
  ok(JSON.stringify(contagem) === JSON.stringify(primeira), 'reabrir não duplica botões nem busca: ' + JSON.stringify(contagem));
  ok((await lista.locator(':scope > .location-node').count()) === 3, 'reabrir: a árvore toda, recolhida');
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
