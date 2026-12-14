// Ficha Técnica (Bloco C, C2, 11/12/2026) no navegador, com a API de verdade (Playwright + Chromium + Postgres limpo, dados fictícios):
// a ficha antiga do documento aparece copiada na Ficha do Produto; nova ficha na ordem do PDF (estrutura → etapas com a pré-pesagem
// automática, o equipamento filtrado pelo processo, a capacidade e o tempo vindos do ciclo, parcial com minutos presos e tarefa de apoio →
// rendimento com peso bruto e perda → resumo); tornar padrão, duplicar e excluir; a Produção do site lê a ficha da tabela; o cartão antigo
// abre a tela nova; larguras 320/390/1024 claro e escuro.
// Rodar: (cd servidor && npm run build --workspace @cicluz/telas) && node tests/ficha-tecnica-navegador.mjs (precisa do Docker).
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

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

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
// Bloco E2: o setor Cozinha tem posto de Pizzaiolo (intermediário) e de Ajudante (iniciante); a massa de pizza fica nele.
const posto = (id, cargoId) => ({ id, cargoId, contratacao: 'clt', pagamento: 'mensalista', vagas: 1 });
await api.entrar(contexto, {
  'cicluz-financial-hierarchy-v1': GRUPOS,
  'cicluz-location-tree-v1': { tree: [{ id: 'a-prod', name: 'Produção', children: [{ id: 's-cozinha', name: 'Cozinha', postos: [posto('pt-1', 'cg-pizzaiolo'), posto('pt-2', 'cg-ajudante')], children: [] }] }], history: [] },
  'cicluz-cargos-v1': [{ id: 'cg-pizzaiolo', nome: 'Pizzaiolo', nivel: 'intermediario' }, { id: 'cg-ajudante', nome: 'Ajudante de Cozinha', nivel: 'iniciante' }],
});
const pedir = async (metodo, caminho, data) => {
  const r = await contexto.request.fetch(api.url + '/api' + caminho, { method: metodo, ...(data ? { data } : {}), headers: { origin: api.url } });
  if (!r.ok()) throw new Error(caminho + ': ' + r.status() + ' ' + (await r.text()));
  return r.status() === 204 ? null : (await r.json()).data;
};
// Produtos: a massa de pizza (fabricado base) e dois insumos comprados.
const produto = (nome, extra) => pedir('POST', '/produtos', { nome, descricao: nome.toUpperCase(), tipo: 'revenda', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, dados: {}, ...extra });
await produto('Massa de pizza teste', { tipo: 'transformacao', grupoId: 'g11', setorResponsavelId: 's-cozinha' });
await produto('Farinha teste');
await produto('Agua teste');
const todos = (await pedir('GET', '/produtos/resumo')).produtos;
const idDe = (nome) => todos.find((x) => x.descricao === nome.toUpperCase()).id;
const P = { pizza: idDe('Massa de pizza teste'), farinha: idDe('Farinha teste'), agua: idDe('Agua teste') };
ok(todos.find((x) => x.id === P.pizza).origem === 'fabricado', 'A massa de pizza nasceu fabricada (base) no cadastro de produtos');
// Patrimônio: a masseira faz "Misturar" (catálogo do Bloco A) e tem o ciclo de 5 a 25 kg em 12 min; o forno não mistura.
const bem = (id, extra) => pedir('POST', '/patrimonio/bens', { id, numero: null, nome: id, categoria: 'MAC', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
await bem('bem-bacia', { categoria: 'UTS', nome: 'BACIA INOX' });
await bem('bem-masseira', { nome: 'MASSEIRA 25 KG', processoIds: ['proc-misturar'], utensilioIds: ['bem-bacia'], dados: { energia: 'eletrica', ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'KG', minimo: 5, maximo: 25, tempoMin: 12, tempoPor: 'ciclo' }] } });
await bem('bem-forno', { nome: 'FORNO TURBO', processoIds: ['proc-assar'] });
// A ficha técnica da tela antiga (documento), gravada antes da primeira leitura: o servidor copia na primeira vez.
const antiga = { id: 'ft-antiga', produtoId: P.pizza, nome: 'Do zero', padrao: true, quantidadeBase: 20, etapas: [{ id: 'et-1', processo: 'misturar', ingredientes: [{ produtoId: P.farinha, quantidade: 2, unidade: 'KG' }], recursos: [{ patrimonioId: 'bem-masseira', tempoMin: 10, acompanhamento: 0.5 }] }] };
await pedir('PUT', '/documentos', { itens: [{ chave: 'cicluz-producao-v1', valor: JSON.stringify({ versao: 1, fichas: [antiga], ordens: [] }), versaoBase: 0 }] });

