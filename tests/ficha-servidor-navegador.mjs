// Ficha do Produto, Etapa 1, de ponta a ponta (passo 4): navegador + API de verdade + Postgres limpo. Dados 100% fictícios.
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

try {
  /* ---------- 1) Nova ficha, etapa por etapa ---------- */
  // P-76 (um cadastro só): /novo/fichas leva à lista de MER - Produtos filtrada nos fabricados; o fabricado nasce em Novo produto.
  await p.goto(api.url + '/novo/fichas');
  await p.getByRole('heading', { name: 'MER - Produtos' }).waitFor();
  ok(new URL(p.url()).searchParams.get('mostrar') === 'fabricados', '/novo/fichas abre a lista de produtos no filtro Fabricados');
  ok(await p.getByLabel('Mostrar').inputValue() === 'fabricados', 'o filtro Fabricados vem escolhido');
  ok(await p.getByRole('link', { name: 'MER - Ficha do Produto' }).count() === 0, 'sem porta separada para a Ficha');
  await p.getByRole('link', { name: 'Novo produto' }).click();
  await p.getByText('Produto de fabricação própria').click();
  await p.getByText('Etapa 1 de 6 · Produto e como se pede').waitFor();

  // A: avançar sem nada mostra os avisos; nome com número perde o número e mostra o aviso de RN03.
  await p.getByRole('button', { name: 'Avançar' }).click();
  ok(await p.getByText('Diga se o produto é final ou base').isVisible(), 'avançar vazio: aviso do final ou base');
  await p.getByLabel('Qual o nome do produto?').fill('Pão de sal 50');
  ok(await p.getByLabel('Qual o nome do produto?').inputValue() === 'Pão de sal ', 'o número digitado no nome não entra');
  ok(await p.getByText('Sem número e sem unidade de medida no nome: peso e unidade vêm na pergunta seguinte.').isVisible(), 'aviso de RN03 embaixo do nome');
  // RN03 ampliada: a unidade de medida sai quando a palavra termina (por extenso ou abreviada).
  await p.getByLabel('Qual o nome do produto?').fill('Pão de sal kg ');
  ok(await p.getByLabel('Qual o nome do produto?').inputValue() === 'Pão de sal ', 'a unidade de medida digitada no nome não entra (kg)');
  await p.getByLabel('Qual o nome do produto?').fill('Pão de sal quilo');
  await p.getByLabel('Marca').click();
  ok(await p.getByLabel('Qual o nome do produto?').inputValue() === 'Pão de sal', 'ao sair do campo, a unidade por extenso no fim também sai (quilo)');
  ok((await p.getByLabel('Marca').inputValue()).length > 0, 'marca vem preenchida com a da empresa');
  await p.getByText('Produto final', { exact: true }).click();
  await semRolagemLateral('etapa A');

  // Na mesma tela (call de 04/12): como fica pronto → equipamento (o pendente não aparece) → utensílios e quanto cabe.
  await p.getByText('Assa', { exact: true }).click();
  ok(await p.getByText('FORNO TURBO', { exact: true }).isVisible(), 'forno turbo aparece para o processo Assa');
  ok(await p.locator('.cartao', { hasText: 'FORNO VELHO' }).count() === 0, 'forno sem ciclo (pendente) não aparece como opção (RI05)');
  ok(await p.getByText(/Pendentes no Patrimônio.*FORNO VELHO/).isVisible(), 'o pendente é explicado, com o que falta');
  await p.getByText('FORNO TURBO', { exact: true }).click();
  await p.getByText('ASSADEIRA 70X60 · 8 por ciclo').click();
  await p.getByLabel('Quanto cabe em 1 ASSADEIRA 70X60 (un)').fill('30');
  await p.getByText('ASSADEIRA 70X30 · 16 por ciclo').click();
  await p.getByLabel('Quanto cabe em 1 ASSADEIRA 70X30 (un)').fill('15');
  await semRolagemLateral('etapa B');

  // Ainda na mesma tela: mínimo pelas opções do E1.13; máximo com os ciclos em tempo real (sem arredondar).
  ok(await p.getByText('1 ASSADEIRA 70X60 = 30 un').isVisible() && await p.getByText('1 ASSADEIRA 70X30 = 15 un').isVisible(), 'opções de mínimo geradas pelos utensílios');
  await p.getByText('1 ASSADEIRA 70X60 = 30 un').click();
  await p.getByLabel('Qual é o pedido máximo? (un)').fill('45');
  ok(await p.getByText(/múltiplos de 30/).first().isVisible(), 'máximo fora dos múltiplos: aviso na hora');
  await p.getByLabel('Qual é o pedido máximo? (un)').fill('360');
  ok(await p.getByText('Isso equivale a 1,5 ciclos.', { exact: false }).first().isVisible(), 'E1.23: "Isso equivale a 1,5 ciclos", sem arredondar');
  await semRolagemLateral('etapa C');
  await p.getByRole('button', { name: 'Avançar' }).click();

  // D: modelo de pedido (o estoque de horário já pode ser escolhido: cadastro em MER - Estoques de Horário) e o modo do estoque.
  await p.getByText('Etapa 1 de 6 · Estoque e pedido').waitFor();
  ok(await p.locator('.cartao', { hasText: 'Estoque por horário' }).count() === 1 && await p.locator('.cartao-desabilitado', { hasText: 'Estoque por horário' }).count() === 0, 'estoque por horário disponível (cadastro dos estoques de horário pronto)');
  // Horário criado ali mesmo, com o +, já marcado para o produto (call de 04/12).
  await p.getByText('Estoque por horário', { exact: true }).click();
  await p.getByRole('button', { name: '+ Novo horário' }).click();
  await p.getByLabel('Nome do estoque').fill('Pães teste');
  await p.getByLabel('Atende das').fill('0600');
  await p.getByLabel('Até as').fill('0900');
  await p.getByRole('button', { name: 'Criar horário' }).click();
  await p.getByText(/Pães teste · 06:00–09:00/).waitFor({ timeout: 15000 });
  ok(await p.getByRole('checkbox', { name: /Pães teste/ }).isChecked(), 'o + cria o horário e já marca para o produto');
  await p.getByText('Pede ao estoque', { exact: true }).click();
  await p.getByText('Semiautomático', { exact: true }).click();
  await p.getByLabel('Estoque mínimo (un)').fill('60');
  await p.getByLabel('Estoque máximo (un)').fill('300');
  // P-76: de quanto em quanto a loja pede ao estoque (o estoque pede à produção pelo mínimo da Ficha).
  ok((await p.getByText(/O estoque pede à produção pelo pedido mínimo acima \(30 un\)/).count()) === 1, 'P-76: a Ficha explica as duas regras de pedido');
  await p.getByLabel('De quanto em quanto a loja pede ao estoque? (un)').fill('6');
  await semRolagemLateral('etapa D');
  await p.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText(/Etapa 1 salva/).waitFor();
  ok(true, 'Etapa 1 salva');

  const lista = await p.evaluate(async () => (await fetch('/api/fichas', { credentials: 'same-origin' })).json());
  const item = lista.data[0];
  ok(lista.data.length === 1 && item.nome === 'PÃO DE SAL' && item.temEtapa1 && item.situacaoFicha === 'pendente', 'servidor: PÃO DE SAL com a Etapa 1 e a ficha pendente');
  const gravada = await p.evaluate(async (id) => (await fetch('/api/fichas/item/' + id, { credentials: 'same-origin' })).json(), item.id);
  ok(gravada.data.ficha.pedidoLoja === 6 && gravada.data.ficha.modoEstoque === 'semiautomatico', 'P-76: a loja pede ao estoque de 6 em 6 (gravado), semiautomático');
  const produto = await p.evaluate(async (id) => (await fetch('/api/produtos/item/' + id, { credentials: 'same-origin' })).json(), item.id);
  ok(produto.data.descricao === 'PÃO DE SAL UN', 'sem o peso da unidade, a descrição fica com a medida do pedido (UN), como antes: ' + produto.data.descricao);
  ok(produto.data.origem === 'fabricado' && produto.data.grupoId === 'g10' && produto.data.dados.estoqueMin === 60, 'produto nasceu fabricado no grupo PROD FINAL, com o estoque mínimo no produto (fonte única)');
  const continuar = p.getByRole('link', { name: 'Continuar: Etapa 2 (Dados da loja)' });
  // Abre o cadastro direto na Loja (etapa 2) e volta para as fichas (levando junto a volta ao site, se veio do site).
  ok(String(await continuar.getAttribute('href')).startsWith('/novo/produtos/' + item.id + '?ficha=1&etapa=2&volta=' + encodeURIComponent('/novo/produtos?mostrar=fabricados')), 'botão leva às Etapas 2 a 4 no cadastro do produto (tela nova, na Loja), voltando para a lista dos fabricados');

  /* ---------- 2) Abrir de novo: tudo volta preenchido ---------- */
  await p.getByRole('button', { name: 'Voltar à lista' }).click();
  await p.getByRole('heading', { name: 'MER - Produtos' }).waitFor();
  await p.getByText(/Ficha pendente/).first().waitFor({ timeout: 15000 });
  ok(await p.getByText('PÃO DE SAL', { exact: true }).first().isVisible(), 'a lista dos fabricados mostra o produto e a situação da Ficha');
  await semRolagemLateral('lista dos fabricados');
  ok(await p.getByRole('link', { name: 'Etapas 2 a 4' }).count() === 1, 'o fabricado com a Etapa 1 tem o atalho das Etapas 2 a 4');
  ok(await p.getByText('Fabricado: não é comprado').count() >= 1 && await p.getByText(/Pendente: fornecedor/).count() === 0, 'o fabricado não é cobrado como compra (fornecedor, embalagem)');
  await p.getByRole('link', { name: 'Editar a Ficha de PÃO DE SAL' }).click();
  await p.getByText('Etapa 1 de 6 · Produto e como se pede').waitFor();
  ok(await p.getByLabel('Qual o nome do produto?').inputValue() === 'PÃO DE SAL', 'ao abrir, o nome volta');
  ok(await p.getByLabel('Qual é o pedido máximo? (un)').inputValue() === '360', 'ao abrir, o máximo volta');
  await p.getByLabel('Qual é o pedido máximo? (un)').fill('600');
  ok(await p.getByText('Qual é o equipamento principal?').isVisible(), 'P-76: o equipamento escolhido é o principal');
  // P-76: o peso da unidade é a gramatura do cadastro (entra na descrição e no nome final).
  await p.getByLabel('Cada unidade pesa quanto? (opcional)').fill('50');
  await p.getByLabel('Em quê? (peso da unidade)').selectOption('G');
  await p.getByRole('button', { name: 'Avançar' }).click();
  ok(await p.getByText('Qual setor responde pelo pedido?').isVisible(), 'P-76: o setor que responde pelo pedido, na etapa do estoque');
  await p.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText(/Etapa 1 salva/).waitFor();
  const depois = await p.evaluate(async (id) => (await fetch('/api/fichas/item/' + id, { credentials: 'same-origin' })).json(), item.id);
  ok(depois.data.ficha.maximo === 600 && depois.data.versaoRegra === 2, 'edição gravada (versão 2 da regra)');
  const comPeso = await p.evaluate(async (id) => (await fetch('/api/produtos/item/' + id, { credentials: 'same-origin' })).json(), item.id);
  ok(comPeso.data.descricao === 'PÃO DE SAL 50 G' && comPeso.data.dados.nomeExibicao.endsWith('50 G'), 'o peso da Ficha entra na descrição e no nome final: ' + comPeso.data.descricao);

  /* ---------- 3) O cadastro do produto (tela nova) abre pelo link, para as Etapas 2 a 4 ---------- */
  await continuar.click();
  await p.waitForURL(/\/novo\/produtos\//, { timeout: 30000 });
  await p.locator('.tela-conteudo .etapas').waitFor({ timeout: 30000 });
  // Modo Ficha: só as Etapas 2 a 4 da Ficha, na ordem dela (documento do Rodrigo, seções 2 e 8.2).
  ok((await p.locator('.etapas .etapa-botao').count()) === 3 && /Dados da loja/.test(await p.locator('.etapas [aria-current="step"]').textContent()), 'a Ficha continua na Etapa 2 (Dados da loja), com só as Etapas 2, 3 e 4');
  ok(await p.getByRole('heading', { name: 'Ficha do Produto' }).count() === 1 && !(await p.getByText('Como se compra').count()), 'título da Ficha e nada do cadastro de compra');

  /* ---------- 4) Etapa 2: código interno, grupo, local de venda e preço; Etapa 3: promoção ---------- */
  ok(await p.getByLabel('Código interno').inputValue() === item.codigoInterno && await p.getByText('Grupo de mercadorias *').count() === 1, 'Etapa 2 mostra o código interno e o grupo (E2.01 e E2.02)');
  ok(!(await p.getByLabel('Estoque mín.', { exact: true }).count()) && !(await p.getByLabel('Custo').count()), 'Etapa 2 só com as 4 perguntas do documento: sem estoque, custo e margem');
  await p.locator('.etapas .etapa-botao').nth(1).click();
  ok(await p.getByRole('button', { name: '+ Adicionar promoção' }).isVisible(), 'Etapa 3: promoção liberada para o fabricado final');
  await p.locator('.etapas .etapa-botao').nth(0).click();
  // E2.04: sem preço de venda maior que zero a Ficha não segue.
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  ok(await p.getByText('Informe o preço de venda (maior que zero).').count() >= 1, 'sem preço, a Etapa 2 avisa e não salva');
  await p.getByLabel('Preço de venda').fill('1,50');
  await p.getByLabel('Adicionar local de venda').selectOption({ label: 'VASCA DE PÃO' });
  ok(/Primário/.test(await p.locator('.locais-venda-item').first().textContent()), 'balcão do Patrimônio entra como local primário');
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.locator('.aviso-ok, .aviso-erro').first().waitFor({ timeout: 30000 });
  ok(!(await p.locator('.aviso-erro').count()), 'salvou o fabricado: ' + (await p.locator('.aviso-erro').count() ? await p.locator('.aviso-erro').textContent() : ''));
  const comLocal = await p.evaluate(async (id) => (await fetch('/api/produtos/item/' + id, { credentials: 'same-origin' })).json(), item.id);  ok(JSON.stringify(comLocal.data.locaisVendaIds) === '["bem-vasca"]' && comLocal.data.nome === 'PÃO DE SAL', 'salvo pelo cadastro: local de venda gravado e o nome da Ficha intacto');

  /* ---------- 5) Bug de 04/12/2026: a foto que o produto já tinha (endereço do app de produtos) travava o Avançar, calado ---------- */
  const fichaAtual = (await p.evaluate(async (id) => (await fetch('/api/fichas/item/' + id, { credentials: 'same-origin' })).json(), item.id)).data;
  const gravouFoto = await p.evaluate(async ({ id, corpo }) => (await fetch('/api/fichas/item/' + id, {
    method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo),
  })).status, { id: item.id, corpo: { ficha: { ...fichaAtual.ficha, foto: api.url + '/cicluz-simbolo.png' }, versaoProduto: fichaAtual.produto.versao, versaoRegra: fichaAtual.versaoRegra } });
  ok(gravouFoto === 200, 'servidor aceita a foto por endereço web, como a do app de produtos (status ' + gravouFoto + ')');
  await p.goto(api.url + '/novo/fichas/' + item.id);
  await p.getByText('Etapa 1 de 6 · Produto e como se pede').waitFor();
  ok(await p.locator('img.foto-previa').getAttribute('src') === api.url + '/cicluz-simbolo.png', 'a Ficha mostra a foto que veio do produto');
  await p.getByRole('button', { name: 'Avançar' }).click();
  await p.getByText('Etapa 1 de 6 · Estoque e pedido').waitFor({ timeout: 5000 });
  ok(true, 'com a foto do app, o Avançar leva ao estoque');
  await p.getByRole('button', { name: 'Voltar', exact: true }).click();
  await p.getByLabel('Qual o nome do produto?').fill('');
  await p.getByRole('button', { name: 'Avançar' }).click();
  ok(await p.getByRole('alert').filter({ hasText: 'Para seguir, corrija o que está marcado nesta etapa.' }).count() === 1
    && await p.getByText('Informe o nome do produto', { exact: true }).isVisible(), 'Avançar barrado avisa no topo e o campo diz o que falta');

  ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
  console.log(`\n${verificacoes} verificações da Ficha do Produto passaram.`);
} finally {
  await navegador.close();
  api.parar();
}
