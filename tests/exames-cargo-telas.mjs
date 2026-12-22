// Exames por cargo e vencimento do exame (DP bloco 06) em DES - Tipos de Exame, aba Por cargo, e na guia.
// A API é FINGIDA, com o contrato de servidor/api/src/dp/admissao.controller.ts (regras e banco em
// servidor/tests/integracao/dp-exames-cargo.test.ts). Confere: a seção lista os cargos com a periodicidade e a sugestão; editar grava
// com a versão e recusa periodicidade fora de 1–60; a guia nova traz marcada a sugestão do cargo da pessoa; o Vencimento por
// colaborador segue o vencimento do servidor e a antecedência dos Parâmetros; a Configuração GP não guarda mais a antecedência;
// 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/exames-cargo-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { fingirTiposDeExame } from './tipos-exame-fingido.mjs';

// Dia local, como o site (U.today()); em UTC, depois das 21h de Brasília o teste já estaria no dia seguinte.
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diaMais = (n) => { const d = new Date(HOJE + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const br = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const agora = () => new Date().toISOString();
const posto = (cargoId) => ({ postoId: 'p-' + cargoId, inicio: '2026-10-01', localNome: 'Padaria', posto: { id: 'p-' + cargoId, localId: 's1', cargoId, cargoNome: 'Cargo', horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 1 } });
const pessoa = (id, nome, cpf, postoAtual) => ({
  id, nome, situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: postoAtual,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
});
const colaboradores = [
  pessoa('c1', 'Ana Teste', '52998224725', posto('ref:0')),
  pessoa('c2', 'Bruno Teste', '11144477735', null),
  pessoa('c3', 'Caio Teste', '39053344705', null),
];
const dadosExame = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exame = (id, colaboradorId, data, venceEm) => ({ id, colaboradorId, tipo: 'admissional', agenda: 'realizado', data, hora: '08:00', resultado: 'apto', resultadoEm: data + 'T12:00:00.000Z', venceEm, versao: 2, criadoEm: '2025-12-01T10:00:00.000Z', atualizadoEm: agora(), dados: dadosExame });
const exames = [
  exame('ex1', 'c1', diaMais(-355), diaMais(10)), // a vencer (dentro de 30 dias)
  exame('ex2', 'c2', diaMais(-370), diaMais(-5)), // vencido
  exame('ex3', 'c3', diaMais(-200), diaMais(90)), // em dia
];
const porCargo = new Map([['ref:0', { cargoChave: 'ref:0', periodicidadeMeses: 12, complementares: ['Audiometria', 'Hemograma'], observacao: 'PCMSO 2026', versao: 1, atualizadoEm: agora() }]]);
const pedidos = [];
const lista = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });
const erro = (status, code, title) => [status, { title, status, code }];
const resposta = () => ({ hoje: HOJE, avisoDias: 30, cargos: [...porCargo.values()] });

