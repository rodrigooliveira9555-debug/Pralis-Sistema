// Verificação de navegador da Produção e do Patrimônio (Playwright + Chromium, isolado, dados fictícios).
// Rodar: node tests/producao-telas.mjs (faz parte de npm run test:telas)
// 1) Fluxo pela interface: menu → Patrimônio (bens com capacidade) → MER - Produção do Produto (a regra
//    vem da Ficha do Produto; aqui só os extras) → ficha técnica (etapas, ingredientes, tempos) → trava
//    RN02 (ficha pendente) → agendamento → pedido (ciclos só como informação) → ordens (capacidade dobra
//    o tempo) → mapa (etapas em sequência) → abastecimento → fechamento.
// 2) Conferência em 2 etapas e proteções (bem em uso, pessoa diferente na loja).
// 3) Matriz de layout: as 7 telas e o editor de ficha em 320, 390 e 1024 px, claro e escuro.
import { abrirNavegador, ehWebkit } from './navegador.mjs';
import assert from 'node:assert/strict';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { escolherNaArvore, escolherLocal } from './ajuda-arvore.mjs';

const { servidor, url } = await iniciar();
// Microfone de mentira do Chromium, para testar a observação em áudio do bem sem aparelho nem permissão.
const navegador = await abrirNavegador(['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']);
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; };

async function abrirPagina(largura) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 844 } });
  await contexto.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => erros.push(largura + 'px: ' + e.message));
  await pagina.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pagina.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await pagina.goto(url, { waitUntil: 'load' });
  await pagina.waitForFunction(() => window.CicluzProducao && window.CicluzProducaoServico && window.CicluzComprasPedido);
  // Contas fictícias da empresa (sem servidor não há Pessoas com Acesso; as pessoas de teste saíram, P-46).
  await pagina.evaluate(() => { CicluzAgendaDados.pessoas = () => [{ id: 'conta-jose', nome: 'José (teste)' }, { id: 'conta-rodrigo', nome: 'Rodrigo (teste)' }, { id: 'conta-ana', nome: 'Ana (teste)' }]; });
  await pagina.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return pagina;
}
const dialogo = (p) => p.locator('dialog.compras-dialog[open]').last();
// Cadastro do bem em blocos (P-65, 29/11/2026): liga a chave Sim/Não do bloco (só se estiver desligada).
const abrirBloco = async (x, titulo) => { const c = x.locator('.account-status:has-text("' + titulo + '") .account-status-switch').first(); if ((await c.getAttribute('aria-checked')) !== 'true') await c.click(); };
const MANUT = 'Informar manutenção periódica?';
/** Bloco 1 obrigatório (P-65): grupo (subgrupo de RET › Investimento), tipo do grupo, plaqueta, descrição e conservação. */
const preencherBloco1 = async (x, { grupo, tipo, plaqueta, descricao }) => {
  await x.getByLabel('Grupo *', { exact: true }).selectOption(grupo);
  await x.getByLabel('Tipo *', { exact: true }).selectOption({ label: tipo });
  await x.getByLabel('Número do patrimônio (plaqueta)', { exact: true }).fill(plaqueta);
  await x.getByLabel('Descrição *', { exact: true }).fill(descricao);
  await x.locator('.compras-campo:has(> .compras-rotulo:text-is("Estado de conservação *")) button', { hasText: /^Bom$/ }).click();
};
const salvar = (p) => dialogo(p).locator('.people-save-control').click();
const fechado = (p) => p.waitForFunction(() => !document.querySelector('dialog.compras-dialog[open]'), null, { timeout: 8000 }).catch(async (e) => {
  console.log('ABERTO', await p.evaluate(() => { const d = document.querySelector('dialog.compras-dialog[open]'); return d && (d.querySelector('h2').textContent + ' | ' + d.querySelector('.profiles-error').textContent); }));
  throw e;
});
// O cadastro do patrimônio tem duas áreas de erro (a da etapa e a do diálogo): junta o que estiver escrito.
const erroDialogo = async (p) => (await dialogo(p).locator('.profiles-error').allTextContents()).join(' ').trim();
const prod = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-producao-v1') || 'null'));
const mais = (p) => p.locator('.view.show .people-add-control').click();
const saldoDe = (p, id) => p.evaluate((i) => CicluzComprasDados.produto(i).saldo, id);

/** Produto "PÃO DE SAL" de fabricação própria no cadastro do Compras (fictício). */
const criarPao = (p) => p.evaluate(() => CicluzComprasDados.transacao((d) => {
  d.produtos.push(CicluzComprasDados.normalizarProduto({ id: 'p-pao-teste', descricao: 'PÃO DE SAL', nomeCatalogo: 'PÃO DE SAL', tipo: 'revenda', grupoId: 'g10', subgrupoId: 'g10s0', unidade: 'UN', status: 'ativo', liberadoCompra: false, saldo: 0 }));
}));

/*
 * Regra de pedido da Ficha do Produto (passo 5, 02/12/2026): sem servidor, a Produção lê o resumo guardado no aparelho
 * (cicluz-fichas-resumo-v1, o mesmo formato que producao/fichas-api.js grava: { em, regras: [RegraDoResumo] }). Dados fictícios.
 */
const CHAVE_REGRAS = 'cicluz-fichas-resumo-v1';
const regraTeste = (x) => ({ nome: 'PÃO DE SAL', papel: 'final', situacaoFicha: 'completa', montagem: false, baseDoEstoque: null, baseProdutoId: null, equipamentoId: null, unidade: 'un',
  minimo: null, multiplo: false, maximo: null, utensilioPadraoId: null, porUtensilio: null, utensiliosPorCiclo: null, capacidadeHora: null, modelo: 'estoque', modoEstoque: null, producao: null, versaoProducao: null, estoquesHorario: [], ...x });
const gravarRegras = (p, regras) => p.evaluate(([k, r]) => { localStorage.setItem(k, JSON.stringify({ em: new Date().toISOString(), regras: r })); document.dispatchEvent(new CustomEvent('cicluz-producao-mudou')); }, [CHAVE_REGRAS, regras]);
const mudarRegra = (p, produtoId, mudanca) => p.evaluate(([k, id, m]) => {
  const c = JSON.parse(localStorage.getItem(k)); c.regras = c.regras.map((r) => (r.produtoId === id ? { ...r, ...m } : r));
  localStorage.setItem(k, JSON.stringify(c)); document.dispatchEvent(new CustomEvent('cicluz-producao-mudou'));
}, [CHAVE_REGRAS, produtoId, mudanca]);

