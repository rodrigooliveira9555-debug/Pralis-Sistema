// Ficha do Produto, Bloco B, de ponta a ponta: o fabricado nasce no cadastro de produtos (com o Como se pede) e a Ficha só mostra.
// Navegador + API de verdade + Postgres limpo. Dados 100% fictícios.
// Rodar: (cd servidor && npm run build:telas) && node tests/ficha-servidor-navegador.mjs (precisa do Docker).
import { abrirNavegador } from './navegador.mjs';
import assert from 'node:assert/strict';
import { iniciarApi } from './servidor-api.mjs';

const api = await iniciarApi();
const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const GRUPOS = {
  mercadorias: [
    { id: 'g10', name: 'FAB. PRÓPRIA PROD FINAL', papelProducao: 'final', active: true, icon: 0, children: [{ id: 'g10s0', name: 'PANIFICAÇÃO', active: true, icon: 0 }] },
    { id: 'g11', name: 'FAB. PRÓPRIA PROD BASE', papelProducao: 'base', active: true, icon: 0, children: [] },
  ],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [], _papelProducao: true,
};

const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS });
const post = async (caminho, data) => {
  const r = await contexto.request.post(api.url + '/api' + caminho, { data, headers: { origin: api.url } });
  if (!r.ok()) throw new Error(caminho + ': ' + r.status() + ' ' + (await r.text()));
  return (await r.json()).data;
};
// Patrimônio pronto: processo Assa e o forno turbo com as assadeiras (8 de 70x60 por ciclo; 1 de 70x60 = 2 de 70x30).
const assa = await post('/patrimonio/tipos-processo', { nome: 'Assa' });
const bem = (id, extra) => post('/patrimonio/bens', { id, numero: null, nome: id, categoria: 'MAC', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
// A 70x30 primeiro: a equivalência da 70x60 aponta para ela (o servidor recusa vínculo com bem que não existe).
await bem('bem-7030', { categoria: 'UTS', nome: 'ASSADEIRA 70X30' });
await bem('bem-6060', { categoria: 'UTS', nome: 'ASSADEIRA 70X60', dados: { equivalencias: [{ utensilioId: 'bem-7030', quantidade: 2 }] } });
await bem('bem-forno', { nome: 'FORNO TURBO', processoIds: [assa.id], utensilioIds: ['bem-6060', 'bem-7030'], dados: { energia: 'gas', consumoGas: { valor: 1, unidade: 'kg/h' }, ciclos: [{ tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-6060', maximo: 8 }] } });
await bem('bem-velho', { nome: 'FORNO VELHO', processoIds: [assa.id], dados: { usadoNaProducao: true, energia: 'gas' } });
// Balcão do grupo Vitrines / Balcões (local de venda, passo 6).
await bem('bem-vasca', { categoria: 'MOB', nome: 'VASCA DE PÃO', dados: { grupoRetId: 'ret-g0', subgrupoRetId: 'ret-g0s8' } });
// P-92: equipamento que faz o processo, completo, mas marcado Não em "entra na matriz da ficha técnica?".
await bem('bem-armario', { nome: 'ARMARIO DE APOIO', processoIds: [assa.id], utensilioIds: ['bem-6060'], dados: { energia: 'nenhuma', chaveFicha: false, ciclos: [{ tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-6060', maximo: 20 }] } });

const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());

async function semRolagemLateral(rotulo) {
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => { localStorage.setItem('cicluz-tema', t); document.documentElement.dataset.tema = t; }, tema);
    for (const largura of [320, 390, 1024]) {
      await p.setViewportSize({ width: largura, height: 800 });
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      // Se passar da largura, diz quem passou (o elemento mais fundo que sai da tela).
      const quem = sobra > 0 ? await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && ![...e.children].some((f) => f.getBoundingClientRect().right > document.documentElement.clientWidth + 1)).slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(', ')) : '';
      ok(sobra <= 0, `${rotulo}: ${largura}px ${tema} sem rolagem horizontal${quem ? ' (passou: ' + quem + ')' : ''}`);
      if (process.env.FOTOS && ((largura === 390 && tema === 'sombra') || (largura === 1024 && tema === 'luz'))) {
        await p.screenshot({ path: `${process.env.FOTOS}/ficha-${rotulo.replace(/\W+/g, '-')}-${largura}-${tema}.png`, fullPage: true });
      }
    }
  }
  await p.setViewportSize({ width: 1024, height: 900 });
  await p.evaluate(() => { localStorage.setItem('cicluz-tema', 'luz'); document.documentElement.dataset.tema = 'luz'; });
}

const campo = (rotulo) => p.getByLabel(rotulo, { exact: true });
const passo = (nome) => p.locator('.etapas .etapa-botao', { hasText: nome }).click();
const api_ = (caminho) => p.evaluate(async (c) => (await fetch('/api' + c, { credentials: 'same-origin' })).json(), caminho);
async function salvarProduto() {
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.locator('.aviso-ok, .aviso-erro, button:has-text("Cadastrar mesmo assim")').first().waitFor({ timeout: 30000 });
  // Nome parecido com outro do catálogo (regra do S1): confirma, como a pessoa faria.
  if (await p.getByRole('button', { name: 'Cadastrar mesmo assim' }).count()) {
    await p.getByRole('button', { name: 'Cadastrar mesmo assim' }).click();
    await p.locator('.aviso-ok, .aviso-erro').first().waitFor({ timeout: 30000 });
  }
  const erro = p.locator('.aviso-erro');
  if (await erro.count()) throw new Error('Não salvou: ' + (await erro.first().textContent()));
}

try {
  /* ---------- 1) O fabricado nasce no cadastro de produtos (B1) ---------- */
  // P-76 (um cadastro só): /novo/fichas leva à lista de MER - Produtos filtrada nos fabricados.
  await p.goto(api.url + '/novo/fichas');
  await p.getByRole('heading', { name: 'MER - Produtos' }).waitFor();
  ok(new URL(p.url()).searchParams.get('mostrar') === 'fabricados', '/novo/fichas abre a lista de produtos no filtro Fabricados');
  ok(await p.getByLabel('Mostrar').inputValue() === 'fabricados', 'o filtro Fabricados vem escolhido');
  await p.getByRole('link', { name: 'Novo produto' }).click();
  await p.getByRole('radio', { name: /^Produto de fabricação própria/ }).click();
  await p.getByRole('heading', { name: 'Novo produto de fabricação própria' }).waitFor({ timeout: 30000 });
  ok(new URL(p.url()).pathname === '/novo/produtos/novo', 'B1: a fabricação própria segue no cadastro de produtos (não vai mais para a Ficha)');
  ok(await p.locator('.etapas .etapa-botao', { hasText: 'Como se pede' }).count() === 1, 'B3/B4: o fabricado tem a etapa Como se pede');
  ok(!(await campo('Como este produto é comprado?').count()), 'o fabricado não tem o Como se compra');

  // Cadastro básico (B2): nome (RN03), marca da empresa, final ou base e o peso da unidade.
  await campo('Nome do produto *').fill('Pão de sal 50');
  ok(await campo('Nome do produto *').inputValue() === 'Pão de sal ', 'RN03: o número digitado no nome não entra');
  await campo('Nome do produto *').fill('Pão de sal quilo');
  await campo('Marca').click();
  ok(await campo('Nome do produto *').inputValue() === 'Pão de sal', 'RN03: ao sair do campo, a unidade por extenso no fim também sai');
  ok((await campo('Marca').inputValue()).length > 0, 'E1.03: a marca vem preenchida com a da empresa');
  ok((await p.locator('.cartao-texto').filter({ hasText: /^Venda \/ final/ }).innerText()).includes('Fabrica → vende'), 'P-92: Venda / final com a frase "fabrica → vende"');
  await p.getByRole('checkbox', { name: /^Venda \/ final/ }).check();
  ok(await campo('Cada unidade pesa quanto? (opcional)').count() === 1, 'B2: o peso da unidade (gramatura) é do cadastro');
  await semRolagemLateral('cadastro básico do fabricado');

  // Produção: o grupo é o de fabricação do papel (só o subgrupo se escolhe).
  await passo('Cadastro de produção');
  ok((await p.getByRole('button', { name: 'Grupo de mercadorias', exact: true }).textContent()).includes('FAB. PRÓPRIA PROD FINAL'), 'B1: final escolhe o grupo FAB. PRÓPRIA PROD FINAL');

  // Como se pede (B3): como fica pronto → equipamento (o pendente não aparece) → utensílios → mínimo e máximo.
  await passo('Como se pede');
  ok(await p.getByText(/Pode deixar para depois/).isVisible(), 'B1: o Como se pede pode ficar para depois (vendido antes de ter a ficha)');
  // Vários processos (Zé, 11/12/2026): marca-se todos; a lista fica na ordem da produção (os 19 do catálogo antes dos da empresa).
  await p.getByRole('checkbox', { name: /^Assa$/ }).click(); // exato: o catálogo do Bloco A traz também "Assar"
  await p.getByRole('checkbox', { name: /^Pré-pesar$/ }).click();
  ok(await p.getByText('Na ordem: Pré-pesar → Assa.', { exact: false }).isVisible(), 'vários processos, mostrados na ordem da produção');
  ok(await p.getByRole('radio', { name: /^FORNO TURBO/ }).count() === 1, 'forno turbo aparece para o processo Assa');
  ok(await p.getByRole('radio', { name: /^FORNO VELHO/ }).count() === 0, 'forno sem ciclo (pendente) não aparece como opção (RI05)');
ok(await p.getByRole('radio', { name: /^ARMARIO DE APOIO/ }).count() === 0 && await p.getByText(/Não são equipamento chave.*ARMARIO DE APOIO/).isVisible(), 'P-92: o equipamento marcado Não no Patrimônio não é opção de principal, e isso é explicado');
  ok(await p.getByText(/Pendentes no Patrimônio.*FORNO VELHO/).isVisible(), 'o pendente é explicado, com o que falta');
  await p.getByRole('radio', { name: /^FORNO TURBO/ }).click();
  await p.getByText('ASSADEIRA 70X60 · 8 por ciclo').click();
  await campo('Quanto cabe em 1 ASSADEIRA 70X60 (un)').fill('30');
  await p.getByText('ASSADEIRA 70X30 · 16 por ciclo').click();
  await campo('Quanto cabe em 1 ASSADEIRA 70X30 (un)').fill('15');
  ok(await p.getByRole('radio', { name: '1 ASSADEIRA 70X60 = 30 un' }).count() === 1, 'E1.20: opções de mínimo geradas pelos utensílios');
  await p.getByRole('radio', { name: '1 ASSADEIRA 70X60 = 30 un' }).click();
  await campo('Qual é o pedido máximo? (un)').fill('45');
  ok(await p.getByText(/múltiplos de 30/).first().isVisible(), 'máximo fora dos múltiplos: aviso na hora');
  await campo('Qual é o pedido máximo? (un)').fill('360');
  ok(await p.getByText('Isso equivale a 1,5 ciclos.', { exact: false }).first().isVisible(), 'E1.23: "Isso equivale a 1,5 ciclos", sem arredondar');
  // B4: modelo de pedido, com o + do estoque de horário e o pede ao estoque.
  await p.getByRole('radio', { name: /^Estoque por horário/ }).click();
  await p.getByRole('button', { name: '+ Novo horário' }).click();
  await campo('Nome do estoque').fill('Pães teste');
  await campo('Atende das').fill('0600');
  await campo('Até as').fill('0900');
  await p.getByRole('button', { name: 'Criar horário' }).click();
  await p.getByText(/Pães teste · 06:00–09:00/).waitFor({ timeout: 15000 });
  ok(await p.getByRole('checkbox', { name: /Pães teste/ }).isChecked(), 'o + cria o horário e já marca para o produto');
  await p.getByRole('radio', { name: /^Pede ao estoque/ }).click();
  await p.getByRole('radio', { name: /^Semiautomático/ }).click();
  await campo('Estoque mínimo (un)').fill('60');
  await campo('Estoque máximo (un)').fill('300');
  ok(await p.getByRole('region', { name: 'Como o estoque pede à produção' }).getByText(/De 30 em 30 un/).count() === 1 && await p.getByRole('region', { name: 'Como a loja pede ao estoque' }).count() === 1, 'P-92: dois blocos (o estoque pede à produção de 30 em 30; a loja pede ao estoque)');
  await campo('De quanto em quanto a loja pede ao estoque? (un)').fill('6');
  await p.getByRole('checkbox', { name: 'Segunda', exact: true }).check();
  await p.getByRole('checkbox', { name: 'Quinta', exact: true }).check();
  await campo('Horário do pedido da loja').fill('0730');
  // B6: prazo para completar a ficha (só avisa).
  await campo('Prazo para completar a ficha (opcional)').fill('2026-12-31');
  ok(await p.getByText('Completar a ficha até 31/12/26.').isVisible(), 'B6: o prazo aparece como aviso');
  await semRolagemLateral('etapa Como se pede');

  // Até a revisão, que mostra o Como se pede; salva o produto com tudo junto.
  await passo('Revisão dos dados');
  ok(await p.getByRole('region', { name: 'Como se pede' }).count() === 1, 'a revisão mostra o Como se pede');
  await semRolagemLateral('revisão do fabricado');
  await salvarProduto();
  ok(/Produto salvo com o código/.test(await p.locator('.aviso-ok').textContent()), 'B1: o fabricado foi salvo pelo cadastro');

  const lista = await api_('/fichas');
  const item = lista.data[0];
  ok(lista.data.length === 1 && item.nome === 'PÃO DE SAL' && item.temComoSePede && item.situacaoFicha === 'pendente' && item.prazoFicha === '2026-12-31', 'servidor: PÃO DE SAL com o Como se pede, a ficha pendente e o prazo');
  const gravada = await api_('/fichas/item/' + item.id);
  ok(gravada.data.comoSePede.pedidoLoja === 6 && gravada.data.comoSePede.modoEstoque === 'semiautomatico' && gravada.data.comoSePede.maximo === 360, 'B3/B4: o Como se pede gravado junto (de 6 em 6, semiautomático, máximo 360)');
  ok(JSON.stringify(gravada.data.comoSePede.diasLoja) === '[1,4]' && gravada.data.comoSePede.horarioLoja === '07:30', 'P-92: os dias e o horário da loja gravados: ' + JSON.stringify([gravada.data.comoSePede.diasLoja, gravada.data.comoSePede.horarioLoja]));
  ok(JSON.stringify(gravada.data.comoSePede.processoIds) === JSON.stringify(['proc-pre-pesar', assa.id]) && gravada.data.comoSePede.processoId === assa.id,
    'vários processos gravados na ordem; o do equipamento principal é o que o forno faz (Assa): ' + JSON.stringify(gravada.data.comoSePede.processoIds));
  const produto = await api_('/produtos/item/' + item.id);
  ok(produto.data.descricao === 'PÃO DE SAL UN', 'sem o peso da unidade, a descrição fica com UN: ' + produto.data.descricao);
  ok(produto.data.origem === 'fabricado' && produto.data.grupoId === 'g10' && produto.data.dados.estoqueMin === 60 && produto.data.dados.unidade === 'UN' && produto.data.liberadoCompra === false,
    'nasceu fabricado no grupo PROD FINAL, sem compra, com o estoque mínimo no produto (fonte única) e a unidade do pedido');
  ok(await p.getByRole('link', { name: 'Ver a Ficha' }).count() === 1, 'o cadastro do fabricado leva à Ficha (só leitura)');

  /* ---------- 2) A Ficha só mostra (B2/B3/B4/B5/B6) ---------- */
  await p.getByRole('link', { name: 'Ver a Ficha' }).click();
  await p.getByRole('heading', { name: 'Ficha do Produto' }).waitFor({ timeout: 30000 });
  await p.getByText(/PÃO DE SAL · código/).waitFor({ timeout: 30000 });
  ok(await p.getByText(/Ficha pendente\..*pedido manual à produção segue/).isVisible(), 'B5/B7: a Ficha diz a situação e que o pedido manual segue');
  ok(await p.getByText('Completar a ficha até 31/12/26.', { exact: false }).isVisible(), 'B6: a Ficha mostra o prazo');
  // Demanda de 21/12, entrega 2: o bloco do Como se pede carrega sozinho (o mesmo da Ficha Técnica).
  await p.getByText('30 un, em múltiplos').waitFor({ timeout: 30000 });
  ok(await p.getByText('FORNO TURBO', { exact: false }).count() >= 1 && await p.getByText('30 un, em múltiplos').isVisible(), 'a Ficha mostra o Como se pede herdado do cadastro');
  ok(await p.locator('.tela-conteudo input, .tela-conteudo select, .tela-conteudo textarea').count() === 0, 'a Ficha não tem campo para editar (um caminho só)');
  ok(await p.getByRole('link', { name: 'Editar no cadastro do produto' }).count() === 1, 'a Ficha leva ao cadastro para editar');
  await semRolagemLateral('Ficha só leitura');

  /* ---------- 3) A lista e a edição pelo cadastro ---------- */
  await p.goto(api.url + '/novo/produtos?mostrar=fabricados');
  await p.getByText(/Ficha pendente/).first().waitFor({ timeout: 15000 });
  ok(await p.getByText(/Ficha pendente · Completar a ficha até 31\/12\/26/).count() >= 1, 'a lista mostra a situação e o prazo da ficha');
  ok(await p.getByRole('link', { name: 'Ver a Ficha de PÃO DE SAL' }).count() === 1 && await p.getByRole('button', { name: 'Inativar PÃO DE SAL' }).count() === 1, 'o fabricado tem o botão Ficha e se inativa pela lista, como os outros');
  ok(await p.getByText('Fabricado: não é comprado').count() >= 1, 'o fabricado não é cobrado como compra');
  await semRolagemLateral('lista dos fabricados');
  await p.getByRole('link', { name: 'Editar PÃO DE SAL' }).click();
  await p.locator('.tela-conteudo .etapas').waitFor({ timeout: 30000 });
  ok(await campo('Nome do produto *').inputValue() === 'PÃO DE SAL', 'B2: o nome do fabricado se edita no cadastro');
  await campo('Cada unidade pesa quanto? (opcional)').fill('50');
  await campo('Em quê? *').selectOption('G');
  await passo('Como se pede');
  ok(await campo('Qual é o pedido máximo? (un)').inputValue() === '360', 'ao abrir, o Como se pede volta preenchido');
  await campo('Qual é o pedido máximo? (un)').fill('600');
  ok(await p.getByText('Qual setor responde pelo pedido?').isVisible(), 'P-76: o setor que responde pelo pedido, no modelo de pedido');
  // Pergunta incompleta trava e leva à etapa do erro.
  await campo('Qual é o pedido máximo? (un)').fill('610');
  await passo('Cadastro da loja');
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.locator('.aviso-erro').first().waitFor({ timeout: 10000 });
  ok(await p.locator('.etapas [aria-current="step"]').textContent().then((t) => /Como se pede/.test(t)), 'erro no Como se pede leva à etapa dele');
  await campo('Qual é o pedido máximo? (un)').fill('600');
  await passo('Cadastro da loja');
  await p.getByRole('switch', { name: 'Calcular venda automático' }).click();
  await campo('V. Venda pontual').fill('1,50');
  await p.getByLabel('Adicionar local de venda').selectOption({ label: 'VASCA DE PÃO' });
  ok(/Primário/.test(await p.locator('.locais-venda-item').first().textContent()), 'balcão do Patrimônio entra como local primário');
  ok(await campo('Estoque mín.').getAttribute('readonly') !== null, 'B4: o estoque mín./máx. do fabricado só se lê na loja (vem do Como se pede)');
  await salvarProduto();
  const depois = await api_('/fichas/item/' + item.id);
  ok(depois.data.comoSePede.maximo === 600 && depois.data.versaoRegra === 2, 'edição gravada (versão 2 da regra)');
  const comPeso = await api_('/produtos/item/' + item.id);
  ok(comPeso.data.descricao === 'PÃO DE SAL 50 G' && comPeso.data.dados.nomeExibicao.endsWith('50 G'), 'o peso entra na descrição e no nome final: ' + comPeso.data.descricao);
  ok(JSON.stringify(comPeso.data.locaisVendaIds) === '["bem-vasca"]' && comPeso.data.precoVenda === '1.50', 'local de venda e preço gravados pelo mesmo cadastro');

  /* ---------- 4) A Ficha abre escolhendo um fabricado já cadastrado ---------- */
  await p.goto(api.url + '/novo/fichas/nova');
  await p.getByText('Qual produto fabricado?').waitFor({ timeout: 30000 });
  ok(await p.getByRole('link', { name: 'cadastrar em MER - Produtos' }).getAttribute('href').then((h) => h.startsWith('/novo/produtos/novo?origem=fabricacao')), 'produto novo: a Ficha manda para o cadastro de produtos');
  await campo('Buscar o produto (nome ou código)').fill('pão');
  await semRolagemLateral('escolher o fabricado');
  await p.getByRole('button', { name: 'Abrir a Ficha de PÃO DE SAL' }).click();
  await p.getByText(/PÃO DE SAL · código/).waitFor({ timeout: 15000 });
  ok(true, 'escolher o fabricado abre a Ficha dele');
  // Demanda de 21/12/2026, entrega 2: o Editar do Como se pede abre o cadastro numa janela, salva e a pessoa continua na Ficha.
  {
    const bloco = p.getByRole('region', { name: 'Como se pede' });
    await bloco.getByRole('button', { name: 'Editar o Como se pede' }).click();
    const janela = p.getByRole('dialog', { name: 'Como se pede' });
    const maximo = janela.getByLabel(/^Qual é o pedido máximo\?/);
    await maximo.waitFor({ timeout: 30000 });
    await maximo.fill('630');
    await janela.getByRole('button', { name: 'Salvar o Como se pede' }).click();
    await janela.waitFor({ state: 'hidden', timeout: 30000 });
    await bloco.getByText('630', { exact: false }).first().waitFor({ timeout: 30000 });
    const gravado = await api_('/fichas/item/' + item.id);
    ok(gravado.data.comoSePede.maximo === 630 && new URL(p.url()).pathname.startsWith('/novo/fichas/'), 'O Editar abre o cadastro numa janela; salvar grava o Como se pede (máximo 630, em múltiplos de 30) e a pessoa continua na Ficha');
  }

  /* ---------- 5) O fabricado novo também pode nascer sem o Como se pede (B1) ---------- */
  await p.goto(api.url + '/novo/produtos/novo?origem=fabricacao');
  await p.getByRole('heading', { name: 'Novo produto de fabricação própria' }).waitFor({ timeout: 30000 });
  await campo('Nome do produto *').fill('Massa de pão');
  await p.getByRole('checkbox', { name: /^Transformação \/ base/ }).check();
  await campo('Em quê? *').selectOption('KG');
  await passo('Revisão dos dados');
  await salvarProduto();
  const fichas = (await api_('/fichas')).data;
  const massa = fichas.find((f) => f.nome === 'MASSA DE PÃO');
  ok(massa && massa.papel === 'base' && !massa.temComoSePede, 'B1: o base nasce sem o Como se pede (fica para depois)');
  const prodMassa = await api_('/produtos/item/' + massa.id);
  ok(prodMassa.data.grupoId === 'g11' && prodMassa.data.dados.unidade === 'KG' && prodMassa.data.insumo === true, 'base no grupo PROD BASE, unidade KG, insumo');

  ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
  console.log(`\n${verificacoes} verificações da Ficha do Produto (Bloco B) passaram.`);
} finally {
  await navegador.close();
  api.parar();
}