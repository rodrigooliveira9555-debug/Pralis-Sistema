// O que ficou da Agenda no site depois da Agenda em React (22/12/2026), com a API de verdade: o menu e os atalhos abrem /novo/agenda e a
// volta não repete o clique; ícone de agendar com a tela ligada; "Hoje nesta tela"; alertas com soneca; ações contadas; tarefa de
// integração e a fila sem servidor; e nenhum arquivo da Agenda antiga carregado.
// Rodar: node tests/agenda-no-site-navegador.mjs  (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';
import { ACAO_GERAL, acoesDaTela } from '../servidor/shared/src/agenda/acoes-de-tela.ts';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const MARCA = 'S' + Date.now().toString(36);
// Tela que ainda abre no site (as do menu Mercadorias são todas novas e o cartão delas sai da página).
const CLIENTES = '#/entradas-vendas/cadastros-geral/compras-clientes-vnd';

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
await api.entrar(contexto, {});
const pedir = async (metodo, caminho, corpo) => {
  const r = await contexto.request.fetch(api.url + '/api' + caminho, { method: metodo, data: corpo, headers: { origin: api.url } });
  if (!r.ok()) throw new Error(metodo + ' ' + caminho + ': ' + r.status() + ' ' + (await r.text()));
  const j = await r.json();
  return j.data ?? j;
};
const agenda0 = await pedir('GET', '/agenda');
if (!agenda0.estado.noServidor) {
  const previa = await pedir('GET', '/agenda/transferencia');
  await pedir('POST', '/agenda/transferencia', { documentoVersao: previa.documento ? previa.documento.versao : null, gestorSemCriador: agenda0.usuarioId });
}
const grupoId = 'lista-' + MARCA;
await pedir('POST', '/agenda/grupos', { id: grupoId, nome: 'Lista ' + MARCA, cor: '#7c3aed', icone: 'lista', area: '' });
const noServidor = async (titulo) => (await pedir('GET', '/agenda')).compromissos.find((c) => c.titulo === titulo);
const espera = async (f, msg) => {
  for (let n = 0; n < 80; n++) { if (await f()) return ok(true, msg); await new Promise((r) => setTimeout(r, 250)); }
  return ok(false, msg);
};
const p = await contexto.newPage();
p.setDefaultTimeout(30000);
p.on('pageerror', (e) => erros.push(e.message));
const noSite = async () => {
  await p.waitForFunction(() => window.CicluzAgenda && window.CicluzAgendaAlertas && window.CicluzRotas && window.CicluzAgendaDados && CicluzAgendaDados.situacao === 'servidor' && CicluzAgendaDados.emAndamento === 0, null, { timeout: 60000 });
};
const abrirSite = async () => { await p.goto(api.url + '/index.html', { waitUntil: 'load' }); await noSite(); };
const reler = () => p.evaluate(async () => { await CicluzAgendaDados.atualizar(true); });
const hoje = await (async () => { await abrirSite(); return p.evaluate(() => new Date().toLocaleDateString('sv')); })();

/* ---------- Menu e atalhos ---------- */
ok(await p.evaluate(() => ![...document.scripts].some((s) => /agenda\/(telas|calendario|kanban|mapa|mapa-mental|conversa|transferencia)\.js/.test(s.src))), 'Nenhum arquivo da Agenda antiga carregado');
const menu = p.locator('details[data-menu-name="Agenda/Atividades"]');
await menu.evaluate((d) => { d.open = true; });
await menu.getByRole('button', { name: 'Agenda', exact: true }).evaluate((b) => b.click());
await p.waitForURL(/\/novo\/agenda\?/);
await p.getByRole('navigation', { name: 'Listas da Agenda' }).waitFor();
ok(true, 'Menu › Agenda abre a Agenda nova');
const volta = new URL(p.url()).searchParams.get('volta');
ok(volta && !volta.includes('#/agenda'), 'A volta não repete o clique do menu: ' + volta);
await p.goto(api.url + volta, { waitUntil: 'load' });
await noSite();
ok(p.url().includes('index.html'), 'Voltar cai no site');
await p.locator('details[data-menu-name="Agenda/Atividades"]').locator('button', { hasText: 'Configurações da Agenda' }).evaluate((b) => b.click());
await p.waitForURL(/\/novo\/agenda-configuracoes/);
ok(true, 'Menu › Configurações da Agenda abre a tela nova');
await abrirSite();
await p.evaluate(() => { CicluzAgenda.conversas(); });
await p.waitForURL(/aba=mensagens/);
await p.locator('.ag-conversa').first().waitFor();
ok(true, 'O atalho Conversas abre direto nas Mensagens');
await abrirSite();
await p.evaluate((id) => { CicluzAgenda.abrir(id); }, grupoId);
await p.getByRole('heading', { name: 'Lista ' + MARCA }).waitFor();
ok(true, 'Abrir uma lista pelo id abre nela');

