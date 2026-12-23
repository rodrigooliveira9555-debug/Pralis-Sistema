// Agenda sem internet (22/12/2026), com a API de verdade: com o site aberto e sem conexão, a Agenda mostra a última cópia deste aparelho,
// só para consulta, com a hora da cópia; de volta a conexão, abre a Agenda; a cópia de outra pessoa não aparece; "Sair" apaga a cópia; e a
// Agenda nova já aberta diz a hora do que está mostrando e não grava.
// Rodar: node tests/agenda-sem-internet-navegador.mjs  (precisa do Postgres de teste). FOTOS=<pasta> grava as fotos.
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const MARCA = 'S' + Date.now().toString(36);
const CHAVE = 'cicluz-agenda-cache-v1';
const HORA = /\d{2}\/\d{2}\/\d{2} às \d{2}:\d{2}/;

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
const p = await contexto.newPage();
p.setDefaultTimeout(30000);
p.on('pageerror', (e) => erros.push(e.message));
const noSite = () => p.waitForFunction(() => window.CicluzAgenda && window.CicluzAgendaCopia && window.CicluzRotas && window.CicluzAgendaDados && CicluzAgendaDados.situacao === 'servidor' && CicluzAgendaDados.emAndamento === 0, null, { timeout: 60000 });
const abrirSite = async () => { await p.goto(api.url + '/index.html', { waitUntil: 'load' }); await noSite(); };
await abrirSite();
const hoje = await p.evaluate(() => CicluzAgendaDominio.isoData(new Date()));
const grupoId = 'lista-' + MARCA;
const [deHoje, semData] = ['Conferir a câmara fria ' + MARCA, 'Comprar etiquetas ' + MARCA];
await pedir('POST', '/agenda/grupos', { id: grupoId, nome: 'Lista ' + MARCA, cor: '#7c3aed', icone: 'lista', area: '' });
await pedir('POST', '/agenda/compromissos', { id: 'ag-h-' + MARCA, grupoId, titulo: deHoje, data: hoje, hora: '23:50', subtarefas: [{ titulo: 'Anotar a temperatura' }] });
await pedir('POST', '/agenda/compromissos', { id: 'ag-s-' + MARCA, grupoId, titulo: semData });
await p.evaluate(() => CicluzAgendaDados.atualizar(true));
ok(await p.evaluate(([k, t]) => localStorage.getItem(k).includes(t), [CHAVE, deHoje]), 'Com conexão, o site guarda a última lista lida');

