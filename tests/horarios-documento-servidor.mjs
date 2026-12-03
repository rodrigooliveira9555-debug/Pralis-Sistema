// DES - Horários e Escalas (DP bloco 03a): os MODELOS de horário/escala saem de cicluz-jornadas-v1 (só no aparelho) para
// cicluz-horarios-v1 (vai ao servidor). Confere no navegador, com dois aparelhos (dois contextos = dois localStorage):
// separação dos documentos, cópia antiga congelada, junção pelo id (o do documento vence) e documento ilegível sem gravação.
// Dados fictícios. Uso: node tests/horarios-documento-servidor.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const { servidor, url } = await iniciar();
const navegador = await abrirNavegador();
const erros = [];
let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const PESSOAS = 'cicluz-jornadas-v1';
const MODELOS = 'cicluz-horarios-v1';
const modelo = (id, nome, ativo = true) => ({
  id, name: nome, type: 'Dias fixos da semana', active: ativo, notes: '', unitIds: [], createdAt: '2026-11-28T10:00:00.000Z', history: [],
  padrao: { start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' },
  dias: { 1: { start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' } },
  modelo: { nome, sigla: 'T', escala: '5x2', dias: ['1'], entrada: '08:00', saida: '17:00', intervaloInicio: '12:00', intervaloMin: 60, porDia: {}, cargaSemanal: 8 },
});
const pessoas = (jornadas, extra = {}) => ({
  version: 1, shifts: [], scales: [], jornadas, exceptions: [], sets: [], holidays: [], dayLog: [], days: { 'p-1|2026-12-01': 'anotação de teste' },
  links: [{ id: 'l-1', personId: 'p-1', kind: 'jornada', modelId: jornadas[0]?.id ?? 'x', from: '2026-12-01', to: null }],
  ...extra,
});

// Um "aparelho": contexto novo com o localStorage semeado antes de o site carregar.
async function aparelho(semente) {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript(([s, itens]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    if (!sessionStorage.getItem('semeado')) {
      for (const [k, v] of Object.entries(itens)) localStorage.setItem(k, v);
      sessionStorage.setItem('semeado', '1');
    }
  }, [JSON.stringify(SESSAO_LOCAL), semente]);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof menuBack === 'function' && window.CicluzJornada);
  return { ctx, p };
}
const ler = (p, chave) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), chave);
const ids = (lista) => (lista || []).map((x) => x.id).sort();
// Sem a conversão automática dos horários de exemplo: só o que o teste semeou.
const MIGRADO = { 'cicluz-horario-novo-migrado-v1': '2026-11-28T10:00:00.000Z' };

