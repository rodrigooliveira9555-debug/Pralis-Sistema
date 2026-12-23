// DES - Folha de Pagamento (Relatórios) e DES - Folha de Pagamento Importação Contabilidade (Lançamentos Colaboradores): ler a planilha,
// ligar as colunas, conferir, importar, substituir e excluir o mês; e a tabela com Projetado, Realizado e Diferença, as colunas à escolha e o
// detalhe do valor. Mora no aparelho (cicluz-folha-custos-v1). Pessoas e valores INVENTADOS.
// Uso: node tests/folha-telas.mjs [pasta]  (com a pasta, guarda retratos para comparar duas versões)
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';
import { abrirSite, contador, guardar, retratista, sobra } from './tela-do-site.mjs';

const PASTA = process.argv[2];
const KEY = 'cicluz-folha-custos-v1';
const t = contador(), ok = t.ok.bind(t), retrato = retratista(PASTA), erros = [];
const limpo = (s) => s.replace(/\s+/g, ' ').trim();
const csv = (texto, name = 'folha-teste.csv') => ({ name, mimeType: 'text/csv', buffer: Buffer.from(texto, 'utf8') });
const CPF = '11144477735';
const PLANILHA = 'CPF;Funcionário;Folha Pag;Premiação;Férias e Rescisões\r\n111.444.777-35;Nome Trocado;1.000,00;100,50;\r\n;bruno teste;2.000,00;;x\r\n;Não Existe;9,99;;\r\n';

