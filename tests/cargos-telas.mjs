// DES - Cargos C/Salários no site (a tela de sempre, #jobs-view) com as regras do cadastro de cargos do DP bloco 03d
// (servidor/shared/src/dp/cargos.ts, testadas em servidor/tests/unidade/dp-cargos.test.ts) e o cadastro do cargo (#job-edit). Dados fictícios.
// Uso: node tests/cargos-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const LOCAIS = 'cicluz-cargos-v1';
const REFERENCIA = 'cicluz-cargos-referencia-v1';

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
  // Vagas e pessoas (10/12/2026): o posto guarda o id próprio do cargo local (b2 = Barista), como o organograma grava.
  const json = (r, corpo) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: corpo }) });
  await s.route('**/api/dp/postos', (r) => json(r, { lugares: [{ id: 'l1', paiId: null, nivel: 1, ordem: 0, nome: 'Loja', sigla: null, cor: null }],
    postos: [{ id: 'p1', localId: 'l1', cargoId: 'b2', cargoNome: 'Barista', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 2 }],
    situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } }));
  await s.route('**/api/dp/colaboradores', (r) => json(r, { hoje: '2026-12-10', podeVer: true, podeEditar: false, colaboradores: [
    { id: 'c1', nome: 'Pessoa Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: { postoId: 'p1', inicio: '2026-12-01', posto: null, localNome: null }, contato: null, cpf: null },
    { id: 'c2', nome: 'Pessoa Inativa', situacao: 'inativo', turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: { postoId: 'p1', inicio: '2026-12-01', posto: null, localNome: null }, contato: null, cpf: null }] }));
  const alertas = [];
  s.on('dialog', async (dl) => { alertas.push(dl.message()); await dl.accept(); });
  const ler = (k) => s.evaluate((x) => JSON.parse(localStorage.getItem(x) || 'null'), k);

  await s.goto(site.url, { waitUntil: 'load' });
  await s.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [LOCAIS, [
    { id: 'a1', nome: 'Repositor Noturno', categoria: 'Loja', origem: 'local', nivel: 'intermediario' },
    { id: 'b2', nome: 'Barista', categoria: 'Café', origem: 'local' }
  ]]);
  await s.reload({ waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && typeof showJobs === 'function');

  // Abre pelo cartão de sempre.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Cargos C/Salários' });
  ok((await cartao.count()) === 1, 'um cartão só de DES - Cargos C/Salários');
  await cartao.click();
  const tela = s.locator('#jobs-view');
  await tela.waitFor({ state: 'visible' });
  ok(!s.url().includes('/novo/'), 'continua no site');
  const linha = (chave) => s.locator(`#jobs-list .job-item[data-menu-item-key="${chave}"]`);
  ok((await linha('local:1').count()) === 1, 'Barista na lista');
  // P-96: a coluna Nível mostra o nível profissional do cargo (Bloco E, chave nivel).
  ok((await s.locator('#jobs-list .compras-linha-cabecalho .c-nivel').count()) === 1 && /intermedi/i.test(await linha('local:0').locator('.c-nivel').innerText()) && (await linha('local:1').locator('.c-nivel').innerText()).trim() === '', 'coluna Nível com o nível do cargo (vazio sem nível): ' + await linha('local:0').locator('.c-nivel').innerText());

  // Coluna Pessoas e Resumo: 1 de 2 no Barista (inativo não conta), em âmbar porque falta; o resumo soma as vagas.
  await s.waitForFunction(() => /1 de 2/.test(document.querySelector('#jobs-list')?.innerText || ''));
  const vagasBarista = linha('local:1').locator('.c-vagas');
  ok((await vagasBarista.innerText()).trim() === '1 de 2' && /compras-alerta-texto/.test(await vagasBarista.getAttribute('class')), 'Barista: 1 de 2, em âmbar');
  ok(/Pessoa Teste/.test(await vagasBarista.getAttribute('title')) && !/Pessoa Inativa/.test(await vagasBarista.getAttribute('title')), 'a dica lista quem está ativo');
  ok((await linha('local:0').locator('.c-vagas').innerText()).trim() === '—', 'cargo sem posto: —');
  const resumo = tela.locator('.compras-lista[aria-label="Resumo"]');
  ok(/Cargos ativos/.test(await resumo.innerText()) && /Pessoas nas vagas/.test(await resumo.innerText()), 'resumo com cargos ativos e pessoas nas vagas');
  ok((await resumo.locator('.compras-linha', { hasText: 'Pessoas nas vagas' }).locator('.compras-linha-direita').innerText()).trim() === '1 de 2', 'resumo: 1 de 2 pessoas nas vagas');
  const passo = tela.getByRole('button', { name: /passo a passo/ });
  ok((await passo.count()) === 1 && (await passo.getAttribute('aria-controls')) !== null, 'passo a passo com o botão que esconde e mostra');

  const novo = async (nome) => {
    await s.evaluate(() => document.getElementById('jobs-add').click());
    await s.locator('#job-edit').waitFor({ state: 'visible' });
    await s.locator('#job-name').fill(nome);
    await s.locator('#job-form').evaluate((f) => f.requestSubmit());
    await s.waitForTimeout(200);
  };

  // Cargo novo entra no FIM: a chave dos outros não muda.
  await novo('confeiteiro de bolos');
  let locais = await ler(LOCAIS);
  ok(locais.length === 3 && locais[2].nome === 'Confeiteiro de Bolos' && locais[0].id === 'a1' && locais[1].id === 'b2', 'novo no fim: ' + locais.map((c) => c.nome).join(', '));
  ok(typeof locais[2].id === 'string' && locais[2].id.length > 3, 'novo com id próprio');

  // Nome repetido entre ativos: recusado, com o aviso no campo.
  await novo('BARISTA');
  ok((await ler(LOCAIS)).length === 3, 'nome repetido não grava');
  ok(/Já existe um cargo ativo/.test(await s.locator('#job-name').evaluate((x) => x.validationMessage)), 'aviso no campo do nome');
  await s.locator('#job-name').fill('Barista Chefe');
  ok((await s.locator('#job-name').evaluate((x) => x.validationMessage)) === '', 'digitar limpa o aviso');
  await s.evaluate(() => document.getElementById('job-cancel').click());
  await tela.waitFor({ state: 'visible' });

  // Desativar (duas etapas, como era o excluir): fica no mesmo lugar, marcado como inativo.
  // Toque direto na seta e no botão da gaveta: a linha inativa fica no fim da lista, e a rolagem automática do
  // Playwright a deixava sob a barra de baixo (na tela, a seta da última linha fica livre).
  const acao = async (chave, rotulo) => {
    await linha(chave).locator('.account-action-toggle').evaluate((b) => { if (b.getAttribute('aria-expanded') !== 'true') b.click(); });
    const botao = linha(chave).getByRole('button', { name: rotulo });
    await botao.waitFor({ state: 'visible' });
    await botao.evaluate((b) => b.click());
  };
  await acao('local:1', 'Desativar Barista');
  ok((await s.locator('#job-confirm-title').textContent()) === 'Desativar cargo?', 'pergunta se desativa');
  await s.locator('#job-confirm-next').click();
  ok((await s.locator('#job-confirm-next').textContent()) === 'Sim, desativar', 'segunda confirmação');
  await s.locator('#job-confirm-next').click();
  locais = await ler(LOCAIS);
  ok(locais.length === 3 && locais[1].id === 'b2' && locais[1].inativo === true, 'desativado no mesmo lugar');
  ok((await linha('local:1').locator('.account-list-state').textContent()) === 'Inativo', 'linha mostra Inativo');
  ok(await s.evaluate(() => !jobsCurrent().some((x) => x.key === 'local:1') && jobsCurrent().some((x) => x.key === 'local:2')), 'desativado sai das listas; os outros mantêm a chave');

  // Reativar: uma confirmação, volta ao normal.
  await acao('local:1', 'Reativar Barista');
  ok((await s.locator('#job-confirm-title').textContent()) === 'Reativar cargo?', 'pergunta se reativa');
  await s.locator('#job-confirm-next').click();
  ok(!('inativo' in (await ler(LOCAIS))[1]), 'reativado');

  // Cargo de referência desativado; outro ativo com o mesmo nome impede reativar.
  const nomeRef = await s.evaluate(() => jobsCurrent().find((x) => x.key === 'ref:0').j.nome);
  await acao('ref:0', 'Desativar ' + nomeRef);
  await s.locator('#job-confirm-next').click();
  await s.locator('#job-confirm-next').click();
  ok((await ler(REFERENCIA))['0']?.deleted === true, 'referência desativada');
  await novo(nomeRef);
  ok((await ler(LOCAIS)).length === 4, 'com o de referência inativo, o mesmo nome pode ser cadastrado');
  await acao('ref:0', 'Reativar ' + nomeRef);
  ok(/Já existe um cargo ativo chamado/.test(alertas.at(-1) ?? ''), 'reativar com nome repetido é recusado');
  ok(await s.locator('#job-confirm').isHidden(), 'nem abre a confirmação');

  // Editar o de referência inativo não reativa.
  await acao('ref:0', 'Editar ' + nomeRef);
  await s.locator('#job-edit').waitFor({ state: 'visible' });
  await s.locator('#job-category').fill('Categoria Teste');
  await s.locator('#job-form').evaluate((f) => f.requestSubmit());
  await s.waitForTimeout(200);
  const ref = (await ler(REFERENCIA))['0'];
  ok(ref?.deleted === true && ref?.data?.categoria === 'Categoria Teste', 'editar o inativo grava e continua inativo');

  // Busca e filtro de categoria (o site leva a barra para o cabeçalho: digitação e escolha pelo próprio campo).
  const campo = (rotulo, valor) => s.evaluate(([r, v]) => {
    const e = document.querySelector('[aria-label="' + r + '"]');
    e.value = v;
    e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  }, [rotulo, valor]);
  const visiveis = () => s.locator('#jobs-list .job-item .c-nome-texto').allInnerTexts();
  await s.evaluate(() => showJobs());
  await campo('Buscar cargo ou CBO', 'barista');
  ok((await visiveis()).join('|') === 'Barista', 'busca acha pelo nome');
  await campo('Buscar cargo ou CBO', 'nada disso');
  ok((await s.locator('#jobs-list').innerText()).includes('Nenhum cargo encontrado.'), 'busca sem achado avisa');
  await campo('Buscar cargo ou CBO', '');
  await campo('Filtrar por categoria', 'Café');
  ok((await visiveis()).join('|') === 'Barista', 'filtro de categoria');
  await campo('Filtrar por categoria', '');

  // Com as ações abertas, o clique na linha só as fecha (não abre o cadastro).
  await linha('local:1').locator('.account-action-toggle').evaluate((b) => b.click());
  await linha('local:1').locator('.c-nome').click();
  ok((await linha('local:1').locator('.account-row-actions').isHidden()) && (await tela.isVisible()), 'clique na linha com as ações abertas só fecha');

  // Enter na linha abre o cadastro do cargo; Cancelar volta para a lista.
  await linha('local:1').focus();
  await s.keyboard.press('Enter');
  await s.locator('#job-edit').waitFor({ state: 'visible' });
  ok((await s.locator('#job-name').inputValue()) === 'Barista', 'Enter abre o cadastro do cargo');
  await s.evaluate(() => document.getElementById('job-cancel').click());
  await tela.waitFor({ state: 'visible' });

  // Nível profissional (Ficha do Produto, Bloco E1): opcional, os 5 de hoje, gravado na chave "nivel" do cargo.
  await linha('local:1').focus();
  await s.keyboard.press('Enter');
  await s.locator('#job-edit').waitFor({ state: 'visible' });
  const nivel = s.getByLabel('Nível profissional');
  ok((await nivel.inputValue()) === '' && (await nivel.locator('option').allInnerTexts()).join('|') === 'Não se aplica|Ajudante|Profissional iniciante|Profissional intermediário|Profissional avançado|Especialista', 'nível: vazio e as 6 opções');
  await nivel.selectOption('intermediario');
  await s.locator('#job-form').evaluate((f) => f.requestSubmit());
  await tela.waitFor({ state: 'visible' });
  ok((await ler(LOCAIS))[1].nivel === 'intermediario', 'grava o nível no cargo');
  await linha('local:1').focus();
  await s.keyboard.press('Enter');
  await s.locator('#job-edit').waitFor({ state: 'visible' });
  ok((await nivel.inputValue()) === 'intermediario' && (await nivel.locator('option').count()) === 6, 'reabrir mostra o nível sem repetir opções');
  // Matriz do cadastro: 320, 390 e 1024 px, claro e escuro, sem rolagem para o lado e o nível visível.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s.setViewportSize({ width: largura, height: 900 });
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const caixa = await nivel.boundingBox();
      ok(sobra <= 0 && caixa && caixa.width > 40 && caixa.x + caixa.width <= largura, `cadastro ${largura}px ${escuro ? 'escuro' : 'claro'}: sem rolagem e o nível cabe (${sobra})`);
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1024, height: 900 });
  await nivel.selectOption('');
  await s.locator('#job-form').evaluate((f) => f.requestSubmit());
  await tela.waitFor({ state: 'visible' });
  ok((await ler(LOCAIS))[1].nivel === '', '"Não se aplica" limpa o nível');

  // Cadastro do cargo: nome reduzido, prévia, identificador (ícone ou 3 caracteres) e ícone importado.
  const formulario = s.locator('#job-edit');
  const previa = formulario.locator('.account-previa');
  const curto = s.getByLabel('Nome reduzido');
  const salvar = async () => {
    await s.locator('#job-form').evaluate((f) => f.requestSubmit());
    await tela.waitFor({ state: 'visible' });
  };
  const abrir = async (chave) => {
    await linha(chave).focus();
    await s.keyboard.press('Enter');
    await formulario.waitFor({ state: 'visible' });
  };
  await s.evaluate(() => document.getElementById('jobs-add').click());
  await formulario.waitFor({ state: 'visible' });
  ok((await previa.innerText()).trim() === 'Nome do cargo', 'cargo novo: prévia sem nome');
  ok(await s.evaluate(() => { const ids = [...document.querySelectorAll('[id^="job-"],[id^="salary-"]')].map((x) => x.id); return new Set(ids).size === ids.length; }), 'um formulário só na página (sem id repetido)');
  await s.locator('#job-name').fill('atendente de balcão noturno');
  ok((await curto.inputValue()) === 'Atendente de Ba' && /atendente de balcão noturno/i.test(await previa.innerText()), 'nome reduzido e prévia acompanham o nome: ' + (await curto.inputValue()));
  await curto.fill('Balcão');
  await s.locator('#job-name').fill('Atendente de Balcão');
  ok((await curto.inputValue()) === 'Balcão', 'nome reduzido escrito à mão não muda mais');
  const icone = formulario.locator('#job-icones .icon-choice[data-icon="chef"]').first();
  await icone.evaluate((b) => b.click());
  ok((await icone.getAttribute('aria-pressed')) === 'true' && (await formulario.locator('#job-icones .icon-choice[data-icon="inherit"]').first().getAttribute('aria-pressed')) === 'false', 'ícone escolhido fica marcado');
  await salvar();
  const novoCargo = 'local:' + ((await ler(LOCAIS)).length - 1);
  let gravado = (await ler(LOCAIS)).at(-1);
  ok(gravado.nome === 'Atendente de Balcão' && gravado.nomeReduzido === 'Balcão' && gravado.icon === 'chef' && gravado.identityMode === 'icon' && gravado.color === '#7c3aed' && gravado.origem === 'local', 'grava nome, reduzido e ícone: ' + JSON.stringify(gravado));
  await abrir(novoCargo);
  ok((await icone.getAttribute('aria-pressed')) === 'true' && (await curto.inputValue()) === 'Balcão', 'reabrir traz o ícone e o reduzido');
  await formulario.getByRole('button', { name: '3 caracteres', exact: true }).click();
  const sigla = formulario.getByLabel('Até 3 caracteres', { exact: true });
  ok((await sigla.isVisible()) && (await formulario.locator('#job-icones').isHidden()), '3 caracteres: aparece o campo e somem os ícones');
  await sigla.fill('atb');
  ok((await sigla.inputValue()) === 'ATB' && /^ATB/.test((await previa.innerText()).trim()), 'sigla em maiúsculas, na prévia');
  await salvar();
  gravado = (await ler(LOCAIS)).at(-1);
  ok(gravado.identityMode === 'text' && gravado.sigla === 'ATB', 'grava a sigla');
  await abrir('local:1');
  ok((await sigla.count()) === 0 && (await formulario.locator('#job-icones').isVisible()), 'abrir outro cargo volta para o ícone');
  await s.evaluate(() => document.getElementById('job-cancel').click());
  await abrir(novoCargo);
  ok((await sigla.inputValue()) === 'ATB' && /^ATB/.test((await previa.innerText()).trim()), 'reabrir traz a sigla');
  await s.evaluate(() => window.dispatchEvent(new CustomEvent('cicluz-icon-added', { detail: { id: 'custom-job-teste', label: 'Ícone de teste', path: '<path d="M4 4h16"/>' } })));
  ok((await formulario.locator('.extra-library .icon-choice[data-icon="custom-job-teste"]').count()) === 1 && (await s.locator('#job-icon option[value="custom-job-teste"]').count()) === 1 && (await s.evaluate(() => /M4 4h16/.test(jobIcons['custom-job-teste']))), 'ícone importado entra uma vez na biblioteca');
  await s.evaluate(() => document.getElementById('job-cancel').click());
  await tela.waitFor({ state: 'visible' });

  // Reabrir não duplica a barra, o botão das colunas nem as linhas.
  const contar = () => s.evaluate(() => [
    document.querySelectorAll('[aria-label="Buscar cargo ou CBO"]').length,
    document.querySelectorAll('#jobs-add').length,
    document.querySelectorAll('#jobs-list .compras-linha-cabecalho').length,
    document.querySelectorAll('.compras-colunas-geral').length,
    document.querySelectorAll('#jobs-list .job-item').length,
    document.querySelectorAll('#job-confirm').length,
  ]);
  const antes = await contar();
  await s.evaluate(() => { showJobs(); showJobs(); });
  ok(JSON.stringify(await contar()) === JSON.stringify(antes), 'reabrir não duplica: ' + JSON.stringify(antes));

  // Responsivo: sem rolagem para o lado.
  await tela.waitFor({ state: 'visible' });
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 900 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px sem rolagem para o lado (${sobra})`);
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