try {
  // 1) Aparelho A, só com o documento antigo: os modelos sobem para o documento novo, sem dado de pessoa.
  const a = await aparelho({ ...MIGRADO, [PESSOAS]: JSON.stringify(pessoas([modelo('hr-a1', 'Manhã A')])) });
  let doc = await ler(a.p, MODELOS);
  ok(doc && ids(doc.jornadas).join() === 'hr-a1', 'A: o modelo do aparelho entrou em cicluz-horarios-v1');
  ok(doc && !('links' in doc) && !('days' in doc) && !('sets' in doc) && !('exceptions' in doc), 'A: o documento dos modelos não leva vínculo, anotação nem exceção');
  ok(Object.keys(doc || {}).sort().join() === 'jornadas,scales,shifts,version', 'A: só version, jornadas, shifts e scales');

  // 2) Novo modelo e desativação gravam no documento novo; a cópia em cicluz-jornadas-v1 fica congelada.
  const salvo = await a.p.evaluate(() => window.CicluzJornada.salvarModelo(
    { id: 'hr-a2', ativo: true, nome: 'Tarde A', sigla: 'TA', escala: '5x2', dias: ['1', '2'], entrada: '13:00', saida: '22:00', intervaloInicio: '17:00', intervaloMin: 60, porDia: {}, cargaSemanal: 16 },
    { name: 'Tarde A', type: 'Dias fixos da semana', padrao: { start: '13:00', end: '22:00', breakStart: '17:00', breakEnd: '18:00' }, dias: { 1: {}, 2: {} } }));
  const desativado = await a.p.evaluate(() => window.CicluzJornada.alternarAtivo('hr-a1'));
  doc = await ler(a.p, MODELOS);
  let antigo = await ler(a.p, PESSOAS);
  ok(salvo && desativado, 'A: salvar e desativar respondem que gravaram');
  ok(ids(doc.jornadas).join() === 'hr-a1,hr-a2' && doc.jornadas.find((j) => j.id === 'hr-a1').active === false, 'A: modelo novo e desativação no documento novo');
  ok(ids(antigo.jornadas).join() === 'hr-a1' && antigo.jornadas[0].active === true, 'A: a cópia antiga dos modelos ficou como estava');
  ok(antigo.links.length === 1 && antigo.days['p-1|2026-12-01'] === 'anotação de teste', 'A: vínculos e anotações seguem no documento do aparelho');

  // 3) Vincular pessoa mexe só no documento do aparelho; o dos modelos não muda (não sobe à toa).
  const textoAntes = await a.p.evaluate((k) => localStorage.getItem(k), MODELOS);
  ok(await a.p.evaluate(() => window.CicluzJornada.vincularHorario('p-2', 'hr-a2')), 'A: vincular pessoa grava');
  antigo = await ler(a.p, PESSOAS);
  ok(antigo.links.some((l) => l.personId === 'p-2' && l.modelId === 'hr-a2'), 'A: o vínculo novo está no documento do aparelho');
  ok((await a.p.evaluate((k) => localStorage.getItem(k), MODELOS)) === textoAntes, 'A: o documento dos modelos não foi regravado');
  const docA = await a.p.evaluate((k) => localStorage.getItem(k), MODELOS);
  await a.ctx.close();

  // 4) Aparelho B: recebeu do servidor o documento de A e tem modelos seus (um deles é cópia velha de hr-a1, ainda ativa).
  const b = await aparelho({ ...MIGRADO, [MODELOS]: docA, [PESSOAS]: JSON.stringify(pessoas([modelo('hr-b1', 'Noite B'), modelo('hr-a1', 'Manhã A (cópia velha)')])) });
  const vistos = await b.p.evaluate(() => window.CicluzJornada.get().jornadas.map((j) => ({ id: j.id, active: j.active, name: j.name })));
  doc = await ler(b.p, MODELOS);
  ok(ids(vistos).join() === 'hr-a1,hr-a2,hr-b1', 'B: a tela vê os modelos de A e os de B juntos');
  ok(ids(doc.jornadas).join() === 'hr-a1,hr-a2,hr-b1', 'B: o modelo só de B entrou no documento que vai ao servidor');
  const a1 = vistos.find((j) => j.id === 'hr-a1');
  ok(a1.active === false && a1.name === 'Manhã A', 'B: no mesmo id, o documento do servidor vence a cópia velha do aparelho');
  ok((await b.p.evaluate(() => { const J = window.CicluzJornada, l = J.current('p-1', 'jornada', '2026-12-03'); return l && J.get().jornadas.find((j) => j.id === l.modelId)?.name; })) === 'Noite B', 'B: o vínculo de B continua achando o modelo dele');
  await b.ctx.close();

  // 5) Documento dos modelos ilegível: a tela não grava nada por cima.
  const c = await aparelho({ ...MIGRADO, [MODELOS]: JSON.stringify({ version: 2, jornadas: [] }), [PESSOAS]: JSON.stringify(pessoas([modelo('hr-c1', 'C')])) });
  const gravou = await c.p.evaluate(() => window.CicluzJornada.alternarAtivo('hr-c1'));
  ok(gravou === false, 'C: com o documento ilegível, gravar responde que não gravou');
  ok((await ler(c.p, MODELOS)).version === 2 && (await ler(c.p, PESSOAS)).jornadas[0].active === true, 'C: nenhum dos dois documentos mudou');
  await c.ctx.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
