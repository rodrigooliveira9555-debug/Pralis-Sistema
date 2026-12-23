// Exames em três telas (Marco, 21/12/2026): DES - Tipos de Exame (Cadastros), DES - Emissão da Guia e DES - Resultado de Exames
// (Lançamentos), no lugar da tela única. Confere: os cartões do menu; o cadastro (novo, editar, repetido, desativar e reativar, código
// errado); as clínicas abrindo do cadastro e voltando para ele; a guia com a clínica do cadastro já escolhida, o preparo na mensagem e na
// guia, e a opção nova indo para o cadastro; exame desativado fora da guia nova; do resultado na guia ao registro em Resultado de Exames;
// cada exame na lista certa; o aviso quando o cadastro não carrega; 390/768/1024/1440, claro e escuro, sem rolagem para o lado e sem erro
// de JavaScript. A API é FINGIDA. Dados fictícios.
// Uso: node tests/tipos-exame-telas.mjs [pasta-dos-prints]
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
const colaboradores = [pessoa('c1', 'Ana Teste', '52998224725'), pessoa('c2', 'Bruno Teste', '11144477735')];
const dados = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exame = (id, colaboradorId, extra) => ({ id, colaboradorId, tipo: 'periodico', agenda: 'realizado', data: diaMais(-20), hora: '08:00', resultado: 'apto', resultadoEm: agora(), venceEm: diaMais(300), versao: 1, criadoEm: agora(), atualizadoEm: agora(), dados, ...extra });
const exames = [exame('ex1', 'c1', {}), exame('ex2', 'c2', { agenda: 'cancelado', resultado: 'aguardando', resultadoEm: null, venceEm: null })];
const pedidos = [];

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, data, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });
const tipos = fingirTiposDeExame({ Glicemia: { preparatorio: 'Preparo fictício A' }, Hemograma: { cargos: 2 } });

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.setDefaultTimeout(15000);
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => json(r, { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } }));
  await s.route('**/api/dp/colaboradores', (r) => json(r, { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores }));
  await s.route('**/api/dp/exames-cargo', (r) => json(r, { hoje: HOJE, avisoDias: 30, cargos: [] }));
  await s.route(/\/api\/dp\/exames(\/[^/]+)?$/, (r) => {
    const req = r.request();
    if (req.method() === 'GET') return json(r, { hoje: HOJE, exames });
    const { versao, ...campos } = req.postDataJSON();
    const id = new URL(req.url()).pathname.split('/')[4];
    pedidos.push({ metodo: req.method(), id, corpo: campos });
    const atual = exames.find((x) => x.id === id);
    const novo = { venceEm: null, resultadoEm: null, criadoEm: agora(), ...atual, ...campos, id: id || 'ex' + (exames.length + 1), versao: (versao || 0) + 1, atualizadoEm: agora() };
    if (atual) Object.assign(atual, novo);
    else exames.push(novo);
    return json(r, { id: novo.id, hoje: HOJE, exames }, id ? 200 : 201);
  });
  await tipos.ligar(s);
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople?.get().exams.length === 2 && window.CicluzExamesCargo?.aviso() === 30);
  const abrir = (f, o) => s.evaluate(([nome, op]) => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu')?.click(); window[nome](op); }, [f, o]);
  const foto = (nome, inteira = false) => (prints ? s.screenshot({ path: `${prints}/${nome}.png`, fullPage: inteira }) : null);

  // 1. Cadastro: os dois grupos, nada preenchido sozinho.
  await abrir('showExamTypes');
  const cad = s.locator('#exam-types-view');
  await cad.getByRole('button', { name: 'Editar Audiometria' }).waitFor();
  ok(/Saídas · Despesas\s*\/\s*Cadastros Geral Colaboradores\s*\/\s*DES - Tipos de Exame/.test(await s.locator('#crumb').innerText()), 'fica em Gestão de Pessoas / Cadastros');
  ok(await cad.getByRole('group', { name: 'Tipos da guia' }).getByRole('button').count() === 5, 'os cinco tipos da guia aparecem no grupo deles');
  ok(/Sem preparatório · sem código do eSocial/.test(await cad.getByRole('button', { name: 'Editar Audiometria' }).innerText()), 'o que falta fica dito na linha');
  ok(/sugerido em 2 cargos/.test(await cad.getByRole('button', { name: 'Editar Hemograma' }).innerText()), 'a linha diz em quantos cargos é sugerido');
  await foto('tipos-1280');

  // 2. Editar: código errado não vai; certo grava com a versão.
  await cad.getByRole('button', { name: 'Editar Audiometria' }).click();
  const jan = s.locator('dialog[open]');
  await jan.getByLabel('Código do eSocial').fill('12');
  await jan.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await jan.getByText('Código do eSocial: 4 números (Tabela 27), ou vazio.').waitFor();
  ok(tipos.pedidos.length === 0, 'código com menos de 4 números não vai ao servidor');
  await jan.getByLabel('Código do eSocial').fill('1234');
  await jan.getByLabel('Preparatório').fill('Preparo fictício B');
  await jan.getByLabel('Clínica').selectOption({ index: 1 });
  await foto('tipos-janela-1280');
  await jan.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await cad.getByText('Audiometria salvo.').waitFor();
  const put = tipos.pedidos.at(-1);
  const clinica = put.corpo.prestadorId;
  ok(put.metodo === 'PUT' && put.corpo.codigoEsocial === '1234' && put.corpo.preparatorio === 'Preparo fictício B' && !!clinica && put.corpo.versao === 1, 'PUT com o código, o preparo, a clínica e a versão');
  ok(/Preparo: Preparo fictício B · eSocial 1234/.test(await cad.getByRole('button', { name: 'Editar Audiometria' }).innerText()), 'a linha mostra o que foi gravado');

  // 3. Novo, repetido, desativar e reativar; o tipo da guia tem o nome fixo.
  await cad.getByRole('button', { name: 'Novo tipo de exame' }).click();
  await jan.getByLabel('Nome do exame').fill('hemograma');
  await jan.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await jan.getByText(/Já existe o exame/).waitFor();
  await jan.getByLabel('Nome do exame').fill('Exame Fictício');
  await jan.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await cad.getByRole('button', { name: 'Editar Exame Fictício' }).waitFor();
  ok(tipos.pedidos.at(-1).metodo === 'POST', 'repetido é recusado na janela e o novo entra na lista');
  await cad.getByRole('button', { name: 'Editar Espirometria' }).click();
  await jan.getByLabel('Ativo').uncheck();
  await jan.getByRole('button', { name: 'Salvar', exact: true }).first().click();
  await cad.getByRole('button', { name: 'Editar Espirometria' }).waitFor({ state: 'detached' });
  await cad.getByLabel('Mostrar exames').selectOption('desativados');
  ok(/Desativado/.test(await cad.getByRole('button', { name: 'Editar Espirometria' }).innerText()), 'o desativado sai da lista e aparece em Desativados');
  await cad.getByLabel('Mostrar exames').selectOption('ativos');
  await cad.getByRole('button', { name: 'Editar Periódico' }).click();
  ok(await jan.getByLabel('Nome do exame').count() === 0 && await jan.getByLabel('Ativo').count() === 0, 'tipo da guia: sem mudar o nome e sem desativar');
  await jan.getByRole('button', { name: 'Cancelar' }).first().click();
  await jan.waitFor({ state: 'detached' });

  // 4. As clínicas abrem daqui e o Voltar volta para cá.
  await cad.getByRole('button', { name: 'Clínicas' }).click();
  ok(/Prestadores de Serviços/.test(await s.locator('.view.show h2').first().innerText()), 'Clínicas abre o cadastro de prestadores');
  await s.locator('.view.show [aria-label="Voltar"]:visible').first().click();
  ok(await cad.evaluate((v) => v.classList.contains('show')), 'o Voltar das clínicas volta para Tipos de Exame');

  // 5. Guia: a cancelada está na lista; o preparo, a clínica e a opção nova.
  await abrir('showExams');
  const guiaTela = s.locator('#exams-view');
  const nomes = (tela) => tela.locator('.exames-lista > .compras-linha b').allInnerTexts();
  ok((await nomes(guiaTela)).join() === 'Bruno Teste', 'Emissão da Guia lista só o que não tem resultado: ' + (await nomes(guiaTela)).join());
  await abrir('showExams', { personId: 'c1', type: 'PERIÓDICO' });
  const guia = s.locator('#exams-view dialog[open]');
  await guia.waitFor();
  await guia.getByRole('radiogroup', { name: 'Possui exames complementares?' }).getByRole('radio', { name: 'Sim', exact: true }).click();
  ok(await guia.getByLabel('Espirometria').count() === 0, 'exame desativado não aparece na guia nova');
  await guia.getByLabel('Audiometria').check();
  await guia.getByLabel('Glicemia').check();
  await guia.getByLabel('Nova opção de exame complementar').fill('Exame da Guia');
  await guia.getByRole('button', { name: 'Adicionar opção' }).click();
  await guia.getByLabel('Exame da Guia').waitFor();
  ok(await guia.getByLabel('Exame da Guia').isChecked() && tipos.pedidos.at(-1).corpo.nome === 'Exame da Guia', 'Adicionar opção cadastra no servidor e já marca na guia');
  ok(await guia.getByLabel('Audiometria').isChecked(), 'os outros marcados continuam');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  await guia.getByRole('button', { name: 'Avançar' }).click();
  ok(await guia.getByLabel('Prestador', { exact: true }).inputValue() === clinica, 'a clínica do cadastro já vem escolhida');
  await guia.getByLabel('Endereço de atendimento', { exact: true }).selectOption({ index: 1 });
  await guia.getByLabel('Agendado para — Dia').fill(br(diaMais(3)));
  await guia.getByLabel('Hora', { exact: true }).fill('09:15');
  await guia.getByRole('button', { name: 'Avançar' }).click();
  await guia.getByRole('button', { name: 'Avançar' }).click();
  const mensagem = await guia.locator('.exams-message-text').innerText();
  ok(/Preparo para o exame:\nAudiometria: Preparo fictício B\nGlicemia: Preparo fictício A\n\nPor favor, compareça/.test(mensagem), 'a mensagem leva o preparo de cada exame, antes do pedido para comparecer');
  await guia.getByRole('button', { name: 'Ver a guia como vai sair' }).click();
  ok(/Preparo — Audiometria/.test(await guia.locator('#exames-previa-guia').innerText()), 'a guia mostra o preparo');
  await foto('guia-revisao-1280');
  await guia.locator('form button[type=submit]', { hasText: 'Salvar' }).click();
  await guiaTela.getByText(/Exame registrado: PERIÓDICO · Ana Teste · Agendado\. Quando o resultado chegar, registre em DES - Resultado de Exames\./).waitFor();

  // 6. Do resultado na guia ao registro, na outra tela.
  await guiaTela.getByRole('button', { name: /^Abrir exame de Ana Teste/ }).click();
  const det = s.locator('dialog[open]', { hasText: 'Exame — Ana Teste' });
  ok(await det.getByRole('button', { name: 'Receber ASO' }).count() === 0, 'o ASO não aparece na Emissão da Guia');
  await det.getByRole('button', { name: 'Registrar resultado' }).click();
  const res = s.locator('#exams-result-view');
  const reg = s.locator('dialog[open]', { hasText: 'Registrar resultado — Ana Teste' });
  await reg.waitFor();
  ok(await res.evaluate((v) => v.classList.contains('show')), 'Registrar resultado leva a Resultado de Exames, com o registro aberto');
  await reg.getByLabel('Status do agendamento').selectOption('Realizado');
  await reg.getByLabel('Resultado do exame').selectOption('NÃO APTO');
  await reg.getByRole('button', { name: 'Registrar Resultado' }).click();
  await res.getByText(/Resultado registrado: Ana Teste · NÃO APTO/).waitFor();
  ok(pedidos.at(-1).metodo === 'PUT' && pedidos.at(-1).corpo.resultado === 'nao_apto', 'o PUT do resultado vai ao servidor: ' + pedidos.at(-1).corpo.resultado);
  ok((await nomes(res)).join() === 'Ana Teste,Ana Teste', 'Resultado de Exames não traz a guia cancelada: ' + (await nomes(res)).join());
  await foto('resultado-1280');
  // Editar o que já tem resultado abre a guia, na tela dela.
  await res.getByRole('button', { name: /^Abrir exame de Ana Teste/ }).first().click();
  await det.getByRole('button', { name: 'Editar exame' }).click();
  await guia.waitFor();
  ok(/Etapa 5 de 5/.test(await guia.locator('form > .compras-etapa:visible').getAttribute('aria-label')), 'Editar abre a guia na revisão, em Emissão da Guia');
  await guia.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await guia.waitFor({ state: 'detached' });
  ok((await nomes(guiaTela)).join() === 'Bruno Teste', 'com resultado, o exame sai da lista da guia');

  // 7. Cadastro fora do ar: a tela diz, e a guia avisa que pode sair sem o preparo.
  tipos.estado.fora = true;
  await abrir('showExamTypes');
  await cad.getByText('O servidor não respondeu.').waitFor();
  ok(await cad.getByRole('button', { name: 'Tentar de novo' }).isVisible() && await cad.getByRole('button', { name: 'Editar Audiometria' }).isVisible(), 'sem servidor, avisa, oferece tentar de novo e mantém o que já estava');
  await abrir('showExams', { personId: 'c1', type: 'PERIÓDICO' });
  await guia.waitFor();
  ok(/não carregou: a mensagem e a guia podem sair sem o preparo/.test(await guia.evaluate((d) => d.textContent)), 'a guia avisa que o cadastro não carregou');
  await guia.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await guia.waitFor({ state: 'detached' });
  tipos.estado.fora = false;

  // 8. Larguras e temas, nas três telas e na janela do cadastro.
  const sobra = () => s.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, d ? d.scrollWidth - d.clientWidth : 0);
  });
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: largura < 500 ? 844 : 900 });
      const onde = `${largura}px ${escuro ? 'escuro' : 'claro'}`;
      const ruins = [];
      for (const f of ['showExams', 'showExamsResult', 'showExamTypes']) {
        await abrir(f);
        if ((await sobra()) > 0) ruins.push(f);
        if (largura === 390 || largura === 1440) await foto(`${f}-${largura}-${escuro ? 'escuro' : 'claro'}`, largura === 390);
      }
      await cad.getByRole('button', { name: 'Editar Audiometria' }).click();
      if ((await sobra()) > 0) ruins.push('janela do tipo');
      // O tema escuro já apagou a marca da caixa (regra das janelas): marcada tem de ficar na cor da tela.
      const marca = await jan.getByLabel('Ativo').evaluate((c) => c.checked && getComputedStyle(c).backgroundImage !== 'none');
      if (!marca) ruins.push('caixa Ativo sem a marca');
      if (largura === 390) await foto(`tipos-janela-390-${escuro ? 'escuro' : 'claro'}`);
      await jan.getByRole('button', { name: 'Cancelar' }).first().click();
      await jan.waitFor({ state: 'detached' });
      ok(!ruins.length, `${onde}: sem rolagem para o lado` + (ruins.length ? ': ' + ruins.join() : ''));
    }
  }
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} catch (e) {
  console.error(e);
  falhas++;
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
