// Agenda em React (22/12/2026) no navegador, com a API de verdade (Playwright + Chromium + Postgres limpo): levar a Agenda antiga pela tela,
// Listas (linha nova, sinalizar, concluir, atividades com prova), editor, lista nova, Calendário, Kanban, Mapa mental, chat e Mensagens,
// Desempenho, Configurações, a abertura por outra tela (?novo= e ?item=) e 320/390/1024 claro e escuro sem rolagem lateral.
// Rodar: node tests/agenda-react-navegador.mjs  (precisa do Postgres de teste). IMAGENS=<pasta> guarda as imagens das telas.
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const MARCA = 'T' + Date.now().toString(36);
const AGENDA_ANTIGA = {
  versao: 1,
  listas: [{ id: 'lista-compras', nome: 'Compras da Padaria', cor: '#16a34a', icone: 'lista', ordenacao: 'data' }],
  colunas: [],
  itens: [{ id: 'ag-antigo-1', listaId: 'lista-compras', titulo: 'Conferir o estoque de farinha', criadoPor: '', pessoas: [] }],
  relacoes: [],
};

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await api.entrar(contexto, { 'cicluz-agenda-v1': AGENDA_ANTIGA });
const pedir = async (metodo, caminho, corpo) => {
  const r = await contexto.request.fetch(api.url + '/api' + caminho, { method: metodo, data: corpo, headers: { origin: api.url } });
  if (!r.ok()) throw new Error(metodo + ' ' + caminho + ': ' + r.status() + ' ' + (await r.text()));
  const j = await r.json();
  return j.data ?? j;
};
const noServidor = async (titulo) => (await pedir('GET', '/agenda')).compromissos.find((c) => c.titulo === titulo);
const espera = async (f, msg) => {
  for (let n = 0; n < 60; n++) { if (await f()) return ok(true, msg); await new Promise((r) => setTimeout(r, 250)); }
  return ok(false, msg);
};

const p = await contexto.newPage();
p.setDefaultTimeout(20000);
p.on('pageerror', (e) => erros.push(e.message));
process.on('uncaughtException', async (e) => { console.error(String(e && e.stack || e).slice(0, 900)); if (process.env.IMAGENS) await p.screenshot({ path: process.env.IMAGENS + '/falha.png' }).catch(() => {}); process.exit(1); });
const foto = (nome) => (process.env.IMAGENS ? p.screenshot({ path: process.env.IMAGENS + '/' + nome + '.png' }) : undefined);
const abrir = async (rota = 'agenda') => {
  await p.goto(api.url + '/novo/' + rota, { waitUntil: 'load' });
  // Os alertas surgem sozinhos (a cada 30 s) e cobrem o canto da tela: ficam escondidos no teste.
  await p.addStyleTag({ content: '.ag-alertas { display: none; }' });
};
const aba = (nome) => p.getByRole('radiogroup', { name: 'Partes da Agenda' }).getByRole('radio', { name: nome }).click();
const janela = (nome) => p.getByRole('dialog', { name: nome }).last();

/* ---------- Levar a Agenda antiga ---------- */
const estava = (await pedir('GET', '/agenda')).estado.noServidor;
await abrir();
if (!estava) {
  // O servidor recusa quando a Agenda antiga mudou depois da prévia: o aviso fica na janela e a prévia é lida de novo.
  let leituras = 0;
  await p.route('**/api/agenda/transferencia', (r) => {
    if (r.request().method() === 'GET') { leituras++; return r.continue(); }
    return r.fulfill({ status: 409, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'A Agenda antiga mudou depois da prévia. Veja a prévia de novo antes de confirmar.', status: 409, code: 'AGENDA_DOCUMENTO_MUDOU' }) });
  });
  await p.getByRole('button', { name: 'Levar a Agenda para o servidor' }).click();
  const antes = leituras;
  await janela('Levar a Agenda para o servidor').getByRole('button', { name: 'Levar', exact: true }).click();
  await janela('Levar a Agenda para o servidor').getByText('A Agenda antiga mudou depois da prévia').waitFor();
  await espera(async () => leituras === antes + 1, 'Recusada, a tela diz o motivo e lê a prévia de novo');
  await p.unroute('**/api/agenda/transferencia');
  await janela('Levar a Agenda para o servidor').getByRole('button', { name: 'Levar', exact: true }).click();
}
await p.getByRole('navigation', { name: 'Listas da Agenda' }).waitFor({ timeout: 30000 });
ok((await pedir('GET', '/agenda')).estado.noServidor, 'A Agenda está no servidor (levada pela tela)');
ok(await p.locator('.ag-auto').count() === 7, 'As 7 listas automáticas do Lembretes');