/* ---------- 1) Fluxo pela interface ---------- */
{
  const p = await abrirPagina(1024);
  await criarPao(p);
  // Lugar de cada tela pela lógica do vídeo do Rodrigo (06/11), igual ao Compras
  const cardsDe = async (sub) => { await p.evaluate((x) => menuBack(3, x)(), sub); return (await p.locator('#sector-content .section-card b').allTextContents()).join('|'); };
  let c = await cardsDe('Lançamentos Produção');
  ok(c === 'MER - Agenda de Produção|MER - Pedidos de Produção|MER - Mapa de Produção|MER - Abastecimento|MER - Estoque de Horário do Dia', 'Lançamentos Produção: agenda → pedidos → mapa → abastecimento → estoque de horário do dia (P-76): ' + c);
  c = await cardsDe('Relatórios');
  ok(c === 'MER - Mercadorias|MER - Pedidos|MER - Produção', 'Relatórios de Mercadorias com MER - Produção: ' + c);
  c = await cardsDe('Cadastros Geral Produção');
  // P-76: sem o cartão "MER - Ficha do Produto" (o fabricado nasce em MER - Produtos › Novo produto; os fabricados são um filtro de lá).
  ok(c === 'MER - Produção do Produto|MER - Estoques de Horário|MER - Ficha Técnica de Produtos|MER - Parâmetros de Custo|MER - Locais de Produção|MER - Ingredientes Ficha Técnica / Tabela TACO', 'Cadastros Geral Produção: ' + c);
  ok((await p.locator('#sector-content .section-card', { hasText: 'MER - Produção do Produto' }).textContent()).includes('Cozinha, local do estoque, conferência e por unidade'), 'O cartão antigo virou MER - Produção do Produto, só com os extras');
  for (const [sub, titulo, id] of [['Lançamentos Produção', 'MER - Agenda de Produção', 'agendamento'], ['Lançamentos Produção', 'MER - Pedidos de Produção', 'pedidos'], ['Lançamentos Produção', 'MER - Mapa de Produção', 'mapa'], ['Lançamentos Produção', 'MER - Abastecimento', 'abastecimento'], ['Relatórios', 'MER - Produção', 'relatorios'], ['Cadastros Geral Produção', 'MER - Ficha Técnica de Produtos', 'fichas'], ['Cadastros Geral Produção', 'MER - Locais de Produção', 'locais']]) {
    // (MER - Parâmetros de Custo abre a tela nova, em React: tests/parametros-custo-navegador.mjs)
    await p.evaluate((x) => menuBack(3, x)(), sub);
    await p.locator('#sector-content .section-card', { hasText: titulo }).click();
    const tela = p.locator('#producao-' + id);
    ok(await p.locator('#producao-' + id + '.show').count() === 1 && (await tela.locator('.head h2').first().textContent()).trim() === titulo && (await tela.locator('.head p').first().textContent()).includes('Saídas · Mercadorias / ' + await p.evaluate((x) => window.rotuloMenu(x), sub) + ' / ' + titulo), sub + ' → ' + titulo + ': abre a tela com o mesmo nome e a trilha certa');
  }
  // Os agendamentos saíram do menu Agenda (Zé, 23/11/2026); o menu tem só Agenda e Configurações da Agenda (P-46, 24/11/2026).
  const agenda = await p.evaluate(() => [...document.querySelectorAll('details[data-menu-name="Agenda/Atividades"] .children button')].map((b) => b.textContent.trim()).join('|'));
  ok(agenda === 'Agenda|Configurações da Agenda', 'Menu Agenda sem os agendamentos de compras e de produção: ' + agenda);
  ok(await p.locator('#asset-view').count() === 0, 'A prévia antiga de Patrimônios (que não salvava) saiu');

  // Sem produto com a Ficha do Produto, o "+" do agendamento explica o caminho e leva à Ficha (tela nova /novo/fichas)
  await p.evaluate(() => CicluzProducao.abrir('agendamento'));
  await mais(p);
  ok((await dialogo(p).locator('h2').textContent()) === 'Nenhum produto com a Ficha do Produto', 'Agendamento sem produto explica o que falta');
  await dialogo(p).locator('.people-save-control[aria-label="Abrir a Ficha do Produto"]').waitFor();
  ok((await dialogo(p).textContent()).includes('faça a Etapa 1'), '...e leva à Ficha do Produto (botão "Abrir a Ficha do Produto")');
  await p.locator('dialog.compras-dialog[open] .people-close-control').click(); await fechado(p);

  // Patrimônio: pelo card de Retiradas → Cadastros Geral
  await p.evaluate(() => menuBack(4, 'Cadastros Geral')());
  await p.locator('#sector-content .section-card', { hasText: 'RET - Patrimônios' }).click();
  ok(await p.locator('#producao-patrimonio.show').count() === 1, 'O card RET - Patrimônios abre o cadastro novo');
  // Entrada: abre na lista de bens, sem diálogo; a bolinha "+" do cabeçalho da lista abre o cadastro
  ok(await p.locator('dialog[open]').count() === 0 && await p.locator('#producao-patrimonio .compras-filtros').count() === 1, 'RET - Patrimônios abre na lista de bens, sem abrir o cadastro sozinho');
  await p.locator('#producao-patrimonio .compras-secao-cab button[aria-label="Cadastrar patrimônio"]').click();
  let d = dialogo(p);
  ok((await d.locator('h2').textContent()) === 'Novo patrimônio', 'A bolinha + do cabeçalho da lista abre o cadastro de um bem novo');
  // Cadastro em blocos (P-65, 29/11/2026): uma página, sem trilha de etapas; bloco 1 sempre aberto, blocos 2 a 7 com a chave Sim/Não (desligada no bem novo)
  const chaves = await d.locator('.patrimonio-bloco > fieldset > .account-status .account-status-switch').evaluateAll((l) => l.map((c) => c.getAttribute('aria-label') + '=' + c.getAttribute('aria-checked')));
  ok(await d.locator('.stepper-wrap--etapa').count() === 0 && chaves.join('|') === 'Informar dados técnicos?=false|Informar características?=false|Informar aquisição?=false|Informar depreciação?=false|Informar localização e responsável?=false|Informar manutenção periódica?=false' && (await d.locator('.compras-etapas-nav button').allTextContents()).some((x) => x.includes('Salvar')), 'Bem novo: sem etapas, 6 blocos com a chave desligada e Salvar: ' + chaves.join('|'));
  await d.getByLabel('Nome simplificado *', { exact: true }).fill('Masseira 40 kg');
  await salvar(p);
  ok((await erroDialogo(p)).includes('Escolha o grupo') && await p.locator('dialog.compras-dialog[open]').count() === 1, 'Bloco 1 obrigatório: sem o grupo não salva');
  await preencherBloco1(d, { grupo: 'ret-g0|ret-g0s3', tipo: 'Masseira', plaqueta: 'T-001', descricao: 'Masseira 40 kg' });
  await d.getByLabel('Categoria', { exact: true }).selectOption('MAC');
  await d.locator('.account-status:has-text("utilizado na produção") .account-status-switch').click();
  // Ciclos de produção (P-71 F1, 01/12/2026): lista com "Adicionar ciclo"; a masseira faz de 3 a 40 kg por batida em 12 min.
  await d.getByRole('button', { name: 'Adicionar ciclo' }).click();
  const ciclo1 = d.locator('fieldset:has(> legend:text-is("Ciclo 1"))');
  await ciclo1.getByLabel('Unidade *', { exact: true }).selectOption('KG');
  await ciclo1.getByLabel('Mínimo por ciclo', { exact: true }).fill('3');
  await ciclo1.getByLabel('Máximo por ciclo *', { exact: true }).fill('40');
  await ciclo1.getByLabel('Tempo (minutos)', { exact: true }).fill('12');
  ok((await ciclo1.locator('[aria-live]').textContent()) === 'Por batida/fornada: 3 a 40 kg · 12 min por ciclo', 'O ciclo se resume numa linha enquanto é preenchido');
  await ciclo1.getByLabel('Tipo do ciclo *', { exact: true }).selectOption('continuo');
  ok(await ciclo1.getByLabel('Quanto produz no tempo *', { exact: true }).isVisible() && await ciclo1.getByLabel('Em quantos minutos *', { exact: true }).isVisible() && await ciclo1.getByLabel('O tempo vale', { exact: true }).isHidden(), 'Contínuo: pede quanto produz em quantos minutos');
  await ciclo1.getByLabel('Tipo do ciclo *', { exact: true }).selectOption('discreto');
  await ciclo1.getByLabel('Unidade *', { exact: true }).selectOption('UTS');
  ok(await ciclo1.getByLabel('Utensílio *', { exact: true }).isVisible(), 'Ciclo em utensílio pede qual utensílio');
  await ciclo1.getByLabel('Unidade *', { exact: true }).selectOption('KG');
  await abrirBloco(d, 'Informar dados técnicos?');
  // Energia e consumo ficam no bloco 2 (Dados técnicos).
  await d.getByLabel('Tipo de Energia', { exact: true }).selectOption('gas');
  await d.getByLabel('Consumo de gás por hora', { exact: true }).fill('3,5');
  await salvar(p);
  ok((await erroDialogo(p)).includes('unidade do consumo de gás'), 'Gás exige a unidade do consumo (sem presumir)');
  await d.getByLabel('Unidade do consumo de gás', { exact: true }).selectOption('kg/h');
  await salvar(p); await fechado(p);
  await mais(p);
  d = dialogo(p);
  await d.getByLabel('Nome simplificado *', { exact: true }).fill('Assadeira 58x68 (6 tiras)');
  await preencherBloco1(d, { grupo: 'ret-g0|ret-g0s5', tipo: 'Assadeira 60x70', plaqueta: 'T-002', descricao: 'Assadeira de 6 tiras' });
  await d.getByLabel('Categoria', { exact: true }).selectOption('UTS');
  await abrirBloco(d, 'Informar dados técnicos?');
  await d.getByLabel('Largura (cm)', { exact: true }).fill('58');
  await d.getByLabel('Comprimento (cm)', { exact: true }).fill('68');
  await salvar(p); await fechado(p);
  const bens = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-v1')).bens);
  ok(bens.length === 2 && bens[0].nome === 'MASSEIRA 40 KG' && bens[0].ciclos.length === 1 && bens[0].ciclos[0].maximo === 40 && bens[0].ciclos[0].minimo === 3 && bens[0].ciclos[0].tempoMin === 12 && bens[0].capacidade == null && bens[0].consumoHora === 3.5, 'Bem salvo com o ciclo (3 a 40 kg, 12 min), sem a capacidade de antes, e com o consumo (nome em maiúsculas)');
  ok(bens[0].ativo === true && bens[0].situacaoPatrimonial === 'ativo', 'Bem novo fica ativo (a Produção só escolhe bens ativos)');
  ok(await p.locator('#producao-patrimonio .compras-linha.grade-patrimonio:not(.compras-linha-cabecalho)').count() === 2, 'Lista mostra os 2 bens');
  const masseiraId = bens[0].id;
  const assadeiraId = bens[1].id;

  // Manutenção do bem: peças com data de substituição, manutenção periódica e áudio
  const abrirEdicao = async (nome) => {
    await p.locator('#producao-patrimonio .compras-linha', { hasText: nome }).locator('.c-nome').click();
    await p.locator('dialog.patrimonio-ficha[open] .patrimonio-ficha-acoes button', { hasText: 'Editar' }).click();
    return dialogo(p);
  };
  d = await abrirEdicao('MASSEIRA');
  ok(await d.locator('.patrimonio-bloco').first().locator('.compras-campo').first().locator('.compras-rotulo').textContent() === 'Nome simplificado *', 'Nome simplificado é o primeiro campo do bem');
  const legendas = (await d.locator('.patrimonio-bloco:visible > fieldset > legend, .patrimonio-bloco-corpo:visible > fieldset > legend').allTextContents()).join('|');
  ok(legendas.startsWith('1. Dados do patrimônio|Fotos|Produção|Outras informações|2. Dados técnicos|Identificação técnica|Energia e consumo|Outras informações técnicas|Ficha Técnica do Equipamento|Medidas para a produção|3. Características|4. Aquisição|5. Depreciação|6. Localização e responsável|7. Manutenção periódica'), 'Blocos do cadastro na ordem do documento (bloco 2 aberto porque o bem tem dados técnicos): ' + legendas);
  await abrirBloco(d, MANUT);
  const abrirPeca = async () => { await d.locator('button', { hasText: 'Adicionar peça' }).click(); return p.locator('dialog[open]:has(h2:has-text("Nova peça"))'); };
  let pc = await abrirPeca();
  await pc.getByLabel('Peça *', { exact: true }).fill('');
  await pc.locator('input.date-mask-input[aria-label="Substituir em"]').fill('10/01/27');
  await p.locator('button.people-save-control[aria-label="Salvar peça"]').click();
  ok((await pc.locator('.profiles-error').allTextContents()).join(' ').includes('nome da peça'), 'Peça sem nome é recusada');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  pc = await abrirPeca();
  await pc.getByLabel('Peça *', { exact: true }).fill('Correia');
  // Última troca + intervalo em meses calculam a próxima (e travam o campo); sem eles, a data é digitada
  await pc.locator('input.date-mask-input[aria-label="Última troca"]').fill('20/06/26');
  await pc.getByLabel('A cada (meses)', { exact: true }).fill('6');
  ok(await pc.locator('input.date-mask-input[aria-label="Substituir em"]').inputValue() === '20/12/26' && await pc.locator('input.date-mask-input[aria-label="Substituir em"]').evaluate((i) => i.readOnly), 'Próxima substituição = última troca + 6 meses, calculada');
  await p.locator('button.people-save-control[aria-label="Salvar peça"]').click();
  await p.waitForTimeout(300);
  ok(await d.locator('.patrimonio-tabela-box tbody tr').count() === 1, 'A peça entra na tabela de componentes');
  await abrirBloco(d, MANUT);
  await d.locator('.account-status:has-text("Exige manutenção periódica?") .account-status-switch').click();
  await d.locator('input.date-mask-input[aria-label="Próxima manutenção prevista"]').fill('31/02/27');
  await salvar(p);
  ok((await d.locator('input.date-mask-input[aria-label="Próxima manutenção prevista"]').evaluate((i) => i.validationMessage)).includes('DD/MM/AA') && await p.locator('dialog.compras-dialog[open]').count() === 1, 'Data de revisão impossível é recusada (aviso de data da plataforma; o cadastro não fecha)');
  await d.locator('input.date-mask-input[aria-label="Próxima manutenção prevista"]').fill('15/01/20');
  // O WebKit de teste não tem microfone (o iPad tem): lá o áudio fica de fora; no Chromium usa o microfone falso.
  if (!ehWebkit) {
    await d.locator('button', { hasText: 'Gravar áudio' }).click();
    await d.locator('button', { hasText: 'Parar gravação' }).waitFor();
    await salvar(p);
    ok((await erroDialogo(p)).includes('Pare a gravação'), 'Não salva com a gravação em andamento');
    await p.waitForTimeout(700);
    await d.locator('button', { hasText: 'Parar gravação' }).click();
    await d.locator('audio:not([hidden])').waitFor();
  }
  await salvar(p); await fechado(p);
  let masseira = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-v1')).bens[0]);
  ok(masseira.pecas.length === 1 && masseira.pecas[0].nome === 'CORREIA' && masseira.pecas[0].ultimaTroca === '2026-06-20' && masseira.pecas[0].intervaloMeses === 6 && masseira.pecas[0].proximaTroca === '2026-12-20' && masseira.pecas[0].id && masseira.pecas[0].quantidade === 1, 'Peça salva com id, nome, quantidade e data da substituição');
  ok(masseira.revisao.proxima === '2020-01-15' && masseira.ciclos[0].maximo === 40 && masseira.consumoHora === 3.5, 'Revisão salva sem perder o que o bem já tinha');
  if (!ehWebkit) ok(masseira.audio && masseira.audio.id && masseira.audio.seconds >= 1 && await p.evaluate(async (id) => !!(await CicluzDocuments.files.get(id)), masseira.audio.id), 'Áudio guardado no aparelho e referenciado pelo bem');
  ok((await p.locator('#producao-patrimonio .compras-linha', { hasText: 'MASSEIRA' }).locator('.compras-situacao').textContent()) === 'Manutenção vencida', 'Lista avisa a revisão vencida');
  // Recarrega: tudo continua lá, e o áudio pode ser ouvido ou descartado
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzProducao && window.CicluzProducaoServico && window.CicluzAudioNota);
  // Recarregou: as contas fictícias da empresa entram de novo (sem servidor).
  await p.evaluate(() => { CicluzAgendaDados.pessoas = () => [{ id: 'conta-jose', nome: 'José (teste)' }, { id: 'conta-rodrigo', nome: 'Rodrigo (teste)' }, { id: 'conta-ana', nome: 'Ana (teste)' }]; });
  await p.evaluate(() => CicluzProducao.abrir('patrimonio'));
  await p.locator('#producao-patrimonio .compras-linha', { hasText: 'MASSEIRA' }).locator('.c-nome').click();
  const ficha = (await p.locator('dialog.patrimonio-ficha[open]').innerText()).replace(/\u00a0/g, ' ');
  ok(ficha.includes('CORREIA') && ficha.includes('Manutenção periódica') && ficha.includes('15/01/20'), 'Depois de recarregar, a ficha mostra a peça e a manutenção');
  await p.locator('dialog.patrimonio-ficha[open] .patrimonio-ficha-acoes button', { hasText: 'Editar' }).click();
  d = dialogo(p);
  await abrirBloco(d, MANUT);
  ok((await d.locator('.patrimonio-tabela-box tbody tr').first().innerText()).includes('CORREIA'), 'Edição traz a peça');
  await abrirBloco(d, MANUT);
  ok(await d.locator('input.date-mask-input[aria-label="Próxima manutenção prevista"]').inputValue() === '15/01/20', 'Edição traz a data da manutenção');
  if (!ehWebkit) { await d.locator('button', { hasText: 'Ouvir áudio' }).click(); await d.locator('audio:not([hidden])').waitFor(); }
  await abrirBloco(d, MANUT);
  await d.locator('.account-status:has-text("Exige manutenção periódica?") .account-status-switch').click();
  if (!ehWebkit) await d.locator('button', { hasText: 'Descartar áudio' }).click();
  await salvar(p); await fechado(p);
  masseira = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-v1')).bens[0]);
  ok(masseira.audio === null && masseira.revisao === null && masseira.pecas.length === 1, 'Descartar o áudio e desligar a manutenção periódica tiram os dois do bem; a peça fica');

  // MER - Produção do Produto e Estoques de Horário (03/12/2026): telas novas (React), com os dados no servidor. Os cartões levam até elas
  // (a ida é barrada aqui, com 204, para o teste seguir nesta página).
  for (const [titulo, caminho] of [['MER - Produção do Produto', '/novo/producao-produto?volta='], ['MER - Estoques de Horário', '/novo/estoques-horario?volta=']]) {
    await p.evaluate(() => menuBack(3, 'Cadastros Geral Produção')());
    await p.route('**/novo/**', (r) => r.fulfill({ status: 204 }));
    const [pedido] = await Promise.all([p.waitForRequest((r) => r.url().includes(caminho), { timeout: 15000 }), p.locator('#sector-content .section-card', { hasText: titulo }).click()]);
    await p.unroute('**/novo/**');
    ok(Boolean(pedido), titulo + ' abre a tela nova, com a volta para cá');
  }
  // Configuração de antes (documento da Produção, com os campos que saíram): copiada uma vez para o servidor e guardada sem uso aqui.
  await p.evaluate((u) => CicluzProducaoDados.producao.transacao((x) => { x.produtos.push({ produtoId: 'p-pao-teste', processoPrincipal: 'assar', formato: { utensilioId: u, colunas: 6, linhas: 6, exatidao: 'exato', aceitaMeia: true }, comEstoque: false, producaoMax: 54, gerarComPedidos: false, conferencia: '2', ativo: true }); }), assadeiraId);
  ok(await p.evaluate(() => CicluzProducaoDados.config('p-pao-teste') === undefined), 'A Produção não lê mais a configuração do documento: sem a Etapa 1, não há configuração');
  // A Etapa 1 feita na Ficha: o resumo do servidor chega com a regra e a Produção do Produto (aqui gravado no aparelho, ficha pendente).
  await p.evaluate(() => CicluzComprasDados.transacao((x) => { const pr = x.produtos.find((y) => y.id === 'p-pao-teste'); pr.estoqueMin = 36; pr.estoqueMax = 216; }));
  await gravarRegras(p, [regraTeste({ produtoId: 'p-pao-teste', situacaoFicha: 'pendente', minimo: 18, multiplo: true, utensilioPadraoId: assadeiraId, porUtensilio: 36, equipamentoId: masseiraId, utensiliosPorCiclo: 4, producao: { localProducaoId: null, localEstoqueId: null, conferencia: 'nenhuma', porUnidade: {} } })]);
  ok(await p.evaluate(() => CicluzProducaoDados.config('p-pao-teste').conferencia === 'nenhuma'), 'A Produção lê a Produção do Produto do resumo do servidor');
  let dados = await prod(p);
  ok(dados.produtos.length === 1 && dados.produtos[0].formato.colunas === 6 && dados.produtos[0].producaoMax === 54 && dados.produtos[0].conferencia === '2', 'A configuração antiga fica no documento como estava (sem apagar)');
  // Ficha técnica pela interface
  await p.evaluate(() => CicluzProducao.abrir('fichas', 'p-pao-teste'));
  ok(await p.locator('#producao-fichas.show').count() === 1 && (await p.locator('#producao-fichas').textContent()).includes('Ficha do Produto: pedido em múltiplos de 18 un · ASSADEIRA 58X68 (6 TIRAS) com 36 un'), 'As fichas técnicas mostram como se pede, pela Ficha do Produto');
  await mais(p);
  d = dialogo(p);
  ok((await d.getByLabel('Ingredientes para quantas unidades?', { exact: true }).inputValue()) === '18', 'Quantidade-base começa no pedido mínimo da Ficha (18)');
  await d.getByLabel('Ingredientes para quantas unidades?', { exact: true }).fill('36');
  await d.getByLabel('Nome da ficha', { exact: true }).fill('Do zero');
  const etapa = (n) => d.locator('[data-etapa]').nth(n);
  await etapa(0).getByLabel('Processo', { exact: true }).selectOption('pre-pesar');
  await etapa(0).getByRole('button', { name: 'Adicionar ingrediente', exact: true }).click();
  await etapa(0).getByLabel('Ingrediente 1', { exact: true }).selectOption('p-farinha');
  await etapa(0).getByLabel('Quantidade do ingrediente 1', { exact: true }).fill('30');
  await etapa(0).getByLabel('Unidade do ingrediente 1', { exact: true }).selectOption('KG');
  await etapa(0).getByRole('button', { name: 'Adicionar equipamento / tempo', exact: true }).click();
  await etapa(0).getByLabel('Tempo em minutos 1', { exact: true }).fill('15');
  await etapa(0).getByLabel('Nível profissional 1', { exact: true }).selectOption('ajudante');
  const cargoSel = etapa(0).getByLabel('Cargo 1', { exact: true });
  const padeiro = await cargoSel.evaluate((s) => [...s.options].find((o) => /^padeiro$/i.test(o.textContent.trim()))?.value);
  ok(Boolean(padeiro), 'Lista de cargos vem do cadastro de Cargos (tem Padeiro)');
  await cargoSel.selectOption(padeiro);
  // Cargo "um OU outro" (P-71 F3): um cargo alternativo na mesma linha.
  const cargoOu = etapa(0).getByLabel('Cargo alternativo 1', { exact: true });
  const outroCargo = await cargoOu.evaluate((s, pd) => [...s.options].find((o) => o.value && o.value !== pd)?.value, padeiro);
  await cargoOu.selectOption(outroCargo);
  await d.getByRole('button', { name: 'Adicionar etapa', exact: true }).click();
  await etapa(1).getByLabel('Processo', { exact: true }).selectOption('misturar');
  await etapa(1).getByRole('button', { name: 'Adicionar ingrediente', exact: true }).click();
  await etapa(1).getByLabel('Ingrediente 1', { exact: true }).selectOption('p-farinha');
  await etapa(1).getByLabel('Quantidade do ingrediente 1', { exact: true }).fill('30');
  await etapa(1).getByLabel('Unidade do ingrediente 1', { exact: true }).selectOption('KG');
  await etapa(1).getByRole('button', { name: 'Adicionar equipamento / tempo', exact: true }).click();
  await etapa(1).getByLabel('Equipamento ou utensílio 1', { exact: true }).selectOption(masseiraId);
  // A ficha lê o ciclo do equipamento (P-71 F3) e o principal (gargalo) diz quanto sai por ciclo.
  ok(await etapa(1).locator('.transferencia-linha-valor', { hasText: 'Batida/fornada: 3 a 40 kg · 12 min por ciclo' }).count() === 1, 'Ao escolher a masseira, a ficha mostra o ciclo dela');
  await d.getByLabel('Peso por unidade, cru (g)', { exact: true }).fill('65');
  await etapa(1).locator('.transferencia-linha:has-text("Equipamento principal (gargalo)") .account-status-switch, .transferencia-linha:has-text("Equipamento principal (gargalo)") [role=switch]').first().click();
  ok((await d.locator('.producao-ciclos').textContent()).includes('Equipamento principal (MASSEIRA 40 KG): 615 un por ciclo'), 'Principal em peso: 40 kg ÷ 65 g = 615 un por ciclo');
  ok((await d.locator('.producao-avisos').textContent()).includes('abaixo do mínimo (3 kg)'), '36 un × 65 g = 2,34 kg: avisa que fica abaixo do mínimo da masseira');
  await etapa(1).getByLabel('Tempo em minutos 1', { exact: true }).fill('20');
  await etapa(1).getByLabel('Acompanhamento 1', { exact: true }).selectOption('0');
  ok((await etapa(1).locator('.producao-etapa-resumo').textContent()).includes('Tempo 20 min · equipe 0 min'), 'Masseira sem acompanhamento: tempo de equipe zero');
  await d.getByRole('button', { name: 'Adicionar etapa', exact: true }).click();
  await etapa(2).getByLabel('Processo', { exact: true }).selectOption('assar');
  await etapa(2).getByRole('button', { name: 'Adicionar equipamento / tempo', exact: true }).click();
  await etapa(2).getByLabel('Tempo em minutos 1', { exact: true }).fill('25');
  await etapa(2).getByLabel('Acompanhamento 1', { exact: true }).selectOption('0.2');
  ok((await d.locator('.compras-texto-auto').last().textContent()).includes('tempo total 1 h · tempo de equipe 20 min'), 'Resumo da ficha: 60 min no total, 20 min de equipe');
  await salvar(p); await fechado(p);
  dados = await prod(p);
  ok(dados.fichas.length === 1 && dados.fichas[0].padrao && dados.fichas[0].etapas.length === 3, 'Ficha salva como padrão, com 3 etapas');
  ok(/^padeiro$/i.test(dados.fichas[0].etapas[0].recursos[0].cargoNome) && /^(ref|local):/.test(dados.fichas[0].etapas[0].recursos[0].cargoKey), 'Etapa guarda o cargo (chave + nome) e o nível');
  ok(dados.fichas[0].pesoUnitarioG === 65 && dados.fichas[0].etapas[1].recursos[0].principal === true && dados.fichas[0].etapas[0].recursos[0].cargosAlternativos.length === 1, 'Ficha guarda o peso, o equipamento principal e o cargo alternativo');
  ok(await p.locator('#producao-fichas .compras-situacao', { hasText: 'Padrão' }).count() === 1, 'Lista marca a ficha padrão');
  // Custos: sem parâmetros o custo sai parcial; com eles, só falta o que não tem cargo
  ok((await p.locator('#producao-fichas .compras-linha small').first().textContent()).includes('parcial: falta'), 'Sem parâmetros, a ficha mostra custo parcial e o que falta');
  // Parâmetros de custo: a tela é a nova (React) e grava no servidor (tests/parametros-custo-navegador.mjs confere a tela e a regra).
  // Aqui, sem servidor, entra a cópia que a Produção guarda no aparelho (producao/parametros-custo-api.js), que é o que o custo lê.
  // A masseira do teste é a gás (3,5 kg/h): desde 16/11/2026 o bem elétrico só guarda a potência (W), que não gera custo.
  await p.evaluate(() => localStorage.setItem(CicluzParametrosCustoApi.CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: null, parametros: { horasMes: 220, encargosPct: 0, precoKwh: 1, precoGasKg: 1 } })));
  ok(await p.evaluate(() => typeof CicluzProducaoServico.salvarParametros === 'undefined' && !document.getElementById('producao-custos')), 'A tela antiga dos parâmetros e o salvar dela saíram (um caminho só)');
  const custo = await p.evaluate(() => { const f = CicluzProducaoDados.producao.dados.fichas[0]; return CicluzProducaoServico.custoDaFicha(f); });
  ok(custo.ingredientes === 235.2, 'C1: 2 × 30 kg = 2,4 sacos × R$ 98 = R$ 235,20 (' + custo.ingredientes + ')');
  ok(custo.energia === 1.17, 'C3: masseira a gás 20 min × 3,5 kg/h × R$ 1/kg = R$ 1,17 (' + custo.energia + ')');
  ok(custo.maoDeObra > 0 && custo.faltas.join() === 'salário do cargo ou horas por mês', 'C2 calculado para a etapa com cargo; a etapa sem cargo fica como falta');
  ok(custo.total === Math.round((custo.ingredientes + custo.maoDeObra + custo.energia) * 100) / 100 && custo.unitario === Math.round(custo.total / 36 * 100) / 100, 'C4: total e custo por unidade');
  // Locais de produção e regra por vínculo (P-71 F2, 01/12/2026). Duas empresas fictícias: a matriz e uma franquia.
  await p.evaluate(() => CicluzComprasDados.transacao((x) => { x.empresas = [{ id: 'emp-m', vinculo: 'matriz', nomeFantasia: 'Loja Matriz Teste', razaoSocial: 'Matriz Teste Ltda' }, { id: 'emp-f', vinculo: 'franquia', nomeFantasia: 'Franquia Teste', razaoSocial: 'Franquia Teste Ltda' }]; }));
  await p.evaluate(() => CicluzProducao.abrir('locais'));
  ok((await p.locator('#producao-locais .compras-linha', { hasText: 'Filial' }).textContent()).includes('Transferência interna') && (await p.locator('#producao-locais .compras-linha', { hasText: 'Empresa do mesmo grupo' }).textContent()).includes('A definir'), 'Regra por vínculo: padrão da especificação (filial = transferência) e "a definir" no grupo');
  await p.locator('#producao-locais button', { hasText: 'Novo Local' }).click();
  let dl = dialogo(p);
  await dl.getByLabel('Nome *', { exact: true }).fill('Cozinha Central');
  await dl.getByLabel('Modelo *', { exact: true }).selectOption('unificada');
  await salvar(p);
  ok((await erroDialogo(p)).includes('Escolha onde fica'), 'Local de produção pede onde fica');
  await escolherLocal(p, dl.getByRole('button', { name: 'Onde fica *', exact: true }), ['Operação de Loja']);
  await salvar(p);
  ok((await erroDialogo(p)).includes('Marque as unidades'), 'Unificada pede as unidades atendidas');
  await dl.getByLabel('Franquia Teste · Franquia').check();
  await dl.getByLabel('Loja Matriz Teste · Matriz').check();
  await salvar(p); await fechado(p);
  dados = await prod(p);
  const lp = dados.locaisProducao[0];
  ok(dados.locaisProducao.length === 1 && lp.nome === 'Cozinha Central' && lp.empresaId === 'emp-m' && lp.modelo === 'unificada' && lp.atende.sort().join() === 'emp-f,emp-m' && lp.localId, 'Local de produção salvo: unidade, modelo e unidades atendidas');
  ok((await p.locator('#producao-locais .compras-linha', { hasText: 'Cozinha Central' }).textContent()).includes('atende Loja Matriz Teste, Franquia Teste'), 'A lista mostra quem a cozinha atende');
  await p.locator('#producao-locais button', { hasText: 'Editar' }).first().click();
  await dialogo(p).getByLabel('Empresa do mesmo grupo', { exact: true }).selectOption('transferencia');
  await salvar(p); await fechado(p);
  ok((await prod(p)).parametros.regrasVinculo.grupo === 'transferencia', 'Regra por vínculo gravada');
  // O produto diz onde é produzido (gravado pela tela nova no servidor; chega no resumo da Ficha).
  await mudarRegra(p, 'p-pao-teste', { producao: { localProducaoId: lp.id, localEstoqueId: null, conferencia: 'nenhuma', porUnidade: {} } });
  ok(await p.evaluate((id) => CicluzProducaoDados.config('p-pao-teste').localProducaoId === id, lp.id), 'Produto ligado ao local de produção');
  await p.evaluate(() => CicluzProducao.abrir('locais'));
  await p.locator('#producao-locais .compras-linha', { hasText: 'Cozinha Central' }).locator('.compras-acoes-seta, [aria-label*="Mostrar ações"]').first().click().catch(() => {});
  const r = await p.evaluate((id) => CicluzProducaoServico.excluirLocalProducao(id), lp.id);
  ok(r.erro && r.erro.includes('Inative'), 'Local usado por produto não é excluído: ' + r.erro);
  // Equipe da produção (pendência h): quantas pessoas de cada cargo; o cronograma espera a pessoa livre.
  await p.locator('#producao-locais button', { hasText: 'Editar' }).nth(1).click();
  await dialogo(p).getByLabel('PADEIRO', { exact: true }).fill('1');
  await salvar(p); await fechado(p);
  ok((await prod(p)).parametros.equipe.PADEIRO === 1 && (await p.locator('#producao-locais .compras-linha', { hasText: 'PADEIRO' }).textContent()).includes('1 pessoa'), 'Equipe da produção salva (1 padeiro)');
  await p.evaluate(() => CicluzProducao.abrir('fichas'));
  await p.locator('#producao-fichas button.btn', { hasText: 'Duplicar' }).click();
  ok((await prod(p)).fichas.length === 2 && !(await prod(p)).fichas[1].padrao, 'Duplicar cria uma variante que não é padrão');
  // Cadastro não se exclui, se inativa (30/11/2026): ficha já usada em ordem não sai; inativa, a padrão passa para outra ativa.
  const usoFicha = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const P = CicluzProducaoDados.producao;
    const [a, b] = P.dados.fichas;
    P.transacao((d) => { d.ordens.push({ id: 'op-teste-uso', numero: 999, fichaId: a.id, produtoId: a.produtoId, itens: [], concluidaEm: new Date().toISOString() }); });
    const excluir = SV.excluirFicha(a.id);
    const inativar = SV.salvarFicha({ ...a, ativa: false });
    const depois = P.dados.fichas;
    P.transacao((d) => { d.ordens = d.ordens.filter((o) => o.id !== 'op-teste-uso'); });
    SV.salvarFicha({ ...depois.find((x) => x.id === a.id), ativa: true, padrao: true });
    return { erro: excluir.erro || '', inativa: depois.find((x) => x.id === a.id).ativa, padraoA: depois.find((x) => x.id === a.id).padrao, padraoB: depois.find((x) => x.id === b.id).padrao, ok: Boolean(inativar.ok) };
  });
  ok(usoFicha.erro.includes('inative-a'), 'Ficha usada em ordem não se exclui (' + usoFicha.erro + ')');
  ok(usoFicha.ok && usoFicha.inativa === false && !usoFicha.padraoA && usoFicha.padraoB, 'Ficha inativada deixa de ser padrão; a outra ativa vira padrão');
  // P-31: o produto ligado a um ingrediente da TACO dá a estimativa nutricional da ficha (só consulta).
  const nutri = await p.evaluate(() => {
    const P = CicluzProducaoDados.producao; const f = P.dados.fichas[0];
    const linha = f.etapas.flatMap((e) => e.ingredientes).find((x) => x.produtoId && ['KG', 'G'].includes(x.unidade)) || f.etapas.flatMap((e) => e.ingredientes)[0];
    const alimento = CicluzTaco.itensDe(CicluzProducaoServico.tacoEmUso())[0];
    P.transacao((d) => { d.ingredientes.push({ id: 'ing-teste-nutri', nome: 'Ingrediente de teste', tacoCodigo: alimento.codigo, ativo: true, produtoIds: [linha.produtoId] }); });
    return CicluzProducaoServico.nutricaoDaFicha(f);
  });
  ok(nutri.por100g && typeof nutri.por100g.kcal === 'number', 'Produto ligado ao ingrediente da TACO: a ficha calcula a estimativa por 100 g');
  await p.locator('#producao-fichas button.btn', { hasText: 'Editar' }).first().click();
  ok((await dialogo(p).textContent()).includes('Estimativa nutricional por 100 g (consulta, não é rótulo oficial)'), 'A ficha mostra a estimativa nutricional no Resumo');
  // Tabela por porção (P-71, item 3.1): com a porção preenchida, a estimativa sai também por porção.
  await dialogo(p).getByLabel('Porção para a tabela nutricional (g)', { exact: true }).fill('50');
  ok((await dialogo(p).locator('.producao-nutricao').textContent()).includes('Por porção de 50 g'), 'A ficha mostra a estimativa por porção');
  await dialogo(p).evaluate((d) => d.close());
  // Marca principal do ingrediente (item 3.1): com mais de um produto ligado, escolhe-se o principal.
  await p.evaluate(() => CicluzProducao.abrir('ingredientes'));
  await p.locator('#producao-ingredientes .compras-linha', { hasText: 'Ingrediente de teste' }).click();
  const dIng = dialogo(p);
  ok(await dIng.getByLabel('Marca principal', { exact: true }).isHidden(), 'Com um produto só, não pede a marca principal');
  const outroProd = await dIng.getByLabel('Ligar produto do estoque', { exact: true }).evaluate((s) => [...s.options].find((o) => o.value)?.value);
  await dIng.getByLabel('Ligar produto do estoque', { exact: true }).selectOption(outroProd);
  await dIng.getByLabel('Marca principal', { exact: true }).selectOption(outroProd);
  await salvar(p); await fechado(p);
  ok((await prod(p)).ingredientes.find((x) => x.id === 'ing-teste-nutri').produtoPrincipalId === outroProd, 'Ingrediente guarda a marca principal entre os produtos ligados');

  // RN02 (decisão do Zé, 02/12/2026): com a ficha pendente, o pedido do produto não sai — a tela mostra o motivo e o serviço recusa.
  await p.evaluate(() => CicluzProducao.abrir('pedidos'));
  await mais(p);
  d = dialogo(p);
  ok(await d.getByLabel('Quantidade de PÃO DE SAL', { exact: true }).isDisabled() && (await d.locator('.producao-erro').first().textContent()).includes('A ficha de PÃO DE SAL está pendente'), 'Ficha pendente: o campo fica desabilitado e a tela mostra o motivo');
  await p.locator('dialog.compras-dialog[open] .people-close-control').click(); await fechado(p);
  await p.evaluate(() => CicluzProducao.abrir('agendamento'));
  await mais(p);
  d = dialogo(p);
  ok(await d.getByRole('checkbox', { name: 'Marcar PÃO DE SAL' }).isDisabled() && (await d.locator('.compras-produto-celula small.producao-erro').textContent()).includes('está pendente'), 'Agendamento: produto com a ficha pendente não pode ser marcado (mostra o motivo)');
  await p.locator('dialog.compras-dialog[open] .people-close-control').click(); await fechado(p);
  const trava = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const S = CicluzProducaoDados; const antes = S.producao.dados.ordens.length;
    const extra = SV.pedidoExtra({ dataEntrega: S.hojeIso(), janelaDe: '06:00', janelaAte: '07:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 36 }], responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    const agenda = SV.salvarAgenda({ produtoIds: ['p-pao-teste'], quantidades: {}, inicio: S.hojeIso(), hora: '23:59', regra: { tipo: 'diaria' }, termino: null, janelaDe: '06:00', janelaAte: '08:00', entrega: 'seguinte', responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    const reposicao = SV.aprovarReposicao({ produtoId: 'p-pao-teste', quantidade: 36, dataEntrega: S.hojeIso(), janelaDe: '06:00', janelaAte: '07:00', responsavelId: 'conta-ana' });
    return { extra: extra.erro || '', agenda: agenda.erro || '', reposicao: reposicao.erro || '', novas: S.producao.dados.ordens.length - antes, semEtapa1: SV.motivoSemPedido('p-farinha') };
  });
  ok([trava.extra, trava.agenda, trava.reposicao].every((x) => x.includes('está pendente')) && trava.novas === 0, 'RN02 no serviço: pedido extra, agendamento e reposição recusados, nenhuma ordem sai: ' + JSON.stringify(trava));
  ok(trava.semEtapa1.includes('Faça a Etapa 1 da Ficha do Produto'), 'Sem a Etapa 1, o motivo pede a Etapa 1');
  // A ficha técnica ativa completa a ficha (o servidor calcula e o resumo chega): agora pode pedir.
  await mudarRegra(p, 'p-pao-teste', { situacaoFicha: 'completa' });

  // Agendamento → pedido
  // P-76: a loja pede ao estoque de 18 em 18 (como a produção), para estes avisos; o de 1 em 1 padrão é conferido mais adiante.
  await mudarRegra(p, 'p-pao-teste', { pedidoLoja: 18 });
  await p.evaluate(() => CicluzProducao.abrir('agendamento'));
  await mais(p);
  d = dialogo(p);
  await d.getByRole('checkbox', { name: 'Marcar PÃO DE SAL' }).check();
  ok((await d.locator('.compras-produto-celula small').first().textContent()).startsWith('Loja: de 18 em 18 un do estoque · produção:'), 'No pede ao estoque, o agendamento mostra a regra da loja e a da produção');
  ok((await d.locator('.compras-produto-celula small').first().textContent()).includes('De 18 em 18 un · ASSADEIRA 58X68 (6 TIRAS)'), 'O agendamento mostra como se pede, pela Ficha');
  await d.getByLabel('Quantidade de PÃO DE SAL', { exact: true }).fill('40');
  ok((await d.locator('.producao-erro').textContent()).includes('múltiplos de 18'), 'Quantidade fora dos múltiplos da Ficha avisa na hora');
  await d.getByLabel('Quantidade de PÃO DE SAL', { exact: true }).fill('9');
  ok((await d.locator('.producao-erro').textContent()).includes('menor que o mínimo (18)'), 'Abaixo do pedido mínimo da Ficha avisa na hora');
  await d.getByLabel('Quantidade de PÃO DE SAL', { exact: true }).fill('72');
  ok(await d.getByLabel('Quantidade de PÃO DE SAL', { exact: true }).getAttribute('step') === '18', 'O campo de quantidade anda nos múltiplos da Ficha (step 18)');
  { const t = await d.locator('.compras-produto-celula small').allTextContents(); ok(t.some((x) => x.includes('Isso equivale a 0,5 ciclos.')), '72 un = 0,5 ciclo (36 por assadeira × 4 por ciclo), só informação: ' + t.join(' | ')); }
  await d.getByLabel('Responsável pelo pedido *', { exact: true }).selectOption('conta-jose');
  // Unidade que pede (P-71 F4): com empresas cadastradas, é obrigatória.
  await salvar(p);
  ok((await erroDialogo(p)).includes('Escolha a unidade que pede'), 'Com empresas cadastradas, o agendamento pede a unidade');
  await d.getByLabel('Unidade que pede *', { exact: true }).selectOption('emp-m');
  await salvar(p); await fechado(p);
  ok((await prod(p)).agendas.length === 1 && (await prod(p)).agendas[0].unidadeId === 'emp-m', 'Agendamento salvo com a unidade');
  await p.locator('#producao-agendamento .compras-datas .compras-chip').first().click();
  await dialogo(p).getByRole('button', { name: 'Gerar o pedido agora (simulação)' }).click();
  dados = await prod(p);
  ok(dados.pedidos.length === 1 && dados.pedidos[0].status === 'rascunho' && dados.pedidos[0].itens[0].quantidade === 72, 'Pedido nasce "para fazer" com a quantidade pré-programada');
  ok(dados.pedidos[0].dataEntrega > dados.ocorrencias[0].data, 'Entrega no dia seguinte ao pedido (pedido na véspera)');
  const diaEntrega = dados.pedidos[0].dataEntrega;

  await p.evaluate(() => CicluzProducao.abrir('pedidos'));
  await p.locator('#producao-pedidos button', { hasText: 'Fazer o pedido' }).click();
  // Motor de ciclo (P-71 F5): 72 pães × 65 g = 4,68 kg, uma batida na masseira; os ciclos do equipamento da Ficha só como informação.
  const motorTxt = await dialogo(p).locator('.producao-motor').textContent();
  ok(motorTxt.includes('4,68 kg em 1 batida') && motorTxt.includes('MASSEIRA 40 KG: Isso equivale a 0,5 ciclos.'), 'O pedido mostra a massa, as batidas e os ciclos (informação): ' + motorTxt);
  ok(await dialogo(p).locator('.producao-motor button').count() === 0 && !motorTxt.includes('cabem mais'), 'P-72 resposta 3: sem sugestão de completar a fornada e sem botão "Usar"');
  await salvar(p); await fechado(p);
  dados = await prod(p);
  ok(dados.pedidos[0].status === 'enviado' && dados.ordens.length === 1, 'Enviar à produção cria a ordem');
  ok(dados.pedidos[0].unidadeId === 'emp-m' && dados.pedidos[0].itens[0].localProducaoId === lp.id && dados.pedidos[0].itens[0].tratamento === '' && dados.ordens[0].localProducaoId === lp.id && dados.pedidos[0].motor[0].kg === 4.68, 'Pedido e ordem guardam unidade, cozinha e massa; mesma unidade, sem regra entre partes');
  const ordem = dados.ordens[0];
  ok(ordem.etapas.length === 3 && ordem.etapas[1].lotes === 2 && ordem.etapas[1].tempo === 40, 'Capacidade: 60 kg na masseira de 40 kg = 2 processos, tempo dobra (40 min)');
  ok(ordem.etapas[0].ingredientes[0].quantidade === 60, 'Ingredientes escalados para 72 un (30 kg → 60 kg)');

  // Pedido extra pelo "+"
  await mais(p);
  d = dialogo(p);
  await d.getByLabel('Quantidade de PÃO DE SAL', { exact: true }).fill('18');
  await d.getByLabel('Quem está pedindo *', { exact: true }).selectOption('conta-ana');
  await d.getByLabel('Unidade que pede *', { exact: true }).selectOption('emp-f');
  // 18 × 65 g = 1,17 kg: abaixo do mínimo da masseira (3 kg). P-72 resposta 3: só informa; não trava nem pede "estou ciente".
  ok((await d.locator('.producao-motor').textContent()).includes('Abaixo do mínimo da masseira (só informação)') && await d.locator('.producao-motor .profiles-error').count() === 0, 'Abaixo do mínimo da masseira: o pedido informa, sem trava');
  ok(await d.getByText('Estou ciente', { exact: false }).count() === 0, 'Sem "estou ciente"');
  await salvar(p); await fechado(p);
  dados = await prod(p);
  ok(dados.pedidos.length === 2 && dados.pedidos[1].origem === 'extra' && dados.pedidos[1].status === 'enviado' && dados.ordens.length === 2, 'Pedido extra vai direto para a produção, mesmo abaixo do mínimo da masseira');
  ok(!dados.pedidos[1].ciente && dados.pedidos[1].unidadeId === 'emp-f' && dados.pedidos[1].itens[0].tratamento === 'compra_venda', 'Sem registro de liberação; cozinha da matriz para a franquia = compra e venda');

  const farinhaAntes = await saldoDe(p, 'p-farinha');
  // Mapa de produção
  await p.evaluate((dia) => CicluzProducao.abrir('mapa', dia), diaEntrega);
  ok(await p.locator('#producao-mapa .producao-tarefa').count() === 3, 'Mapa mostra as 3 etapas da ordem do dia');
  ok((await p.locator('#producao-mapa .producao-cronograma summary').textContent()).includes('Cronograma estimado · tudo pronto por volta de') && await p.locator('#producao-mapa .producao-cronograma li').count() === 3, 'Mapa mostra o cronograma estimado das etapas (P-71 F6)');
  ok((await p.locator('#producao-mapa .producao-tarefa').first().textContent()).toLowerCase().includes('padeiro · ajudante'), 'Mapa mostra cargo e nível da etapa');
  ok(await p.locator('#producao-mapa .producao-tarefa').nth(1).getByRole('button', { name: 'Concluir' }).count() === 0, 'Etapa só começa depois da anterior');
  for (let i = 0; i < 3; i++) {
    await p.locator('#producao-mapa .producao-tarefa button', { hasText: 'Concluir' }).first().click();
    await p.waitForTimeout(60);
  }
  ok((await prod(p)).pedidos[0].status === 'pronto', 'Todas as etapas concluídas: pedido pronto');
  ok(await saldoDe(p, 'p-pao-teste') === 72, 'Produto com estoque (Ficha: pede ao estoque; o "comEstoque: false" antigo não é lido): a produção pronta entra no saldo do Compras (72)');
  ok(Math.abs((farinhaAntes - await saldoDe(p, 'p-farinha')) - 4.8) < 1e-6, 'Baixa dos ingredientes: 120 kg de farinha = 4,8 sacos de 25 kg');
  ok(await p.evaluate(() => CicluzComprasDados.dados.movimentos.filter((m) => m.tipo === 'consumo_producao').length) === 2, 'Extrato do Compras com o consumo da produção');
  ok((await prod(p)).ordens[0].estoqueLancado && (await prod(p)).pedidos[0].itens[0].entrouEstoque === 72, 'Ordem marcada como lançada no estoque');
  await p.locator('#producao-mapa .compras-interruptor input').check();
  await p.locator('#producao-mapa .compras-chip', { hasText: 'Por processo' }).click();
  const titulos = await p.locator('#producao-mapa .compras-secao-cab h3').allTextContents();
  ok(titulos.length === 3 && titulos[0].startsWith('Pré-pesar'), 'Visão por processo agrupa pela ordem das etapas');
  await p.locator('#producao-mapa .compras-chip', { hasText: 'Por turno' }).click();
  ok((await p.locator('#producao-mapa .compras-secao-cab h3').allTextContents()).join('|').startsWith('Manhã'), 'Visão por turno: janela 06:00 é manhã');
  await p.locator('#producao-mapa .compras-chip', { hasText: 'Por cargo' }).click();
  ok((await p.locator('#producao-mapa .compras-secao-cab h3').allTextContents()).some((x) => /padeiro · ajudante/i.test(x)), 'Visão por cargo agrupa pelo cargo e nível');

  // Abastecimento e fechamento
  await p.evaluate(() => CicluzProducao.abrir('abastecimento'));
  await p.locator('#producao-abastecimento button', { hasText: 'Abastecer' }).click();
  await salvar(p); await fechado(p);
  ok((await prod(p)).pedidos[0].status === 'abastecido' && (await prod(p)).pedidos[0].itens[0].real === 72, 'Abastecido sem conferência, real = pedido');
  ok(await saldoDe(p, 'p-pao-teste') === 0, 'Abastecimento tira do saldo o que foi para a loja');
  await p.evaluate(() => CicluzProducaoServico.lancarEstoque());
  ok(await p.evaluate(() => CicluzComprasDados.dados.movimentos.filter((m) => m.produtoId === 'p-pao-teste').length) === 2, 'Movimentos não se repetem ao reconciliar');
  await p.locator('#producao-abastecimento button', { hasText: 'Fechar' }).click();
  await dialogo(p).getByLabel('Sobra de PÃO DE SAL', { exact: true }).fill('70');
  await dialogo(p).getByLabel('Descarte de PÃO DE SAL', { exact: true }).fill('5');
  await salvar(p);
  ok((await erroDialogo(p)).includes('não podem passar'), 'Sobra + descarte não passam do produzido');
  await dialogo(p).getByLabel('Sobra de PÃO DE SAL', { exact: true }).fill('4');
  await salvar(p); await fechado(p);
  dados = await prod(p);
  ok(dados.pedidos[0].fechadoEm && dados.pedidos[0].itens[0].sobra === 4 && dados.pedidos[0].itens[0].descarte === 5, 'Fechamento grava sobra e descarte');
  ok(await saldoDe(p, 'p-pao-teste') === 4, 'A sobra de produto com estoque volta para o saldo (descarte não)');

  // Reposição: abaixo do mínimo vira sugestão; só vira ordem depois de aprovada
  await p.evaluate(() => CicluzProducao.abrir('pedidos'));
  ok(await p.locator('#producao-pedidos .compras-secao-cab h3', { hasText: 'Repor estoque' }).count() === 1, 'Estoque abaixo do mínimo aparece em "Repor estoque"');
  const ordensAntes = (await prod(p)).ordens.length;
  await p.locator('#producao-pedidos button', { hasText: 'Aprovar e produzir' }).click();
  ok((await p.locator('#producao-pedidos').textContent()).includes('aguarda o aval'), 'Semiautomático (ou sem o modo): a sugestão espera o aval');
  await dialogo(p).getByLabel('Aval de *', { exact: true }).selectOption('conta-rodrigo');
  await salvar(p); await fechado(p);
  dados = await prod(p);
  ok(dados.ordens.length === ordensAntes + 1 && dados.ordens.at(-1).origem === 'reposicao' && dados.ordens.at(-1).quantidade === 216 && dados.ordens.at(-1).aprovadoPor === 'conta-rodrigo', 'Aprovada: ordem de reposição até o máximo (216; a "produção máxima 54" antiga não é lida)');
  ok(await p.locator('#producao-pedidos .compras-secao-cab h3', { hasText: 'Repor estoque' }).count() === 0, 'Com a reposição em andamento, a sugestão some');
  // Pedido atendido pelo estoque: não gera ordem e já fica pronto
  const doEstoque = await p.evaluate(() => {
    CicluzComprasDados.transacao((d) => { d.produtos.find((x) => x.id === 'p-pao-teste').saldo = 100; });
    const antes = CicluzProducaoDados.producao.dados.ordens.length;
    const r = CicluzProducaoServico.pedidoExtra({ dataEntrega: CicluzProducaoDados.hojeIso(), janelaDe: '15:00', janelaAte: '16:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 36 }], responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    const ped = CicluzProducaoDados.producao.dados.pedidos.find((x) => x.id === r.id);
    const livre = CicluzProducaoServico.estoqueLivre('p-pao-teste');
    const r2 = CicluzProducaoServico.pedidoExtra({ dataEntrega: CicluzProducaoDados.hojeIso(), janelaDe: '16:00', janelaAte: '17:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 72 }], responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    const ped2 = CicluzProducaoDados.producao.dados.pedidos.find((x) => x.id === r2.id);
    return { status: ped.status, novas: CicluzProducaoDados.producao.dados.ordens.length - antes, livre, item2: ped2.itens[0] };
  });
  ok(doEstoque.status === 'pronto', 'Pedido coberto pelo estoque já fica pronto para abastecer');
  ok(doEstoque.livre === 64, 'Estoque livre desconta o reservado (100 − 36)');
  ok(doEstoque.item2.doEstoque === 64 && doEstoque.item2.produzir === 18 && doEstoque.novas === 1, 'Faltaram 8: sai 64 do estoque e produz 18 (sobe ao pedido mínimo da Ficha)');

  // P-76: a loja pede ao estoque de N em N (vazio = de 1 em 1); o estoque pede à produção pela regra da Ficha (de 18 em 18).
  await mudarRegra(p, 'p-pao-teste', { pedidoLoja: null });
  const loja = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const hoje = CicluzProducaoDados.hojeIso();
    const pedir = (q, de) => SV.pedidoExtra({ dataEntrega: hoje, janelaDe: de, janelaAte: '23:00', itens: [{ produtoId: 'p-pao-teste', quantidade: q }], responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    const um = pedir(5, '20:00');
    return { um: um.erro || 'ok' };
  });
  ok(loja.um === 'ok', 'Pede ao estoque: a loja pede 5 (de 1 em 1), sem o mínimo de 18 da produção: ' + loja.um);
  await mudarRegra(p, 'p-pao-teste', { pedidoLoja: 6 });
  const loja6 = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const hoje = CicluzProducaoDados.hojeIso();
    const pedir = (q, de) => SV.pedidoExtra({ dataEntrega: hoje, janelaDe: de, janelaAte: '23:00', itens: [{ produtoId: 'p-pao-teste', quantidade: q }], responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    return { cinco: pedir(5, '21:00').erro || 'ok', doze: pedir(12, '21:30').erro || 'ok' };
  });
  ok(loja6.cinco !== 'ok' && loja6.doze === 'ok', 'De 6 em 6: 5 é recusado, 12 passa: ' + JSON.stringify(loja6));
  await mudarRegra(p, 'p-pao-teste', { pedidoLoja: null });

  // P-76 (resposta 9): o modo do pedido ao estoque. Manual: sem sugestão. Automático: a ordem sai sozinha (sem aval).
  const modos = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const P = CicluzProducaoDados.producao;
    // Tira a reposição aprovada acima (cancelada) e baixa o saldo para ficar abaixo do mínimo.
    P.transacao((d) => d.ordens.filter((o) => o.origem === 'reposicao').forEach((o) => { o.status = 'cancelada'; }));
    CicluzComprasDados.transacao((d) => { d.produtos.find((x) => x.id === 'p-pao-teste').saldo = 0; });
    return { antes: SV.sugestoesReposicao().length };
  });
  await mudarRegra(p, 'p-pao-teste', { modoEstoque: 'manual' });
  const manual = await p.evaluate(() => ({ sugestoes: CicluzProducaoServico.sugestoesReposicao().length, criadas: CicluzProducaoServico.reporAutomatico() }));
  ok(modos.antes === 1 && manual.sugestoes === 0 && manual.criadas === 0, 'Manual: abaixo do mínimo, nenhuma sugestão nem ordem: ' + JSON.stringify({ modos, manual }));
  await mudarRegra(p, 'p-pao-teste', { modoEstoque: 'automatico' });
  const auto = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const P = CicluzProducaoDados.producao;
    // A tela de Pedidos aberta já repõe sozinha quando a regra muda; chamar de novo não repete.
    SV.reporAutomatico();
    const ativas = P.dados.ordens.filter((x) => x.origem === 'reposicao' && x.status !== 'cancelada');
    const o = ativas.at(-1);
    return { ativas: ativas.length, de_novo: SV.reporAutomatico(), sugestoes: SV.sugestoesReposicao().length, ordem: o && { aprovadoPor: o.aprovadoPor, dia: o.dataEntrega === CicluzProducaoDados.hojeIso(), quantidade: o.quantidade } };
  });
  ok(auto.ativas === 1 && auto.ordem.aprovadoPor === 'automatico' && auto.ordem.dia && auto.ordem.quantidade > 0 && auto.sugestoes === 0, 'Automático: a ordem de reposição sai sozinha, para hoje, sem sugestão: ' + JSON.stringify(auto));
  ok(auto.de_novo === 0, 'Automático: com a reposição em andamento, não repete a ordem');
  await mudarRegra(p, 'p-pao-teste', { modoEstoque: null });

  // P-76: o pedido do dia de cada estoque de horário. Automático: vai direto à produção com a quantidade fixa; uma vez por dia.
  const eh = (forma, extra = {}) => ({ estoqueId: 'eh-teste', nome: 'Pães teste', janelaInicio: '06:00', janelaFim: '09:00', forma, regraSobra: 'proximo', ativo: true, quantidadePadrao: 36, horarioLimite: null, ...extra });
  await mudarRegra(p, 'p-pao-teste', { modelo: 'estoque_horario', modoEstoque: null, estoquesHorario: [eh('automatico')] });
  const auto2 = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const P = CicluzProducaoDados.producao;
    SV.processarEstoquesHorario(); SV.processarEstoquesHorario();
    const dele = P.dados.pedidos.filter((x) => x.origem === 'estoque_horario' && x.estoqueHorarioId === 'eh-teste' && x.dataEntrega === CicluzProducaoDados.hojeIso());
    const x = dele[0];
    return { quantos: dele.length, empresas: CicluzProducaoDados.empresas().length, status: x && x.status, janela: x && x.janelaDe + '-' + x.janelaAte, itens: x && x.itens.map((i) => i.quantidade), obs: x && x.observacao, ordens: x ? P.dados.ordens.filter((o) => o.pedidoId === x.id).length : 0 };
  });
  ok(auto2.quantos === 1 && auto2.janela === '06:00-09:00' && JSON.stringify(auto2.itens) === '[36]', 'Estoque automático: um pedido por dia, na janela do estoque, com a quantidade fixa: ' + JSON.stringify(auto2));
  ok(auto2.empresas === 1 ? auto2.status === 'enviado' && auto2.ordens === 1 : auto2.status === 'rascunho' && auto2.obs.includes('não saiu sozinho'), 'Com uma unidade, vai direto à produção; com várias, fica para fazer com o motivo: ' + JSON.stringify(auto2));
  // Manual: fica para fazer; depois do horário limite a tela só avisa.
  await p.evaluate(() => CicluzProducaoDados.producao.transacao((d) => d.pedidos.filter((x) => x.origem === 'estoque_horario').forEach((x) => { x.status = 'cancelado'; x.dataEntrega = '2000-01-01'; })));
  await mudarRegra(p, 'p-pao-teste', { estoquesHorario: [eh('manual', { horarioLimite: '00:00', quantidadePadrao: null })] });
  const manual2 = await p.evaluate(() => {
    const SV = CicluzProducaoServico; const P = CicluzProducaoDados.producao;
    SV.processarEstoquesHorario();
    const x = P.dados.pedidos.find((y) => y.origem === 'estoque_horario' && y.dataEntrega === CicluzProducaoDados.hojeIso());
    return { status: x && x.status, limite: x && x.horarioLimite, passou: x ? SV.passouDoLimite(x) : null };
  });
  ok(manual2.status === 'rascunho' && manual2.limite === '00:00' && manual2.passou === true, 'Estoque manual: o pedido fica para fazer e, depois do horário limite, a tela avisa (não trava): ' + JSON.stringify(manual2));
  await p.evaluate(() => CicluzProducao.abrir('pedidos'));
  ok((await p.locator('#producao-pedidos').textContent()).includes('passou do horário limite (00:00)'), 'A lista dos pedidos mostra o aviso do horário limite');
  await p.evaluate(() => CicluzProducaoDados.producao.transacao((d) => d.pedidos.filter((x) => x.origem === 'estoque_horario').forEach((x) => { x.status = 'cancelado'; x.dataEntrega = '2000-01-01'; })));
  await mudarRegra(p, 'p-pao-teste', { modelo: 'estoque', estoquesHorario: [] });

  // Relatórios
  await p.evaluate(() => CicluzProducao.abrir('relatorios'));
  // O pedido agendado é entregue depois de amanhã: amplia o período.
  await p.evaluate(() => { const i = document.querySelector('#producao-relatorios input[data-date-native][aria-label="Até"]'); i.value = '2099-12-31'; i.dispatchEvent(new Event('change', { bubbles: true })); });
  const rel =await p.locator('#producao-relatorios tbody tr').first().locator('td').allTextContents();
  ok(rel[0] === 'PÃO DE SAL' && rel[2] !== '0', 'Relatório lista o produto com o produzido no período: ' + rel.join(' | '));

  // Bem em uso não é excluído
  const exclusao = await p.evaluate((id) => CicluzProducaoServico.excluirBem(id), masseiraId);
  ok(exclusao.erro && exclusao.erro.includes('ficha'), 'Bem usado em ficha não pode ser excluído');

  // Massa base junto com o pedido (pendência i; P-72 resposta 1): o produto BASE da Ficha nunca é vendido; o pedido de pão gera antes a
  // ordem da massa (kg somados) — sempre para o papel 'base', sem interruptor — e só com a ficha do base completa (RN02).
  const massa = await p.evaluate(([masseira, k]) => {
    const SV = CicluzProducaoServico; const P = CicluzProducaoDados.producao;
    CicluzComprasDados.transacao((d) => { d.produtos.push(CicluzComprasDados.normalizarProduto({ id: 'p-massa-teste', descricao: 'MASSA PÃO DE SAL', nomeCatalogo: 'MASSA PÃO DE SAL', tipo: 'revenda', grupoId: 'g10', subgrupoId: 'g10s0', unidade: 'KG', status: 'ativo', liberadoCompra: false, saldo: 0 })); });
    const ficha = SV.salvarFicha({ produtoId: 'p-massa-teste', nome: 'Massa', padrao: true, quantidadeBase: 10, etapas: [{ processo: 'misturar', ingredientes: [], recursos: [{ patrimonioId: masseira, tempoMin: 10, acompanhamento: 1 }] }] });
    P.transacao((d) => { d.fichas.filter((f) => f.produtoId === 'p-pao-teste').forEach((f) => { f.massaBaseId = 'p-massa-teste'; }); });
    CicluzComprasDados.transacao((d) => { d.produtos.find((x) => x.id === 'p-pao-teste').saldo = 0; });
    const c0 = JSON.parse(localStorage.getItem(k));
    const base = { ...c0.regras[0], produtoId: 'p-massa-teste', nome: 'MASSA PÃO DE SAL', papel: 'base', unidade: 'kg', minimo: null, multiplo: false, utensilioPadraoId: null, porUtensilio: null, equipamentoId: null, utensiliosPorCiclo: null, modelo: null };
    const gravar = (lista) => localStorage.setItem(k, JSON.stringify({ ...c0, regras: lista }));
    const pedir = (de, ate) => { const r = SV.pedidoExtra({ dataEntrega: CicluzProducaoDados.hojeIso(), janelaDe: de, janelaAte: ate, itens: [{ produtoId: 'p-pao-teste', quantidade: 72 }], responsavelId: 'conta-ana', unidadeId: 'emp-m' }); const ords = P.dados.ordens.filter((o) => o.pedidoId === r.id).map((o) => [o.origem, o.produtoId, o.quantidade]); SV.cancelarPedido(r.id); return { erro: r.erro || '', ords }; };
    gravar([...c0.regras, { ...base, situacaoFicha: 'pendente' }]);
    const pendente = pedir('17:00', '18:00');
    gravar([...c0.regras, base]);
    const completa = pedir('18:00', '19:00');
    const naoSeVende = SV.motivoSemPedido('p-massa-teste');
    // Volta ao normal para os passos seguintes.
    gravar(c0.regras);
    P.transacao((d) => { d.fichas.filter((f) => f.produtoId === 'p-pao-teste').forEach((f) => { delete f.massaBaseId; }); });
    return { ficha: ficha.ok || ficha.erro, pendente, completa, naoSeVende, semConfig: !P.dados.produtos.some((x) => x.produtoId === 'p-massa-teste') };
  }, [masseiraId, CHAVE_REGRAS]);
  const ordsMassa = massa.completa.ords;
  ok(ordsMassa.length === 2 && ordsMassa[0][0] === 'massa_base' && ordsMassa[0][1] === 'p-massa-teste' && ordsMassa[0][2] === 4.68 && ordsMassa[1][1] === 'p-pao-teste' && massa.semConfig, 'Produto base da Ficha: o pedido gera antes a ordem da massa (72 × 65 g = 4,68 kg), sem interruptor nem configuração: ' + JSON.stringify(massa));
  ok(massa.pendente.erro === '' && massa.pendente.ords.length === 1 && massa.pendente.ords[0][1] === 'p-pao-teste', 'Base com a ficha pendente: a ordem da massa não sai (RN02); o pão segue');
  ok(massa.naoSeVende.includes('é produto base'), 'O produto base não é pedido à produção (P-72 resposta 1)');

  // Achados da revisão (01/12/2026), com o serviço de verdade.
  const rev = await p.evaluate((k) => {
    const SV = CicluzProducaoServico; const S = CicluzProducaoDados; const P = S.producao; const C = CicluzComprasDados;
    const hoje = S.hojeIso(); const saldo = () => S.produto('p-pao-teste').saldo;
    const regras0 = localStorage.getItem(k);
    // O modelo de pedido (com ou sem estoque) vem da Ficha do Produto; o que muda por unidade fica na Produção do Produto.
    // A Produção do Produto chega do servidor no resumo da Ficha (regra.producao): aqui gravada no aparelho junto com o modelo.
    const modelo = (m, conferencia = 'nenhuma', porUnidade = {}) => { const c = JSON.parse(regras0); c.regras = c.regras.map((x) => (x.produtoId === 'p-pao-teste' ? { ...x, modelo: m, producao: { localProducaoId: null, localEstoqueId: null, conferencia, porUnidade } } : x)); localStorage.setItem(k, JSON.stringify(c)); };
    const concluir = (id) => { const o = P.dados.ordens.find((x) => x.pedidoId === id && x.origem !== 'massa_base'); o.etapas.forEach((e) => SV.marcarEtapa(o.id, e.numero, 'concluir')); SV.lancarEstoque(); };
    const out = {};
    // 1a) Ficha "direto da produção" (com o "pede do estoque? não" antigo guardado na unidade): o saldo não muda no fim.
    modelo('direto', 'nenhuma', { 'emp-m': { comEstoque: false, conferencia: '' } });
    C.transacao((d) => { d.produtos.find((x) => x.id === 'p-pao-teste').saldo = 10; });
    let r = SV.pedidoExtra({ dataEntrega: hoje, janelaDe: '20:00', janelaAte: '21:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 72 }], responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    out.erro1 = r.erro || '';
    concluir(r.id); SV.abastecer(r.id, { 'p-pao-teste': 72 }, '');
    out.saldo1 = saldo();
    // 1b) P-76: vale a Ficha. "Direto da produção" com a unidade antiga "sai do estoque": a unidade não é mais lida; nada entra, nada sai.
    modelo('direto', 'nenhuma', { 'emp-m': { comEstoque: true, conferencia: '' } });
    C.transacao((d) => { d.produtos.find((x) => x.id === 'p-pao-teste').saldo = 0; });
    r = SV.pedidoExtra({ dataEntrega: hoje, janelaDe: '21:00', janelaAte: '22:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 72 }], responsavelId: 'conta-ana', unidadeId: 'emp-m' });
    concluir(r.id); SV.abastecer(r.id, { 'p-pao-teste': 72 }, '');
    out.saldo2 = saldo();
    // 2) A prévia desconta o estoque livre como o envio: 36 livres em 72 pedidos = produzir 36 (2,34 kg) em vez de 72 (4,68 kg).
    modelo('estoque');
    { const reservadoHoje = saldo() - SV.estoqueLivre('p-pao-teste'); C.transacao((d) => { d.produtos.find((x) => x.id === 'p-pao-teste').saldo = 36 + reservadoHoje; }); out.livre = SV.estoqueLivre('p-pao-teste'); }
    out.previa = SV.previaDoMotor([{ produtoId: 'p-pao-teste', quantidade: 72 }], { unidadeId: 'emp-m' }).grupos[0].kg;
    out.semEstoque = SV.motorDosItens([{ produtoId: 'p-pao-teste', quantidade: 72 }]).grupos[0].kg;
    // 3) A Produção do Produto não grava mais pelo site (a tela nova grava no servidor): só os extras chegam na configuração.
    out.soExtras = typeof SV.salvarConfig === 'undefined' && Object.keys(S.config('p-pao-teste')).sort().join() === 'conferencia,localEstoqueId,localProducaoId,porUnidade,produtoId';
    out.saiu = ['desligarProducao', 'quemLibera'].filter((f) => f in SV);
    localStorage.setItem(k, regras0);
    return out;
  }, CHAVE_REGRAS);
  ok(rev.erro1 === '' && rev.saldo1 === 10, 'Ficha "direto da produção": o estoque termina igual (nada fantasma): ' + JSON.stringify(rev));
  ok(rev.saldo2 === 0, 'P-76: vale a Ficha ("direto"), mesmo com a unidade antiga "sai do estoque" guardada (saldo 0)');
  ok(rev.previa === 2.34 && rev.semEstoque === 4.68, 'A prévia do motor desconta o estoque livre, como o envio');
  ok(rev.soExtras, 'A Produção do Produto não grava pelo site e só traz os extras (o resto vem da Ficha)');
  ok(rev.saiu.length === 0, 'Saíram "desligar da produção" e "quem libera" (estou ciente): ' + rev.saiu.join(', '));

  /* ---------- 2) Conferência em 2 etapas ---------- */
  await mudarRegra(p, 'p-pao-teste', { modelo: 'direto', producao: { localProducaoId: null, localEstoqueId: null, conferencia: '2', porUnidade: {} } });
  const r2 = await p.evaluate(() => {
    const SV = CicluzProducaoServico;
    const hoje = CicluzProducaoDados.hojeIso();
    const { id } = SV.pedidoExtra({ dataEntrega: hoje, janelaDe: '10:00', janelaAte: '12:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 36 }], responsavelId: 'conta-jose', unidadeId: 'emp-m' });
    const o = CicluzProducaoDados.producao.dados.ordens.find((x) => x.pedidoId === id);
    o.etapas.forEach((e) => SV.marcarEtapa(o.id, e.numero, 'concluir'));
    const semConferente = SV.abastecer(id, { 'p-pao-teste': 36 }, '');
    const ab = SV.abastecer(id, { 'p-pao-teste': 36 }, 'conta-jose');
    const mesma = SV.conferirNaLoja(id, { 'p-pao-teste': 36 }, 'conta-jose');
    const outra = SV.conferirNaLoja(id, { 'p-pao-teste': 34 }, 'conta-ana');
    const ped = CicluzProducaoDados.producao.dados.pedidos.find((x) => x.id === id);
    // Só a curva A: produto fora da curva (sem vendas) não espera a conferência na loja
    const { id: id2 } = SV.pedidoExtra({ dataEntrega: hoje, janelaDe: '12:00', janelaAte: '13:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 18 }], responsavelId: 'conta-jose', unidadeId: 'emp-m' });
    const o2 = CicluzProducaoDados.producao.dados.ordens.find((x) => x.pedidoId === id2);
    o2.etapas.forEach((e) => SV.marcarEtapa(o2.id, e.numero, 'concluir'));
    const curva = SV.abastecer(id2, { 'p-pao-teste': 18 }, 'conta-jose', 'curva');
    const ped2 = CicluzProducaoDados.producao.dados.pedidos.find((x) => x.id === id2);
    return { semConferente: semConferente.erro, ab: ab.status, mesma: mesma.erro, outra: outra.ok, status: ped.status, recebido: ped.itens[0].recebido, curva: curva.status, recebidoCurva: ped2.itens[0].recebido };
  });
  ok(r2.semConferente && r2.semConferente.includes('conferiu'), 'Com conferência, exige quem conferiu');
  ok(r2.ab === 'conferencia_loja', '2 etapas: depois da saída, espera a conferência na loja');
  ok(r2.mesma && r2.mesma.includes('outra pessoa'), 'Conferência na loja por outra pessoa');
  ok(r2.outra && r2.status === 'abastecido' && r2.recebido === 34, 'Chegada conferida grava o que chegou');
  ok(r2.curva === 'abastecido' && r2.recebidoCurva === 18, 'Só a curva A: produto fora da curva passa sem conferência na loja');
  await p.close();
}

/* ---------- 3) Matriz de layout ---------- */
// Bem elétrico: o consumo em kWh por hora (23/11/2026, Zé: "falta o campo") é gravado e entra no custo de energia da ficha.
{
  const p = await abrirPagina(1024);
  await p.evaluate(() => CicluzProducao.abrir('patrimonio'));
  await p.locator('#producao-patrimonio .compras-secao-cab button[aria-label="Cadastrar patrimônio"]').click();
  const d = dialogo(p);
  await d.getByLabel('Nome simplificado *', { exact: true }).fill('Forno elétrico teste');
  await preencherBloco1(d, { grupo: 'ret-g0|ret-g0s3', tipo: 'Forno turbo', plaqueta: 'T-101', descricao: 'Forno elétrico de teste' }); // bloco 1 obrigatório (P-65)
  await d.getByLabel('Categoria', { exact: true }).selectOption('MAC');
  await abrirBloco(d, 'Informar dados técnicos?');
  await d.getByLabel('Tipo de Energia', { exact: true }).selectOption('eletrica');
  ok(await d.getByLabel('Consumo elétrico por hora (kWh)', { exact: true }).isVisible(), 'Energia elétrica mostra o campo de consumo em kWh por hora');
  await d.getByLabel('Potência Elétrica (W)', { exact: true }).fill('2000');
  await d.getByLabel('Consumo elétrico por hora (kWh)', { exact: true }).fill('2,5');
  await salvar(p); await fechado(p);
  const bem = await p.evaluate(() => JSON.parse(localStorage.getItem('cicluz-patrimonio-v1')).bens.find((b) => b.nome === 'FORNO ELÉTRICO TESTE'));
  ok(bem && bem.energia === 'eletrica' && bem.consumoHora === 2.5 && bem.potenciaW === 2000, 'Bem elétrico grava o consumo (2,5 kWh/h) e a potência (2000 W) separados');
  // Custo: 30 min × 2,5 kWh/h × R$ 0,80 = R$ 1,00 (a fórmula é a mesma de antes; só faltava o campo).
  const energia = await p.evaluate((id) => CicluzProducaoDominio.custoDoPlano({ etapas: [{ ingredientes: [], recursos: [{ tempoEquipe: 0, tempo: 30, bem: CicluzProducaoDados.patrimonio.dados.bens.find((b) => b.id === id) }] }] }, { custoIngrediente: () => 0, custoMinuto: () => 0, precoEnergia: (t) => (t === 'eletrica' ? 0.8 : null) }).energia, bem.id);
  ok(energia === 1, 'Custo de energia elétrica entra na conta: 30 min × 2,5 kWh/h × R$ 0,80 = R$ 1,00 (' + energia + ')');
  await p.close();
}

async function semear(p) {
  await criarPao(p);
  await p.evaluate(([k, base]) => {
    const SV = CicluzProducaoServico;
    const b = SV.salvarBem({ nome: 'Assadeira 58x68', categoria: 'utensilio', medidas: { largura: 58, comprimento: 68 } });
    const m = SV.salvarBem({ nome: 'Masseira 40 kg', categoria: 'maquina', capacidade: { valor: 40, unidade: 'KG' }, energia: 'eletrica', consumoHora: 3 });
    // Regra da Ficha do Produto (resumo do servidor guardado no aparelho): pedido de 18 em 18, assadeira com 36, 2 assadeiras por ciclo.
    // A Produção do Produto (sem conferência) vem junto no resumo, como o servidor manda.
    localStorage.setItem(k, JSON.stringify({ em: new Date().toISOString(), regras: [{ ...base, produtoId: 'p-pao-teste', minimo: 18, multiplo: true, utensilioPadraoId: b.id, porUtensilio: 36, equipamentoId: m.id, utensiliosPorCiclo: 2, producao: { localProducaoId: null, localEstoqueId: null, conferencia: 'nenhuma', porUnidade: {} } }] }));
    SV.salvarFicha({ produtoId: 'p-pao-teste', nome: 'Do zero', quantidadeBase: 36, etapas: [
      { processo: 'pre-pesar', ingredientes: [{ produtoId: 'p-farinha', quantidade: 5, unidade: 'KG' }], recursos: [{ patrimonioId: '', tempoMin: 15, acompanhamento: 1, nivel: 'ajudante' }] },
      { processo: 'misturar', ingredientes: [], recursos: [{ patrimonioId: m.id, tempoMin: 20, acompanhamento: 0 }] },
    ] });
    SV.salvarAgenda({ produtoIds: ['p-pao-teste'], quantidades: {}, inicio: CicluzComprasDominio.isoData(CicluzComprasDominio.somarDias(new Date(), 1)), hora: '18:00', regra: { tipo: 'diaria' }, termino: { tipo: 'nunca' }, janelaDe: '06:00', janelaAte: '08:00', entrega: 'seguinte', responsavelId: 'conta-jose' });
    SV.pedidoExtra({ dataEntrega: CicluzProducaoDados.hojeIso(), janelaDe: '06:00', janelaAte: '08:00', itens: [{ produtoId: 'p-pao-teste', quantidade: 54 }], responsavelId: 'conta-jose', observacao: 'Teste' });
  }, [CHAVE_REGRAS, regraTeste({})]);
}
// MER - Produção do Produto é tela nova (React): as larguras dela são conferidas em tests/producao-produto-navegador.mjs.
// MER - Parâmetros de Custo também é tela nova (React, 08/12/2026): larguras em tests/parametros-custo-navegador.mjs.
const telas = ['patrimonio', 'fichas', 'locais', 'agendamento', 'pedidos', 'mapa', 'abastecimento', 'relatorios'];
let combinacoes = 0;
const medir = (p) => p.evaluate(() => {
  const v = document.querySelector('.view.show');
  const visivel = (el) => el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none';
  const dlg = document.querySelector('dialog[open]');
  return {
    id: v && v.id,
    lateral: document.documentElement.scrollWidth - innerWidth,
    dialogoLateral: dlg ? dlg.scrollWidth - dlg.clientWidth : 0,
    cabecalho: visivel(v && v.querySelector('.head')),
    rodapes: v ? [...v.querySelectorAll('.people-bottom-header')].filter(visivel).length : 0,
  };
});
for (const largura of [320, 390, 1024]) {
  const p = await abrirPagina(largura);
  await semear(p);
  for (const escuro of [false, true]) {
    await p.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const t of telas) {
      await p.evaluate((nome) => CicluzProducao.abrir(nome), t);
      await p.waitForTimeout(80);
      const m = await medir(p);
      const rotulo = t + ' ' + largura + 'px ' + (escuro ? 'escuro' : 'claro');
      ok(m.id === 'producao-' + t, 'Tela aberta: ' + rotulo);
      ok(m.lateral <= 0, 'Sem rolagem lateral: ' + rotulo + ' (' + m.lateral + 'px)');
      ok(m.cabecalho, 'Cabeçalho visível: ' + rotulo);
      ok(m.rodapes === 1, 'Um rodapé: ' + rotulo + ' (' + m.rodapes + ')');
      combinacoes++;
    }
    // Pedido extra com o painel do motor de ciclo (P-71 F5): sem rolagem lateral.
    await p.evaluate(() => CicluzProducao.abrir('pedidos'));
    await mais(p);
    await dialogo(p).locator('input.producao-qtd').first().fill('18');
    await p.waitForTimeout(100);
    const mp = await medir(p);
    ok(mp.lateral <= 0 && mp.dialogoLateral <= 1 && await dialogo(p).locator('.producao-motor').count() === 1, 'Pedido extra com o motor sem rolagem lateral: ' + largura + 'px ' + (escuro ? 'escuro' : 'claro') + ' (' + mp.dialogoLateral + 'px)');
    await p.locator('dialog.compras-dialog[open] .people-close-control').click();
    await fechado(p);
    // Editor da ficha (o diálogo mais largo)
    await p.evaluate(() => CicluzProducao.abrir('fichas'));
    await p.locator('#producao-fichas button.btn', { hasText: 'Editar' }).first().click();
    await p.waitForTimeout(150);
    const m = await medir(p);
    ok(m.lateral <= 0 && m.dialogoLateral <= 1, 'Editor de ficha sem rolagem lateral: ' + largura + 'px ' + (escuro ? 'escuro' : 'claro') + ' (' + m.dialogoLateral + 'px)');
    await p.locator('dialog.compras-dialog[open] .people-close-control').click();
    await fechado(p);
    // Cadastro do bem com peças: a linha abre a ficha do bem; Editar abre o cadastro; a peça é cadastrada na sua janela (etapa 4).
    await p.evaluate(() => CicluzProducao.abrir('patrimonio'));
    await p.locator('#producao-patrimonio .compras-linha.com-acoes').first().locator('.c-nome').click();
    await p.locator('dialog.patrimonio-ficha[open] .patrimonio-ficha-acoes button', { hasText: 'Editar' }).click();
    await abrirBloco(dialogo(p), MANUT);
    await dialogo(p).locator('button', { hasText: 'Adicionar peça' }).click();
    await p.locator('dialog[open]:has(h2:has-text("Nova peça"))').getByLabel('Peça *', { exact: true }).fill('Resistência do forno de lastro');
    await p.waitForTimeout(150);
    const mb = await p.evaluate(() => ({ lateral: document.documentElement.scrollWidth - innerWidth, dialogos: [...document.querySelectorAll('dialog[open]')].map((x) => x.scrollWidth - x.clientWidth) }));
    ok(mb.lateral <= 0 && mb.dialogos.every((x) => x <= 1), 'Cadastro do bem e janela da peça sem rolagem lateral: ' + largura + 'px ' + (escuro ? 'escuro' : 'claro') + ' (' + mb.dialogos.join('/') + 'px)');
    await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].reverse().forEach((x) => x.close()));
    await fechado(p);
  }
  await p.close();
}

await navegador.close();
servidor.close();
assert.deepEqual(erros, [], 'Erros de página: ' + erros.join(' | '));
console.log(verificacoes + ' verificações da Produção no navegador passaram (fluxo + ' + combinacoes + ' combinações de tela × largura × tema)');