const navegador = await abrirNavegador();
const site = await iniciar();
const abrir = (doc) => abrirSite({
  navegador, url: site.url, erros, docs: doc ? { [KEY]: doc } : {}, globais: ['showFolhaCustos', 'showFolhaImportacao', 'CicluzPeople', 'CicluzComprasUI'],
  argumento: CPF,
  preparar: (cpf) => {
    const P = window.CicluzPeople, get = P.get;
    P.load = () => {};
    P.get = () => ({ ...get(), people: [
      { id: 'c1', name: 'Ana Teste', cpf, jobName: 'Atendente', status: 'ATIVO' }, { id: 'c2', name: 'Bruno Teste', status: 'ATIVO' },
      { id: 'c3', name: 'Caio Teste', status: 'INATIVO' },
    ] });
  },
});
try {
  const { p, documento, ctx } = await abrir(null);
  const I = p.locator('#folha-importacao'), R = p.locator('#folha-custos'), janela = p.locator('dialog[open]');
  const fechou = () => p.waitForFunction(() => !document.querySelector('dialog[open]'));
  const enviar = (f) => I.getByLabel('Arquivo da contabilidade (CSV)').setInputFiles(f);
  const conferencia = async () => limpo(await I.locator('fieldset', { hasText: '3. Conferência' }).innerText());
  const linhaDe = async (nome) => limpo(await R.locator('tbody tr', { hasText: nome }).innerText()).toLowerCase();
  const mesDoRelatorio = async () => (await R.locator('.folha-mes b').innerText()).toLowerCase();

  await p.evaluate(() => window.showFolhaImportacao());
  ok(limpo(await I.locator('.head p').innerText()).endsWith('Lançar Colaboradores / DES - Folha de Pagamento Importação Contabilidade'), 'importação: o caminho no cabeçalho: ' + limpo(await I.locator('.head p').innerText()));
  ok((await I.getByLabel('Mês *', { exact: true }).inputValue()) === '12' && (await I.getByLabel('Ano *', { exact: true }).inputValue()) === '2026', 'começa no mês de hoje');
  ok((await I.innerText()).includes('Nenhum mês importado.'), 'sem importação, explica');
  await retrato(p, 'importacao-vazia', I);
  await enviar(csv('só títulos'));
  await p.waitForFunction(() => document.getElementById('compras-aviso')?.textContent.startsWith('Não achei linhas nesse arquivo.'));
  ok((await I.locator('fieldset').count()) === 1, 'arquivo sem linhas: avisa e não abre a conferência');
  await enviar(csv(PLANILHA));
  await I.locator('fieldset', { hasText: '3. Conferência' }).waitFor();
  const colunas = await I.locator('fieldset', { hasText: '2. Qual coluna' }).locator('select').evaluateAll((l) => l.map((s) => s.getAttribute('aria-label') + '=' + s.options[s.selectedIndex].text));
  ok(colunas.length === 10 && colunas[0] === 'CPF do colaborador=CPF' && colunas[1] === 'Nome do colaborador=Funcionário' && colunas.filter((c) => !c.endsWith('Não tem no arquivo')).length === 5, 'sugere as colunas pelo título: ' + JSON.stringify(colunas));
  let c = await conferencia();
  ok(/Linhas do arquivo 3 Colaboradores encontrados no cadastro 2 Linhas sem colaborador no cadastro 1 Valores que não são número 1 Total realizado a importar R\$ 3\.100,50/.test(c), 'confere antes de gravar: ' + c);
  ok(c.includes('Linhas: 4.'), 'diz qual linha do arquivo ficou de fora');
  ok((await documento(KEY)) === null, 'nada gravado até Importar');
  await retrato(p, 'conferencia', I);
  await I.getByLabel('CPF do colaborador', { exact: true }).selectOption('');
  await I.getByLabel('Nome do colaborador', { exact: true }).selectOption('');
  ok((await conferencia()).includes('Indique a coluna do CPF ou a do nome do colaborador.') && (await I.getByRole('button', { name: 'Importar', exact: true }).isDisabled()), 'sem CPF nem nome, não importa');
  await I.getByLabel('CPF do colaborador', { exact: true }).selectOption('0');
  ok(/encontrados no cadastro 1 /.test(await conferencia()), 'só com o CPF, acha uma pessoa');
  await I.getByLabel('Nome do colaborador', { exact: true }).selectOption('1');
  await I.getByRole('button', { name: 'Importar', exact: true }).click();
  await p.waitForFunction(() => document.getElementById('compras-aviso')?.textContent === 'Realizado de Dezembro 2026 importado: 2 colaborador(es).');
  const doc = await documento(KEY);
  const primeira = Object.keys(doc.meses['2026-12'].valores.c1);
  ok(Object.keys(doc).join() === 'version,meses' && Object.keys(doc.meses['2026-12']).join() === 'importadoEm,arquivo,valores' && doc.meses['2026-12'].valores.c1[primeira[0]] === 100000 && doc.meses['2026-12'].valores.c1[primeira[1]] === 10050 && !doc.meses['2026-12'].valores.c3, 'grava centavos por pessoa e por grupo, no mesmo formato');
  guardar(PASTA, 'gravado.json', doc);
  const mes = I.locator('.compras-linha', { hasText: 'Dezembro 2026' });
  ok(/2 colaboradores · total R\$ 3\.100,50 · importado em 08\/12\/2026/.test(limpo(await mes.innerText())), 'o mês entra na lista: ' + limpo(await mes.innerText()));
  await retrato(p, 'importada', I);

  await enviar(csv(PLANILHA.replace('1.000,00', '1.500,00'), 'corrigida.csv'));
  await I.getByRole('button', { name: 'Importar', exact: true }).click();
  ok(limpo(await janela.innerText()).includes('Dezembro 2026 já tem valores importados. Importar de novo substitui o que estava.'), 'mês repetido: pede confirmação');
  await retrato(p, 'substituir', janela);
  await janela.getByRole('button', { name: 'Salvar' }).first().click();
  await fechou();
  ok((await documento(KEY)).meses['2026-12'].valores.c1[primeira[0]] === 150000 && (await documento(KEY)).meses['2026-12'].arquivo === 'corrigida.csv', 'e substitui');
  await enviar(csv(PLANILHA));
  await I.locator('fieldset', { hasText: '3. Conferência' }).getByRole('button', { name: 'Cancelar', exact: true }).click();
  ok((await I.locator('fieldset').count()) === 1, 'Cancelar larga o arquivo');

  // Tocar no mês importado abre o relatório nele.
  await mes.click();
  await R.waitFor({ state: 'visible' });
  ok(limpo(await R.locator('.head p').innerText()).endsWith('Relatórios / DES - Folha de Pagamento'), 'relatório: o caminho no cabeçalho');
  ok((await mesDoRelatorio()) === 'dezembro 2026' && (await R.innerText()).includes('Realizado importado da contabilidade em 08/12/2026 (corrigida.csv).'), 'abre no mês e diz de onde veio o realizado');
  ok((await R.locator('thead .folha-grupo').count()) === 9 && (await R.locator('tbody tr').count()) === 2, 'oito reflexos e o total; quem saiu e não tem valor fica fora');
  const ana = await linhaDe('Ana Teste');
  ok(ana.includes('atendente — r$ 1.500,00 — — r$ 100,50 —') && ana.endsWith('— r$ 1.600,50 —'), 'realizado por reflexo e o total; projetado e diferença em branco: ' + ana);
  ok(limpo(await R.locator('tfoot').innerText()).endsWith('— R$ 3.600,50 —'), 'o total do mês');
  await retrato(p, 'relatorio', R);
  await R.locator('tbody tr', { hasText: 'Ana Teste' }).locator('td').nth(1).press('Enter');
  const detalhe = limpo(await janela.innerText());
  ok(detalhe.includes('Colaborador Ana Teste · Atendente') && detalhe.includes('Valor projetado — Valor realizado R$ 1.500,00 Diferença —') && detalhe.includes('Planilha da contabilidade (corrigida.csv), importada em 08/12/2026') && detalhe.includes('Sem projetado (aguarda as regras da folha)'), 'Enter no valor abre o detalhe: ' + detalhe.slice(0, 160));
  ok(await janela.getByRole('button', { name: 'Agendar pagamento' }).isDisabled(), 'e nada se paga por aqui');
  await retrato(p, 'detalhe', janela);
  await janela.getByRole('button', { name: 'Fechar' }).last().click();
  await fechou();
  await R.getByRole('button', { name: 'Escolher os reflexos que aparecem na tabela' }).click();
  await janela.waitFor();
  await janela.getByLabel(/^Selecionar Premiação$/i).evaluate((c) => c.click());
  await janela.getByRole('button', { name: /^(Salvar|Confirmar)/ }).last().click();
  await fechou();
  ok((await R.locator('thead .folha-grupo').count()) === 8 && (await linhaDe('Ana Teste')).endsWith('— r$ 1.500,00 —'), 'esconder um reflexo tira a coluna e o valor do total');
  ok((await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-folha-colunas-ocultas')))).length === 1, 'a escolha fica no aparelho');
  await R.getByRole('button', { name: 'Mês anterior' }).click();
  ok((await mesDoRelatorio()) === 'novembro 2026' && (await R.innerText()).includes('Nenhuma importação da contabilidade para Novembro 2026.'), 'mês sem importação, explica');
  await R.getByRole('button', { name: 'Próximo mês' }).click();
  for (const w of [1440, 768, 390]) ok((await sobra(p, w)) <= 0, 'relatório: ' + w + 'px sem rolagem para o lado');
  await p.setViewportSize({ width: 1024, height: 1600 });

  // A busca da barra de baixo esconde linhas direto na página; reabrir traz todas.
  await R.locator('tbody tr').first().evaluate((l) => { l.hidden = true; });
  await p.evaluate(() => window.showFolhaImportacao());
  for (const w of [1440, 768, 390]) ok((await sobra(p, w)) <= 0, 'importação: ' + w + 'px sem rolagem para o lado');
  await p.setViewportSize({ width: 1024, height: 1600 });
  await p.evaluate(() => window.showFolhaCustos());
  ok((await R.locator('tbody tr:visible').count()) === 2, 'reabrir mostra todas as linhas');

  await p.evaluate(() => window.showFolhaImportacao());
  await mes.locator('button').first().click();
  await I.getByRole('button', { name: /^Excluir/ }).first().click();
  ok(limpo(await janela.innerText()).includes('O realizado de Dezembro 2026 será apagado deste aparelho.'), 'excluir pede confirmação');
  await janela.getByRole('button', { name: 'Salvar' }).first().click();
  await fechou();
  ok(Object.keys((await documento(KEY)).meses).length === 0 && (await I.innerText()).includes('Nenhum mês importado.'), 'e apaga só aquele mês');
  await ctx.close();

  const ruim = await abrir('{"version":9}');
  await ruim.p.evaluate(() => window.showFolhaCustos());
  ok((await ruim.p.locator('#folha-custos .people-alert').innerText()).startsWith('Não foi possível ler os dados da folha salvos neste aparelho.'), 'documento ilegível: o relatório avisa');
  await ruim.p.evaluate(() => window.showFolhaImportacao());
  await ruim.p.locator('#folha-importacao').getByLabel('Arquivo da contabilidade (CSV)').setInputFiles(csv(PLANILHA));
  ok((await ruim.p.locator('#folha-importacao').getByRole('button', { name: 'Importar', exact: true }).isDisabled()) && (await ruim.documento(KEY)).version === 9, 'e a importação não grava por cima');
  t.fim(erros);
} finally {
  await navegador.close();
  site.servidor.close();
}