/* ---------- Lista nova e linha nova ---------- */
await p.getByRole('button', { name: 'Adicionar lista' }).click();
await p.locator('dialog[open]').last().getByLabel(/^Nome/).fill('Lista ' + MARCA);
await p.locator('dialog[open]').last().getByRole('button', { name: /^Salvar/ }).click();
await p.locator('dialog[open]').waitFor({ state: 'hidden' });
ok(await p.locator('.ag-lista h2').textContent() === 'Lista ' + MARCA, 'Adicionar lista: cria e abre a lista');
const fermento = 'Comprar fermento ' + MARCA;
const novo = p.getByRole('textbox', { name: /^Novo compromisso/ });
await novo.fill(fermento + ' amanhã às 10 #compras !');
ok((await p.locator('.ag-nova').textContent()).includes('Vai criar: Amanhã às 10:00 · #compras'), 'A linha nova diz o que entendeu');
await novo.press('Enter');
const linha = p.locator('.ag-item', { hasText: fermento });
await linha.waitFor();
const detalhes = await linha.textContent();
ok(detalhes.includes('Amanhã · 10:00') && detalhes.includes('#compras') && detalhes.includes('Alta'), 'Criou com o dia, a hora, a etiqueta e a prioridade: ' + detalhes);
await foto('listas');

/* ---------- Editor: título, atividade e local; prova da atividade ---------- */
await linha.getByRole('button', { name: 'Abrir ' + fermento }).click();
let ed = janela('Editar compromisso');
await ed.waitFor();
await foto('editor');
await ed.getByRole('button', { name: /^Atividades/ }).click();
await p.locator('dialog[open]').last().getByRole('button', { name: /Adicionar atividade|Nova atividade/ }).first().click();
await foto('atividades');
await p.locator('dialog[open]').last().getByRole('textbox', { name: /Título|Atividade/ }).first().fill('Pesar o fermento');
await p.locator('dialog[open]').last().getByRole('button', { name: /^(Salvar|Aplicar|Pronto|Guardar)/ }).click();
await ed.getByRole('button', { name: /^Salvar/ }).click();
await espera(async () => (await noServidor(fermento))?.subtarefas.length === 1, 'O editor gravou a atividade');
await linha.getByRole('button', { name: /^Mostrar atividades/ }).click();
await linha.getByRole('checkbox', { name: 'Concluir Pesar o fermento' }).click();
const prova = janela('Prova da atividade');
await prova.getByRole('button', { name: 'Concluir' }).click();
ok((await prova.textContent()).includes('Anexe a foto ou o arquivo'), 'Sem tela ligada, a atividade pede a prova');
await prova.locator('input[type=file]').setInputFiles({ name: 'prova.txt', mimeType: 'text/plain', buffer: Buffer.from('feito') });
await prova.getByRole('button', { name: 'Concluir' }).click();
await espera(async () => (await noServidor(fermento))?.subtarefas[0].concluida, 'Com a prova, a atividade conclui');
await prova.waitFor({ state: 'hidden' });
ok((await noServidor(fermento)).concluida, 'Todas as atividades feitas: o compromisso conclui sozinho');
await p.getByRole('button', { name: 'Mostrar', exact: true }).click();
await linha.getByRole('checkbox', { name: 'Reabrir ' + fermento }).click();
await espera(async () => !(await noServidor(fermento)).concluida, 'Reabrir pela lista');

/* ---------- Sinalizar ---------- */
await linha.getByRole('button', { name: 'Sinalizar: ' + fermento }).click();
await linha.getByRole('button', { name: 'Tirar sinalização: ' + fermento }).waitFor();
await p.locator('.ag-auto', { hasText: 'Sinalizados' }).click();
ok(await linha.count() === 1, 'Sinalizado aparece em Sinalizados');

/* ---------- Chat e Mensagens ---------- */
await p.locator('.ag-minha', { hasText: 'Lista ' + MARCA }).click();
await p.getByRole('button', { name: 'Chat do grupo' }).click();
let chat = p.locator('dialog[open]').last();
await chat.getByLabel('Mensagem (Enter envia)').fill('Olá ' + MARCA);
await chat.getByLabel('Mensagem (Enter envia)').press('Enter');
await chat.locator('.ag-balao', { hasText: 'Olá ' + MARCA }).waitFor();
ok(true, 'O chat do grupo manda a mensagem');
await foto('chat');
await chat.locator('.janela-rodape').getByRole('button', { name: 'Fechar' }).click();
await aba(/^Mensagens/);
await p.locator('.ag-conversa', { hasText: 'Olá ' + MARCA }).waitFor();
ok(true, 'A aba Mensagens mostra a conversa');

