// MER - Produção do Produto e MER - Estoques de Horário (telas novas em React) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): a cópia única do documento antigo, a edição, o cadastro dos estoques de horário, a
// ligação no Como se pede (E1.32, cadastro do produto desde o Bloco B) e a Produção do site lendo do servidor. Larguras 320/390/1024 nos temas claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/producao-produto-navegador.mjs; precisa do Docker)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const GRUPOS = {
  mercadorias: [
    { id: 'g10', name: 'FAB. PRÓPRIA PROD FINAL', papelProducao: 'final', active: true, icon: 0, children: [] },
    { id: 'g11', name: 'FAB. PRÓPRIA PROD BASE', papelProducao: 'base', active: true, icon: 0, children: [] },
  ],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [], _papelProducao: true,
};
const ARVORE = { tree: [{ id: 'a-loja', name: 'LOJA', children: [{ id: 's-estoque', name: 'ESTOQUE SECO', children: [] }] }], history: [] };
const COMPRAS = { empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }, { id: 'emp-f', nomeFantasia: 'Filial Teste', vinculo: 'filial' }] };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-location-tree-v1': ARVORE, 'cicluz-compras-v1': COMPRAS });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/novo/', { waitUntil: 'load' });
const chamar = (metodo, caminho, corpo) => p.evaluate(async ([m, c, b]) => {
  const r = await fetch('/api' + c, { method: m, credentials: 'same-origin', headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(m + ' ' + c + ': ' + j.title);
  return j.data;
}, [metodo, caminho, corpo]);

// Fabricado pelo cadastro de produtos (Bloco B), com o Como se pede mais simples (montado do estoque), e a configuração antiga no
// documento da Produção.
const fabricado = (nome, comoSePede) => chamar('POST', '/produtos', {
  nome, descricao: nome, tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN' },
  comoSePede: { papel: 'final', montagem: true, baseDoEstoque: true, ...comoSePede },
});
const pao = await fabricado('PÃO DE SAL', { modelo: 'direto' });
const producao = { versao: 1, produtos: [{ produtoId: pao.id, localProducaoId: 'lp-central', localEstoqueId: '', conferencia: '2', porUnidade: {}, formato: { antigo: true } }],
  locaisProducao: [{ id: 'lp-central', nome: 'Cozinha Central', ativo: true }], fichas: [], agendas: [], ocorrencias: [], pedidos: [], ordens: [], ingredientes: [] };
await chamar('PUT', '/documentos', { itens: [{ chave: 'cicluz-producao-v1', valor: JSON.stringify(producao), versaoBase: 0 }] });

/* ---------- 1) MER - Produção do Produto ---------- */
await p.goto(api.url + '/novo/producao-produto?volta=' + encodeURIComponent('/index.html'), { waitUntil: 'load' });
const linha = p.locator('.lista .item', { hasText: 'PÃO DE SAL' });
await linha.waitFor({ timeout: 30000 });
const textoLinha = await linha.textContent();
ok(textoLinha.includes('feito em Cozinha Central') && textoLinha.includes('Conferência em 2 etapas'), 'A configuração antiga do documento chegou (cópia única para o servidor): ' + textoLinha);
ok(textoLinha.includes('Produto final') && textoLinha.includes('Pede direto à produção') && textoLinha.includes('Ficha pendente'), 'A regra da Ficha aparece só para ler, com a situação');
ok((await linha.getByRole('link', { name: 'Abrir a Ficha' }).getAttribute('href')).startsWith('/novo/fichas/' + pao.id + '?volta='), '"Abrir a Ficha" leva à Ficha deste produto');
await linha.getByRole('button', { name: 'Editar PÃO DE SAL' }).click();
await p.getByLabel('Precisa de conferência no recebimento?').selectOption('1');
await p.getByRole('button', { name: 'Local do estoque', exact: true }).click();
await p.locator('dialog.janela[open] label.arvore-item', { hasText: 'ESTOQUE SECO' }).click();
// P-76: vale o modelo da Ficha para todas as unidades; por unidade muda só a conferência (o "pede do estoque?" antigo fica guardado).
ok(await p.getByLabel('Filial Teste: pede do estoque?').count() === 0, 'P-76: sem o "pede do estoque?" por unidade');
await p.getByLabel('Filial Teste: conferência no recebimento').selectOption('2');
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
const resumo = (await chamar('GET', '/fichas/resumo')).find((r) => r.produtoId === pao.id);
ok(JSON.stringify(resumo.producao) === JSON.stringify({ localProducaoId: 'lp-central', localEstoqueId: 's-estoque', conferencia: '1', porUnidade: { 'emp-f': { comEstoque: null, conferencia: '2' } } }) && resumo.versaoProducao === 2,
  'Salvo no servidor (versão 2): ' + JSON.stringify(resumo.producao));
// A tela avisa "salvo" e só depois recarrega a lista: espera o texto novo chegar antes de conferir.
await p.locator('.lista .item', { hasText: 'PÃO DE SAL' }).filter({ hasText: 'estoque em LOJA › ESTOQUE SECO' }).waitFor({ timeout: 30000 });
ok((await p.locator('.lista .item', { hasText: 'PÃO DE SAL' }).textContent()).includes('estoque em LOJA › ESTOQUE SECO'),'A lista mostra o local do estoque escolhido na árvore');

/* ---------- 2) MER - Estoques de Horário ---------- */
await p.goto(api.url + '/novo/estoques-horario', { waitUntil: 'load' });
await p.getByRole('button', { name: 'Novo estoque' }).click();
await p.getByLabel('Nome do estoque').fill('Pães 1');
await p.getByLabel('Atende a loja das').fill('06:00');
await p.getByLabel('até as').fill('09:00');
await p.getByText('Automático (pedido fixo diário)').click();
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
await p.getByRole('button', { name: 'Novo estoque' }).click();
await p.getByLabel('Nome do estoque').fill('Pães 2');
await p.getByLabel('Atende a loja das').fill('09:00');
await p.getByLabel('até as').fill('08:00');
await p.getByText('Perda', { exact: true }).click();
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
ok(await p.getByText('O fim da janela deve ser depois do início').count() === 1, 'Janela com o fim antes do início é recusada na tela');
await p.getByLabel('até as').fill('12:00');
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.lista .item', { hasText: 'Pães 2' }).waitFor({ timeout: 30000 });
const lista = await p.locator('.lista').textContent();
ok(lista.includes('06:00–09:00 · Automático (pedido fixo diário) · sobra: passa para o próximo estoque') && lista.includes('09:00–12:00 · Manual (o gerente pede) · sobra: perda'), 'Lista com janela, forma e regra da sobra: ' + lista);

/* ---------- 3) Como se pede (cadastro do produto, Bloco B): o produto escolhe os estoques de horário (E1.32) ---------- */
await p.goto(api.url + '/novo/produtos/' + encodeURIComponent(pao.id) + '?etapa=2', { waitUntil: 'load' });
await p.locator('.etapas').waitFor({ timeout: 30000 });
await p.getByText('Estoque por horário', { exact: true }).click();
await p.getByLabel(/Pães 1 · 06:00–09:00/).check();
await p.getByLabel(/Pães 2 · 09:00–12:00/).check();
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.aviso-erro, .aviso-ok, .campo-aviso').first().waitFor({ timeout: 30000 });
const avisoQtd = await p.locator('.aviso-erro').first().textContent();
ok(avisoQtd.includes('Informe a quantidade fixa diária de Pães 1'), 'Estoque automático pede a quantidade fixa diária: ' + avisoQtd);
await p.getByLabel('Quantidade fixa diária em Pães 1').fill('20');
// RN10: sem ficha técnica, o horário limite é digitado (com o aviso de RN11).
await p.getByText('Este produto ainda não tem ficha técnica: o horário limite é digitado.').first().waitFor({ timeout: 30000 });
ok(true, 'RN10/RN11: sem ficha técnica, o Como se pede avisa que o horário limite é digitado');
await p.getByLabel('Horário limite do pedido em Pães 1').fill('04:30');
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
let ficha = await chamar('GET', '/fichas/item/' + pao.id);
ok(ficha.comoSePede.modelo === 'estoque_horario' && JSON.stringify(ficha.comoSePede.estoquesHorario.map((e) => [e.quantidadePadrao, e.horarioLimite])) === '[[20,"04:30"],[null,null]]', 'Como se pede gravado com os dois estoques: ' + JSON.stringify(ficha.comoSePede.estoquesHorario));
// RN10 com a ficha técnica (o tempo vem do servidor; a conta do servidor tem o teste de integração producao-ficha-tempo-bens): 20 un
// levam 1 h 30 min e a janela de Pães 1 fecha às 09:00, então pedir até 07:30. A sugestão entra no campo com um toque.
await p.route('**/api/producao/fichas-tecnicas/produto/**', (r) => {
  const q = Number(new URL(r.request().url()).searchParams.get('quantidades'));
  r.fulfill({ json: { data: { fichaId: 'ft-teste', fichaNome: 'Teste', tempos: [{ quantidade: q, producaoMin: 90 }] } } });
});
await p.reload({ waitUntil: 'load' });
await p.getByText('Pela ficha técnica, 20 un levam 1 h 30 min: pedir até 07:30.').waitFor({ timeout: 30000 });
ok(true, 'RN10: o horário limite sugerido = fim da janela (09:00) − tempo da ficha técnica para a quantidade fixa diária (1 h 30 min)');
await p.getByRole('button', { name: 'Usar 07:30' }).click();
ok(await p.getByLabel('Horário limite do pedido em Pães 1').inputValue() === '07:30', 'A sugestão entra no campo');
ok(await p.getByText('(é o horário do campo)').count() === 1, 'Com o horário já no campo, a sugestão não oferece o botão de novo');
await p.getByRole('button', { name: 'Salvar', exact: true }).click();
await p.locator('.aviso-ok').waitFor({ timeout: 30000 });
await p.unroute('**/api/producao/fichas-tecnicas/produto/**');
ficha = await chamar('GET', '/fichas/item/' + pao.id);
ok(ficha.comoSePede.estoquesHorario[0].horarioLimite === '07:30', 'O horário sugerido é o que fica gravado');

/* ---------- 4) A Produção do site lê do servidor ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzFichasApi && window.CicluzProducaoDados && window.CicluzSync, null, { timeout: 60000 });
await p.evaluate(() => window.CicluzFichasApi.atualizar());
const doSite = await p.evaluate((id) => ({ c: CicluzProducaoDados.config(id), r: CicluzFichasApi.regra(id) }), pao.id);
ok(doSite.c && doSite.c.conferencia === '1' && doSite.c.localEstoqueId === 's-estoque' && doSite.r.estoquesHorario.length === 2, 'A Produção do site lê a configuração e os estoques do resumo do servidor');

/* ---------- 4b) P-76: o estoque de horário no dia a dia (MER - Estoque de Horário do Dia) ---------- */
{
  const doisDigitos = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + doisDigitos(d.getMonth() + 1) + '-' + doisDigitos(d.getDate());
  const hoje = iso(new Date());
  const ontem = iso(new Date(Date.now() - 86400000));
  // Um estoque o dia todo (é "agora" a qualquer hora) com a coxinha; o pão está em Pães 1 e Pães 2 (ontem, já encerradas).
  const diaTodo = await chamar('POST', '/estoques-horario', { nome: 'Dia todo', janelaInicio: '00:00', janelaFim: '23:59', forma: 'manual', regraSobra: 'perda', ativo: true });
  const coxinha = await fabricado('COXINHA', { modelo: 'estoque_horario', estoquesHorario: [{ estoqueId: diaTodo.id, quantidadePadrao: null, horarioLimite: null }] });
  const estoques = await chamar('GET', '/estoques-horario');
  const paes1 = estoques.find((e) => e.nome === 'Pães 1');
  await chamar('POST', '/estoques-horario/dia/entrada', { data: hoje, estoqueId: diaTodo.id, produtoId: coxinha.id, quantidade: 10, origemId: 'pp-teste-1' });
  await chamar('POST', '/estoques-horario/dia/entrada', { data: ontem, estoqueId: paes1.id, produtoId: pao.id, quantidade: 20, origemId: 'pp-teste-2' });
  await p.setViewportSize({ width: 390, height: 800 });
  await p.goto(api.url + '/novo/estoque-horario-dia', { waitUntil: 'load' });
  const agora = p.locator('section', { hasText: 'Dia todo' });
  await agora.getByText('Agora').waitFor({ timeout: 30000 });
  ok((await agora.textContent()).includes('Saldo 10 un'), 'Na janela de agora, a loja vê o que tem saldo: ' + (await agora.textContent()));
  await agora.getByLabel('Quanto? (un)').fill('4');
  await agora.getByRole('button', { name: 'Puxar COXINHA' }).click();
  await p.getByText('Puxado: 4 un de COXINHA.').waitFor({ timeout: 30000 });
  let painel = await chamar('GET', '/estoques-horario/dia?data=' + hoje);
  ok(painel.estoques.find((e) => e.nome === 'Dia todo').produtos[0].saldo === 6, 'A loja puxou 4: ficam 6 no estoque');
  // Ontem: Pães 1 encerrada, a sobra contada (18 de 20) vai para Pães 2.
  await p.getByRole('button', { name: 'Dia anterior' }).click();
  const encerrada = p.locator('section', { hasText: 'Pães 1' });
  await encerrada.getByText('Janela encerrada: lance a sobra').waitFor({ timeout: 30000 });
  ok((await encerrada.textContent()).includes('vai para Pães 2'), 'A sobra de Pães 1 vai para Pães 2 (regra do estoque)');
  await encerrada.getByLabel('Sobra contada de PÃO DE SAL (un)').fill('18');
  await encerrada.getByRole('button', { name: 'Lançar a sobra e fechar Pães 1' }).click();
  await p.getByText('Sobra de Pães 1 lançada.').waitFor({ timeout: 30000 });
  painel = await chamar('GET', '/estoques-horario/dia?data=' + ontem);
  const de = (nome) => painel.estoques.find((e) => e.nome === nome);
  ok(de('Pães 1').fechado && de('Pães 1').produtos[0].saldo === 0 && de('Pães 2').produtos.find((x) => x.produtoId === pao.id).saldo === 18, 'Sobra lançada: Pães 1 fechada, 18 em Pães 2 (a contagem vale)');
  for (const tema of ['luz', 'sombra']) {
    await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
    for (const largura of [320, 390, 1024]) {
      await p.setViewportSize({ width: largura, height: 800 });
      await p.goto(api.url + '/novo/estoque-horario-dia', { waitUntil: 'load' });
      await p.locator('section', { hasText: 'Dia todo' }).waitFor({ timeout: 30000 });
      const sobra = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(sobra <= 0, 'Sem rolagem lateral: estoque-horario-dia ' + largura + 'px ' + tema + ' (' + sobra + ')');
    }
  }
  await p.setViewportSize({ width: 1024, height: 800 });
}

/* ---------- 5) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    for (const [tela, editar] of [['producao-produto', 'Editar PÃO DE SAL'], ['estoques-horario', 'Editar Pães 1']]) {
      await p.goto(api.url + '/novo/' + tela, { waitUntil: 'load' });
      await p.locator('.lista').waitFor({ timeout: 30000 });
      const lista1 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      await p.getByRole('button', { name: editar }).click();
      const form = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(lista1 <= 0 && form <= 0, `Sem rolagem lateral: ${tela} ${largura}px ${tema} (lista ${lista1}, formulário ${form})`);
    }
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Produção do Produto e dos Estoques de Horário passaram.`);