const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
const campo = (rotulo) => p.getByLabel(rotulo, { exact: true });
const lista = () => p.getByRole('list', { name: 'Fichas técnicas do produto' });
const doServidor = async () => (await pedir('GET', '/producao/fichas-tecnicas')).fichas.filter((f) => f.produtoId === P.pizza);
const aviso = (texto) => p.getByText(texto, { exact: false }).first().waitFor({ timeout: 15000 });

/* ---------- 1) O cartão antigo abre a tela nova; a ficha antiga aparece na Ficha do Produto ---------- */
await p.goto(api.url + '/index.html#/saidas-mercadorias/cadastros-geral-producao', { waitUntil: 'load' });
await p.locator('#sector-content .section-card', { hasText: 'MER - Ficha Técnica de Produtos' }).click();
await p.waitForURL(/\/novo\/produtos/, { timeout: 30000 });
ok(true, 'O cartão MER - Ficha Técnica de Produtos abre a lista dos fabricados (tela nova)');
await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(P.pizza), { waitUntil: 'load' });
await lista().waitFor({ timeout: 30000 });
ok((await lista().innerText()).includes('Do zero') && (await lista().innerText()).includes('Padrão'), 'A ficha técnica da tela antiga veio do documento e é a padrão');
ok(await p.getByText('Ficha técnica (processo produtivo)', { exact: true }).count() >= 1 && await p.locator('a[href*="producao-fichas"]').count() === 0, 'Sem link para a tela antiga (um caminho só)');

