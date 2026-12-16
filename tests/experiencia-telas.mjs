// Contrato de experiência no servidor (0074, P-89) nas telas do site: DES - Contrato de Trabalho (contracts.js) grava os prazos pela API
// e DES - Período de Teste (React) mostra os prazos, o aviso de vencimento e o Resumo. A API é FINGIDA, com o contrato de
// servidor/api/src/dp/admissao.controller.ts (as regras e o banco estão em servidor/tests/integracao/dp-experiencia.test.ts). Confere:
// a experiência antiga do aparelho é descartada, o PUT leva a versão, o aviso segue o parâmetro, 4 larguras e sem erro de JavaScript.
// Dados fictícios. Uso: node tests/experiencia-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diaMais = (n) => { const d = new Date(HOJE + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const br = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const pessoa = (id, nome, experiencia) => ({
  id, nome, situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.444.777-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  admissao: { periodoTeste: null, completoEm: null, ativadoEm: '2026-11-01T10:00:00Z', desligamento: null, experiencia },
});
// Carla: 1ª etapa termina em 5 dias (dentro do aviso de 12). Davi: sem contrato.
const inicioCarla = diaMais(-40);
const colaboradores = [
  pessoa('e1', 'Carla Ficticia', { inicio: inicioCarla, primeiraEtapaDias: 45, prorrogacaoDias: 45, observacoes: '', versao: 3, atualizadoEm: '2026-12-01T10:00:00Z' }),
  pessoa('e2', 'Davi Ficticio', null),
];
const pedidos = [];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, avisoExperienciaDias: 12, colaboradores });

