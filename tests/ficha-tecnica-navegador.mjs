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
// Demanda de 21/12, entrega 1: a farinha é comprada em quilo e a água em litro (a linha só oferece as unidades do cadastro).
await produto('Farinha teste', { dados: { unidade: 'KG' } });
await produto('Agua teste', { dados: { unidade: 'LT' } });
await produto('Fermento teste');
const todos = (await pedir('GET', '/produtos/resumo')).produtos;
const idDe = (nome) => todos.find((x) => x.descricao === nome.toUpperCase()).id;
const P = { pizza: idDe('Massa de pizza teste'), farinha: idDe('Farinha teste'), agua: idDe('Agua teste'), fermento: idDe('Fermento teste') };
// P-97, entrega 1: a ficha usa o nome comum. Fermento e água têm nome comum (sem item da TACO: o nome digitado); a farinha fica só com a marca
// (a ficha antiga a usa assim), para o 5b ligar pela ficha discriminada.
const ING = {
  fermento: (await pedir('POST', '/producao/ingredientes', { nome: 'Fermento de teste', tacoCodigo: null, ativo: true, produtoIds: [P.fermento], produtoPrincipalId: P.fermento })).id,
  agua: (await pedir('POST', '/producao/ingredientes', { nome: 'Agua da rede de teste', tacoCodigo: null, ativo: true, produtoIds: [P.agua], produtoPrincipalId: P.agua })).id,
};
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
ok(['Resumo da ficha', '1. Produto', '2. Como se pede', '3. Estrutura', '4. Etapas', '5. Rendimento'].every((t, i, a) => titulos.indexOf(t) >= 0 && (i === 0 || titulos.indexOf(a[i - 1]) < titulos.indexOf(t))), 'O resumo da ficha fica no alto (P-97, entrega 5); as seções seguem a ordem do PDF: produto → como se pede → estrutura → etapas → rendimento');
ok((await p.locator('[aria-label="Resumo da ficha"]').first().innerText()).includes('Salve a ficha para ver o custo'), 'Na ficha nova, o resumo pede para salvar antes de mostrar o custo');
// Demanda de 21/12, entrega 2: o passo 2 é o Como se pede do produto, e o Editar abre o cadastro numa janela (sem sair da ficha).
const blocoPedido = p.locator('[aria-label="2. Como se pede"]');
await blocoPedido.getByRole('button', { name: 'Preencher o Como se pede' }).waitFor({ timeout: 30000 });
ok((await blocoPedido.innerText()).includes('Falta o Como se pede') && (await p.locator('a[href*="etapa=2"]').count()) === 0, 'O passo 2 mostra o Como se pede do produto (a base ainda não tem) e não leva mais para outra tela');
await campo('Nome da ficha').fill('Com kit');
{
  await blocoPedido.getByRole('button', { name: 'Preencher o Como se pede' }).click();
  const janela = p.getByRole('dialog', { name: 'Como se pede' });
  await janela.getByRole('button', { name: 'Salvar o Como se pede' }).waitFor({ timeout: 30000 });
  ok((await janela.innerText()).includes('Como se produz') && (await janela.locator('.etapas').count()) === 0, 'A janela abre o próprio cadastro do produto, só na etapa Como se pede (sem as outras etapas)');
  await janela.getByLabel('Montar', { exact: true }).check();
  await janela.getByRole('switch', { name: /^Só montagem/ }).click();
  await janela.getByRole('radio', { name: /^Do estoque/ }).check();
  await janela.getByRole('button', { name: 'Salvar o Como se pede' }).click();
  // A massa de teste nasceu sem a unidade individual (Cadastro básico): a janela diz o que falta e em qual etapa, sem sair dali.
  await janela.getByText('No cadastro do produto, etapa Cadastro básico:', { exact: false }).waitFor({ timeout: 30000 });
  ok(await janela.isVisible(), 'O que falta em outra etapa do cadastro é dito com o nome dela, e a janela continua aberta');
  await janela.getByRole('button', { name: 'Cancelar' }).click();
  await janela.waitFor({ state: 'hidden', timeout: 15000 });
  ok((await blocoPedido.innerText()).includes('Falta o Como se pede') && (await campo('Nome da ficha').inputValue()) === 'Com kit' && new URL(p.url()).pathname.includes('/tecnica/'), 'Cancelar fecha a janela sem gravar; a ficha continua aberta com o que já foi digitado');
}
await p.getByRole('button', { name: 'Adicionar à estrutura' }).click();
await campo('Item (nome comum do insumo ou produto base)').first().selectOption('ing:' + ING.fermento);
await campo('Quantidade').first().fill('1,2');
const dicaMarca = await p.locator('[aria-label="Linha 1 da estrutura"]').innerText();
ok(dicaMarca.includes('Marca: FERMENTO TESTE'), 'A linha entra pelo nome comum e mostra a marca que vale e de onde vem o custo (P-97)');
const opcoesItem = await campo('Item (nome comum do insumo ou produto base)').first().locator('option').allTextContents();
ok(opcoesItem.includes('Fermento de teste') && !opcoesItem.some((t) => t.includes('FERMENTO TESTE')) && !opcoesItem.some((t) => t.includes('FARINHA TESTE')), 'O insumo comprado aparece pelo nome comum, não pela marca');
await p.getByRole('button', { name: 'Adicionar à estrutura' }).click();
await campo('Item (nome comum do insumo ou produto base)').nth(1).selectOption('ing:' + ING.agua);
await campo('Quantidade').nth(1).fill('0,6');
// Demanda de 21/12, entrega 1 (Zé, 21/12: "fixa, sem escolher"): a água é comprada em litro: a unidade da linha é LT, só para ler.
{
  const unidadeAgua = campo('Unidade').nth(1);
  ok((await unidadeAgua.inputValue()) === 'LT' && (await unidadeAgua.evaluate((el) => el.tagName)) === 'INPUT' && (await unidadeAgua.getAttribute('readonly')) !== null, 'A unidade da linha vem fixa do cadastro do produto (água comprada em litro: LT, sem escolha)');
  ok((await campo('Unidade').first().evaluate((el) => el.tagName)) === 'SELECT', 'O produto sem unidade no cadastro (o fermento) ainda escolhe, até o cadastro ser completado');
}
ok(await p.locator('summary.etapa-ficha-cabecalho', { hasText: 'Pré-pesagem (automática)' }).count() === 1, 'A pré-pesagem aparece sozinha quando a estrutura tem insumo comprado');
const opcoesMassa = async () => { await campo('Linha 1: componente').selectOption('comp-massa'); const o = await campo('Item (nome comum do insumo ou produto base)').first().locator('option').allTextContents(); await campo('Linha 1: componente').selectOption('comp-ingrediente'); return o; };
ok((await opcoesMassa()).every((t) => !t.includes('Fermento de teste')), 'Massa só oferece produto base (o fermento comprado não aparece)');
await campo('Item (nome comum do insumo ou produto base)').first().selectOption('ing:' + ING.fermento);
await p.getByRole('button', { name: 'Adicionar etapa' }).click();
const etapa = p.locator('[aria-label^="Etapa 2"]');
await etapa.getByLabel('Processo', { exact: true }).selectOption('proc-misturar');
/* Demanda de 21/12, entrega 4: as sub-etapas no desenho do Rodrigo (folha 1), pelo "+". */
ok((await etapa.getByText('Nenhuma sub-etapa ainda.', { exact: false }).count()) === 1 && (await etapa.getByRole('group', { name: 'Adicionar sub-etapa na etapa 2' }).innerText()).replace(/\s+/g, ' ').includes('+ Patrimônio + Embalagem + Material de limpeza + Ingredientes'), 'A etapa começa sem sub-etapa e tem o "+" dos 4 tipos (Patrimônio, Embalagem, Material de limpeza, Ingredientes)');
await etapa.getByRole('button', { name: 'Adicionar Patrimônio na etapa 2' }).click();
const sub1 = etapa.locator('[aria-label="Sub-etapa 2.1: Patrimônio"]');
const maquinas = sub1.getByRole('group', { name: /^2\.1 · MAC/ });
const textoMaquinas = await maquinas.innerText();
ok(textoMaquinas.includes('MASSEIRA 25 KG') && textoMaquinas.includes('faz este processo') && textoMaquinas.indexOf('MASSEIRA 25 KG') < textoMaquinas.indexOf('FORNO TURBO'), 'O Patrimônio vem por categoria; a masseira (que mistura) vem primeiro, com "faz este processo"');
await maquinas.getByLabel(/MASSEIRA 25 KG/).check();
// O preenchimento pelo ciclo acontece depois do clique (a tela redesenha): espera o valor chegar, até 3 s.
const valorQuando = async (campoAlvo, esperado) => { for (let i = 0; i < 30 && (await campoAlvo.inputValue()) !== esperado; i++) await p.waitForTimeout(100); return campoAlvo.inputValue(); };
const capacidade = await valorQuando(etapa.getByLabel('Capacidade máxima por ciclo', { exact: true }), '25');
const tempoMasseira = sub1.getByLabel('2.1 · Tempo', { exact: true });
const tempoCiclo = await valorQuando(tempoMasseira, '12');
ok(capacidade === '25' && tempoCiclo === '12', 'O 1º equipamento que faz o processo traz o ciclo: capacidade da etapa e tempo da sub-etapa (25 kg, 12 min): ' + capacidade + ' / ' + tempoCiclo);
ok((await sub1.getByRole('group', { name: /^2\.1 · UTS/ }).innerText()).includes('BACIA INOX'), 'Os utensílios aparecem no seu grupo do Patrimônio');
await sub1.getByRole('radio', { name: /^Parcial/ }).check();
ok((await sub1.getByLabel('2.1 · Minutos em que a pessoa fica presa', { exact: true }).inputValue()) === '6', 'No parcial, a barra começa em 50% e preenche os minutos (6 de 12)');
await sub1.getByLabel('2.1 · Minutos em que a pessoa fica presa', { exact: true }).fill('4');
ok((await sub1.getByText('Parte do tempo em que a pessoa fica presa: 33%', { exact: false }).count()) === 1, 'Os minutos presos atualizam a porcentagem (4 de 12 = 33%)');
ok((await sub1.getByRole('radiogroup', { name: '2.1 · Acompanhamento' }).innerText()).replace(/\s+/g, ' ').includes('Total'), 'Acompanhamento: Parcial, Total e Sem (o desenho)');
/* Demanda de 21/12, entrega 3: o tempo em 3 modos (botões lado a lado) e com segundos (hora:minuto:segundo). */
{
  const modos = sub1.getByRole('radiogroup', { name: '2.1 · O tempo é' });
  const textoModos = await modos.innerText();
  ok(['Fixo', 'Independente da quantidade pedida', 'Por unidade', 'Multiplica pela quantidade pedida', 'Por ciclo', 'A cada tantas unidades (de X até Y)'].every((x) => textoModos.includes(x)) && (await modos.getByRole('radio', { name: /^Por ciclo/ }).isChecked()), 'O tempo tem os 3 modos (fixo, por unidade, por ciclo); a masseira começa por ciclo');
  const ciclo = etapa.getByRole('group', { name: 'Ciclo da etapa 2' });
  ok((await ciclo.count()) === 1 && (await ciclo.getByLabel('Capacidade máxima por ciclo', { exact: true }).inputValue()) === '25', 'Por ciclo: o "de X até Y" (capacidade por ciclo) aparece');
  await modos.getByRole('radio', { name: /^Fixo/ }).check();
  ok((await ciclo.count()) === 0, 'Com o tempo fixo, a capacidade por ciclo não muda a conta e some');
  await modos.getByRole('radio', { name: /^Por unidade/ }).check();
  ok((await modos.getByRole('radio', { name: /^Por unidade/ }).isChecked()) && (await ciclo.count()) === 0, 'Por unidade também não usa o ciclo');
  await tempoMasseira.fill('0:05:15');
  const dicaTempo = await sub1.getByText('Dá para digitar 1:30 (1 h 30 min) ou 0:05:15 (5 min 15 s).').count();
  ok(dicaTempo >= 1 && (await tempoMasseira.inputValue()) === '0:05:15', 'O tempo aceita segundos em hora:minuto:segundo (0:05:15 = 5 min 15 s): ' + (await tempoMasseira.inputValue()));
  await tempoMasseira.fill('1:30');
  ok((await sub1.getByText('= 1 h 30 min', { exact: false }).count()) === 1, '1:30 continua sendo 1 h 30 min (pergunta 9)');
  // Volta ao que era, para as contas mais adiante: 12 min por ciclo, 4 presos.
  await modos.getByRole('radio', { name: /^Por ciclo/ }).check();
  await tempoMasseira.fill('12');
  await sub1.getByLabel('2.1 · Minutos em que a pessoa fica presa', { exact: true }).fill('4');
  ok((await ciclo.count()) === 1 && (await tempoMasseira.inputValue()) === '12', 'De volta ao por ciclo, a capacidade reaparece');
}
// O nível é o 1º campo de cada sub-etapa (botões); quem pode fazer sai dele (Bloco E2).
const niveis = sub1.getByRole('radiogroup', { name: '2.1 · Nível profissional' });
ok((await niveis.innerText()).replace(/\s+/g, ' ').includes('Ajudante') && (await niveis.innerText()).includes('Especialista'), 'O nível profissional tem os 5 botões (Ajudante … Especialista)');
await niveis.getByRole('radio', { name: 'Profissional intermediário' }).check();
const quemFaz = await sub1.getByText('Quem pode fazer:').innerText();
ok(quemFaz.includes('Pizzaiolo (profissional intermediário)') && !quemFaz.includes('Ajudante'), 'Quem pode fazer: só o cargo do setor com nível ≥ o da sub-etapa (' + quemFaz + ')');
ok((await etapa.getByLabel('Nível profissional mínimo', { exact: true }).count()) === 0 && (await etapa.getByLabel('Cargo para o custo', { exact: true }).count()) === 0, 'A etapa não tem mais nível nem cargo próprios: cada sub-etapa tem o seu');
// Ingredientes: só marca as linhas da estrutura (pergunta 3).
await etapa.getByRole('button', { name: 'Adicionar Ingredientes na etapa 2' }).click();
await etapa.locator('[aria-label="Sub-etapa 2.2: Ingredientes"]').getByRole('group', { name: '2.2 · Ingredientes' }).getByLabel(/Fermento de teste/).check();
// Uma tarefa: organizar o ambiente, 5 min fixos (o "5S" de antes). Entra antes dos Ingredientes (a ordem do desenho).
await etapa.getByRole('button', { name: 'Adicionar Patrimônio na etapa 2' }).click();
const sub2 = etapa.locator('[aria-label="Sub-etapa 2.2: Patrimônio"]');
ok((await etapa.locator('[aria-label="Sub-etapa 2.3: Ingredientes"]').count()) === 1, 'A sub-etapa nova entra na ordem do desenho (Patrimônio antes de Ingredientes)');
await sub2.getByRole('group', { name: '2.2 · Tarefa' }).getByLabel(/^Organizar/).check();
ok((await sub2.getByRole('group', { name: '2.2 · Tarefa' }).innerText()).replace(/\s+/g, ' ').includes('Organizar Higienizar Deslocar Conferir'), 'As tarefas são as quatro do desenho');
await sub2.getByLabel('2.2 · Tempo', { exact: true }).fill('5');
await sub2.getByRole('radiogroup', { name: '2.2 · O tempo é' }).getByRole('radio', { name: /^Fixo/ }).check();
await sub2.getByRole('radiogroup', { name: '2.2 · Nível profissional' }).getByRole('radio', { name: 'Profissional intermediário' }).check();
await p.getByRole('button', { name: 'Higienizar no fim (os bens usados)' }).click();
const sub3 = etapa.locator('[aria-label="Sub-etapa 2.3: Patrimônio"]');
ok((await sub3.getByRole('group', { name: '2.3 · Tarefa' }).getByLabel(/^Higienizar/).isChecked()) && (await sub3.getByLabel(/MASSEIRA 25 KG/).isChecked()), 'Higienizar no fim: uma sub-etapa Patrimônio com Higienizar e os bens que a ficha usa, na última etapa');
// Demanda de 21/12, entrega 5: a "Descrição" de cada sub-etapa é o passo a passo montado pelo sistema, das escolhas.
{
  const descricao = async (n) => (await etapa.getByRole('group', { name: n + ' · Descrição' }).innerText()).replace(/\s+/g, ' ');
  ok((await descricao('2.1')).includes('Na etapa de misturar, o profissional intermediário deverá separar: masseira 25 kg. Vocês têm 12 min por ciclo. Fique junto 4 min; o resto o equipamento faz sozinho.'), 'Descrição da masseira: ' + (await descricao('2.1')));
  ok((await descricao('2.2')).includes('Na etapa de misturar, o profissional intermediário deverá organizar. Vocês têm 5 min.'), 'Descrição da tarefa organizar: ' + (await descricao('2.2')));
  await sub2.getByLabel('2.2 · Observação (opcional)', { exact: true }).fill('a bancada e a balança');
  ok((await descricao('2.2')).endsWith('Vocês têm 5 min. A bancada e a balança.'), 'A observação entra no fim do passo a passo, na hora');
  ok((await descricao('2.4')).includes('Na etapa de misturar, quem faz deverá separar os ingredientes: fermento de teste.'), 'Descrição dos ingredientes (pelo nome comum): ' + (await descricao('2.4')));
}
await campo('Quantas unidades de pedido a ficha rende').fill('10');
ok((await p.getByText('Peso bruto (soma da estrutura, sem a embalagem)').locator('..').innerText()).includes('1,8 kg') && !(await p.getByText('Peso bruto (soma da estrutura, sem a embalagem)').locator('..').innerText()).includes('não pesa'), 'O peso bruto é a soma da estrutura; o litro pesa pela densidade (P-96; 0,6 L de água = 0,6 kg)');
await campo('Peso final / drenado, já frio (kg)').fill('1,6');
await aviso('Perda de cocção: 0,2 kg (11,1%).');
ok(true, 'A perda de cocção é bruto − final (0,2 kg, 11,1%)');
// P-97, entrega 5: a etapa é um bloco que abre e fecha, com o número, o nome e os chips.
const cabecalho = etapa.locator('summary.etapa-ficha-cabecalho');
const textoCabecalho = (await cabecalho.innerText()).replace(/\s+/g, ' ');
ok(textoCabecalho.includes('Misturar') && textoCabecalho.includes('1 ingrediente') && textoCabecalho.includes('1 item do Patrimônio') && textoCabecalho.includes('17 min por ciclo'), 'O cabeçalho da etapa resume: ingredientes, itens do Patrimônio e o tempo por ciclo (12 + 5 de organizar): ' + textoCabecalho);
await cabecalho.click();
ok(!(await etapa.evaluate((el) => el.open)), 'A etapa fecha e abre pelo cabeçalho');
await cabecalho.click();
await p.getByRole('button', { name: 'Salvar ficha técnica' }).click();
await lista().locator('.item', { hasText: 'Com kit' }).waitFor({ timeout: 30000 });
const nova = (await doServidor()).find((f) => f.nome === 'Com kit');
const subs = nova ? nova.etapas[1].subetapas : [];
const resumo = subs.map((s) => [s.tipo, s.tarefas.join('+'), s.tempoMin, s.tempoModo, s.acompanhamento, s.minutosPresos, s.nivel, s.itens.map((i) => i.bemId || i.estruturaId).join('+')]);
ok(nova && nova.etapas.map((e) => e.automatica || e.processoId).join(',') === 'pre_pesagem,proc-misturar' && JSON.stringify(resumo) === JSON.stringify([
  ['patrimonio', '', 12, 'por_ciclo', 'parcial', 4, 'intermediario', 'bem-masseira'],
  ['patrimonio', 'organizar', 5, 'fixo', 'com', null, 'intermediario', ''],
  ['patrimonio', 'higienizar', 0, 'fixo', 'com', null, null, 'bem-masseira'],
  ['ingredientes', '', 0, 'fixo', 'com', null, null, nova.estrutura[0].id]
]) && subs[0].itens[0].principal && nova.etapas[1].capacidadeMax === 25 && nova.rende === 10 && nova.pesoFinalKg === 1.6 && !nova.padrao,
  'Salva no servidor: pré-pesagem + misturar com as sub-etapas (masseira parcial 4 de 12, organizar 5 min, higienizar, ingredientes), capacidade 25, rende 10: ' + JSON.stringify(resumo));
