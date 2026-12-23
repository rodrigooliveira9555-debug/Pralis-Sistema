// Agenda em React (22/12/2026) com várias contas e a API de verdade: quem não participa não vê; quem só conclui abre só para ver; autoavaliação
// e avaliação do gestor; o que se digita não some quando chega novidade do servidor; endereço estranho não vira link; mapa e busca de
// endereço simulados (o teste não usa a internet).
// Rodar: node tests/agenda-react-pessoas-navegador.mjs  (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const MARCA = 'P' + Date.now().toString(36);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const api = await iniciarApi();
const pedirDe = (ctx) => async (metodo, caminho, corpo, livre) => {
  const r = await ctx.request.fetch(api.url + '/api' + caminho, { method: metodo, data: corpo, headers: { origin: api.url } });
  if (livre) return r.status();
  if (!r.ok()) throw new Error(metodo + ' ' + caminho + ': ' + r.status() + ' ' + (await r.text()));
  const j = await r.json();
  return j.data ?? j;
};
const admin = await navegador.newContext();
await api.entrar(admin, {});
const doAdmin = pedirDe(admin);
const inicio = await doAdmin('GET', '/agenda');
const contas = {};
for (const [k, nome] of [['gestora', 'Gestora de Teste'], ['resp', 'Responsável Um'], ['fora', 'Pessoa de Fora']]) {
  const c = { nome: nome + ' ' + MARCA, email: `agenda-${k}-${MARCA.toLowerCase()}@teste.local`, senha: 'senha-de-teste-' + k + MARCA };
  c.id = (await doAdmin('POST', '/usuarios', { nome: c.nome, email: c.email, senha: c.senha, papel: 'usuario' })).id;
  contas[k] = c;
}
if (!inicio.estado.noServidor) {
  const q = await abrirComo(contas.fora, 'agenda', '.ag-vazio');
  ok((await q.locator('.ag-vazio').first().textContent()).includes('A Agenda está sendo levada para o servidor') && await q.getByRole('button', { name: 'Levar a Agenda para o servidor' }).count() === 0, 'Antes da transferência, quem não é administrador só espera');
  const previa = await doAdmin('GET', '/agenda/transferencia');
  await doAdmin('POST', '/agenda/transferencia', { documentoVersao: previa.documento ? previa.documento.versao : null, gestorSemCriador: inicio.usuarioId });
}
const grupoId = 'lista-' + MARCA;
await doAdmin('POST', '/agenda/grupos', { id: grupoId, nome: 'Equipe ' + MARCA, cor: '#2563eb', icone: 'lista', area: '' });
await doAdmin('PUT', '/agenda/grupos/' + grupoId + '/membros', { usuarioIds: [inicio.usuarioId, ...Object.values(contas).map((c) => c.id)] });

async function abrirComo(c, rota = 'agenda', esperado = '.ag-auto') {
  if (!c.ctx) {
    c.ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 }, geolocation: { latitude: -21.7616, longitude: -43.3496 }, permissions: ['geolocation'] });
    await c.ctx.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
    await c.ctx.route('https://nominatim.openstreetmap.org/**', (r) => r.fulfill({ status: 200, json: new URL(r.request().url()).pathname.startsWith('/reverse')
      ? { lat: '-21.7616', lon: '-43.3496', name: '', address: { road: 'Rua de Teste', house_number: '100', city: 'Juiz de Fora', state: 'Minas Gerais' } }
      : [{ lat: '-21.77', lon: '-43.35', name: 'Padaria de Teste', address: { road: 'Avenida de Teste', house_number: '50', city: 'Juiz de Fora', state: 'Minas Gerais' } }] }));
    const r = await c.ctx.request.post(api.url + '/api/auth/sign-in/email', { data: { email: c.email, password: c.senha }, headers: { origin: api.url } });
    if (!r.ok()) throw new Error('Login de ' + c.nome + ': ' + r.status());
    c.pedir = pedirDe(c.ctx);
    c.p = await c.ctx.newPage();
    c.p.setDefaultTimeout(20000);
    c.p.on('pageerror', (e) => erros.push(c.nome + ': ' + e.message));
  }
  await c.p.goto(api.url + '/novo/' + rota, { waitUntil: 'load' });
  // Os alertas surgem sozinhos (a cada 30 s) e cobrem o canto da tela: ficam escondidos no teste.
  await c.p.addStyleTag({ content: '.ag-alertas { display: none; }' });
  await c.p.locator(esperado).first().waitFor();
  return c.p;
}
const { gestora, resp, fora } = contas;

