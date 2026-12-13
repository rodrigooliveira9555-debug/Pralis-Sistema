// Estoque em cascata (Bloco D da Ficha do Produto, 0073), de ponta a ponta: os níveis no Como se pede do produto base (com o aviso de
// capacidade do D4) e a tela MER - Estoque em Cascata (saldo por nível, transferência feita, contagem, ordem do nível 1).
// Navegador + API de verdade + Postgres limpo. Dados 100% fictícios.
// Rodar: (cd servidor && npm run build:telas) && node tests/estoque-cascata-navegador.mjs (precisa do Docker).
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
    { id: 'g10', name: 'FAB. PRÓPRIA PROD FINAL', papelProducao: 'final', active: true, icon: 0, children: [] },
    { id: 'g11', name: 'FAB. PRÓPRIA PROD BASE', papelProducao: 'base', active: true, icon: 0, children: [] },
  ],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [], _papelProducao: true,
};

const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS });
const chamar = async (metodo, caminho, data) => {
  const r = await contexto.request.fetch(api.url + '/api' + caminho, { method: metodo, data, headers: { origin: api.url } });
  if (!r.ok()) throw new Error(caminho + ': ' + r.status() + ' ' + (await r.text()));
  return (await r.json()).data;
};
// O freezer comporta 40 kg (ciclo por batida em kg); a geladeira, 300 litros (não converte para kg: só avisa que não deu para conferir).
const bem = (id, nome, ciclos) => chamar('POST', '/patrimonio/bens', { id, numero: null, nome, categoria: 'MOB', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: { ciclos } });
await bem('bem-freezer', 'FREEZER 2', [{ tipo: 'discreto', unidade: 'KG', maximo: 40 }]);
await bem('bem-geladeira', 'GELADEIRA 1', [{ tipo: 'discreto', unidade: 'LT', maximo: 300 }]);
// O produto base (sem o Como se pede), em kg, como a tela do cadastro manda.
const arroz = await chamar('POST', '/produtos', {
  nome: 'ARROZ', descricao: 'ARROZ', marca: null, codigoBarras: null, tipo: 'transformacao', status: 'ativo', liberadoCompra: false,
  grupoId: 'g11', subgrupoId: null, localId: null, custo: null, margem: null, precoVenda: null, calculoAutomatico: false, setorResponsavelId: null,
  dados: { unidade: 'KG', quantidadeIndividual: 0, unidadeIndividual: 'KG', estoqueMin: null, estoqueMax: null, nomeExibicao: 'ARROZ' }, comoSePede: null,
});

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
      const quem = sobra > 0 ? await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && ![...e.children].some((f) => f.getBoundingClientRect().right > document.documentElement.clientWidth + 1)).slice(0, 3).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(', ')) : '';
      ok(sobra <= 0, `${rotulo}: ${largura}px ${tema} sem rolagem horizontal${quem ? ' (passou: ' + quem + ')' : ''}`);
      if (process.env.FOTOS && ((largura === 390 && tema === 'sombra') || (largura === 1024 && tema === 'luz'))) {
        await p.screenshot({ path: `${process.env.FOTOS}/cascata-${rotulo.replace(/\W+/g, '-')}-${largura}-${tema}.png`, fullPage: true });
      }
    }
  }
  await p.setViewportSize({ width: 1024, height: 900 });
  await p.evaluate(() => { localStorage.setItem('cicluz-tema', 'luz'); document.documentElement.dataset.tema = 'luz'; });
}
const campo = (rotulo) => p.getByLabel(rotulo, { exact: true });
const nivel = (n) => p.getByRole('group', { name: 'Nível ' + n, exact: true });