/* ---------- Calendário ---------- */
await aba('Calendário');
await p.locator('.ag-mes').waitFor();
await p.getByRole('button', { name: 'Próximo mês' }).click();
await p.getByRole('button', { name: 'Hoje', exact: true }).click();
ok(await p.locator('.ag-mes-dia').count() === 42 && await p.locator('.ag-mes-dia.hoje').count() === 1, 'Calendário: o mês com hoje marcado');
await foto('calendario-mes');
await p.getByRole('radio', { name: 'Semana', exact: true }).click();
await p.locator('.ag-grade').waitFor();
await foto('calendario-semana');
await p.getByRole('radio', { name: 'Dia', exact: true }).click();
await p.getByRole('button', { name: 'Próximo dia' }).click();
await p.locator('.ag-bloco', { hasText: fermento }).waitFor();
ok(true, 'Calendário: o bloco de amanhã às 10');
await p.locator('.ag-grade-coluna').click({ position: { x: 200, y: 48 * 15 + 5 } });
ed = janela('Novo compromisso');
ok((await ed.getByLabel('Início').first().inputValue().catch(() => '')) === '15:00' || (await ed.locator('input').evaluateAll((l) => l.some((i) => i.value === '15:00'))), 'Tocar num horário vazio cria ali (15:00)');
await ed.locator('.janela-rodape').getByRole('button', { name: 'Cancelar' }).click();
await p.getByRole('radio', { name: 'Ano', exact: true }).click();
ok(await p.locator('.ag-ano section').count() === 12, 'Calendário: o ano com 12 meses');

/* ---------- Kanban ---------- */
await aba('Kanban');
await p.getByLabel('Lista', { exact: true }).selectOption({ label: 'Lista: Lista ' + MARCA });
const cartao = p.locator('.ag-cartao', { hasText: fermento });
await cartao.waitFor();
await foto('kanban');
await cartao.dragTo(p.locator('.ag-coluna').last());
await espera(async () => (await noServidor(fermento))?.concluida, 'Kanban: levar para Concluído conclui');
await cartao.dragTo(p.locator('.ag-coluna').first());
await espera(async () => (await noServidor(fermento))?.concluida === false, 'Kanban: tirar de Concluído reabre');

/* ---------- Mapa mental ---------- */
await aba('Mapa mental');
const no = (t) => p.locator('.ag-mm-no', { hasText: t });
await no('Comprar fermento').first().waitFor();
await foto('mapa');
await no('Comprar fermento').first().click();
await p.getByRole('tree').press('Tab');
await p.getByLabel(/^Texto do tópico/).fill('Guardar na geladeira');
await p.getByLabel(/^Texto do tópico/).press('Enter');
await espera(async () => (await noServidor(fermento))?.subtarefas.some((s) => s.titulo === 'Guardar na geladeira'), 'Mapa: Tab cria a atividade');
await no('Comprar fermento').first().click();
await p.getByRole('tree').press('Enter');
await p.getByLabel(/^Texto do tópico/).fill('Do mapa ' + MARCA);
await p.getByLabel(/^Texto do tópico/).press('Enter');
await espera(async () => Boolean(await noServidor('Do mapa ' + MARCA)), 'Mapa: Enter cria o compromisso');
await no('Do mapa').first().waitFor();
await no('Do mapa').first().click();
await p.getByRole('button', { name: 'Relação', exact: true }).click();
await no('Comprar fermento').first().click();
await p.locator('[data-relacao]').first().waitFor();
ok((await pedir('GET', '/agenda')).relacoes.length > 0, 'Mapa: ligar dois compromissos');
for (const e of ['organograma', 'arvore', 'linha', 'logico', 'mapa']) await p.getByLabel('Estrutura').selectOption(e);
const baixou = p.waitForEvent('download');
await p.getByRole('button', { name: 'Tópicos (.md)' }).click();
ok((await baixou).suggestedFilename().endsWith('.md'), 'Mapa: exporta os tópicos');
const baixouPng = p.waitForEvent('download');
await p.getByRole('button', { name: 'PNG' }).click();
ok((await baixouPng).suggestedFilename().endsWith('.png'), 'Mapa: exporta a imagem');

/* ---------- Desempenho ---------- */
await aba('Desempenho');
await p.getByRole('button', { name: 'Últimos 7 dias' }).click();
await p.locator('.ag-pessoa-cartao, .ag-desempenho .ag-vazio').first().waitFor();
ok(true, 'Desempenho: responde ao período');
await foto('desempenho');

/* ---------- Concluir e excluir ---------- */
await aba('Listas');
await p.locator('.ag-auto', { hasText: 'Todos' }).click();
await p.getByRole('checkbox', { name: 'Concluir Do mapa ' + MARCA }).click();
await espera(async () => (await noServidor('Do mapa ' + MARCA))?.concluida, 'Concluir pela lista');
await p.locator('.ag-auto', { hasText: 'Concluídos' }).click();
await p.getByRole('button', { name: 'Abrir Do mapa ' + MARCA }).click();
await janela('Editar compromisso').getByRole('button', { name: /^Excluir/ }).click();
await p.locator('dialog[open]').last().locator('.janela-rodape').getByRole('button', { name: 'Excluir' }).click();
await espera(async () => !(await noServidor('Do mapa ' + MARCA)), 'Excluir pelo editor');

