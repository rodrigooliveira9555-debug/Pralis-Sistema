// Dado de saúde só para o perfil DP (DP bloco 02): quem edita pessoas mas NÃO tem a permissão "Ver atestados, CID e exames" não lê exame
// nenhum (o site nem pede /api/dp/exames), e as telas dizem por quê em vez de mostrar listas vazias: DES - Emissão da Guia, DES - Resultado de Exames,
// DES - Período de Teste e o item do exame nos checklists da admissão e da demissão. A API é FINGIDA (contrato em
// servidor/api/src/dp/admissao.controller.ts; regra e log de acesso em servidor/tests/integracao/dp-saude.test.ts). 4 larguras e sem erro
// de JavaScript. Dados fictícios.
// Uso: node tests/saude-permissao-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const desligamento = { id: 'd2', situacao: 'andamento', iniciadoEm: '2026-12-01T10:00:00.000Z', dataDesligamento: null, observacoes: '', exameId: null, concluidoEm: null, canceladoEm: null, versao: 1 };
const pessoa = (id, nome, situacao, cpf, deslig = null) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: { periodoTeste: null, completoEm: null, ativadoEm: situacao === 'ativo' ? '2026-10-11T10:00:00Z' : null, desligamento: deslig },
});
const colaboradores = [pessoa('c1', 'Ana Teste', 'candidato', '52998224725'), pessoa('c2', 'Bruno Teste', 'ativo', '11144477735', desligamento)];
const pedidos = [];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: false, colaboradores });
const proibido = [403, { title: 'Exames e ASO são dado de saúde: precisam da permissão "Ver atestados, CID e exames".', status: 403, code: 'DP_SEM_ACESSO_SAUDE' }];

function atender(metodo, url) {
  const partes = url.pathname.split('/').filter(Boolean);
  pedidos.push({ metodo, caminho: url.pathname });
  if (partes[2] === 'colaboradores' && metodo === 'GET') return [200, { ok: true, data: lista() }];
  if (partes[2] === 'exames-cargo' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, avisoDias: 30, cargos: [] } }];
  if (partes[2] === 'exames') return proibido;
  if (partes[2] === 'checklist' && metodo === 'GET') return [200, { ok: true, data: { itens: [], responsaveis: [] } }];
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route(/\/api\/dp\/(colaboradores|exames|checklist)/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()));
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && window.showExams && window.CicluzPeople.get().people.some((x) => x.name === 'Bruno Teste'));

  ok(await s.evaluate(() => window.CicluzPeople.podeVerSaude() === false), 'o site sabe que este acesso não vê dado de saúde');
  ok(!pedidos.some((p) => p.caminho === '/api/dp/exames'), 'sem a permissão, o site nem pede os exames ao servidor');

  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showExams(); });
  const exames = s.locator('#exams-view');
  await exames.getByText('Seu acesso não inclui dado de saúde (exames e ASO).').first().waitFor();
  ok(true, 'DES - Emissão da Guia explica a falta da permissão no lugar da lista');
  await s.evaluate(() => { window.showExamsResult(); });
  await s.locator('#exams-result-view').getByText('Seu acesso não inclui dado de saúde (exames e ASO).').first().waitFor();
  ok(true, 'DES - Resultado de Exames também explica');

  await s.evaluate(() => { window.showTrial(); });
  await s.locator('#trial-view, .view.show').getByText(/Sem esse acesso, quem tem exame APTO não aparece/).first().waitFor();
  ok(true, 'DES - Período de Teste avisa que os APTO não aparecem');

  // Abre sem devolver a promessa da tela ao Playwright (no runner ela chegou a ser coletada antes de voltar); espera a leitura acabar.
  await s.evaluate(() => { window.showAdmission({ personId: 'c1' }); });
  const adm = s.locator('#admission-view');
  await s.waitForFunction(() => !document.querySelector('#admission-view [role=status]').textContent);
  await adm.locator('.dp-checklist .compras-linha', { hasText: 'Exame Admissional APTO' }).first().waitFor();
  ok(/Sem acesso a dado de saúde/.test(await adm.locator('.dp-checklist .compras-linha', { hasText: 'Exame Admissional APTO' }).first().innerText()), 'checklist da admissão: o exame aparece como "Sem acesso a dado de saúde"');

  await s.evaluate(() => { window.showDismissal({ personId: 'c2' }); });
  const dem = s.locator('#dismissal-view');
  await s.waitForFunction(() => !document.querySelector('#dismissal-view [role=status]').textContent);
  await dem.locator('.dp-checklist .compras-linha', { hasText: 'Exame Demissional' }).first().waitFor();
  ok(/Sem acesso a dado de saúde/.test(await dem.locator('.dp-checklist .compras-linha', { hasText: 'Exame Demissional' }).first().innerText()), 'checklist da demissão: o exame aparece como "Sem acesso a dado de saúde"');

  ok(!pedidos.some((p) => p.caminho === '/api/dp/exames'), 'em nenhuma tela o site pediu os exames');
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px: sem rolagem para o lado (${sobra})`);
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