/* ---------- Ícone de agendar e "Hoje nesta tela" ---------- */
await abrirSite();
await p.evaluate((t) => { CicluzRotas.abrir(t); }, CLIENTES);
const agendar = p.locator('.view.show .people-footer-left > .people-agendar-control');
await agendar.waitFor();
await agendar.click();
await p.waitForURL(/novo=1/);
const ed = p.getByRole('dialog', { name: 'Novo compromisso' });
await ed.waitFor();
ok((await ed.textContent()).includes('VND - Clientes'), 'O ícone de agendar abre o editor com a tela ligada');
const feito = 'Conferir o cadastro ' + MARCA;
await ed.getByLabel(/^Título/).fill(feito);
await ed.getByRole('button', { name: 'Criar compromisso' }).click();
await espera(async () => (await noServidor(feito))?.vinculoTela === CLIENTES, 'O compromisso guarda a tela ligada');
await p.locator('.ag-auto', { hasText: 'Todos' }).click();
await p.getByRole('link', { name: 'Abrir a tela VND - Clientes de ' + feito }).click();
await p.waitForURL((u) => u.pathname.endsWith('index.html') || u.hash === CLIENTES);
await p.locator('.agenda-aviso-tela .agenda-aviso-linha', { hasText: feito }).waitFor();
ok(new URL(p.url()).hash === CLIENTES, 'Na Agenda nova, "Abrir a tela" volta ao site na tela ligada');
await abrirSite();
await p.evaluate((t) => { CicluzRotas.abrir(t); }, CLIENTES);
const linha = p.locator('.agenda-aviso-tela .agenda-aviso-linha', { hasText: feito });
await linha.waitFor();
ok(true, '"Hoje nesta tela" mostra a tarefa');
await linha.getByRole('button', { name: 'Feito' }).click();
await espera(async () => (await noServidor(feito)).concluida, '"Feito" conclui');

/* ---------- Ações contadas ---------- */
// "Salvar algo nesta tela": conta quando a pessoa mexe na tela e, logo depois, algo é salvo (cicluz-dado-salvo). Sem mexer, não conta.
const salvar = 'Salvar no cadastro ' + MARCA;
await pedir('POST', '/agenda/compromissos', { id: 'ag-acao-' + MARCA, grupoId, titulo: salvar, data: hoje, vinculoTela: CLIENTES, vinculoTitulo: 'VND - Clientes', subtarefas: [{ titulo: 'Na tela', acoes: [{ acao: ACAO_GERAL, quantidade: 1 }] }] });
await abrirSite();
await p.evaluate((tela) => { CicluzRotas.abrir(tela); }, CLIENTES);
await p.locator('.agenda-aviso-tela .agenda-aviso-linha', { hasText: salvar }).getByText('Salvar algo nesta tela 0 de 1').waitFor();
const salvou = () => p.evaluate(() => { document.dispatchEvent(new CustomEvent('cicluz-dado-salvo')); });
await salvou();
await p.waitForTimeout(2500);
ok(!(await noServidor(salvar)).subtarefas[0].concluida, 'Salvar sem a pessoa mexer na tela não conta');
await p.keyboard.press('Shift');
await salvou();
await espera(async () => (await noServidor(salvar)).subtarefas[0].concluida, 'O ato na tela conta e conclui a atividade');
const doMenu = await p.evaluate(() => CicluzAgendaRotina.telasDoMenu().map((x) => x.endereco));
ok(doMenu.length > 20 && doMenu.every((x) => acoesDaTela(x).some((y) => y.id === ACAO_GERAL)), 'Todas as ' + doMenu.length + ' telas do menu contam "Salvar algo nesta tela"');