/* ---------- 2) Nova ficha técnica, na ordem do PDF ---------- */
await p.getByRole('button', { name: 'Nova ficha técnica' }).click();
await campo('Nome da ficha').waitFor({ timeout: 30000 });
const titulos = await p.locator('.secao-titulo').allInnerTexts();
ok(['1. Produto', '2. Estoque', '3. Estrutura', '4. Etapas', '5. Rendimento', '6. Resumo'].every((t, i, a) => titulos.indexOf(t) >= 0 && (i === 0 || titulos.indexOf(a[i - 1]) < titulos.indexOf(t))), 'As seções seguem a ordem do PDF: produto → estoque → estrutura → etapas → rendimento → resumo');
// D1: o passo 2 mostra a resposta do produto (a base sem Como se pede ainda não respondeu) e leva ao cadastro para mudar.
ok((await p.locator('[aria-label="2. Estoque"]').innerText()).includes('Falta o Como se pede') && await p.getByRole('link', { name: 'Preencher o Como se pede' }).count() === 1, 'O passo 2 (estoque) mostra a resposta do cadastro e leva até lá');
await campo('Nome da ficha').fill('Com kit');
await p.getByRole('button', { name: 'Adicionar à estrutura' }).click();
await campo('Item (insumo comprado ou produto base)').first().selectOption(P.farinha);
await campo('Quantidade').first().fill('1,2');
await p.getByRole('button', { name: 'Adicionar à estrutura' }).click();
await campo('Item (insumo comprado ou produto base)').nth(1).selectOption(P.agua);
await campo('Quantidade').nth(1).fill('0,6');
await campo('Unidade').nth(1).selectOption('LT');
ok(await p.getByRole('heading', { name: /Pré-pesagem \(automática\)/ }).count() === 1, 'A pré-pesagem aparece sozinha quando a estrutura tem insumo comprado');
const opcoesMassa = async () => { await campo('Linha 1: componente').selectOption('comp-massa'); const o = await campo('Item (insumo comprado ou produto base)').first().locator('option').allTextContents(); await campo('Linha 1: componente').selectOption('comp-ingrediente'); return o; };
ok((await opcoesMassa()).every((t) => !t.includes('FARINHA TESTE')), 'Massa só oferece produto base (a farinha comprada não aparece)');
await campo('Item (insumo comprado ou produto base)').first().selectOption(P.farinha);
await p.getByRole('button', { name: 'Adicionar etapa' }).click();
const etapa = p.locator('[aria-label^="Etapa 2"]');
await etapa.getByLabel('Processo', { exact: true }).selectOption('proc-misturar');
const equipamentos = await etapa.getByRole('group', { name: 'Equipamentos (os que fazem o processo, no Patrimônio)' }).innerText();
ok(equipamentos.includes('MASSEIRA 25 KG') && !equipamentos.includes('FORNO TURBO'), 'O processo filtra os equipamentos (só a masseira mistura)');
await etapa.getByRole('group', { name: 'Ingredientes desta etapa' }).getByLabel(/FARINHA TESTE/).check();
await etapa.getByRole('group', { name: 'Equipamentos (os que fazem o processo, no Patrimônio)' }).getByLabel(/MASSEIRA 25 KG/).check();
// O preenchimento pelo ciclo acontece depois do clique (a tela redesenha): espera o valor chegar, até 3 s.
const valorQuando = async (campoAlvo, esperado) => { for (let i = 0; i < 30 && (await campoAlvo.inputValue()) !== esperado; i++) await p.waitForTimeout(100); return campoAlvo.inputValue(); };
const capacidade = await valorQuando(etapa.getByLabel('Capacidade máxima por ciclo', { exact: true }), '25');
const tempoCiclo = await valorQuando(etapa.getByLabel('Tempo de um ciclo (min)', { exact: true }), '12');
ok(capacidade === '25' && tempoCiclo === '12', 'Capacidade e tempo vêm do ciclo do equipamento (25 kg, 12 min): ' + capacidade + ' / ' + tempoCiclo);
ok((await etapa.getByRole('group', { name: 'Utensílios (ligados aos equipamentos)' }).innerText()).includes('BACIA INOX'), 'Os utensílios são os ligados ao equipamento escolhido');
await etapa.getByText('Parcial (a pessoa atua no início ou no fim)').click();
await etapa.getByLabel('Minutos em que a pessoa fica presa (por ciclo)', { exact: true }).fill('4');
await etapa.getByRole('switch', { name: 'Tarefas de apoio (organizar, higienizar, separar)' }).click();
await etapa.getByLabel('Tempo (min)', { exact: true }).fill('5');
await etapa.getByLabel('Nível profissional mínimo', { exact: true }).selectOption('intermediario');
const quemFaz = await etapa.getByText('Quem pode fazer:').innerText();
ok(quemFaz.includes('Pizzaiolo (profissional intermediário)') && !quemFaz.includes('Ajudante'), 'Quem pode fazer: só o cargo do setor com nível ≥ o mínimo (' + quemFaz + ')');
ok((await etapa.getByLabel('Cargo para o custo', { exact: true }).count()) === 0 && (await etapa.getByLabel('Cargo', { exact: true }).count()) === 0, 'A etapa não tem mais cargo fixo: o custo vem do nível (pergunta 8)');
await campo('Quantas unidades de pedido a ficha rende').fill('10');
ok((await p.getByText('Peso bruto (soma da estrutura, sem a embalagem)').locator('..').innerText()).includes('1,8 kg') && !(await p.getByText('Peso bruto (soma da estrutura, sem a embalagem)').locator('..').innerText()).includes('não pesa'), 'O peso bruto é a soma da estrutura; o litro pesa pela densidade (P-96; 0,6 L de água = 0,6 kg)');
await campo('Peso final / drenado, já frio (kg)').fill('1,6');
await aviso('Perda de cocção: 0,2 kg (11,1%).');
ok(true, 'A perda de cocção é bruto − final (0,2 kg, 11,1%)');
ok((await p.locator('[aria-label="6. Resumo"]').innerText()).includes('Tempo da pessoa (presa + apoio)') && (await p.locator('[aria-label="6. Resumo"]').innerText()).includes('MASSEIRA 25 KG'), 'O resumo traz os tempos e os equipamentos');
await p.getByRole('button', { name: 'Salvar ficha técnica' }).click();
await lista().locator('.item', { hasText: 'Com kit' }).waitFor({ timeout: 30000 });
const nova = (await doServidor()).find((f) => f.nome === 'Com kit');
ok(nova && nova.etapas.map((e) => e.automatica || e.processoId).join(',') === 'pre_pesagem,proc-misturar' && nova.etapas[1].minutosPresos === 4 && nova.etapas[1].capacidadeMax === 25 && nova.etapas[1].apoio[0].tempoMin === 5 && nova.rende === 10 && nova.pesoFinalKg === 1.6 && !nova.padrao,
  'Salva no servidor: pré-pesagem + misturar, parcial com 4 min presos, capacidade 25, apoio de 5 min, rende 10, não é a padrão');