function atender(metodo, url, corpo) {
  const partes = url.pathname.split('/').filter(Boolean);
  if (partes[2] === 'colaboradores' && metodo === 'GET') return [200, { ok: true, data: lista() }];
  if (partes[2] === 'exames' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, exames: [] } }];
  pedidos.push({ metodo, caminho: url.pathname, corpo });
  const c = colaboradores.find((x) => x.id === partes[3]);
  if (c && partes[4] === 'experiencia' && metodo === 'PUT') {
    const antes = c.admissao.experiencia;
    if ((antes ? antes.versao : null) !== corpo.versao) return [409, { title: 'Versão antiga.', status: 409, code: 'EXPERIENCIA_VERSAO' }];
    if (corpo.primeiraEtapaDias + corpo.prorrogacaoDias > 90) return [400, { title: 'Passa de 90 dias.', status: 400, code: 'VALIDATION' }];
    const { versao, ...campos } = corpo;
    c.admissao.experiencia = { ...campos, versao: (versao || 0) + 1, atualizadoEm: new Date().toISOString() };
    return [200, { ok: true, data: lista() }];
  }
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; };

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  // O que o aparelho tinha antes da 0074: prazos e antecedência só aqui. Têm de ser descartados.
  await ctx.addInitScript((v) => { if (!localStorage.getItem('cicluz-contratos-v1')) localStorage.setItem('cicluz-contratos-v1', v); }, JSON.stringify({
    version: 1, models: [], versions: [], alertDays: 3,
    experience: { e2: { stage1Days: 30, stage2Days: 30, duration: '60', updatedAt: '2026-11-01T10:00:00Z', by: 'Alguém', history: [] } },
  }));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route(/\/api\/dp\/(colaboradores|exames)/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && window.showTrial && window.showContracts && window.CicluzExperienciaRegras);
  await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Davi Ficticio'));
  ok(await s.evaluate(() => window.CicluzPeople.avisoExperiencia() === 12 && window.CicluzPeople.byId('e1').experience?.versao === 3 && !window.CicluzPeople.byId('e2').experience),
    'a experiência e o aviso vêm do servidor; o aparelho não conta');

  // DES - Período de Teste (por etapas, 16/12/2026): o aviso no "Para fazer agora" da aba Períodos e os prazos na aba Contrato de experiência.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showTrial(); });
  const tela = s.locator('#trial-view');
  const fazer = tela.locator('section.compras-secao', { has: s.locator('h3', { hasText: 'Para fazer agora' }) });
  await fazer.waitFor();
  const aviso = fazer.getByRole('button', { name: /^Abrir o contrato de experiência de Carla Ficticia/ });
  ok((await aviso.count()) === 1 && (await aviso.innerText()).includes('A 1ª etapa vence em ' + br(diaMais(4))), 'o aviso de vencimento aparece no "Para fazer agora"');
  ok(await tela.locator('section.compras-secao', { has: s.locator('h3', { hasText: 'Contrato de experiência' }) }).isHidden(), 'os prazos ficam na outra aba');
  await tela.getByRole('tab', { name: 'Contrato de experiência' }).click();
  const secao = tela.locator('section.compras-secao', { has: s.locator('h3', { hasText: 'Contrato de experiência' }) });
  await secao.waitFor();
  const linha = secao.locator('.compras-linha');
  ok((await linha.count()) === 1 && /Carla Ficticia/.test(await linha.innerText()), 'a aba lista só quem tem contrato');
  ok((await secao.locator('table').count()) === 0, 'os prazos não são mais uma tabela');
  const texto = await linha.innerText();
  ok(texto.includes(br(diaMais(4))) && texto.includes('Vence em 4 dias') && texto.includes('1ª etapa'), 'prazos da 1ª etapa e a pílula do aviso: ' + texto.replace(/\s+/g, ' '));
  ok(/12 dias antes do fim/.test(await secao.innerText()), 'a nota cita o aviso do parâmetro (12 dias)');
  await tela.getByRole('tab', { name: 'Períodos' }).click();
  // Larguras: sem rolagem para o lado.
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `Período de Teste ${largura}px: sem rolagem para o lado (${sobra})`);
  }
  await s.setViewportSize({ width: 1024, height: 900 });

  // O atalho abre DES - Contrato de Trabalho na pessoa, com os dias lidos do servidor.
  await aviso.click();
  const ct = s.locator('#contracts-view');
  await ct.waitFor({ state: 'visible' });
  const valores = await ct.evaluate((v) => { const sel = v.querySelectorAll('select'); const n = [...v.querySelectorAll('input[type=number]')]; return { quem: sel[0].value, d1: n[0].value, d2: n[1].value }; });
  ok(valores.quem === 'e1' && valores.d1 === '45' && valores.d2 === '45', 'o atalho abre o contrato da pessoa com os dias do servidor: ' + JSON.stringify(valores));
  ok(/Situação da experiência: 1ª etapa até/.test(await ct.innerText()), 'o Contrato de Trabalho mostra a situação e não tem mais a lista de vencimentos');
  ok(!(await ct.getByLabel('Alertar quando faltarem (dias)').count()), 'a antecedência saiu do aparelho (vai pelo parâmetro do DP)');

  // Registrar o contrato de Davi: 30 + 30 a partir de hoje.
  await ct.getByLabel('Colaborador').selectOption('e2');
  ok(await ct.evaluate((v) => [...v.querySelectorAll('input[type=number]')][0].value === ''), 'o que o aparelho guardava para Davi não aparece');
  await ct.getByLabel('Data de início do contrato').fill(br(HOJE));
  await ct.getByLabel('Duração de referência').selectOption('60');
  await ct.getByLabel('1ª etapa (dias)').fill('30');
  await ct.getByLabel('Prorrogação (dias)').fill('30');
  await ct.getByRole('button', { name: 'Confirmar e salvar prazos' }).click();
  const dlg = s.locator('dialog[open]', { hasText: 'Confirmar os períodos?' });
  await dlg.getByRole('button', { name: 'Confirmar e salvar' }).click();
  await ct.getByText(/Prazos salvos: 1ª etapa até/).waitFor();
  const put = pedidos.at(-1);
  ok(put.metodo === 'PUT' && put.caminho === '/api/dp/colaboradores/e2/experiencia' && put.corpo.inicio === HOJE && put.corpo.primeiraEtapaDias === 30
    && put.corpo.prorrogacaoDias === 30 && put.corpo.versao === null, 'PUT com início, dias e versão nula (contrato novo): ' + JSON.stringify(put.corpo));
  ok(await s.evaluate(() => { const g = JSON.parse(localStorage.getItem('cicluz-contratos-v1')); return !('experience' in g) && !('alertDays' in g); }), 'o aparelho não guarda mais a experiência');

  // Passar de 90 dias: a tela recusa antes de ir ao servidor.
  const antes = pedidos.length;
  await ct.getByLabel('Duração de referência').selectOption('custom');
  await ct.getByLabel('1ª etapa (dias)').fill('60');
  await ct.getByLabel('Prorrogação (dias)').fill('31');
  await ct.getByRole('button', { name: 'Confirmar e salvar prazos' }).click();
  ok(/passa do limite legal de 90 dias/.test(await ct.innerText()) && pedidos.length === antes, 'acima de 90 dias a tela recusa sem chamar a API');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