function atender(metodo, url, corpo) {
  const partes = url.pathname.split('/').filter(Boolean); // api, dp, colaboradores|exames|exames-cargo, chave?
  if (partes[2] === 'colaboradores' && metodo === 'GET') return [200, { ok: true, data: lista() }];
  if (partes[2] === 'exames' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, exames } }];
  if (partes[2] === 'exames-cargo' && metodo === 'GET') return [200, { ok: true, data: resposta() }];
  pedidos.push({ metodo, caminho: url.pathname, corpo });
  if (partes[2] === 'exames-cargo' && metodo === 'PUT') {
    const chave = decodeURIComponent(partes[3]), antes = porCargo.get(chave);
    if ((antes ? antes.versao : null) !== corpo.versao) return erro(409, 'EXAMES_CARGO_VERSAO', 'Outro aparelho mudou os exames deste cargo agora.');
    const { versao, ...campos } = corpo;
    porCargo.set(chave, { cargoChave: chave, ...campos, versao: (versao || 0) + 1, atualizadoEm: agora() });
    return [200, { ok: true, data: resposta() }];
  }
  return erro(404, 'NOT_FOUND', 'Rota não fingida.');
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
  await fingirTiposDeExame().ligar(s);
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }) }));
  await s.route(/\/api\/dp\/(colaboradores|exames)/, async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()), req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && window.showExams && window.CicluzExamesCargo && window.CicluzPeople.get().exams.length === 3);
  await s.waitForFunction(() => window.CicluzExamesCargo.aviso() === 30);
  const [c0, c1] = await s.evaluate(() => ['ref:0', 'ref:1'].map((k) => jobsCurrent().find((e) => e.id === k).j.nome)); // eslint-disable-line no-undef

  // Vencimento do servidor e antecedência dos Parâmetros em DES - Resultado de Exames.
  ok(await s.evaluate(() => window.CicluzPeople.byId('c1') && window.CicluzPeople.get().exams.find((e) => e.id === 'ex1').dueAt !== ''), 'o vencimento (venceEm) vem do servidor');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showExamsResult(); });
  const vencimentos = s.locator('#exams-result-view .exames-vencimentos .compras-lista');
  await s.locator('#exams-result-view').getByRole('tab', { name: 'Vencimentos' }).click();
  await vencimentos.waitFor();
  const txt = async (nome) => (await vencimentos.locator(':scope > *', { hasText: nome }).first().innerText()).replace(/\s+/g, ' ');
  const [ana, bruno, caio] = [await txt('Ana Teste'), await txt('Bruno Teste'), await txt('Caio Teste')];
  ok(ana.includes('vence ' + br(diaMais(10))) && ana.includes('A vencer'), 'Ana, a vencer: ' + ana);
  ok(bruno.includes('vence ' + br(diaMais(-5))) && bruno.includes('Vencido'), 'Bruno, vencido: ' + bruno);
  ok(caio.includes('Em dia'), 'Caio, em dia: ' + caio);
  ok(await s.evaluate(() => !('periodicLeadDays' in window.CicluzGP.settings())), 'a Configuração GP não guarda mais a antecedência do periódico');

  // A aba Por cargo de DES - Tipos de Exame (até 21/12/2026 ficava na tela de Exames).
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.showExamTypes(); });
  const secao = s.locator('#exam-types-view section.exams-cargo');
  await s.locator('#exam-types-view').getByRole('tab', { name: 'Por cargo' }).click();
  await secao.locator('h3', { hasText: 'Exames por cargo' }).waitFor();
  await s.waitForFunction(() => !document.querySelector('#exam-types-view section.exams-cargo [role=status]').textContent);
  const linha0 = await secao.locator('tbody tr', { hasText: c0 }).first().innerText();
  ok(/12 meses/.test(linha0) && /Audiometria, Hemograma/.test(linha0) && /PCMSO 2026/.test(linha0), 'o cargo configurado mostra periodicidade, sugestão e observação: ' + linha0.replace(/\s+/g, ' '));
  ok(/Sem periódico definido/.test(await secao.locator('tbody tr', { hasText: c1 }).first().innerText()), 'cargo sem configuração: "Sem periódico definido"');
  await secao.getByRole('button', { name: 'Abrir busca: Buscar cargo' }).click(); // o site recolhe a busca num botão redondo
  await secao.getByLabel('Buscar cargo', { exact: true }).fill(c0);
  const achados = await secao.locator('tbody tr').allInnerTexts();
  ok(achados.length >= 1 && achados.every((t) => t.includes(c0)), 'a busca filtra os cargos: ' + achados.length);
  await secao.getByLabel('Buscar cargo', { exact: true }).fill('');

  // Editar um cargo novo: valida 1–60 e grava com versão nula.
  await secao.getByRole('button', { name: 'Editar exames de ' + c1, exact: true }).click();
  const dlg = s.locator('dialog[open]', { hasText: 'Exames do cargo — ' + c1 });
  await dlg.getByLabel('Exame periódico a cada (meses)').fill('61');
  const antes = pedidos.length;
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  const invalido = await dlg.getByLabel('Exame periódico a cada (meses)').evaluate((i) => i.validity.rangeOverflow);
  ok(invalido && pedidos.length === antes && (await dlg.isVisible()), '61 meses é recusado na tela (máximo 60), nada vai ao servidor');
  await dlg.getByLabel('Exame periódico a cada (meses)').fill('6');
  await dlg.getByLabel('Espirometria').check();
  await dlg.getByLabel('Observação').fill('Exposição a farinha');
  await dlg.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await secao.getByText('Exames de ' + c1 + ' salvos.').waitFor();
  const put = pedidos.at(-1);
  ok(put.metodo === 'PUT' && put.caminho === '/api/dp/exames-cargo/' + encodeURIComponent('ref:1') && put.corpo.periodicidadeMeses === 6
    && JSON.stringify(put.corpo.complementares) === '["Espirometria"]' && put.corpo.observacao === 'Exposição a farinha' && put.corpo.versao === null,
  'PUT do cargo novo com versão nula: ' + JSON.stringify(put));
  ok(/6 meses/.test(await secao.locator('tbody tr', { hasText: c1 }).first().innerText()), 'a linha mostra 6 meses depois de salvar');

  // Editar o configurado manda a versão; vazio = sem periódico.
  await secao.getByRole('button', { name: 'Editar exames de ' + c0, exact: true }).click();
  const dlg0 = s.locator('dialog[open]', { hasText: 'Exames do cargo — ' + c0 });
  ok((await dlg0.getByLabel('Exame periódico a cada (meses)').inputValue()) === '12' && (await dlg0.getByLabel('Audiometria').isChecked()), 'a janela abre com o que está gravado');
  await dlg0.getByLabel('Exame periódico a cada (meses)').fill('');
  await dlg0.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await secao.getByText('Exames de ' + c0 + ' salvos.').waitFor();
  ok(pedidos.at(-1).corpo.versao === 1 && pedidos.at(-1).corpo.periodicidadeMeses === null, 'PUT com a versão 1 e sem periódico: ' + JSON.stringify(pedidos.at(-1).corpo));
  porCargo.get('ref:0').periodicidadeMeses = 12;
  porCargo.get('ref:0').complementares = ['Audiometria', 'Hemograma'];
  await s.evaluate(() => window.CicluzExamesCargo.carregar());

  // A guia nova traz a sugestão do cargo da pessoa; sem posto, nada marcado.
  await s.evaluate(() => window.showExams({ personId: 'c1', type: 'PERIÓDICO' }));
  const guia = s.locator('#exams-view dialog[open]');
  await guia.waitFor();
  const marcados = await s.evaluate(() => [...document.querySelectorAll('#exams-view dialog[open] .exam-comp-list input:checked')].map((i) => i.value));
  ok(JSON.stringify(marcados) === '["Audiometria","Hemograma"]' && (await guia.getByRole('radiogroup', { name: 'Possui exames complementares?' }).getByRole('radio', { checked: true }).getAttribute('data-valor')) === 'SIM', 'guia de Ana vem com a sugestão do cargo: ' + JSON.stringify(marcados));
  await guia.getByRole('button', { name: 'Cancelar', exact: true }).first().click();
  await s.evaluate(() => window.showExams({ personId: 'c2', type: 'PERIÓDICO' }));
  await guia.waitFor();
  ok(await s.evaluate(() => !document.querySelector('#exams-view dialog[open] .exam-comp-list input:checked')), 'Bruno, sem posto, não recebe sugestão');
  await guia.getByRole('button', { name: 'Cancelar', exact: true }).first().click();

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