/* ---------- 3) Regra do servidor na tela: sem ingrediente não salva ---------- */
await lista().getByRole('button', { name: 'Abrir a ficha técnica Com kit' }).click();
await campo('Nome da ficha').waitFor({ timeout: 30000 });
// C3: a ficha salva mostra as contas do servidor (sem custo cadastrado nos produtos, a conta é parcial e diz o que falta).
const contas = p.getByRole('definition').filter({ hasText: 'R$' }).first();
await p.locator('[aria-label="Contas da ficha"]').waitFor({ timeout: 30000 });
ok((await p.locator('[aria-label="Contas da ficha"]').innerText()).includes('Custo para 10 unidades') && (await p.getByText('Conta parcial: falta', { exact: false }).count()) === 1 && (await contas.count()) === 1, 'A ficha salva mostra custo, valor de venda e nutrição (contas do servidor) e diz o que falta');
for (let i = 0; i < 2; i++) await p.getByRole('button', { name: /^Tirar a linha 1 da estrutura/ }).click();
await p.getByRole('button', { name: 'Salvar ficha técnica' }).click();
await aviso('A ficha precisa de ao menos um ingrediente na estrutura.');
ok(true, 'Ficha sem ingrediente não salva (mensagem do servidor em português)');
await p.getByRole('button', { name: 'Cancelar' }).click();
await lista().waitFor({ timeout: 30000 });

/* ---------- 4) Tornar padrão, duplicar e excluir ---------- */
await lista().getByRole('button', { name: 'Tornar Com kit a padrão' }).click();
await aviso('Ficha padrão definida.');
ok((await doServidor()).find((f) => f.nome === 'Com kit').padrao && !(await doServidor()).find((f) => f.nome === 'Do zero').padrao, 'Tornar padrão troca a padrão do produto');
await lista().getByRole('button', { name: 'Duplicar Com kit' }).click();
await aviso('Ficha duplicada.');
ok((await doServidor()).some((f) => f.nome === 'Com kit (cópia)' && !f.padrao), 'Duplicar cria a cópia, que não é a padrão');
await lista().getByRole('button', { name: 'Excluir Com kit (cópia)' }).click();
await aviso('Toque em Excluir de novo para confirmar.');
await lista().getByRole('button', { name: 'Excluir Com kit (cópia)' }).click();
await aviso('Ficha excluída.');
ok(!(await doServidor()).some((f) => f.nome === 'Com kit (cópia)'), 'Excluir pede o segundo toque e exclui');

/* ---------- 5) A Produção do site lê a ficha da tabela (pela porta fichas-tecnicas-api.js) ---------- */
const site = await contexto.newPage();
site.on('pageerror', (e) => erros.push('site: ' + e.message));
await site.goto(api.url + '/index.html', { waitUntil: 'load' });
await site.waitForFunction(() => window.CicluzFichasTecnicasApi && window.CicluzProducaoDados, null, { timeout: 60000 });
const lido = await site.evaluate(async (pizza) => {
  await CicluzFichasTecnicasApi.atualizar();
  const f = CicluzProducaoDados.fichaPadrao(pizza);
  const plano = CicluzProducaoDominio.planoDaFicha(f, 10, () => null);
  return { nome: f.nome, etapas: f.etapas.length, tempo: plano.tempo, equipe: plano.tempoEquipe, salvar: typeof CicluzProducaoServico.salvarFicha };
}, P.pizza);
// Pré-pesagem (0 min) + misturar 12 min (presos 4) + apoio 5 min (pessoa presa): tempo 17, equipe 9.
ok(lido.nome === 'Com kit' && lido.etapas === 2 && lido.tempo === 17 && lido.equipe === 9 && lido.salvar === 'undefined', 'O motor do site usa a ficha padrão da tabela (tempo 17 min, equipe 9 min) e não grava ficha: ' + JSON.stringify(lido));
ok(await site.evaluate(() => !document.getElementById('producao-fichas')), 'A tela antiga saiu do site');
await site.close();

