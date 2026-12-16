// Painéis de DES - Ocorrências e DES - Tipos de Ocorrência (10/12/2026, pedido do Marco: telas do DP "mais ricas, profissionais e fáceis
// de usar"). A API é FINGIDA, com o contrato de servidor/shared/src/dp/ocorrencias.ts (o catálogo vem de
// tests/ocorrencias-catalogo-fingido.mjs). Confere: resumo do mês por nível, atestados pendentes (vencido em âmbar), reincidência pela
// escada com a próxima medida, o aviso das medidas sem nível, o histórico da pessoa (Ver abre os detalhes da tela; "Nova ocorrência
// para …" abre o formulário com a pessoa), nenhum dado médico no painel; nos Tipos, o resumo (sem nível e repetidos), os grupos A–E com
// a escada e "Ver a escada" abrindo o painel da escada; 390/768/1024/1440, claro e escuro, sem rolagem lateral e sem erro de
// JavaScript. Desde 16/12/2026 a tela de Ocorrências é React com abas: os atestados pendentes ficam na aba Ocorrências, o resumo do
// mês e a reincidência em "Resumo do mês" e o histórico em "Por pessoa". Dados fictícios.
// Uso: node tests/ocorrencias-painel-telas.mjs [pasta-dos-prints]
import { mkdirSync } from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { catalogoFingido } from './ocorrencias-catalogo-fingido.mjs';