/* ---------- Aberta por outra tela ---------- */
await abrir('agenda?novo=1&titulo=' + encodeURIComponent('Da tela ' + MARCA) + '&tela=' + encodeURIComponent('#/saidas-mercadorias/cadastros-geral/compras-produtos'));
ed = janela('Novo compromisso');
await ed.getByRole('button', { name: /^(Salvar|Criar)/ }).click();
await espera(async () => (await noServidor('Da tela ' + MARCA))?.vinculoTela.endsWith('compras-produtos'), '?novo= abre o editor já ligado à tela');
await abrir('agenda?item=' + encodeURIComponent((await noServidor(fermento)).id));
await janela('Editar compromisso').waitFor();
ok(true, '?item= abre o compromisso');

/* ---------- Configurações ---------- */
await abrir('agenda-configuracoes');
await p.getByRole('button', { name: /^Configurar a Agenda de/ }).first().click();
const conf = p.locator('dialog[open]').last();
await foto('configuracoes');
const minutos = conf.getByLabel('Sair do sistema depois de quantos minutos parado');
await minutos.fill('45');
await conf.getByRole('button', { name: 'Salvar configuração' }).click();
await p.getByText('Configuração salva.').waitFor();
ok((await pedir('GET', '/agenda/configuracoes')).pessoas.some((x) => x.inatividadeMinutos === 45), 'Configurações: grava os minutos parado');
await p.getByRole('button', { name: /^Telas com o ícone/ }).click();
const chave = p.getByRole('switch', { name: 'MER - Produtos', exact: true }).first();
const era = await chave.getAttribute('aria-checked');
await chave.click();
await espera(async () => (await chave.getAttribute('aria-checked')) !== era, 'Configurações: a chave do ícone de agendar muda na hora');
await chave.click();

/* ---------- Celular, larguras e temas ---------- */
await p.setViewportSize({ width: 390, height: 844 });
await abrir();
await p.locator('.ag-auto').first().waitFor();
ok(!(await p.locator('.ag-lista').isVisible()), 'Celular: abre nas listas');
await p.locator('.ag-auto', { hasText: 'Todos' }).click();
ok(await p.locator('.ag-lista').isVisible() && !(await p.locator('.ag-listas').isVisible()), 'Celular: a lista abre por cima');
await p.locator('.ag-voltar').click();
ok(await p.locator('.ag-listas').isVisible(), 'Celular: "Listas" volta');
const sobra = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await abrir();
    await p.locator('.ag-auto').first().waitFor();
    const largas = [];
    for (const nome of ['Listas', 'Calendário', 'Kanban', 'Mapa mental', 'Mensagens', 'Desempenho']) {
      await aba(new RegExp('^' + nome));
      if (nome === 'Listas') await p.locator('.ag-auto', { hasText: 'Todos' }).click();
      if (nome === 'Calendário') for (const m of ['Dia', 'Semana', 'Ano', 'Mês']) { await p.getByRole('radio', { name: m, exact: true }).click(); if (await sobra() > 0) largas.push(m); }
      await p.waitForTimeout(100);
      if (await sobra() > 0) largas.push(nome);
      if (largura !== 320) await foto([tema, largura, nome.split(' ')[0]].join('-'));
    }
    await abrir('agenda-configuracoes');
    await p.locator('.ag-conversa').first().waitFor();
    if (await sobra() > 0) largas.push('Configurações');
    ok(!largas.length, `Sem rolagem lateral: ${largura}px ${tema} ${largas.join(', ')}`);
  }
}

/* ---------- Desempenho: a leitura falhou ---------- */
await p.route('**/api/agenda/desempenho**', (r) => r.fulfill({ status: 503, contentType: 'application/problem+json', body: JSON.stringify({ type: 'about:blank', title: 'Servidor ocupado (teste)', status: 503, code: 'OCUPADO' }) }));
await abrir();
await aba('Desempenho');
await p.getByText('Servidor ocupado (teste)').waitFor();
await p.unroute('**/api/agenda/desempenho**');
await p.getByRole('button', { name: 'Tentar de novo' }).click();
await p.locator('.ag-pessoa-cartao, .ag-desempenho .ag-vazio').first().waitFor();
ok(await p.getByText('Servidor ocupado (teste)').count() === 0, 'O aviso de erro some');
ok(await p.locator('.tela-selo svg').count() === 1, 'Desempenho: "Tentar de novo" lê outra vez, e o selo mostra o calendário');

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Agenda em React passaram.`);
