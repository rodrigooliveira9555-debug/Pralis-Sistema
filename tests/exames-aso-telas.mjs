// DES - Resultado de Exames: receber o ASO (físico ou por WhatsApp, com a foto), conferir na hora ou depois, o andamento do exame que sai
// daí, o que não deixa salvar, o APTO que já liberou as próximas etapas e a seção de exames da ficha do colaborador. A aptidão é sempre a
// que consta no ASO e só vale depois da conferência do DP. A API é FINGIDA (contrato de servidor/api/src/dp/admissao.controller.ts).
// Dados fictícios.
// Uso: node tests/exames-aso-telas.mjs [pasta]  (com a pasta, grava o que foi ao servidor e o HTML e as fotos das janelas, para comparar
// duas versões da tela)
import fs from 'node:fs';
import path from 'node:path';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { fingirTiposDeExame } from './tipos-exame-fingido.mjs';

const PASTA = process.argv[2];
if (PASTA) fs.mkdirSync(PASTA, { recursive: true });
const HOJE = '2026-12-08', agora = '2026-12-08T16:00:00.000Z';
const pessoa = (id, nome, situacao, admissao = {}) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null, cpf: null,
  contato: { cpfMascarado: '', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  admissao: { periodoTeste: null, completoEm: null, ativadoEm: null, desligamento: null, ...admissao },
});
const colaboradores = [
  pessoa('c1', 'Ana Teste', 'candidato'), pessoa('c2', 'Bruno Teste', 'ativo', { completoEm: agora, ativadoEm: agora }),
  pessoa('c3', 'Caio Teste', 'candidato', { periodoTeste: { inicio: '2026-12-01', fim: '2026-12-15', dias: 15, cancelado: false, observacoes: '', decisao: null, decididoEm: null, versao: 1, criadoEm: agora, atualizadoEm: agora } }),
  pessoa('c4', 'Dora Teste', 'candidato'),
];
const dados = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: 'CENTRO', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exame = (id, colaboradorId, tipo, agenda, resultado, data) => ({ id, colaboradorId, tipo, agenda, data, hora: '08:00', resultado, resultadoEm: null, versao: 1, criadoEm: agora, atualizadoEm: agora, dados });
const exames = [exame('ex1', 'c1', 'admissional', 'agendado', 'aguardando', '2026-12-05'), exame('ex2', 'c2', 'periodico', 'realizado', 'aguardando', '2026-12-04'),
  exame('ex3', 'c3', 'admissional', 'realizado', 'apto', '2026-11-28'), exame('ex4', 'c4', 'admissional', 'agendado', 'aguardando', '2026-12-10')];