ok(nova.estrutura.map((x) => [x.ingredienteId, x.produtoId]).join('|') === [[ING.fermento, P.fermento], [ING.agua, P.agua]].join('|'), 'A linha grava o nome comum e a marca de referência (P-97)');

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
// Pré-pesagem (0 min) + misturar: masseira 12 min (presos 4) + organizar 5 min (pessoa presa) + higienizar 0: tempo 17, equipe 9.
ok(lido.nome === 'Com kit' && lido.etapas === 2 && lido.tempo === 17 && lido.equipe === 9 && lido.salvar === 'undefined', 'O motor do site usa a ficha padrão da tabela (tempo 17 min, equipe 9 min) e não grava ficha: ' + JSON.stringify(lido));
ok(await site.evaluate(() => !document.getElementById('producao-fichas')), 'A tela antiga saiu do site');
await site.close();

/* ---------- 5b) A ficha discriminada na página da Ficha, com a ligação à TACO (13/12/2026) ---------- */
{
  // A ficha padrão ganha uma linha como as de antes da 0083: só com a marca (farinha sem nome comum).
  const padrao = (await doServidor()).find((x) => x.padrao);
  const { id: _id, ...resto } = padrao;
  await pedir('PUT', '/producao/fichas-tecnicas/' + encodeURIComponent(padrao.id), { ...resto, estrutura: [...padrao.estrutura, { id: 'x-farinha-antiga', componenteId: 'comp-ingrediente', produtoId: P.farinha, quantidade: 0.5, unidade: 'KG' }] });
}
const criadoFarinha = await pedir('POST', '/producao/ingredientes', { nome: 'Farinha de trigo', tacoCodigo: 35, ativo: true, produtoIds: [], produtoPrincipalId: null });
ok(criadoFarinha.nome === 'Farinha, de trigo', 'Com o item da TACO, o nome comum é o da TACO (P-97): ' + criadoFarinha.nome);
await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(P.pizza), { waitUntil: 'load' });
const tabelaFicha = p.locator('details.ficha-discriminada[open] table.tabela').first();
await tabelaFicha.waitFor({ timeout: 30000 });
const textoTabela = await tabelaFicha.innerText();
ok(/Farinha teste/i.test(textoTabela) && /Quant\./.test(textoTabela) && /% custo/.test(textoTabela) && /Tabela TACO/.test(textoTabela), 'A ficha padrão aparece discriminada: ingrediente, quantidade, unidade, % do custo, valor e TACO');
ok(await p.locator('details.ficha-discriminada[open] ol.ficha-etapas li').count() >= 1, 'A ficha discriminada lista as etapas na ordem');
await p.getByRole('combobox', { name: /Ligar Farinha teste ao ingrediente da TACO/i }).first().selectOption({ label: 'Farinha, de trigo (TACO 35)' });
await p.locator('details.ficha-discriminada[open] table.tabela td', { hasText: /^Farinha, de trigo \(TACO 35\)$/ }).first().waitFor({ timeout: 15000 });
const ingFarinha = (await pedir('GET', '/producao/ingredientes')).ingredientes.find((i) => i.nome === 'Farinha, de trigo');
ok(ingFarinha.produtoIds.includes(P.farinha), 'Ligar na ficha grava a mesma ligação do MER - Ingredientes (produto → ingrediente da TACO)');
const linhaFarinha = (await pedir('GET', '/producao/fichas-tecnicas')).fichas.find((x) => x.produtoId === P.pizza && x.padrao).estrutura.find((x) => x.produtoId === P.farinha);
ok(linhaFarinha.ingredienteId === ingFarinha.id, 'A linha que estava só com a marca passa ao nome comum quando a marca é ligada (P-97)');
await p.reload({ waitUntil: 'load' });
const celulaFarinha = p.locator('details.ficha-discriminada[open] table.tabela tbody tr td:first-child', { hasText: 'Farinha, de trigo' }).first();
await celulaFarinha.locator('.linha-marca').waitFor({ timeout: 30000 });
const comNomeComum = await celulaFarinha.innerText();
ok(comNomeComum.includes('Farinha, de trigo') && comNomeComum.includes('FARINHA TESTE'), 'A ficha discriminada mostra o nome comum e, embaixo, a marca: ' + comNomeComum.replace(/\s+/g, ' '));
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
/* ---------- 5d) Demanda de 21/12, entrega 1: a linha salva antes com outra unidade aparece com aviso, não se perde e passa para a do cadastro ---------- */
{
  // O óleo sem unidade no cadastro deixa a linha em ML; depois o cadastro é completado em litro (como uma ficha de antes da regra).
  const oleo = await produto('Oleo teste');
  const padrao = (await pedir('GET', '/producao/fichas-tecnicas')).fichas.find((x) => x.produtoId === P.pizza && x.padrao);
  const { id: _id, ...resto } = padrao;
  await pedir('PUT', '/producao/fichas-tecnicas/' + encodeURIComponent(padrao.id), { ...resto, estrutura: [...padrao.estrutura, { id: 'x-oleo-ml', componenteId: 'comp-ingrediente', produtoId: oleo.id, quantidade: 500, unidade: 'ML' }] });
  const p0 = await pedir('GET', '/produtos/item/' + encodeURIComponent(oleo.id));
  const campos = ['nome', 'descricao', 'marca', 'codigoBarras', 'tipo', 'status', 'liberadoCompra', 'grupoId', 'subgrupoId', 'localId', 'custo', 'margem', 'precoVenda', 'calculoAutomatico'];
  await pedir('PUT', '/produtos/item/' + encodeURIComponent(oleo.id), { ...Object.fromEntries(campos.map((k) => [k, p0[k]])), dados: { ...p0.dados, unidade: 'LT' }, versao: p0.versao });
  await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(P.pizza), { waitUntil: 'load' });
  await lista().getByRole('button', { name: 'Abrir a ficha técnica ' + padrao.nome }).click();
  await campo('Nome da ficha').waitFor({ timeout: 30000 });
  const linha = p.locator('[aria-label^="Linha "][aria-label$=" da estrutura"]').last();
  const texto = await linha.innerText();
  ok(texto.includes('Esta linha foi salva em ML; a receita deste produto é em LT.') && (await linha.getByLabel('Unidade', { exact: true }).inputValue()) === 'ML', 'A linha salva em ML de um produto que agora é em litro mostra o aviso e guarda o ML (nada se perde)');
  await linha.getByRole('button', { name: 'Passar para LT (0,5 LT)' }).click();
  // A tela redesenha depois do toque: espera a unidade chegar, até 3 s.
  for (let i = 0; i < 30 && (await linha.getByLabel('Unidade', { exact: true }).inputValue()) !== 'LT'; i++) await p.waitForTimeout(100);
  ok((await linha.getByLabel('Unidade', { exact: true }).inputValue()) === 'LT' && (await linha.getByLabel('Quantidade', { exact: true }).inputValue()) === '0,5', 'O botão passa a linha para LT com a quantidade convertida (500 ML = 0,5 LT): ' + (await linha.getByLabel('Unidade', { exact: true }).inputValue()) + ' / ' + (await linha.getByLabel('Quantidade', { exact: true }).inputValue()));
  // O servidor recusa a linha nova fora da unidade do cadastro.
  const r = await contexto.request.fetch(api.url + '/api/producao/fichas-tecnicas/' + encodeURIComponent(padrao.id), { method: 'PUT', data: { ...resto, versao: padrao.versao + 1, estrutura: [...padrao.estrutura, { id: 'x-farinha-g', componenteId: 'comp-ingrediente', produtoId: P.farinha, quantidade: 100, unidade: 'G' }] }, headers: { origin: api.url } });
  ok(r.status() === 400 && /a unidade vem do cadastro do produto \(KG\)/.test(await r.text()), 'O servidor recusa a linha nova com outra unidade (farinha em G)');
}
/* ---------- 5e) 22/12: comprado em UN sem o peso no cadastro (o fermento do pão de sal): a tela manda completar o cadastro, não trocar por UN ---------- */
{
  const fer = await produto('Fermento pacote teste');
  const padrao = (await pedir('GET', '/producao/fichas-tecnicas')).fichas.find((x) => x.produtoId === P.pizza && x.padrao);
  const { id: _id, ...resto } = padrao;
  await pedir('PUT', '/producao/fichas-tecnicas/' + encodeURIComponent(padrao.id), { ...resto, estrutura: [...padrao.estrutura, { id: 'x-fermento-kg', componenteId: 'comp-ingrediente', produtoId: fer.id, quantidade: 0.1, unidade: 'KG' }] });
  const p0 = await pedir('GET', '/produtos/item/' + encodeURIComponent(fer.id));
  const campos = ['nome', 'descricao', 'marca', 'codigoBarras', 'tipo', 'status', 'liberadoCompra', 'grupoId', 'subgrupoId', 'localId', 'custo', 'margem', 'precoVenda', 'calculoAutomatico'];
  await pedir('PUT', '/produtos/item/' + encodeURIComponent(fer.id), { ...Object.fromEntries(campos.map((k) => [k, p0[k]])), dados: { ...p0.dados, unidade: 'UN' }, versao: p0.versao });
  await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(P.pizza), { waitUntil: 'load' });
  await lista().getByRole('button', { name: 'Abrir a ficha técnica ' + padrao.nome }).click();
  await campo('Nome da ficha').waitFor({ timeout: 30000 });
  const linha = p.locator('[aria-label^="Linha "][aria-label$=" da estrutura"]').last();
  const texto = await linha.innerText();
  ok(texto.includes('não diz quanto vem em cada unidade') && texto.includes('Preencha a Gramatura') && (await linha.getByLabel('Unidade', { exact: true }).inputValue()) === 'KG' && (await linha.getByLabel('Quantidade', { exact: true }).inputValue()) === '0,1', 'Sem o peso no cadastro, a linha guarda 0,1 KG e o aviso manda completar o cadastro do produto');
  ok((await linha.getByRole('button', { name: 'Contar por UN e redigitar' }).count()) === 1, 'Quem conta por unidade ainda pode passar para UN');
}
/* ---------- 6) Larguras e temas: sem rolagem para o lado ---------- */
// A API aceita 300 consultas por minuto (app.ts). Com as conferências das entregas de 21/12 juntas, esta parte passava do limite (429 nas contas da
// ficha, sem erro de tela): espera a janela de 1 minuto zerar antes das 6 combinações.
await p.waitForTimeout(61000);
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
    // Demanda de 21/12, entrega 4: com a etapa aberta, os cartões das sub-etapas (botões de nível, tarefa, tempo e acompanhamento) cabem.
    await p.locator('[aria-label^="Etapa 2"] > summary').click();
    await p.locator('[aria-label="Sub-etapa 2.1: Patrimônio"]').waitFor({ timeout: 30000 });
    const comSubetapas = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(comSubetapas <= 0, `Sub-etapas abertas sem rolagem lateral: ${largura}px ${tema} (${comSubetapas})`);
    // P-97, entrega 5 (achado no teste no ar, 16/12/2026): com "Ver o custo de cada etapa" aberto, a tabela rola dentro do bloco, não a página.
    await p.locator('.resumo-ficha-etapas > summary').click();
    await p.getByRole('table', { name: 'Custo de cada etapa' }).waitFor({ timeout: 30000 });
    const comTabela = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(comTabela <= 0, `Custo de cada etapa aberto sem rolagem lateral da página: ${largura}px ${tema} (${comTabela})`);
  }
}