const PASTA = process.argv[2] || '';
if (PASTA) mkdirSync(PASTA, { recursive: true });
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const menosDias = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') - n * 864e5).toISOString().slice(0, 10);
const cat = catalogoFingido({ hoje: HOJE });
const agoraISO = () => new Date().toISOString();
const L = (id, tipo, grupo, nivel, categoriaId, categoriaNome, subcategoriaNome) => ({ id, tipo, grupo, nivel, categoriaId, categoriaNome, subcategoriaId: 's-' + id, subcategoriaNome, documentoId: 'none', exigeDp: false, exigeJuridico: false, orientacao: null, ativo: true, versao: 1, atualizadoEm: agoraISO() });
cat.linhas.push(
  L('adv-atraso', 'advertencia', 'A', 'leve', 'cat-pont', 'Pontualidade', 'Atraso'),
  L('sus-atraso', 'suspensao', 'A', 'leve', 'cat-pont', 'Pontualidade', 'Atraso'),
  // Mesmo tipo, categoria e subcategoria pelo nome, com outro código (como os repetidos de produção): conta em "Repetidos".
  L('adv-atraso-2', 'advertencia', 'A', 'leve', 'cat-pont-2', 'Pontualidade', 'Atraso'),
  L('adv-cracha', 'advertencia', 'C', null, 'cat-hig', 'Apresentação e Higiene', 'Ausência de crachá'),
  L('falta-saude', 'falta_justificada', 'E', 'registro', 'cat-saude', 'Saúde', 'Consulta'),
);
const colaboradores = [
  { id: 'c1', nome: 'Ana Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null, contato: { cpfMascarado: '•••.982.247-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' }, cpf: null, admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null } },
  { id: 'c2', nome: 'Bia Teste', situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null, contato: { cpfMascarado: '•••.111.111-••', whatsapp: '32999990002', email: null, nascimento: '1991-05-10' }, cpf: null, admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null } },
];
const o = (id, colaboradorId, tipo, data, situacao, linha, extra = {}) => ({ id, colaboradorId, tipo, data, dias: null, matrizLinhaId: linha?.id ?? null, matrizCategoriaId: linha?.categoriaId ?? null, matrizSubcategoriaId: linha?.subcategoriaId ?? null, categoriaNome: linha?.categoriaNome ?? null, subcategoriaNome: linha?.subcategoriaNome ?? null, documentoNome: null, situacao, comunicado: true, motivo: null, observacao: null, avisoEm: null, avisoCanal: null, avisoMensagemId: null, entradaPrevista: null, excecaoGrave: false, excecaoJustificativa: null, atestadoCienciaEm: null, atestadoCienciaCanal: null, atestadoPrazoEm: null, atestadoEntregueEm: null, temDadosMedicos: false, dadosMedicos: null, historico: [{ de: null, para: situacao, por: 'Marco', em: agoraISO() }], versao: 1, criadoEm: agoraISO(), atualizadoEm: agoraISO(), ...extra });
const [adv, sus, , cracha, saude] = cat.linhas;
const srv = [
  o('o1', 'c1', 'advertencia', menosDias(HOJE, 40), 'registrado', adv),
  o('o2', 'c1', 'suspensao', menosDias(HOJE, 3), 'registrado', sus, { dias: 1 }),
  o('o3', 'c2', 'advertencia', HOJE, 'registrado', cracha),
  // Falta com atestado prometido: um no prazo, um vencido (e o CID, que o painel nunca mostra).
  o('o4', 'c1', 'falta_injustificada', HOJE, 'pendente', null, { dias: 1, atestadoCienciaEm: HOJE + 'T07:00', atestadoCienciaCanal: 'whatsapp', atestadoPrazoEm: '2099-12-31T07:00' }),
  o('o5', 'c2', 'falta_injustificada', menosDias(HOJE, 5), 'pendente', null, { dias: 1, atestadoCienciaEm: menosDias(HOJE, 5) + 'T07:00', atestadoCienciaCanal: 'ligacao', atestadoPrazoEm: menosDias(HOJE, 3) + 'T07:00' }),
  o('o6', 'c2', 'falta_justificada', HOJE, 'justificada', saude, { temDadosMedicos: true, dadosMedicos: { clinica: 'Clínica Fictícia', cid: 'Z99.9', medico: 'Dr. Fictício', crm: '1-MG' } }),
  o('o7', 'c1', 'advertencia', menosDias(HOJE, 2), 'cancelado', adv),
];
const estado = () => ({ podeEditar: true, podeVerSaude: true, podeFormalizar: true, ocorrencias: srv });

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; };
const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
await ctx.addInitScript((sessao) => sessionStorage.setItem('cicluz-sync-aba', sessao), JSON.stringify(SESSAO_LOCAL));
const s = await ctx.newPage();
s.on('pageerror', (e) => erros.push(e.message));
await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
const json = (r, data) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });
await s.route('**/api/dp/postos', (r) => json(r, { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } }));
await s.route('**/api/dp/colaboradores', (r) => json(r, { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores }));
await s.route(/\/api\/dp\/ocorrencias/, async (r) => {
  const req = r.request();
  const url = new URL(req.url());
  if (url.pathname.startsWith('/api/dp/ocorrencias-catalogo')) {
    const [status, corpo] = cat.atender(req.method(), url.pathname, req.postDataJSON() ?? {});
    return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  }
  if (req.method() === 'GET') return json(r, estado());
  return r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }) });
});
await s.goto(site.url, { waitUntil: 'load' });
await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Ana Teste'));
await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showOccurrences(); });
// Os painéis ficam nas abas; todos montados, só o da aba aberta à vista.
const textoDosPaineis = () => [...document.querySelectorAll('#occurrences-view .dp-painel')].map((p) => p.textContent).join(' ');
await s.waitForFunction((f) => new Function('return ' + f)()().includes('Reincidência') && window.CicluzOccurrenceCatalog.estado(), textoDosPaineis.toString());
await s.waitForFunction((f) => new Function('return ' + f)()().includes('Próxima'), textoDosPaineis.toString());
const aba = (nome) => s.locator('#occurrences-view').getByRole('tab', { name: nome, exact: true }).click();
const painel = s.locator('#occurrences-view [role=tabpanel]:not([hidden]) .dp-painel');