try {
  /* ---------- D2 e D4: os níveis no Como se pede do produto base ---------- */
  await p.goto(api.url + '/novo/produtos/' + encodeURIComponent(arroz.id) + '?etapa=2');
  await p.getByRole('heading', { name: 'Estoque da base' }).waitFor({ timeout: 30000 });
  ok(await p.getByText('Sem cascata: a quantidade da base sai da ficha técnica').count() === 1, 'sem cascata, a base segue como hoje (a quantidade sai dos pedidos dos finais)');
  await p.getByRole('button', { name: 'Usar estoque em cascata' }).click();
  ok(await nivel(1).count() === 1 && await nivel(2).count() === 1, 'D2: a cascata começa com dois níveis');
  await nivel(1).getByLabel('Nome do nível 1 *').fill('Congelado');
  await nivel(1).getByLabel('Mínimo (kg)').fill('20');
  await nivel(1).getByLabel('Máximo (kg)').fill('60');
  await nivel(1).getByLabel('Onde fica (Patrimônio)').selectOption('bem-freezer');
  ok(await nivel(1).getByText('não cabe em FREEZER 2, que comporta 40 kg').count() === 1, 'D4: avisa que o máximo do congelado (60 kg) não cabe no freezer (40 kg)');
  ok(await nivel(1).getByLabel('Tempo de alimentação (horas)').count() === 0, 'o nível 1 é abastecido pela produção (sem tempo de alimentação)');
  await nivel(2).getByLabel('Nome do nível 2 *').fill('Resfriado');
  await nivel(2).getByLabel('Mínimo (kg)').fill('10');
  await nivel(2).getByLabel('Máximo (kg)').fill('30');
  await nivel(2).getByLabel('Onde fica (Patrimônio)').selectOption('bem-geladeira');
  await nivel(2).getByLabel('Tempo de alimentação (horas)').fill('12');
  ok(await nivel(2).getByText('Não deu para conferir se o máximo do Resfriado cabe em GELADEIRA 1: a capacidade está em litro.').count() === 1, 'D4: sem como converter (litro), avisa que não deu para conferir');
  await nivel(1).getByLabel('Máximo (kg)').fill('40');
  ok(await nivel(1).locator('.aviso-alerta').count() === 0, 'D4: com 40 kg cabe e o aviso sai');
  await semRolagemLateral('Como se pede do base com a cascata');
  await p.getByRole('button', { name: 'Salvar', exact: true }).click();
  await p.locator('.aviso-ok, .aviso-erro').first().waitFor({ timeout: 30000 });
  ok(await p.locator('.aviso-erro').count() === 0, 'salva o produto com a cascata');
  const niveis = await chamar('GET', '/estoque-cascata/produto/' + encodeURIComponent(arroz.id));
  ok(niveis.map((n) => [n.ordem, n.nome, n.minimo, n.maximo, n.bemId, n.tempoAlimentacaoH]).join('|') === '1,Congelado,20,40,bem-freezer,|2,Resfriado,,,bem-geladeira,12', 'os níveis gravados; o último sem mínimo e máximo próprios');
  const prod = await chamar('GET', '/produtos/item/' + encodeURIComponent(arroz.id));
  ok(prod.dados.estoqueMin === 10 && prod.dados.estoqueMax === 30, 'o mínimo e o máximo do último nível são os do produto (fonte única)');
  await p.reload();
  await p.getByRole('heading', { name: 'Estoque da base' }).waitFor({ timeout: 30000 });
  ok(await nivel(2).getByLabel('Mínimo (kg)').inputValue() === '10' && await nivel(1).getByLabel('Nome do nível 1 *').inputValue() === 'Congelado', 'ao abrir de novo, a cascata volta como foi salva');

  /* ---------- D3: a operação (saldo por nível, transferência, contagem, ordem do nível 1) ---------- */
  // A produção entrou 40 kg no congelado; o total do produto no Compras é 40 (o resfriado, o último nível, está vazio).
  await chamar('POST', '/estoque-cascata/entradas', { produtoId: arroz.id, quantidade: 40, origemId: 'op-teste-1' });
  await chamar('PUT', '/documentos', { itens: [{ chave: 'cicluz-compras-v1', valor: JSON.stringify({ produtos: [{ id: arroz.id, saldo: 40 }] }), versaoBase: 0 }] });
  await p.goto(api.url + '/novo/estoque-cascata');
  await p.getByRole('heading', { name: 'MER - Estoque em Cascata' }).waitFor({ timeout: 30000 });
  const sec = p.getByRole('region', { name: 'ARROZ' });
  await sec.getByRole('heading', { name: 'ARROZ' }).waitFor({ timeout: 30000 });
  ok(await sec.getByText('Saldo 40 kg').count() === 1 && await sec.getByText('Saldo 0 kg').count() === 1, 'o congelado tem 40 kg e o resfriado (o estoque do produto) 0');
  const transferir = sec.getByRole('group', { name: 'Transferir ARROZ do Congelado para o Resfriado' });
  ok(await transferir.getByText('Pede 30 kg; fica pronto em 12 h.').count() === 1, 'D3: o resfriado abaixo do mínimo pede a transferência do congelado até o máximo (30 kg), pronta em 12 h');
  await semRolagemLateral('MER - Estoque em Cascata');
  await transferir.getByRole('button', { name: 'Transferi' }).click();
  await p.getByText('Transferido: 30 kg de ARROZ, do Congelado para o Resfriado.').waitFor({ timeout: 30000 });
  await sec.getByText(/chegando 30 kg, pronto em/).waitFor({ timeout: 30000 });
  ok(await sec.getByRole('group', { name: /^Transferir ARROZ/ }).count() === 0, 'o que está chegando conta: não pede de novo');
  ok(await sec.getByText('Congelado abaixo do mínimo: pede a ordem de produção de 30 kg').count() === 1, 'D3: o congelado (10 kg) abaixo do mínimo (20) pede a ordem de produção até o máximo (40)');
  await sec.getByLabel('Contagem do Congelado (kg)').fill('12');
  await sec.getByRole('button', { name: 'Gravar a contagem' }).click();
  await p.getByText('Contagem do Congelado de ARROZ gravada (diferença de 2 kg).').waitFor({ timeout: 30000 });
  ok(true, 'a contagem do congelado vale e a diferença fica registrada');

  ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
  console.log(`\n${verificacoes} verificações do estoque em cascata passaram.`);
} finally {
  await navegador.close();
  api.parar();
}