/* ---------- Alertas ---------- */
const ligar = 'Ligar para a contabilidade ' + MARCA;
const umMinuto = await p.evaluate(() => { const d = new Date(Date.now() - 60000); return { data: d.toLocaleDateString('sv'), hora: d.toTimeString().slice(0, 5) }; });
await pedir('POST', '/agenda/compromissos', { id: 'ag-alerta-' + MARCA, grupoId, titulo: ligar, ...umMinuto, alerta: 0 });
await reler();
await p.evaluate(() => CicluzAgendaAlertas.conferir(new Date()));
const alerta = p.locator('.agenda-alerta', { hasText: ligar });
await alerta.waitFor();
ok(true, 'Alerta vencido aparece na tela');
await alerta.getByRole('button', { name: 'Adiar 15 min' }).click();
await espera(async () => new Date((await noServidor(ligar)).adiadoPara) > new Date(Date.now() + 14 * 60000), 'Adiar 15 min guarda a soneca');
await alerta.waitFor({ state: 'detached' });
await p.evaluate(() => CicluzAgendaAlertas.conferir(new Date()));
ok(await alerta.count() === 0, 'Adiado não avisa antes da hora');
await p.evaluate(() => CicluzAgendaAlertas.conferir(new Date(Date.now() + 16 * 60000)));
await alerta.getByRole('button', { name: 'Abrir' }).click();
await p.waitForURL(/item=/);
await p.getByRole('dialog', { name: 'Editar compromisso' }).waitFor();
ok(true, '"Abrir" no alerta abre o compromisso na Agenda nova');

/* ---------- Tarefa pedida por uma tela, e a fila sem servidor ---------- */
await abrirSite();
await p.route('**/api/agenda/tarefas-de-tela', (r) => r.abort());
const integrar = () => p.evaluate(([id, h]) => { CicluzAgendaRotina.integracaoDoColaborador({ colaboradorId: 'col-' + id, nome: 'Pessoa Fictícia ' + id, inicio: h }); return null; }, [MARCA, hoje]);
await integrar();
await p.waitForFunction(() => (JSON.parse(localStorage.getItem('cicluz-agenda-fila-telas-v1') || '[]')).length === 1);
ok(true, 'Sem servidor, o pedido da tela fica guardado no aparelho');
await p.unroute('**/api/agenda/tarefas-de-tela');
await p.evaluate(async () => { await CicluzAgendaDados.esvaziarFila(); });
const integracao = 'Integração de Pessoa Fictícia ' + MARCA;
await espera(async () => (await noServidor(integracao))?.subtarefas.length === 3, 'Com o servidor de volta, a tarefa chega com as três atividades');
await integrar();
await p.waitForTimeout(1500);
ok((await pedir('GET', '/agenda')).compromissos.filter((c) => c.titulo === integracao).length === 1, 'Repetir o pedido não cria outra tarefa');

/* ---------- Cópia antiga que ainda está no aparelho ---------- */
await p.evaluate(() => { localStorage.removeItem('cicluz-agenda-transferida-v1'); localStorage.setItem('cicluz-agenda-v1', JSON.stringify({ versao: 1, listas: [], colunas: [], itens: [], relacoes: [] })); });
const enviada = p.waitForResponse((r) => r.url().endsWith('/api/agenda/transferencia/aparelho') && r.request().method() === 'POST');
await abrirSite();
ok((await enviada).ok(), 'A cópia antiga do aparelho vai para o servidor');
await p.waitForFunction(() => localStorage.getItem('cicluz-agenda-transferida-v1'));
ok(await p.evaluate(() => Boolean(localStorage.getItem('cicluz-agenda-v1'))), 'E não é apagada do aparelho');

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Agenda no site passaram.`);
