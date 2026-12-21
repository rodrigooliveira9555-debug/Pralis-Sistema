// MER - Mapa de Produção (tela nova em React, P-97 entrega 8) no navegador, com a API de verdade (Playwright + Chromium + Postgres limpo,
// dados fictícios): as etapas do dia, quem está fazendo (a conta logada ou a escolhida; P-97, pergunta 9), iniciar e concluir, a ordem pronta
// baixando a farinha do estoque do Compras no servidor, o desfazer recusado depois do lançamento, as visões, o cronograma, o cartão do site
// e as larguras 320/390/1024 nos dois temas. Rodar: node tests/mapa-producao-navegador.mjs (precisa do Docker).
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };

const GRUPOS = {
  mercadorias: [{ id: 'g10', name: 'FAB. PRÓPRIA PROD FINAL', papelProducao: 'final', active: true, icon: 0, children: [] }],
  despesas: [], vendas: [], retiradas: [], 'tipos-venda': [], bandeiras: [], operadoras: [], _papelProducao: true,
};
const COMPRAS = { empresas: [{ id: 'emp-m', nomeFantasia: 'Matriz Teste', vinculo: 'matriz' }], produtos: [], movimentos: [] };

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-financial-hierarchy-v1': GRUPOS, 'cicluz-compras-v1': COMPRAS });
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
await p.goto(api.url + '/novo/', { waitUntil: 'load' });
const chamar = (metodo, caminho, corpo) => p.evaluate(async ([m, c, b]) => {
  const r = await fetch('/api' + c, { method: m, credentials: 'same-origin', headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(m + ' ' + c + ': ' + j.title + ' ' + JSON.stringify(j.details || ''));
  return j.data;
}, [metodo, caminho, corpo]);

// A cozinha: o forno assa as assadeiras por ciclo; o pão (30 por assadeira) tem a ficha técnica com 1,5 kg de farinha para 30 pães.
const bem = (id, extra) => chamar('POST', '/patrimonio/bens', { id, numero: null, nome: id, categoria: 'MAC', situacao: 'ativo', localId: null, processoIds: [], utensilioIds: [], dados: {}, ...extra });
await bem('bem-6060', { categoria: 'UTS', nome: 'ASSADEIRA 70X60' });
await bem('bem-forno', { nome: 'FORNO TURBO', processoIds: ['proc-assar'], utensilioIds: ['bem-6060'], dados: { energia: 'gas', consumoGas: { valor: 1, unidade: 'kg/h' }, ciclos: [{ id: 'c1', tipo: 'discreto', unidade: 'UTS', utensilioId: 'bem-6060', minimo: 2, maximo: 8, tempoMin: 25, tempoPor: 'ciclo' }] } });
const farinha = await chamar('POST', '/produtos', { nome: 'Farinha teste', descricao: 'FARINHA TESTE', tipo: 'revenda', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, dados: { unidade: 'KG' } });
const pao = await chamar('POST', '/produtos', {
  nome: 'PÃO DE SAL TESTE', descricao: 'PÃO DE SAL TESTE', tipo: 'transformacao', status: 'ativo', liberadoCompra: false, calculoAutomatico: false, grupoId: 'g10', dados: { unidade: 'UN', quantidadeIndividual: 0, unidadeIndividual: 'UN' },
  comoSePede: { papel: 'final', processoId: 'proc-assar', equipamentoId: 'bem-forno', utensilios: [{ utensilioId: 'bem-6060', quantidade: 30 }], minimo: 30, utensilioPadraoId: 'bem-6060', multiplo: true, maximo: 600, modelo: 'direto', modoEstoque: null },
});
await chamar('POST', '/producao/fichas-tecnicas', {
  produtoId: pao.id, nome: 'Do zero', padrao: true, ativa: true, rende: 30, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: 50, porcaoG: null,
  estrutura: [{ id: 'x1', componenteId: 'comp-ingrediente', produtoId: farinha.id, quantidade: 1.5, unidade: 'KG' }],
  etapas: [{ id: 'e1', automatica: null, processoId: 'proc-assar', processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: 'Assar', faixaDe: null, faixaAte: null,
    gargalo: true, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, cargoKey: null, cargoNome: null, cargosAlternativos: [],
    // Demanda de 21/12, entrega 4: o forno (25 min por ciclo, parcial com 5 presos) e os ingredientes são sub-etapas.
    subetapas: [
      { id: 'sub-forno', tipo: 'patrimonio', nivel: 'intermediario', tarefas: [], tempoMin: 25, tempoModo: 'por_ciclo', acompanhamento: 'parcial', minutosPresos: 5, juntoAnterior: false, observacao: null, itens: [{ bemId: 'bem-forno', produtoId: null, estruturaId: null, quantidade: null, unidade: null, principal: true }] },
      { id: 'sub-ing', tipo: 'ingredientes', nivel: null, tarefas: [], tempoMin: 0, tempoModo: 'fixo', acompanhamento: 'com', minutosPresos: null, juntoAnterior: false, observacao: null, itens: [{ bemId: null, produtoId: null, estruturaId: 'x1', quantidade: null, unidade: null, principal: false }] }
    ] }],
});
// O Compras: a farinha tem 10 kg no saldo.
const docCompras = async () => { const r = await chamar('GET', '/documentos'); return (Array.isArray(r) ? r : r.documentos).find((d) => d.chave === 'cicluz-compras-v1'); };
{ const d = await docCompras(); await chamar('PUT', '/documentos', { itens: [{ chave: 'cicluz-compras-v1', valor: JSON.stringify({ ...COMPRAS, produtos: [{ id: farinha.id, saldo: 10, vendas3m: 0, compras3m: 0, lucro3m: 0 }] }), versaoBase: d.versao }] }); }
const saldoFarinha = async () => JSON.parse((await docCompras()).valor).produtos.find((x) => x.id === farinha.id).saldo;
const eu = (await chamar('GET', '/sessao')).perfil;
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
await chamar('POST', '/producao/pedidos/extra', { dataEntrega: hoje, janelaDe: '06:00', janelaAte: '23:00', itens: [{ produtoId: pao.id, quantidade: 60 }], responsavelId: eu.usuarioId, observacao: '', unidadeId: 'emp-m' });
const etapas = (await chamar('GET', '/producao/pedidos')).ordens[0].etapas;

const avisoOk = (texto) => p.locator('.aviso-ok', { hasText: texto }).waitFor({ timeout: 30000 });
const abrir = async () => { await p.goto(api.url + '/novo/mapa-producao?volta=' + encodeURIComponent('/index.html'), { waitUntil: 'load' }); await p.getByText('etapa(s) por fazer', { exact: false }).or(p.getByText('Nenhuma ordem de produção', { exact: false })).first().waitFor({ timeout: 30000 }); };

/* ---------- 1) As etapas do dia e quem está fazendo ---------- */
await abrir();
ok((await p.getByLabel('Quem está fazendo').inputValue()) === eu.usuarioId, '"Quem está fazendo" já vem com a pessoa da conta logada');
ok((await p.locator('main li.item').count()) === etapas.length, `O Mapa mostra as ${etapas.length} etapas da ordem do dia`);
ok((await p.locator('details summary', { hasText: 'Cronograma estimado' }).count()) === 1, 'O Mapa mostra o cronograma estimado');
ok((await p.getByRole('button', { name: 'Concluir PÃO DE SAL TESTE 2ª etapa' }).count()) === 0, 'A etapa seguinte só começa depois da anterior');
ok((await p.locator('main').textContent()).includes('FORNO TURBO'), 'O cartão mostra o equipamento da etapa');
// Demanda de 21/12, entrega 5: o passo a passo de cada sub-etapa, com o tempo deste pedido (o "pedido de 2: 10 minutos" do Rodrigo).
{
  const passos = (await p.getByRole('list', { name: 'Passo a passo: PÃO DE SAL TESTE 2ª etapa' }).innerText()).replace(/\s+/g, ' ');
  ok(passos.includes('Na etapa de assar, o profissional intermediário deverá separar: forno turbo. Vocês têm 25 min por ciclo. Fique junto 5 min; o resto o equipamento faz sozinho. Neste pedido (') && passos.includes('Na etapa de assar, quem faz deverá separar os ingredientes: farinha'), 'O Mapa mostra o passo a passo de cada sub-etapa, com o tempo deste pedido: ' + passos);
}

/* ---------- 2) Iniciar e concluir; a ordem pronta baixa a farinha no servidor ---------- */
for (const e of etapas) {
  const nome = `PÃO DE SAL TESTE ${e.numero}ª etapa`;
  await p.getByRole('button', { name: 'Iniciar ' + nome }).click();
  await avisoOk('Etapa iniciada');
  await p.getByRole('button', { name: 'Concluir ' + nome }).click();
  await avisoOk('Etapa concluída');
}
ok((await p.locator('.aviso-ok').textContent()).includes('a ordem ficou pronta e o estoque foi lançado'), 'A última etapa: a ordem fica pronta e o estoque é lançado');
ok((await saldoFarinha()) === 7, 'O servidor baixou do Compras a farinha da ordem (60 pães = 3 kg: 10 → 7)');
const gravada = (await chamar('GET', '/producao/pedidos'));
ok(gravada.ordens[0].etapas.every((e) => e.responsavelId === eu.usuarioId) && gravada.pedidos[0].status === 'pronto', 'Cada etapa com quem fez; o pedido fica pronto para abastecer');
ok((await p.getByText('Tudo concluído neste dia', { exact: false }).count()) === 1, 'Sem as concluídas, o Mapa diz que está tudo concluído');

/* ---------- 3) As concluídas, o desfazer recusado e as visões ---------- */
await p.getByRole('switch', { name: 'Mostrar concluídas' }).click();
ok((await p.locator('main li.item').count()) === etapas.length && (await p.locator('main').textContent()).includes('feita por ' + eu.nome), 'Com as concluídas: o cartão diz quem fez');
await p.getByRole('button', { name: `Desfazer PÃO DE SAL TESTE ${etapas.length}ª etapa` }).click();
await p.locator('.aviso-erro').waitFor({ timeout: 15000 });
ok((await p.locator('.aviso-erro').textContent()).includes('lançada no estoque'), 'Ordem lançada no estoque não se desfaz');
await p.getByLabel('Ver o mapa').selectOption('processo');
ok((await p.getByRole('heading', { level: 2 }).allTextContents()).some((x) => x.startsWith('Assar')), 'Por processo: agrupa pelo processo da etapa');
await p.getByLabel('Ver o mapa').selectOption('turno');
ok((await p.getByRole('heading', { level: 2 }).allTextContents()).some((x) => x.startsWith('Manhã')), 'Por turno: a janela das 06:00 é de manhã');

/* ---------- 3b) A Agenda na tela nova (P-97, entrega 8.3): o aviso "Hoje nesta tela", o "Feito" e o ícone de agendar ---------- */
ok((await p.getByRole('button', { name: 'Agendar tarefa desta tela' }).count()) === 0, 'Com a Agenda ainda no aparelho (não levada ao servidor), a tela não mostra o ícone');
await chamar('POST', '/agenda/transferencia', { documentoVersao: null, gestorSemCriador: eu.usuarioId });
const listas = (await chamar('GET', '/agenda/tela?endereco=' + encodeURIComponent('#/saidas-mercadorias/lancamentos-producao/producao-mapa'))).listas;
await chamar('POST', '/agenda/compromissos', { id: 'ag-' + Date.now(), grupoId: listas[0].id, titulo: 'Conferir o forno antes de assar', data: hoje, vinculoTela: '#/saidas-mercadorias/lancamentos-producao/producao-mapa', vinculoTitulo: 'MER - Mapa de Produção' });
await abrir();
const aviso = p.getByRole('status', { name: 'Tarefas da Agenda nesta tela' });
await aviso.waitFor({ timeout: 30000 });
ok((await aviso.textContent()).includes('Hoje nesta tela') && (await aviso.textContent()).includes('Conferir o forno antes de assar'), 'O aviso "Hoje nesta tela" mostra a tarefa da Agenda ligada ao Mapa');
await aviso.getByRole('button', { name: 'Feito: Conferir o forno antes de assar' }).click();
await aviso.waitFor({ state: 'detached', timeout: 15000 });
ok((await chamar('GET', '/agenda')).compromissos.find((c) => c.titulo === 'Conferir o forno antes de assar').concluida === true, 'Feito: a tarefa fica concluída na Agenda e o aviso some');
await p.getByRole('button', { name: 'Agendar tarefa desta tela' }).click();
const janela = p.getByRole('dialog', { name: 'Agendar tarefa desta tela' });
ok((await janela.getByLabel('Título').inputValue()) === 'MER - Mapa de Produção' && (await janela.getByLabel('Dia').inputValue()) === hoje, 'O ícone roxo abre a tarefa nova já com o nome da tela e o dia de hoje');
await janela.getByLabel('Título').fill('Limpar a masseira');
await janela.getByRole('button', { name: 'Agendar' }).click();
await p.locator('.aviso-ok', { hasText: 'Tarefa agendada na Agenda' }).waitFor({ timeout: 30000 });
const nova = (await chamar('GET', '/agenda')).compromissos.find((c) => c.titulo === 'Limpar a masseira');
ok(nova && nova.vinculoTela === '#/saidas-mercadorias/lancamentos-producao/producao-mapa' && nova.vinculoTitulo === 'MER - Mapa de Produção' && nova.data === hoje, 'A tarefa nasce na Agenda ligada ao Mapa, para hoje');
await aviso.waitFor({ timeout: 30000 });
ok((await aviso.textContent()).includes('Limpar a masseira'), 'A tarefa nova aparece no aviso desta tela');
await p.setViewportSize({ width: 320, height: 700 });
ok((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, 'Com o aviso aberto em 320 px, sem rolagem para o lado');
// Achado do teste de 17/12: o aviso podia cobrir o último botão da tela. Com ele aberto, o conteúdo ganha folga no fim: rolando até o
// fim, o último botão do conteúdo fica acima do aviso.
for (const [largura, altura] of [[320, 700], [390, 600], [1024, 700]]) {
  await p.setViewportSize({ width: largura, height: altura });
  const livre = await p.evaluate(async () => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    document.getElementById('conteudo').scrollTop = 1e6;
    await new Promise((r) => setTimeout(r, 100));
    const botoes = [...document.querySelectorAll('#conteudo button')].filter((b) => b.offsetParent);
    const ultimo = botoes[botoes.length - 1].getBoundingClientRect();
    const aviso = document.querySelector('.aviso-agenda').getBoundingClientRect();
    return { sobra: aviso.top - ultimo.bottom, cruza: ultimo.right > aviso.left };
  });
  ok(livre.sobra >= 0 || !livre.cruza, `Rolando até o fim em ${largura}px, o último botão da tela fica fora do aviso (${JSON.stringify(livre)})`);
}
await p.setViewportSize({ width: 1024, height: 900 });
/* ---------- 4) O cartão do site abre a tela nova; o Mapa antigo saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzProducao && window.CicluzPedidosProducaoApi);
ok(await p.evaluate(() => !document.getElementById('producao-mapa') && !('marcarEtapa' in CicluzProducaoServico) && !('lancarEstoque' in CicluzProducaoServico)), 'O Mapa antigo e a baixa do estoque pelo aparelho saíram (um caminho só)');
await Promise.all([p.waitForURL('**/novo/mapa-producao**', { timeout: 30000 }), p.evaluate(() => CicluzProducao.abrir('mapa'))]);
ok(p.url().includes('/novo/mapa-producao'), 'O cartão MER - Mapa de Produção do site abre a tela nova: ' + p.url());

/* ---------- 5) Larguras e temas: o Mapa com as concluídas, sem rolagem para o lado ---------- */
let combinacoes = 0;
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await abrir();
    await p.getByRole('switch', { name: 'Mostrar concluídas' }).click();
    await p.locator('main li.item').first().waitFor();
    const lateral = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(lateral <= 0, `Sem rolagem para o lado: ${largura}px ${tema} (${lateral})`);
    combinacoes++;
  }
}

ok(erros.length === 0, 'Sem erros de JavaScript: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(verificacoes + ' verificações do Mapa de Produção (tela nova + servidor) passaram (' + combinacoes + ' combinações de largura × tema)');