// ---------- Ocorrências ----------
await aba('Resumo do mês');
const texto = await painel.innerText();
const mes = HOJE.slice(0, 7);
ok(/Resumo de \w+ de \d{4}/.test(texto), 'resumo do mês com o nome do mês');
const doMes = srv.filter((x) => x.data.slice(0, 7) === mes && x.situacao !== 'cancelado').length;
const secao = (titulo) => painel.locator('.compras-secao').filter({ has: s.locator('h3', { hasText: titulo }) });
ok((await secao('Resumo de').locator('.compras-linha').first().innerText()).includes(String(doMes)), `ocorrências no mês = ${doMes} (cancelada fora)`);
ok(/Leve \d+ · Médio 0 · Grave 0/.test(texto), 'medidas por nível (Leve · Médio · Grave)');
ok(/Ver os \d/.test(texto), 'sem nível no catálogo com o atalho para os Tipos');
await aba('Ocorrências');
const atestados = secao('Atestados pendentes');
ok((await atestados.locator('.compras-contagem').innerText()) === '2', 'dois atestados pendentes na contagem');
ok((await atestados.innerText()).includes('Vencido') && (await atestados.innerText()).includes('prazo venceu em'), 'atestado vencido marcado');
ok((await atestados.locator('.compras-linha').first().innerText()).includes('Bia Teste'), 'o vencido (prazo mais antigo) vem primeiro');
await aba('Resumo do mês');
const reinc = secao('Reincidência');
const rt = await reinc.innerText();
ok(rt.includes('Ana Teste') && rt.includes('2 medidas') && rt.includes('Próxima: Suspensão de 1 a 2 dias'), 'reincidência da Ana: 2 medidas, próxima suspensão de 1 a 2 dias (cancelada não conta)');
ok((await reinc.locator('.compras-alerta-texto').count()) >= 1, 'reincidente (2 ou mais) em âmbar');
ok(rt.includes('1 medida disciplinar está em cadastro sem nível'), 'aviso da medida em cadastro sem nível');
const todos = await s.evaluate((f) => new Function('return ' + f)()(), textoDosPaineis.toString());
ok(!todos.includes('Z99.9') && !todos.includes('Clínica Fictícia') && !todos.includes('Dr. Fictício') && !texto.includes('Z99.9') && !texto.includes('Clínica Fictícia') && !texto.includes('Dr. Fictício'), 'nenhum dado médico no painel');

// Histórico da pessoa
await aba('Por pessoa');
const hist = secao('Histórico da pessoa');
await hist.getByLabel('Colaborador do histórico').selectOption('c1');
const ht = await hist.innerText();
ok(ht.includes('3 ocorrências ativas') && ht.includes('2 disciplinares') && ht.includes('1 cancelada'), 'números do histórico da Ana');
ok((await hist.locator('[role=listitem]').count()) === 4, 'as 4 ocorrências da Ana, canceladas incluídas');
ok((await hist.locator('[role=listitem]').first().innerText()).includes('Falta injustificada'), 'da mais recente à mais antiga');
await hist.locator('[role=listitem]').first().getByRole('button', { name: /Ver a ocorrência/ }).click();
await s.waitForSelector('dialog[open]');
ok((await s.locator('dialog[open]').last().innerText()).includes('Editar ocorrência'), 'Ver abre a ocorrência na própria tela, com o que fazer com ela');
await s.keyboard.press('Escape');
await s.waitForFunction(() => !document.querySelector('dialog[open]'));
await hist.getByRole('button', { name: 'Nova ocorrência para Ana Teste' }).click();
await s.waitForSelector('dialog[open]');
ok(await s.evaluate(() => [...document.querySelectorAll('dialog[open] select')].some((x) => x.selectedOptions[0]?.textContent.includes('Ana Teste'))), 'Nova ocorrência para … abre o formulário com a pessoa');
await s.keyboard.press('Escape');
await s.waitForFunction(() => !document.querySelector('dialog[open]'));
// Setas da ponta mudam o mês do resumo (e voltam).
await aba('Resumo do mês');
const tituloMes = () => secao('Resumo de').locator('h3').innerText();
const antes = await tituloMes();
await secao('Resumo de').getByRole('button', { name: 'Mês anterior' }).click();
ok((await tituloMes()) !== antes, 'seta muda o mês do resumo');
await secao('Resumo de').getByRole('button', { name: 'Próximo mês' }).click();
ok((await tituloMes()) === antes, 'e volta ao mês atual');

