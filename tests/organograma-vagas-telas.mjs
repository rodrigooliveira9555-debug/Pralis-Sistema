// DES - Organograma Multifuncional: vincular um cargo num setor COM as vagas previstas e gravar (bug de 11/12/2026: a regex das
// vagas estava sem a barra invertida, /^d{1,2}$/, e recusava qualquer número; o cargo não gravava). Confere 12 vagas gravadas,
// vagas vazias recusadas com o aviso, a edição para 0 e que o posto gravado no cadastro Área / Setor tem as vagas. Também o nome do
// horário de funcionamento criado por código (a mesma falta da barra, em /s+/g). Dados fictícios.
// Uso: node tests/organograma-vagas-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const ARVORE = [{ id: 'a1', identityMode: 'text', sigla: 'OPE', name: 'Operação de Loja', color: '#2563eb', children: [
  { id: 's1', identityMode: 'text', sigla: 'CAI', name: 'Caixa Teste', children: [] }] }];
const JORNADAS = {
  version: 1, shifts: [], scales: [], exceptions: [], sets: [], holidays: [], dayLog: [], days: {}, links: [],
  jornadas: [{ id: 'hr-1', name: 'Manhã Teste', type: 'Dias fixos da semana', active: true, notes: '', unitIds: [], createdAt: '2026-11-28T10:00:00.000Z', history: [],
    padrao: { start: '08:00', end: '17:00' }, dias: {},
    modelo: { nome: 'Manhã Teste', sigla: 'MT', escala: '5x2', dias: ['1', '2', '3', '4', '5'], entrada: '08:00', saida: '17:00', intervaloInicio: '12:00', intervaloMin: 60, cargaSemanal: 40, porDia: {} } }],
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([s, arvore, jornadas]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!sessionStorage.getItem('semeado')) {
      localStorage.setItem('cicluz-location-tree-v1', arvore);
      localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'teste', added: 0 }));
      localStorage.setItem('cicluz-horario-novo-migrado-v1', '2026-11-28T10:00:00.000Z');
      localStorage.setItem('cicluz-jornadas-v1', jornadas);
      sessionStorage.setItem('semeado', '1');
    }
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify(ARVORE), JSON.stringify(JORNADAS)]);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzOrganogramaMultifuncional && window.CicluzLocationTree && typeof jobsCurrent === 'function');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzOrganogramaMultifuncional.abrir(); });
  const tela = s.locator('#des-organograma-multifuncional');
  await tela.waitFor();
  await tela.getByText('Caixa Teste', { exact: true }).click();
  await tela.getByRole('button', { name: 'Vincular cargo' }).first().click();
  const janela = s.locator('dialog[open]');
  await janela.waitFor();
  ok((await janela.locator('h2').innerText()) === 'Vincular cargo em Caixa Teste', 'janela Vincular cargo do setor');

  // Cargo (do cadastro de Cargos), o horário e as vagas.
  await janela.getByRole('button', { name: 'Cargo', exact: true }).click();
  const cargo = janela.getByRole('radio').first();
  const nomeDoCargo = (await cargo.innerText()).split('\n')[0].trim();
  await cargo.click();
  await janela.getByRole('checkbox', { name: /Manhã Teste/ }).check();
  const vagas = janela.getByRole('textbox', { name: 'Vagas previstas' });
  const salvar = () => janela.locator('button[type=submit]', { hasText: 'Salvar' }).click();
  const postos = () => s.evaluate(() => window.CicluzLocationTree.postosDe('s1').map((p) => ({ cargoId: String(p.cargoId), horarioId: p.horarioId, vagas: p.vagas })));

  // Vazio: recusa com o aviso e não grava.
  await vagas.fill('');
  await salvar();
  ok(await janela.getByText('Informe as vagas previstas: um número de 0 a 99.').isVisible(), 'vagas vazias: aviso e a janela continua aberta');
  ok((await postos()).length === 0, 'vagas vazias: nada gravado');

  // 12 vagas: grava (antes do conserto, /^d{1,2}$/ recusava qualquer número).
  await vagas.fill('12');
  await salvar();
  await janela.waitFor({ state: 'detached' }).catch(() => {});
  let gravados = await postos();
  ok(gravados.length === 1 && gravados[0].vagas === 12 && gravados[0].horarioId === 'hr-1', 'cargo gravado no setor com 12 vagas e o horário: ' + JSON.stringify(gravados));
  ok(!(await s.locator('dialog[open]').count()), 'a janela fecha depois de gravar');
  const visivel = (l) => l.waitFor({ timeout: 5000 }).then(() => true, () => false);
  ok(await s.waitForFunction(() => /0 de 12 vagas/.test(document.querySelector('#des-organograma-multifuncional').innerText), null, { timeout: 5000 }).then(() => true, () => false), 'o organograma mostra "0 de 12 vagas" no cargo (' + nomeDoCargo + ')');

  // Editar o mesmo cargo para 0 vagas: também grava (0 é válido).
  const linhaDoCargo = tela.getByText(nomeDoCargo, { exact: true }).first();
  if (await visivel(linhaDoCargo)) {
    await linhaDoCargo.click();
    const editar = tela.getByRole('button', { name: 'Editar cargo' }).first();
    await editar.click();
    const j2 = s.locator('dialog[open]');
    await j2.getByRole('textbox', { name: 'Vagas previstas' }).fill('0');
    await j2.locator('button[type=submit]', { hasText: 'Salvar' }).click();
    await j2.waitFor({ state: 'detached' }).catch(() => {});
    gravados = await postos();
    ok(gravados.length === 1 && gravados[0].vagas === 0, 'editar para 0 vagas grava: ' + JSON.stringify(gravados));
  } else ok(false, 'linha do cargo no organograma para editar');

  // Mesmo bug em outro lugar: o nome do horário de funcionamento criado por código tirava a letra "s" (/s+/g) em vez de juntar os espaços.
  const criado = await s.evaluate(() => window.CicluzHorarioFuncionamento.criarHorario({ nome: '  Caixas   PDV  Teste ', sigla: 'CXT', faixas: [{ dias: ['1'], abre: '06:00', fecha: '20:00' }] }));
  ok(criado.ok && criado.item.nome === 'Caixas PDV Teste', 'horário criado por código: espaços juntados, letras "s" mantidas: ' + JSON.stringify(criado.ok ? criado.item.nome : criado));

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `${falhas} falha(s).` : 'Tudo certo.');
process.exit(falhas ? 1 : 0);