/* ---------- Sem conexão, no site ---------- */
await contexto.setOffline(true);
const tela = p.locator('#agenda-copia-view');
const linha = (t) => tela.locator('.compras-linha', { hasText: t });
await p.locator('details[data-menu-name="Agenda/Atividades"]').getByRole('button', { name: 'Agenda', exact: true, includeHidden: true }).evaluate((b) => b.click());
await linha(deHoje).waitFor();
ok(p.url().includes('index.html'), 'Sem conexão, o menu mostra a cópia em vez de sair para uma página que não abre');
const aviso = await tela.getByRole('status').textContent();
ok(/Sem conexão/.test(aviso) && HORA.test(aviso), 'O aviso diz que está sem conexão e a hora da cópia: ' + aviso);
ok(/23:50/.test(await linha(deHoje).textContent()) && /0\/1 atividades/.test(await linha(deHoje).textContent()), 'A linha mostra a hora e o andamento');
ok(await linha(semData).count() === 0, '"Para hoje" não mostra o que não tem data');
ok(await tela.locator('.content').locator('button:not(.compras-chip), input, textarea, select').count() === 0, 'Nada na tela grava: só os filtros são botões');
await tela.getByRole('button', { name: 'Lista ' + MARCA, exact: true }).click();
await linha(semData).waitFor();
ok(await linha(deHoje).count() === 1, 'O filtro da lista mostra os dois compromissos');
ok(/internet/i.test((await p.evaluate((id) => CicluzAgendaDados.concluir(id, true), 'ag-h-' + MARCA)).erro), 'Concluir sem conexão é recusado');
await p.evaluate((id) => CicluzAgenda.abrir(id), grupoId);
await linha(semData).waitFor();
ok(true, 'Abrir direto numa lista abre a cópia nela');
const fundo = () => tela.locator('.compras-lista').first().evaluate((e) => { let n = e; while (n && getComputedStyle(n).backgroundColor === 'rgba(0, 0, 0, 0)') n = n.parentElement; return getComputedStyle(n).backgroundColor; });
const claro = await fundo();
for (const tema of ['light', 'dark']) for (const largura of [320, 390, 1024]) {
  if (tema === 'dark' && largura === 320) {
    await p.evaluate(() => document.body.classList.add('dark-theme'));
    await p.waitForTimeout(400);
    const escuro = await fundo();
    ok(escuro !== claro, 'O tema escuro vale na tela: ' + claro + ' → ' + escuro);
  }
  await p.setViewportSize({ width: largura, height: 844 });
  const sobra = await tela.evaluate((v) => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...v.querySelectorAll('.panel, .content, .compras-secao')].map((e) => e.scrollWidth - e.clientWidth)));
  ok(sobra <= 1, `Sem rolagem para o lado em ${largura} ${tema} (sobra ${sobra})`);
  if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/sem-internet-${largura}-${tema}.png` });
}
await p.setViewportSize({ width: 1280, height: 900 });

/* ---------- Cópia de outra pessoa ---------- */
const guardada = await p.evaluate((k) => localStorage.getItem(k), CHAVE);
await contexto.setOffline(false);
await p.route('**/api/agenda', (r) => r.abort());
await p.evaluate((k) => { const c = JSON.parse(localStorage.getItem(k)); c.usuarioId = 'outra-pessoa'; localStorage.setItem(k, JSON.stringify(c)); }, CHAVE);
await p.reload({ waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzAgendaCopia && window.CicluzAgendaDados && CicluzAgendaDados.situacao === 'sem-internet', null, { timeout: 60000 });
await p.evaluate(() => CicluzAgenda.abrir());
await tela.getByText('ainda não tem uma cópia').waitFor();
ok(await tela.locator('.compras-linha').count() === 0, 'A cópia de outra pessoa não aparece');
await p.evaluate(([k, v]) => localStorage.setItem(k, v), [CHAVE, guardada]);

/* ---------- A conexão volta ---------- */
await p.unroute('**/api/agenda');
await p.evaluate(() => CicluzAgendaDados.atualizar(true));
await tela.getByRole('button', { name: 'Abrir a Agenda' }).click();
await p.waitForURL(/\/novo\/agenda/);
await p.getByRole('navigation', { name: 'Listas da Agenda' }).waitFor();
ok(true, 'De volta a conexão, a tela oferece a Agenda e ela abre');

/* ---------- A Agenda nova já aberta perde a conexão ---------- */
await contexto.setOffline(true);
await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await p.getByText(/mostra o que leu às \d{2}:\d{2} e não grava/).waitFor();
ok(await p.getByRole('button', { name: 'Novo compromisso', exact: true }).first().isDisabled(), 'Já aberta, a Agenda diz a hora do que mostra e não deixa criar');
await contexto.setOffline(false);
await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await p.getByText(/mostra o que leu às/).waitFor({ state: 'detached' });
ok(true, 'Com a conexão de volta, o aviso sai');

/* ---------- Sair ---------- */
await abrirSite();
ok(await p.evaluate((k) => Boolean(localStorage.getItem(k)), CHAVE), 'Antes de sair, a cópia está no aparelho');
await p.goto(api.url + '/entrar.html?sair=1', { waitUntil: 'load' });
await p.waitForFunction((k) => !localStorage.getItem(k), CHAVE, { timeout: 30000 });
ok(true, '"Sair" apaga a cópia deste aparelho');

assert.deepEqual(erros, [], 'Sem erro de JavaScript');
console.log(`\n${verificacoes} verificações ✔`);
await navegador.close();
await api.parar?.();
