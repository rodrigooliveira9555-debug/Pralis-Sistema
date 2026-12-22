// DES - Emissão da Guia e DES - Resultado de Exames por etapas (Marco, 15/12/2026: "trabalhar por etapa", "algo que não tenha tanta informação numa página só",
// "100% responsivo"). Confere: o Resultado em duas abas (Resultados · Vencimentos), com "Para fazer agora" no topo; cada exame é uma
// linha que abre o exame com o que fazer (não há mais botões em cada linha); a guia nova abre em cinco etapas com o cartão de etapas de
// anel; Avançar trava só no que falta na etapa de agora; Salvar fica na revisão e grava o mesmo POST de antes; 390/768/1024/1440 sem
// rolagem para o lado, no tema claro e no escuro, e nenhum erro de JavaScript. A API é FINGIDA. Dados fictícios.
// Uso: node tests/exames-etapas-telas.mjs [pasta-dos-prints]
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { fingirTiposDeExame } from './tipos-exame-fingido.mjs';

const prints = process.argv[2] || '';
if (prints) fs.mkdirSync(prints, { recursive: true });
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diaMais = (n) => { const d = new Date(HOJE + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const br = (iso) => iso.split('-').reverse().join('/');
const agora = () => new Date().toISOString();
const pessoa = (id, nome, cpf) => ({
  id, nome, situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
});
const colaboradores = [pessoa('c1', 'Ana Teste', '52998224725'), pessoa('c2', 'Bruno Teste', '11144477735'), pessoa('c3', 'Caio Teste', '39053344705')];
const dados = () => ({ empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null });
const exame = (id, colaboradorId, data, venceEm) => ({ id, colaboradorId, tipo: 'admissional', agenda: 'realizado', data, hora: '08:00', resultado: 'apto', resultadoEm: data + 'T12:00:00.000Z', venceEm, versao: 2, criadoEm: '2025-12-01T10:00:00.000Z', atualizadoEm: agora(), dados: dados() });
const exames = [exame('ex1', 'c1', diaMais(-355), diaMais(10)), exame('ex2', 'c2', diaMais(-370), diaMais(-5)), exame('ex3', 'c3', diaMais(-200), diaMais(90))];
const pedidos = [];

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, data, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await fingirTiposDeExame().ligar(s);
  await s.route('**/api/dp/postos', (r) => json(r, { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } }));
  await s.route('**/api/dp/colaboradores', (r) => json(r, { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores }));
  await s.route('**/api/dp/exames-cargo', (r) => json(r, { hoje: HOJE, avisoDias: 30, cargos: [] }));
  await s.route('**/api/dp/exames', (r) => {
    const req = r.request();
    if (req.method() === 'GET') return json(r, { hoje: HOJE, exames });
    const corpo = req.postDataJSON();
    pedidos.push({ metodo: req.method(), corpo });
    const { versao, ...campos } = corpo;
    const novo = { id: 'ex' + (exames.length + 1), ...campos, versao: (versao || 0) + 1, resultadoEm: null, criadoEm: agora(), atualizadoEm: agora() };
    exames.push(novo);
    return json(r, { id: novo.id, hoje: HOJE, exames }, 201);
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople?.get().exams.length === 3 && window.CicluzExamesCargo?.aviso() === 30);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu')?.click(); window.showExamsResult(); });
  const resultado = s.locator('#exams-result-view');

  // 1. Abas: uma coisa por vez.
  const abas = resultado.getByRole('tablist', { name: 'Resultado de Exames' });
  ok((await abas.getByRole('tab').allInnerTexts()).join('|') === 'Resultados|Vencimentos', 'duas abas: Resultados e Vencimentos');
  ok(await resultado.getByRole('tab', { name: 'Resultados' }).getAttribute('aria-selected') === 'true', 'abre na aba Resultados');
  await resultado.getByText('Para fazer agora', { exact: true }).waitFor();
  ok(await resultado.locator('.exames-vencimentos').isHidden(), 'Vencimentos fica fora da vista na aba Resultados');
  ok(await resultado.locator('table').count() === 0, 'a lista não é mais uma tabela');

  // 2. A linha abre o exame com as ações por extenso; nenhuma linha tem botão de ícone.
  ok(await resultado.locator('.exames-lista > .compras-linha').count() === 3, 'uma linha por exame');
  ok(await resultado.locator('.exames-lista .uniforms-icon-action, .exames-lista .icon-action').count() === 0, 'nenhum botão de ícone nas linhas');
  await resultado.getByRole('button', { name: /^Abrir exame de Bruno Teste/ }).click();
  const janela = s.locator('dialog[open]', { hasText: 'Exame — Bruno Teste' });
  await janela.waitFor();
  const acoes = await janela.getByRole('group', { name: /O que fazer com o exame/ }).getByRole('button').allInnerTexts();
  ok(acoes[0] === 'Registrar resultado' && acoes.includes('Editar exame') && acoes.at(-1) === 'Excluir exame', 'a janela do exame traz as ações: ' + acoes.join(' · '));
  if (prints) await s.screenshot({ path: prints + '/depois-exame-aberto-1280.png' });
  await janela.getByRole('button', { name: 'Fechar' }).first().click();
  await janela.waitFor({ state: 'detached' });

  // 3. "Ver" do Para fazer agora leva à aba Vencimentos já filtrada.
  await resultado.getByRole('button', { name: 'Ver os exames vencidos' }).click();
  await s.waitForFunction(() => document.querySelector('#exams-result-view [aria-label="Situação do vencimento"]')?.value === 'vencido');
  ok(await resultado.getByRole('tab', { name: 'Vencimentos' }).getAttribute('aria-selected') === 'true' && await resultado.locator('.exames-vencimentos').isVisible(), 'Ver os vencidos abre a aba Vencimentos filtrada');

  // 4. Guia nova em cinco etapas, na outra tela.
  await s.evaluate(() => window.showExams());
  const tela = s.locator('#exams-view');
  const linhas = tela.locator('.exames-lista > .compras-linha');
  ok(await linhas.count() === 0, 'exame com resultado não fica na Emissão da Guia');
  await tela.getByRole('button', { name: 'Novo encaminhamento de exame ocupacional' }).click();
  const guia = s.locator('#exams-view dialog[open]');
  await guia.waitFor();
  const anel = guia.locator('.stepper-anel');
  ok(await anel.count() === 1, 'a guia tem o cartão de etapas de anel');
  const etapaVisivel = () => guia.locator('form > .compras-etapa:visible').getAttribute('aria-label');
  ok(/Etapa 1 de 5: Quem e qual exame/.test(await etapaVisivel()), 'começa na etapa 1: ' + (await etapaVisivel()));
  ok(await guia.locator('form > .compras-etapa:visible').count() === 1, 'uma etapa à vista por vez');
  const salvar = guia.locator('form button[type=submit]', { hasText: 'Salvar' });
  ok(await salvar.count() === 0, 'na guia nova, Salvar só na revisão');
  if (prints) await s.screenshot({ path: prints + '/depois-etapa1-1280.png' });
  // Avançar sem nada: fica e diz o que falta (só desta etapa).
  await guia.getByRole('button', { name: 'Avançar' }).click();
  const alerta = guia.locator('.profiles-error[role=alert]').last();
  ok(/Selecione o colaborador\. Selecione o tipo de exame clínico\./.test(await alerta.innerText()) && !/prestador/.test(await alerta.innerText()), 'Avançar trava e mostra só o que falta na etapa 1: ' + (await alerta.innerText()));
  ok(/Etapa 1 de 5/.test(await etapaVisivel()), 'continua na etapa 1');
  await guia.getByLabel('Nome do colaborador', { exact: true }).selectOption('c3');
  await guia.getByLabel('Tipo de exame clínico', { exact: true }).selectOption('PERIÓDICO');
  ok(await guia.getByLabel('CPF', { exact: true }).isHidden(), 'os dados da pessoa ficam guardados');
  await guia.getByRole('button', { name: 'Conferir dados da pessoa' }).click();
  ok(await guia.getByLabel('CPF', { exact: true }).isVisible() && (await guia.getByLabel('CPF', { exact: true }).inputValue()).length === 14, 'Conferir dados da pessoa mostra o que veio do cadastro');
  await guia.getByRole('radiogroup', { name: 'Possui exames complementares?' }).getByRole('radio', { name: 'Não', exact: true }).click();
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Etapa 2 de 5: Empresa/.test(await etapaVisivel()), 'etapa 2: Empresa');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Etapa 3 de 5: Clínica e horário/.test(await etapaVisivel()), 'etapa 3: Clínica e horário');
  if (prints) await s.screenshot({ path: prints + '/depois-etapa3-1280.png' });
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Selecione o prestador/.test(await alerta.innerText()) && /Etapa 3/.test(await etapaVisivel()), 'sem o prestador, a etapa 3 não passa');
  await guia.getByLabel('Prestador', { exact: true }).selectOption({ index: 1 });
  await guia.getByLabel('Endereço de atendimento', { exact: true }).selectOption({ index: 1 });
  await guia.getByLabel('Agendado para — Dia').fill(br(diaMais(3)));
  await guia.getByLabel('Hora', { exact: true }).fill('09:15');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Etapa 4 de 5: Responsável/.test(await etapaVisivel()), 'etapa 4: Responsável');
  await guia.getByLabel('Nome do responsável pelo encaminhamento').fill('Paula Teste');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(/Etapa 5 de 5: Revisar e enviar/.test(await etapaVisivel()), 'etapa 5: Revisar e enviar');
  const revisao = await guia.locator('form > .compras-etapa:visible').innerText();
  ok(/Caio Teste/.test(revisao) && /Periódico/i.test(revisao) && /Paula Teste/.test(revisao), 'a revisão resume as etapas');
  if (prints) await s.screenshot({ path: prints + '/depois-revisao-1280.png' });
  // Editar de uma etapa leva a ela; o anel volta à revisão.
  await guia.getByRole('button', { name: 'Editar Empresa' }).click();
  ok(/Etapa 2 de 5/.test(await etapaVisivel()), 'Editar da revisão leva à etapa');
  await guia.locator('.stepper-anel button[aria-label^="Etapa 5"]').click();
  ok(/Etapa 5 de 5/.test(await etapaVisivel()), 'o anel leva à revisão (etapas anteriores certas)');
  await salvar.click();
  await tela.getByText(/Exame registrado: PERIÓDICO · Caio Teste · Agendado/).waitFor();
  const post = pedidos.at(-1);
  ok(post?.metodo === 'POST' && post.corpo.colaboradorId === 'c3' && post.corpo.tipo === 'periodico' && post.corpo.data === diaMais(3) && post.corpo.hora === '09:15' && post.corpo.agenda === 'agendado' && post.corpo.dados.encaminhador.nome === 'Paula Teste', 'Salvar grava o POST de sempre: ' + JSON.stringify({ tipo: post?.corpo.tipo, data: post?.corpo.data, agenda: post?.corpo.agenda }));
  ok(await linhas.count() === 1, 'o exame novo entra na lista');

  // 5. Erro de uma etapa anterior: o Salvar volta à etapa do erro (editando, Salvar vale em qualquer etapa).
  await tela.getByRole('button', { name: /^Abrir exame de Caio Teste: Periódico/i }).click();
  await s.locator('dialog[open]', { hasText: 'Exame — Caio Teste' }).getByRole('button', { name: 'Editar exame' }).click();
  await guia.waitFor();
  ok(/Etapa 5 de 5/.test(await etapaVisivel()), 'editar abre na revisão');
  await guia.getByRole('button', { name: 'Editar Clínica e horário' }).click();
  await guia.getByLabel('Hora', { exact: true }).fill('9');
  await guia.locator('.stepper-anel button[aria-label^="Etapa 1"]').click();
  await salvar.click();
  ok(/Etapa 3 de 5/.test(await etapaVisivel()) && /Hora inválida/.test(await alerta.innerText()), 'Salvar com erro volta à etapa do erro');
  await guia.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await guia.waitFor({ state: 'detached' });

  // 6. Larguras e temas: sem rolagem para o lado, na lista e em cada etapa da guia.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: largura < 500 ? 844 : 900 });
      const sobra = () => s.evaluate(() => {
        const d = document.querySelector('dialog[open]');
        const raiz = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        return Math.max(raiz, d ? d.scrollWidth - d.clientWidth : 0);
      });
      const tema = escuro ? 'escuro' : 'claro';
      ok((await sobra()) <= 0, `lista ${largura}px ${tema}: sem rolagem para o lado`);
      if (prints && (largura === 390 || !escuro)) await s.screenshot({ path: `${prints}/depois-lista-${largura}-${tema}.png`, fullPage: largura === 390 });
      await tela.getByRole('button', { name: 'Novo encaminhamento de exame ocupacional' }).click();
      await guia.waitFor();
      await guia.getByLabel('Nome do colaborador', { exact: true }).selectOption('c2');
      await guia.getByLabel('Tipo de exame clínico', { exact: true }).selectOption('PERIÓDICO');
      for (let k = 1; k <= 5; k++) {
        ok((await sobra()) <= 0, `guia etapa ${k} ${largura}px ${tema}: sem rolagem para o lado`);
        if (prints && (largura === 390 || !escuro) && [1, 3, 5].includes(k)) await s.screenshot({ path: `${prints}/depois-etapa${k}-${largura}-${tema}.png` });
        if (k === 3) {
          await guia.getByLabel('Prestador', { exact: true }).selectOption({ index: 1 });
          await guia.getByLabel('Endereço de atendimento', { exact: true }).selectOption({ index: 1 });
        }
        if (k < 5) await guia.getByRole('button', { name: 'Avançar' }).click();
      }
      await guia.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await guia.waitFor({ state: 'detached' });
    }
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} catch (e) {
  console.error(e);
  falhas++;
} finally {
  await navegador.close();
  site.parar?.();
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