const gravados = [];
let recusar = false;
function atender(metodo, url, corpo) {
  const [, , recurso, id, resto] = url.pathname.split('/').filter(Boolean);
  if (recurso === 'colaboradores' && !resto && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores } }];
  if (recurso === 'exames' && metodo === 'GET') return [200, { ok: true, data: { hoje: HOJE, exames } }];
  if (recurso === 'exames-cargo') return [200, { ok: true, data: { hoje: HOJE, avisoDias: 30, cargos: [] } }];
  if (recurso === 'exames' && metodo === 'PUT') {
    if (recusar) return [409, { title: 'Outro aparelho mudou este exame agora.', status: 409 }];
    const i = exames.findIndex((x) => x.id === id);
    if (corpo.versao !== exames[i].versao) return [409, { title: 'Outro aparelho mudou este exame agora.', status: 409 }];
    gravados.push({ id, corpo });
    exames[i] = { ...exames[i], ...corpo, versao: exames[i].versao + 1 };
    return [200, { ok: true, data: { id } }];
  }
  return [404, { title: 'Não fingida', status: 404 }];
}

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const foto = { name: 'aso.png', mimeType: 'image/png', buffer: PNG };

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 1600 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(30000);
  await p.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await fingirTiposDeExame().ligar(p);
  await p.route(/\/api\/dp\/(colaboradores|exames)/, async (r) => {
    const [status, corpo] = atender(r.request().method(), new URL(r.request().url()), r.request().postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await p.goto(site.url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.showExamsResult && window.CicluzPeople?.get().exams.length === 4);
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

  const J = p.locator('dialog[open]');
  const campo = (nome) => J.getByLabel(nome, { exact: true });
  const erro = () => J.locator('[role=alert]').innerText();
  const abrir = async (pessoaId, acao) => {
    await p.evaluate((id) => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.showExamsResult({ personId: id }); }, pessoaId);
    await J.getByRole('button', { name: acao, exact: true }).click();
    await J.locator('h2', { hasText: /ASO/ }).waitFor();
  };
  const salvar = async (nome, fecha = true) => {
    await J.getByRole('button', { name: nome, exact: true }).click();
    if (fecha) await J.waitFor({ state: 'detached' });
  };
  const retrato = async (nome) => {
    if (!PASTA) return;
    for (const largura of [1440, 1024, 768, 390]) {
      await p.setViewportSize({ width: largura, height: 1600 });
      await p.evaluate(() => document.activeElement?.blur?.());
      await p.waitForTimeout(250);
      await p.screenshot({ path: path.join(PASTA, `${nome}-${largura}-luz.png`), animations: 'disabled', caret: 'hide' });
      fs.writeFileSync(path.join(PASTA, `${nome}-${largura}-luz.html`), await J.evaluate((d) => d.outerHTML));
    }
    await p.setViewportSize({ width: 1024, height: 1600 });
  };
  const andamento = (nome) => p.locator('#exams-result-view .compras-lista button', { hasText: nome }).first().innerText();
  const historico = (id) => p.evaluate((i) => (window.CicluzPeople.byId(i).history || []).map((h) => h.text), id);

  // ---------- O andamento, antes ----------
  await p.evaluate(() => window.showExamsResult());
  ok((await andamento('Ana Teste')).includes('Reagendamento necessário'), 'exame agendado que passou da data: reagendar');
  ok((await andamento('Bruno Teste')).includes('Realizado — aguardando ASO'), 'exame realizado sem ASO: aguardando o ASO');
  ok((await andamento('Caio Teste')).includes('Concluído — apto') && (await andamento('Dora Teste')).includes('Agendado'), 'com resultado, concluído; com data por vir, agendado');

  // ---------- O que não deixa salvar ----------
  await abrir('c1', 'Receber ASO');
  ok((await J.locator('h2').innerText()) === 'Receber ASO — Ana Teste · Admissional', 'a janela diz de quem é o ASO e o tipo do exame');
  ok((await campo('Data de recebimento').inputValue()) === '08/12/2026' && (await campo('Como o ASO chegou').inputValue()) === 'Físico', 'começa com o recebimento de hoje, físico');
  await retrato('aso-receber');
  await campo('Data de recebimento').fill('');
  await salvar('Salvar ASO', false);
  ok((await erro()) === 'Anexe a foto ou o arquivo do ASO. Informe a data de emissão. Informe a data de recebimento. No recebimento físico, informe o médico emissor e o CRM conforme o documento. Informe o resultado de aptidão que consta no ASO.', 'vazio: diz tudo o que falta');
  await retrato('aso-receber-erro');
  await campo('Data de emissão do ASO').fill('07/12/2026');
  await campo('Data de recebimento').fill('06/12/2026');
  await campo('Foto ou arquivo do ASO *').setInputFiles({ name: 'aso.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await campo('Como o ASO chegou').selectOption('WhatsApp');
  await campo('Resultado de aptidão que consta no ASO').selectOption('APTO');
  await salvar('Salvar ASO', false);
  ok((await erro()) === 'O recebimento não pode ser anterior à emissão.', 'recebido antes de emitido não passa; por WhatsApp, médico e CRM são opcionais');
  await campo('Data de recebimento').fill('08/12/2026');
  await salvar('Salvar ASO', false);
  await p.waitForFunction(() => document.querySelector('dialog[open] [role=alert]').textContent.includes('formato não aceito'));
  ok(!gravados.length, 'arquivo que não é imagem nem PDF é recusado, e nada foi ao servidor');

  // ---------- Receber sem conferir ----------
  await campo('Foto ou arquivo do ASO *').setInputFiles(foto);
  recusar = true;
  await salvar('Salvar ASO', false);
  await p.waitForFunction(() => /Outro aparelho/.test(document.querySelector('dialog[open] [role=alert]').textContent));
  ok(true, 'o erro do servidor aparece na janela, que continua aberta');
  recusar = false;
  await salvar('Salvar ASO');
  const um = gravados[0].corpo;
  ok(um.agenda === 'realizado' && um.resultado === 'aguardando' && um.dados.aso.aptidao === 'apto' && um.dados.aso.conferidoEm === null && um.dados.aso.conferidoPor === '', 'sem conferir, o exame fica realizado e o resultado continua aguardando');
  ok(um.dados.aso.origem === 'WhatsApp' && um.dados.aso.emitidoEm === '2026-12-07' && um.dados.aso.recebidoEm === '2026-12-08' && um.dados.aso.arquivo.nome === 'aso.png' && um.dados.aso.arquivo.tamanho === PNG.length && um.dados.aso.lancadoPor === SESSAO_LOCAL.perfil.nome, 'vão a origem, as datas, o arquivo e quem lançou');
  await p.waitForFunction(() => [...document.querySelectorAll('#exams-result-view .compras-lista button')].some((b) => b.textContent.includes('Ana Teste') && b.textContent.includes('ASO recebido — aguardando conferência')));
  ok(true, 'na lista: ASO recebido — aguardando conferência');
  ok((await historico('c1')).includes('ASO recebido por WhatsApp — aguardando conferência do DP.'), 'e fica no histórico da pessoa');

  // ---------- Conferir depois ----------
  await abrir('c1', 'Atualizar recebimento do ASO');
  ok((await J.innerText()).includes('Já há um arquivo anexado (aso.png)') && (await campo('Como o ASO chegou').inputValue()) === 'WhatsApp' && (await campo('Data de emissão do ASO').inputValue()) === '07/12/2026', 'atualizar abre com o que já foi lançado');
  await retrato('aso-atualizar');
  await abrir('c1', 'Conferir ASO');
  ok((await J.innerText()).includes('ASO recebido por WhatsApp em 08/12/2026, emitido em 07/12/2026. Resultado lançado: APTO.'), 'conferir mostra o que foi lançado');
  await retrato('aso-conferir');
  await salvar('Concluir conferência', false);
  ok((await erro()) === 'Marque a conferência para concluir.' && gravados.length === 1, 'sem marcar, não conclui');
  // Outro aparelho muda o exame com a janela aberta, e esta tela relê a lista: concluir não pode valer para o que ninguém viu aqui.
  exames[0] = { ...exames[0], versao: 3 };
  await p.evaluate(() => window.CicluzPeople.sincronizar());
  await p.waitForFunction(() => window.CicluzPeople.get().exams.some((x) => x.id === 'ex1' && x.versao === 3));
  await J.getByRole('checkbox').check();
  await salvar('Concluir conferência', false);
  await p.waitForFunction(() => /Outro aparelho/.test(document.querySelector('dialog[open] [role=alert]').textContent));
  ok(gravados.length === 1, 'exame mudado em outro aparelho com a janela aberta: o servidor recusa e nada é gravado');
  await abrir('c1', 'Conferir ASO');
  await J.getByRole('checkbox').check();
  await salvar('Concluir conferência');
  const dois = gravados[1].corpo;
  ok(dois.resultado === 'apto' && dois.dados.aso.conferidoEm && dois.dados.aso.conferidoPor === SESSAO_LOCAL.perfil.nome && dois.versao === 3, 'conferido, o resultado do ASO passa a valer');
  ok((await historico('c1')).includes('ASO recebido por WhatsApp e conferido — exame admissional: APTO (conforme o ASO). Período de Teste liberado.'), 'o histórico diz que o Período de Teste foi liberado');

  // ---------- Receber e conferir de uma vez, com médico e próximo periódico ----------
  await abrir('c2', 'Receber ASO');
  await campo('Foto ou arquivo do ASO *').setInputFiles(foto);
  await campo('Data de emissão do ASO').fill('04/12/2026');
  await campo('Médico emissor').fill('Dra. Paula Teste');
  await campo('CRM do médico').fill('MG 12345');
  await campo('Resultado de aptidão que consta no ASO').selectOption('NÃO APTO');
  await campo('Próximo exame periódico previsto (conforme o PCMSO)').fill('04/12/2027');
  await J.getByRole('checkbox').check();
  await salvar('Salvar ASO');
  const tres = gravados[2].corpo;
  ok(tres.resultado === 'nao_apto' && tres.dados.aso.medico === 'Dra. Paula Teste' && tres.dados.aso.crm === 'MG 12345' && tres.dados.aso.proximoPeriodico === '2027-12-04' && tres.dados.aso.conferidoEm, 'com a conferência marcada, grava e conclui de uma vez');
  ok((await historico('c2')).includes('ASO recebido fisicamente e conferido — exame periódico: NÃO APTO (conforme o ASO).'), 'e anota no histórico');

  // ---------- O APTO que já liberou as próximas etapas ----------
  await abrir('c3', 'Receber ASO');
  await campo('Foto ou arquivo do ASO *').setInputFiles(foto);
  await campo('Data de emissão do ASO').fill('28/11/2026');
  await campo('Médico emissor').fill('Dr. Rui Teste');
  await campo('CRM do médico').fill('MG 1');
  await campo('Resultado de aptidão que consta no ASO').selectOption('NÃO APTO');
  await J.getByRole('checkbox').check();
  await salvar('Salvar ASO', false);
  ok((await erro()) === 'Este APTO já liberou as próximas etapas de Caio Teste; não é possível alterá-lo nesta demonstração.', 'com o Período de Teste aberto, o APTO não vira NÃO APTO');
  await J.getByRole('checkbox').uncheck();
  await salvar('Salvar ASO');
  await abrir('c3', 'Conferir ASO');
  await J.getByRole('checkbox').check();
  await salvar('Concluir conferência', false);
  ok((await erro()).startsWith('Este APTO já liberou') && gravados.length === 4, 'nem pela conferência');
  await J.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await J.waitFor({ state: 'detached' });

  // ---------- A ficha do colaborador ----------
  await p.evaluate(() => window.showCollaborators({ personId: 'c2' }));
  const linha = p.locator('#collaborators-view tr', { hasText: 'AcessaMed+ Trabalho' });
  const texto = (await linha.first().locator('td').allInnerTexts()).join(' | ');
  ok(/AcessaMed\+ Trabalho \| Centro — Av\. Getúlio Vargas, 209 e 245, Juiz de Fora — MG \| Concluído — inapto \| .*ASO conferido/.test(texto), 'a ficha mostra o prestador, o andamento e o ASO: ' + texto);
  await linha.first().locator('button').evaluate((b) => b.click()); // a seção da ficha pode estar recolhida
  await J.getByRole('button', { name: 'Abrir documento', exact: true }).click(); // documento de saúde pede confirmação
  await J.locator('img').first().waitFor();
  ok(await J.locator('h2').innerText() === 'ASO — Bruno Teste', 'e abre o arquivo do ASO');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  if (PASTA) fs.writeFileSync(path.join(PASTA, 'gravados.json'), JSON.stringify({ gravados, historico: await Promise.all(['c1', 'c2', 'c3'].map(historico)) }, (k, v) => (k === 'arquivo' && v ? { ...v, id: 'arquivo' } : v), 1));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