/* ---------- Quem vê e quem mexe ---------- */
let g = await abrirComo(gestora);
const caixa = 'Fechar o caixa ' + MARCA, idCaixa = 'ag-' + MARCA;
await gestora.pedir('POST', '/agenda/compromissos', { id: idCaixa, grupoId, titulo: caixa, url: '', avaliacaoTipo: 'estrelas', pessoas: [{ id: resp.id, responsavel: true, ver: true, editar: false, concluir: true, excluir: false }] });
let p = await abrirComo(fora);
await p.locator('.ag-auto', { hasText: 'Todos' }).click();
ok(await p.locator('.ag-item', { hasText: caixa }).count() === 0, 'Quem não participa não vê o compromisso');
ok(await fora.pedir('POST', '/agenda/compromissos/' + idCaixa + '/conclusao', { concluida: true }, true) === 404, 'Nem conclui pela API');
p = await abrirComo(resp);
await p.locator('.ag-auto', { hasText: 'Atribuídos a mim' }).click();
await p.getByRole('button', { name: 'Abrir ' + caixa }).click();
let ed = p.getByRole('dialog', { name: 'Compromisso', exact: true });
await ed.waitFor();
ok(await ed.getByLabel(/^Título/).isDisabled() && await ed.getByRole('button', { name: /^(Salvar|Excluir)/ }).count() === 0, 'Sem "Editar": abre só para ver, sem salvar nem excluir');
await ed.locator('.janela-topo').getByRole('button', { name: 'Fechar' }).click();
await p.getByRole('checkbox', { name: 'Concluir ' + caixa }).click();
await p.locator('.ag-auto', { hasText: 'Concluídos' }).click();
await p.getByRole('button', { name: 'Abrir ' + caixa }).click();
ok((await ed.textContent()).includes('Sua autoavaliação') && !(await ed.textContent()).includes('Avaliação do gestor'), 'Concluiu; vê só a própria autoavaliação');

/* ---------- Avaliação ---------- */
const avaliar = async (pg, janela, nota, texto) => {
  await janela.getByRole('button', { name: 'Avaliar', exact: true }).click();
  const j = pg.getByRole('dialog', { name: 'Avaliar a execução' });
  await j.getByRole('button', { name: nota, exact: true }).click();
  if (texto) await j.getByLabel('Comentário').fill(texto);
  await j.getByRole('button', { name: 'Registrar avaliação' }).click();
  await j.waitFor({ state: 'hidden' });
};
await avaliar(p, ed, '★★★★★', 'fiz no horário');
await ed.getByText('fiz no horário').waitFor();
ok(await ed.getByRole('button', { name: 'Avaliar', exact: true }).count() === 0, 'A autoavaliação fica registrada e não muda');
g = await abrirComo(gestora, 'agenda?item=' + idCaixa);
ed = g.getByRole('dialog', { name: 'Editar compromisso' });
await avaliar(g, ed, '★★★');
await ed.getByText('★★★☆☆').first().waitFor();
ok((await ed.textContent()).includes('★★★★★'), 'A gestora compara: a dela (3) e a autoavaliação (5)');
ok(await ed.getByLabel('Tipo de avaliação').isDisabled(), 'Com nota, o tipo de avaliação não muda');

/* ---------- Lugar no mapa ---------- */
await ed.getByRole('button', { name: /^Local/ }).click();
const lugar = g.locator('dialog[open]').last();
await lugar.locator('.leaflet-container, .ag-mapa').first().waitFor();
await lugar.locator('.ag-mapa-busca input').fill('padaria');
await lugar.locator('.ag-mapa-busca').getByRole('button').click();
await lugar.locator('.ag-mapa-resultados button').first().click();
await lugar.locator('.janela-rodape').getByRole('button', { name: /Aplicar|Usar|Salvar/ }).click();
await ed.getByRole('button', { name: 'Salvar compromisso' }).click();
await ed.waitFor({ state: 'hidden' });
const salvo = (await gestora.pedir('GET', '/agenda')).compromissos.find((c) => c.id === idCaixa);
ok(salvo.localizacao && salvo.localizacao.lat === -21.77 && salvo.local.includes('Padaria de Teste'), 'Procurar o endereço marca o lugar no mapa: ' + salvo.local);

/* ---------- Novidade do servidor não atrapalha ---------- */
g = await abrirComo(gestora, 'agenda?lista=' + grupoId);
const campo = g.getByRole('textbox', { name: /^Novo compromisso/ });
await campo.fill('Texto pela metade');
await resp.pedir('POST', '/agenda/compromissos', { id: 'ag-novo-' + MARCA, grupoId, titulo: 'Novidade ' + MARCA, pessoas: [{ id: gestora.id, responsavel: true, ver: true, editar: true, concluir: true, excluir: false }] });
await g.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); });
await g.locator('.ag-item', { hasText: 'Novidade ' + MARCA }).waitFor({ timeout: 45000 });
ok(await campo.inputValue() === 'Texto pela metade', 'A novidade chega sozinha e não apaga o que se digita');
ok(await gestora.pedir('POST', '/agenda/compromissos', { id: 'ag-js-' + MARCA, grupoId, titulo: 'x', url: 'javascript:alert(1)' }, true) === 400, 'Endereço que não é http/https é recusado');

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações da Agenda com várias pessoas passaram.`);