/* ---------- 5b) A ficha discriminada na página da Ficha, com a ligação à TACO (13/12/2026) ---------- */
await pedir('POST', '/producao/ingredientes', { nome: 'Farinha de trigo', tacoCodigo: 35, ativo: true, produtoIds: [], produtoPrincipalId: null });
await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(P.pizza), { waitUntil: 'load' });
const tabelaFicha = p.locator('details.ficha-discriminada[open] table.tabela').first();
await tabelaFicha.waitFor({ timeout: 30000 });
const textoTabela = await tabelaFicha.innerText();
ok(/Farinha teste/i.test(textoTabela) && /Quant\./.test(textoTabela) && /% custo/.test(textoTabela) && /Tabela TACO/.test(textoTabela), 'A ficha padrão aparece discriminada: ingrediente, quantidade, unidade, % do custo, valor e TACO');
ok(await p.locator('details.ficha-discriminada[open] ol.ficha-etapas li').count() >= 1, 'A ficha discriminada lista as etapas na ordem');
await p.getByRole('combobox', { name: /Ligar Farinha teste ao ingrediente da TACO/i }).first().selectOption({ label: 'Farinha de trigo (TACO 35)' });
await p.locator('details.ficha-discriminada[open] table.tabela td', { hasText: /^Farinha de trigo \(TACO 35\)$/ }).first().waitFor({ timeout: 15000 });
const ingFarinha = (await pedir('GET', '/producao/ingredientes')).ingredientes.find((i) => i.nome === 'Farinha de trigo');
ok(ingFarinha.produtoIds.includes(P.farinha), 'Ligar na ficha grava a mesma ligação do MER - Ingredientes (produto → ingrediente da TACO)');
for (const largura of [320, 390]) {
  await p.setViewportSize({ width: largura, height: 800 });
  const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(sobra <= 0, `Ficha discriminada aberta em ${largura}px sem rolagem lateral da página (a tabela rola dentro do bloco): ${sobra}`);
} p.setViewportSize({ width: 1024, height: 900 });
/* ---------- 5c) Corte (P-96, coluna da planilha do Rodrigo): gravado na linha da estrutura e mostrado na ficha discriminada ---------- */
{
  const todas = (await pedir('GET', '/producao/fichas-tecnicas')).fichas;
  const padrao = todas.find((x) => x.produtoId === P.pizza && x.padrao);
  const { id: _id, ...resto } = padrao;
  await pedir('PUT', '/producao/fichas-tecnicas/' + encodeURIComponent(padrao.id), { ...resto, estrutura: padrao.estrutura.map((x, i) => (i === 0 ? { ...x, corte: 'peneirada' } : x)) });
  const relida = (await pedir('GET', '/producao/fichas-tecnicas')).fichas.find((x) => x.id === padrao.id);
  ok(relida.estrutura[0].corte === 'peneirada' && relida.estrutura.slice(1).every((x) => x.corte == null), 'O corte é gravado só na linha escolhida');
  await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(P.pizza), { waitUntil: 'load' });
  await p.locator('details.ficha-discriminada[open] table.tabela td', { hasText: /^peneirada$/ }).first().waitFor({ timeout: 30000 });
  ok(true, 'A ficha discriminada mostra o corte');
}
/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(P.pizza), { waitUntil: 'load' });
    await lista().waitFor({ timeout: 30000 });
    const naLista = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await lista().getByRole('button', { name: 'Abrir a ficha técnica Com kit' }).click();
    await campo('Nome da ficha').waitFor({ timeout: 30000 });
    const noEditor = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const fonte = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('input')).fontSize));
    ok(naLista <= 0 && noEditor <= 0 && fonte >= 16, `Sem rolagem lateral e campo com 16 px: ficha técnica ${largura}px ${tema} (lista ${naLista}, editor ${noEditor}, fonte ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Ficha Técnica passaram.`);