const sobra = () => s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
async function larguras(nome, seletor) {
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 900 });
      await s.waitForTimeout(80);
      ok((await sobra()) <= 0, `${nome}: ${largura}px, ${escuro ? 'escuro' : 'claro'}, sem rolagem para o lado (${await sobra()})`);
      if (PASTA) await s.locator(seletor).screenshot({ path: `${PASTA}/${nome}-${largura}-${escuro ? 'escuro' : 'claro'}.png` });
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1024, height: 900 });
}
for (const [nome, chave] of [['Ocorrências', 'ocorrencias'], ['Resumo do mês', 'mes'], ['Por pessoa', 'pessoa']]) {
  await aba(nome);
  await larguras('ocorrencias-' + chave, '#occurrences-view');
}

// Teclado: as abas trocam pelas setas; o seletor do histórico e as setas do mês chegam pelo Tab.
await s.locator('#occurrences-view').getByRole('tab', { name: 'Por pessoa', exact: true }).focus();
await s.keyboard.press('ArrowLeft');
ok((await s.locator('#occurrences-view [role=tab][aria-selected=true]').innerText()).includes('Resumo do mês'), 'seta para a esquerda vai à aba anterior');
const focaveis = await s.evaluate(() => [...document.querySelectorAll('#occurrences-view .dp-painel :is(button, select)')].every((n) => n.tabIndex >= 0 && !n.disabled));
ok(focaveis, 'botões e seletor do painel alcançáveis pelo teclado');

// ---------- Tipos de Ocorrência ----------
await s.evaluate(() => window.showOccurrenceCatalog());
await s.waitForFunction(() => document.querySelector('#occurrence-catalog-view .dp-painel')?.textContent.includes('Grupo A'));
const tipos = s.locator('#occurrence-catalog-view .dp-painel');
const tt = await tipos.innerText();
const linhaResumo = async (titulo) => (await tipos.locator('.compras-linha').filter({ hasText: new RegExp('^\\s*' + titulo) }).first().innerText());
ok((await linhaResumo('Sem nível')).includes('1'), 'resumo: 1 sem nível');
ok((await linhaResumo('Repetidos')).includes('1'), 'resumo: 1 repetido (mesmo nome, outro código)');
ok(tt.includes('Grupo A · Disciplina e pontualidade') && tt.includes('Grupo E · Registros sem punição'), 'um quadro por grupo A–E');
ok(tt.includes('Escada Leve (6 meses)') && tt.includes('Comunicado formal → Advertência escrita → Suspensão de 1 a 2 dias'), 'escada do nível usado no grupo, com o período');
ok(tt.includes('Sem escada'), 'grupo E sem escada');
ok(tt.includes('Pontualidade') && tt.includes('Advertência, Suspensão'), 'categoria pelo nome com os tipos');
ok((await tipos.getByRole('button', { name: 'Ver o passo a passo' }).getAttribute('aria-expanded')) === 'false', 'como funciona recolhido quando já há cadastro');
await tipos.getByRole('button', { name: 'Ver o passo a passo' }).click();
await tipos.getByRole('button', { name: 'Ver a escada' }).click();
ok((await s.locator('#rules-toggle').getAttribute('aria-expanded')) === 'true', 'Ver a escada abre o painel da escada');
await larguras('tipos', '#occurrence-catalog-view .dp-painel');

ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
await navegador.close();
site.servidor.close();
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