/* ---------- 7) P-99 (Zé, 22/12): o rendimento é o pedido mínimo do Como se pede; embalagem e limpeza das sub-etapas no custo ---------- */
{
  await p.waitForTimeout(61000); // o limite de 300 consultas por minuto da API (ver a parte 6)
  await p.setViewportSize({ width: 1024, height: 900 });
  await bem('bem-assadeira', { categoria: 'UTS', nome: 'ASSADEIRA 70X60' });
  await bem('bem-forno-uts', { nome: 'FORNO DE LASTRO', processoIds: ['proc-assar'], utensilioIds: ['bem-assadeira'], dados: { energia: 'gas', consumoGas: { valor: 1, unidade: 'kg/h' }, ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-assadeira', minimo: 1, maximo: 8, tempoMin: 20, tempoPor: 'ciclo' }] } });
  const far = await produto('Farinha de bolo teste', { custo: 4, dados: { unidade: 'KG' } });
  const saco = await produto('Saco de bolo teste com nome comprido', { custo: 25, dados: { unidade: 'UN', qtdEmbalagem: 100 } });
  const alcool = await produto('Alcool teste', { custo: 40, dados: { unidade: 'UN', quantidadeIndividual: 5, unidadeIndividual: 'LT' } });
  const bolo = await produto('Bolo teste', { tipo: 'transformacao', grupoId: 'g10', setorResponsavelId: 's-cozinha', dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN' } });
  // A ficha salva antes do Como se pede: a receita rende 72.
  const etapaAssar = { id: 'b-e1', automatica: null, processoId: 'proc-assar', processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: '', faixaDe: null, faixaAte: null, gargalo: false, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, cargoKey: null, cargoNome: null, cargosAlternativos: [], subetapas: [] };
  const antigaBolo = await pedir('POST', '/producao/fichas-tecnicas', { produtoId: bolo.id, nome: 'Rende 72', padrao: true, ativa: true, rende: 72, producaoDe: null, producaoAte: null, pesoFinalKg: 7.2, pesoUnitarioG: null, porcaoG: null, estrutura: [{ id: 'b-far', componenteId: 'comp-ingrediente', produtoId: far.id, quantidade: 6, unidade: 'KG' }], etapas: [etapaAssar] });
  const b0 = await pedir('GET', '/produtos/item/' + encodeURIComponent(bolo.id));
  const campos = ['nome', 'descricao', 'marca', 'codigoBarras', 'tipo', 'status', 'liberadoCompra', 'grupoId', 'subgrupoId', 'localId', 'custo', 'margem', 'precoVenda', 'calculoAutomatico', 'setorResponsavelId'];
  await pedir('PUT', '/produtos/item/' + encodeURIComponent(bolo.id), { ...Object.fromEntries(campos.map((k) => [k, b0[k]])), dados: b0.dados, versao: b0.versao, comoSePede: { papel: 'final', processoIds: ['proc-assar'], processoId: 'proc-assar', equipamentoId: 'bem-forno-uts', utensilios: [{ utensilioId: 'bem-assadeira', quantidade: 36 }], minimo: 36, utensilioPadraoId: 'bem-assadeira', multiplo: true, maximo: 360, modelo: 'direto', modoEstoque: null } });
  const rende = campo('Quantas unidades de pedido a ficha rende');
  const quando = async (alvo, esperado) => { for (let i = 0; i < 30 && (await alvo.inputValue()) !== esperado; i++) await p.waitForTimeout(100); return alvo.inputValue(); };
  const daFicha = async (id) => (await pedir('GET', '/producao/fichas-tecnicas')).fichas.find((x) => x.id === id);
  const abrir = async (nome) => {
    await p.goto(api.url + '/novo/fichas/' + encodeURIComponent(bolo.id), { waitUntil: 'load' });
    await lista().getByRole('button', { name: 'Abrir a ficha técnica ' + nome }).click();
    await rende.waitFor({ timeout: 30000 });
  };
  await abrir('Rende 72');
  const botao = p.getByRole('button', { name: 'Ajustar a receita para 36 un' });
  ok((await rende.inputValue()) === '72' && (await rende.getAttribute('readonly')) !== null && (await p.getByText('A receita está para 72, mas o pedido mínimo do Como se pede é 36 un.').count()) === 1 && (await botao.count()) === 1, 'A ficha salva com 72 não muda sozinha: mostra o aviso do pedido mínimo (36) e o botão de ajustar');
  await botao.click();
  const qtd = await quando(campo('Quantidade').first(), '3');
  ok(qtd === '3' && (await rende.inputValue()) === '36' && (await campo('Peso final / drenado, já frio (kg)').inputValue()) === '3,6' && (await p.getByText('Receita ajustada de 72 para 36', { exact: false }).count()) === 1 && (await botao.count()) === 0, 'O botão ajusta na tela: 6 kg viram 3 kg, o peso final 3,6 kg, e pede para conferir e salvar');
  ok((await daFicha(antigaBolo.id)).rende === 72, 'Antes de salvar, a ficha gravada continua com 72');
  // Embalagem: a busca, a quantidade e o modo.
  const e2 = p.locator('[aria-label^="Etapa 2"]');
  await e2.locator('summary').first().click();
  await e2.getByRole('button', { name: 'Adicionar Embalagem na etapa 2' }).click();
  const emb = e2.locator('[aria-label="Sub-etapa 2.1: Embalagem"]');
  await emb.getByLabel('2.1 · Buscar embalagem', { exact: true }).fill('saco de bolo');
  await emb.getByRole('button', { name: /^\+ SACO DE BOLO/ }).click();
  const qSaco = emb.getByLabel('Quantidade', { exact: true });
  ok((await emb.getByLabel('Unidade', { exact: true }).inputValue()) === 'UN' && (await emb.getByText('Sem a quantidade, o custo deste item fica faltando.').count()) === 1, 'A embalagem entra na unidade do estoque (UN) e avisa que falta a quantidade');
  await qSaco.fill('1');
  await emb.getByRole('radio', { name: /^Por unidade/ }).check();
  ok((await emb.getByText('Por unidade: multiplica pela quantidade pedida.').count()) === 1, 'A quantidade segue o modo da sub-etapa (por unidade)');
  await e2.getByRole('button', { name: 'Adicionar Material de limpeza na etapa 2' }).click();
  const limp = e2.locator('[aria-label="Sub-etapa 2.2: Material de limpeza"]');
  await limp.getByLabel('2.2 · Buscar material de limpeza', { exact: true }).fill('alcool');
  await limp.getByRole('button', { name: /^\+ ALCOOL TESTE/ }).click();
  ok((await quando(limp.getByLabel('Unidade', { exact: true }), 'ML')) === 'ML', 'O álcool (galão de 5 L) é dito em ML');
  await limp.getByLabel('Quantidade', { exact: true }).fill('10');
  await p.getByRole('button', { name: 'Salvar ficha técnica' }).click();
  await lista().waitFor({ timeout: 30000 });
  const salva = await daFicha(antigaBolo.id);
  const materiais = salva.etapas.flatMap((x) => x.subetapas).flatMap((s) => s.itens.filter((i) => i.produtoId).map((i) => [i.produtoId === saco.id ? 'saco' : 'alcool', i.quantidade, i.unidade, s.tempoModo]));
  ok(salva.rende === 36 && salva.estrutura[0].quantidade === 3 && JSON.stringify(materiais) === JSON.stringify([['saco', 1, 'UN', 'por_unidade'], ['alcool', 10, 'ML', 'fixo']]), 'Salvou o ajuste e as quantidades: ' + JSON.stringify(materiais));
  // 3 kg × R$ 4 = R$ 12,00; 36 sacos × R$ 0,25 = R$ 9,00; 10 ML = R$ 0,08.
  await abrir('Rende 72');
  await p.locator('[aria-label="Contas da ficha"]').waitFor({ timeout: 30000 });
  const contasTexto = (await p.locator('[aria-label="Contas da ficha"]').innerText()).replace(/\s+/g, ' ');
  ok(contasTexto.includes('embalagem e limpeza R$ 9,08') && contasTexto.includes('R$ 21,08'), 'A embalagem e a limpeza entram no custo (R$ 9,00 + R$ 0,08; total R$ 21,08): ' + contasTexto.slice(0, 170));
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    if (!(await e2.evaluate((el) => el.open))) await e2.locator('summary').first().click();
    await emb.waitFor({ timeout: 30000 });
    const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const cabe = await emb.evaluate((el) => [...el.querySelectorAll('input, select, button')].every((x) => x.getBoundingClientRect().right <= document.documentElement.clientWidth + 0.5));
    ok(sobra <= 0 && cabe, `Rendimento e embalagem com quantidade sem rolagem lateral: ${largura}px (${sobra})`);
  }
  if (process.env.FOTOS) for (const [w, tema] of [[320, 'luz'], [320, 'sombra'], [1024, 'luz']]) {
    await p.setViewportSize({ width: w, height: 800 });
    await p.evaluate((t) => { document.documentElement.dataset.tema = t; }, tema);
    await emb.screenshot({ path: process.env.FOTOS + '/emb-' + w + '-' + tema + '.png' });
  }
  await p.setViewportSize({ width: 1024, height: 900 });
  // O mesmo saco na estrutura como Embalagem, marcado na etapa: a sub-etapa avisa e não conta de novo.
  await p.getByRole('button', { name: 'Adicionar à estrutura' }).click();
  await campo('Linha 2: componente').selectOption('comp-embalagem');
  await campo('Item (nome comum do insumo ou produto base)').nth(1).selectOption(saco.id);
  await p.locator('[aria-label="Linha 2 da estrutura"]').getByLabel('Quantidade', { exact: true }).fill('36');
  await e2.getByRole('button', { name: 'Adicionar Ingredientes na etapa 2' }).click();
  await e2.locator('[aria-label="Sub-etapa 2.3: Ingredientes"]').getByLabel(/SACO DE BOLO/).check();
  await emb.getByText('Já está na estrutura como Embalagem: o custo conta só lá.').waitFor({ timeout: 5000 });
  await p.getByRole('button', { name: 'Salvar ficha técnica' }).click();
  await lista().waitFor({ timeout: 30000 });
  const uma = (await pedir('GET', '/producao/fichas-tecnicas/' + encodeURIComponent(antigaBolo.id) + '/contas')).custo;
  ok(uma.ingredientes === 21 && uma.materiais === 0.08 && uma.total === 21.08, 'O saco na estrutura e na sub-etapa conta uma vez só (total continua R$ 21,08)');
  // A ficha nova já nasce com o mínimo, só para ler; o servidor recusa outro.
  await p.getByRole('button', { name: 'Nova ficha técnica' }).click();
  await rende.waitFor({ timeout: 30000 });
  ok((await rende.inputValue()) === '36' && (await rende.getAttribute('readonly')) !== null && (await p.getByText('Vem do pedido mínimo do Como se pede (36 un).', { exact: false }).count()) === 1, 'A ficha nova já rende o pedido mínimo (36), só para ler, com a dica de onde vem');
  const { id: _i, versao: _v, ...corpo } = salva;
  const r = await contexto.request.fetch(api.url + '/api/producao/fichas-tecnicas', { method: 'POST', data: { ...corpo, nome: 'Errada', rende: 50 }, headers: { origin: api.url } });
  ok(r.status() === 400 && /pedido mínimo do Como se pede \(36 un\)/.test(await r.text()), 'O servidor recusa a ficha nova com outro rendimento');
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Ficha Técnica passaram.`);
