// DES - Contrato de Trabalho: o modelo oficial, os dados reunidos dos cadastros, a prévia, gerar a versão (que vai para Documentos), a
// lista de versões, imprimir, o contrato de experiência e o documento ilegível. Os modelos e as versões moram no aparelho
// (cicluz-contratos-v1); a experiência, no servidor (fingido aqui; ver também tests/experiencia-telas.mjs). Dados fictícios.
// Uso: node tests/contrato-trabalho-telas.mjs [pasta]  (com a pasta, guarda retratos para comparar duas versões)
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';
import { abrirSite, contador, guardar, retratista, sobra } from './tela-do-site.mjs';

const PASTA = process.argv[2];
const KEY = 'cicluz-contratos-v1';
const t = contador(), ok = t.ok.bind(t), retrato = retratista(PASTA), erros = [];
const navegador = await abrirNavegador();
const site = await iniciar();
const limpo = (s) => s.replace(/\s+/g, ' ').trim();
const abrir = (doc) => abrirSite({
  navegador, url: site.url, erros, docs: doc ? { [KEY]: doc } : {},
  globais: ['showContracts', 'CicluzContracts', 'CicluzPeople', 'CicluzDocuments', 'CicluzJornada', 'CicluzOrg', 'CicluzJobCards', 'CicluzExperienciaRegras'],
  preparar: () => {
    const P = window.CicluzPeople, get = P.get;
    const pessoas = [
      { id: 'c1', name: 'Ana Teste', status: 'ATIVO', active: true, cpf: '11144477735', birthDate: '1990-05-10', jobName: 'Atendente', orgUnitIds: ['copa'], sector: 'Copa', experience: { start: '2026-11-20', stage1Days: 45, stage2Days: 45, notes: '', versao: 2 } },
      { id: 'c2', name: 'Bruno Teste', status: 'CANDIDATO', active: true, complete: { status: 'concluido' }, cpf: '', jobName: 'Padeiro', orgUnitIds: [] },
      { id: 'c3', name: 'Caio Teste', status: 'CANDIDATO', active: true, orgUnitIds: [] },
      { id: 'c4', name: 'Dora Teste', status: 'DESLIGADO', active: false, orgUnitIds: [] },
    ];
    const exames = [
      { id: 'e1', personId: 'c1', type: 'ADMISSIONAL', result: 'APTO', date: '2026-11-10', createdAt: '2026-11-09T10:00:00Z', company: { name: 'Padaria Teste', cnpj: '11222333000181' } },
      { id: 'e2', personId: 'c1', type: 'PERIÓDICO', result: 'INAPTO', date: '2026-11-12', createdAt: '2026-10-09T10:00:00Z', company: { name: 'Outra Teste', cnpj: '' } },
    ];
    window.gravadas = [];
    P.load = () => {};
    P.get = () => ({ ...get(), people: pessoas, exams: exames });
    P.byId = (id) => pessoas.find((x) => x.id === id);
    P.selectable = () => pessoas.map((x) => ({ id: x.id, name: x.name, jobName: x.jobName, active: x.active }));
    P.podeEditar = () => !window.semPermissao;
    P.avisoExperiencia = () => 12;
    P.salvarExperiencia = async (id, e) => {
      window.gravadas.push({ id, ...e });
      if (window.recusar) return { erro: window.recusar };
      const { versao, ...campos } = e;
      pessoas.find((x) => x.id === id).experience = { ...campos, versao: (versao || 0) + 1 };
      return {};
    };
    window.CicluzJornada = {
      ...window.CicluzJornada, load() {},
      effective: (id) => (id === 'c1' ? { shift: { name: 'Manhã', start: '06:00', end: '14:20' }, breakStart: '10:00', breakEnd: '11:00', ownBreak: true, weekNet: 2640, scale: { name: '6x1', days: [1, 2, 3, 4, 5, 6] } } : null),
      calc: () => ({ net: 440 }), daysText: () => 'Seg a Sáb', offText: () => 'Dom',
    };
    window.CicluzOrg = { ...window.CicluzOrg, namesOf: (ids, n) => (ids?.length ? [['Loja'], ['Copa'], []][n - 1] : []) };
    window.CicluzJobCards = { ...window.CicluzJobCards, forJobName: (n) => (n === 'Atendente' ? { cbo: '5134-35', card: { contractType: 'CLT', regime: 'Mensalista', salaryRef: '', benefits: ['Vale-transporte', 'Refeição'] } } : null) };
    window.impressos = [];
    const por = document.body.append.bind(document.body);
    document.body.append = (...n) => { for (const x of n) if (x.tagName === 'IFRAME' && x.title === 'Impressão') { window.impressos.push(x.srcdoc); return; } por(...n); };
  },
});
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');

try {
  const { p, documento, ctx } = await abrir(null);
  const V = p.locator('#contracts-view');
  const campo = (n) => V.getByLabel(n, { exact: true });
  const [fModelo, fContrato] = [V.locator('form.uniforms-form').nth(0), V.locator('form.uniforms-form').nth(1)];
  const texto = async (l) => limpo(await l.innerText());
  const janela = p.locator('dialog[open]');
  const fechada = () => p.waitForFunction(() => !document.querySelector('dialog[open]'));
  const enviar = (f) => f.evaluate((x) => x.requestSubmit());
  const tabela = async () => (await fContrato.locator('tbody tr').allInnerTexts()).map(limpo);

  await p.evaluate(() => window.showContracts());
  ok((await texto(p.locator('#crumb'))).includes('DES - Contrato de Trabalho') && (await texto(p.locator('#title'))) === 'DES - Contrato de Trabalho', 'o topo mostra a tela');
  ok((await texto(fModelo)).includes('Modelo oficial de Contrato de Trabalho pendente de disponibilização.'), 'sem modelo, avisa que está pendente');
  ok((await campo('Colaborador').locator('option').allTextContents()).join('|') === 'Selecione o colaborador|Ana Teste|Bruno Teste (candidato)', 'só ativos e candidatos com o Completo concluído');
  ok((await campo('Data de início do contrato').inputValue()) === '08/12/2026' && (await texto(fContrato)).includes('Selecione o colaborador'), 'a data abre em hoje');
  ok(await fContrato.getByRole('button', { name: 'Gerar contrato' }).isDisabled(), 'gerar fica desligado sem pessoa');
  await retrato(p, 'vazio', V);

  // ---------- Os dados reunidos ----------
  await campo('Colaborador').selectOption('c2');
  ok((await texto(fContrato)).includes('Pendente de dados') && (await texto(fContrato)).includes('Faltando para gerar: CPF, Data de nascimento, Empresa, CNPJ, Horário, Intervalo, Escala.'), 'diz o que falta e de onde vem');
  ok((await fContrato.locator('tr.is-attention').count()) === 7, 'as linhas que faltam ficam destacadas');
  await retrato(p, 'faltando', V);
  await campo('Colaborador').selectOption('c1');
  const linhas = await tabela();
  ok(linhas.some((x) => x === 'CPF * 111.444.777-35 Cadastro Simples') && linhas.some((x) => x.startsWith('Empresa * Padaria Teste')) && linhas.some((x) => x.startsWith('CNPJ * 11.222.333/0001-81')), 'CPF, empresa e CNPJ do exame da própria pessoa');
  ok(linhas.some((x) => x.startsWith('Horário * Manhã · 06:00 às 14:20')) && linhas.some((x) => x.startsWith('Intervalo * 10:00 às 11:00 (individual)')) && linhas.some((x) => x.startsWith('Jornada diária 7h20')) && linhas.some((x) => x.startsWith('Jornada semanal 44h00')) && linhas.some((x) => x.startsWith('Escala * 6x1 · Seg a Sáb · folga Dom')), 'horário, intervalo, jornadas e escala');
  ok(linhas.some((x) => x.startsWith('Experiência — 1ª etapa 45 dia(s) · até 03/01/2027')) && linhas.some((x) => x.startsWith('Exame admissional APTO · exame em 10/11/2026')) && linhas.some((x) => x.startsWith('Remuneração de referência Não informado')), 'experiência, exame e o que não foi informado');
  ok((await campo('Data de início do contrato').inputValue()) === '20/11/2026' && (await campo('Duração de referência').inputValue()) === '90' && (await campo('1ª etapa (dias)').inputValue()) === '45', 'traz o contrato de experiência da pessoa');
  ok((await texto(fContrato)).includes('Pendente de modelo'), 'com os dados completos, falta o modelo');
  await retrato(p, 'sem-modelo', V);
  await fContrato.getByRole('button', { name: 'Gerar prévia demonstrativa' }).click();
  ok((await texto(janela)).includes('FICHA DEMONSTRATIVA: NÃO É CONTRATO DE TRABALHO.') && (await texto(janela)).includes('pendente de disponibilização'), 'a prévia avisa que não é contrato');
  await retrato(p, 'previa', janela);
  await janela.getByRole('button', { name: 'Imprimir' }).click();
  ok(await p.evaluate(() => window.impressos.length === 1 && window.impressos[0].includes('<h2>Ficha demonstrativa — Ana Teste</h2>') && window.impressos[0].includes('111.444.777-35')), 'imprime a ficha');
  if (PASTA) guardar(PASTA, 'impresso.json', await p.evaluate(() => window.impressos[0]));
  await janela.getByRole('button', { name: 'Fechar' }).last().click();
  await fechada();

  // ---------- Experiência ----------
  await campo('Duração de referência').selectOption('60');
  ok((await campo('Prorrogação (dias)').inputValue()) === '15', 'trocar a duração acerta a prorrogação');
  await campo('1ª etapa (dias)').fill('30');
  ok((await campo('Prorrogação (dias)').inputValue()) === '30' && (await texto(fContrato)).includes('1ª etapa: 30 dia(s), de 20/11/2026 a 19/12/2026. Prorrogação: 30 dia(s), de 20/12/2026 a 18/01/2027. Total: 60 dia(s) de 90.'), 'as datas da conta aparecem antes de salvar');
  await campo('Prorrogação (dias)').fill('40');
  ok((await texto(fContrato)).includes('A soma das etapas (70 dias) é diferente da duração escolhida (60 dias).'), 'soma diferente da duração escolhida avisa');
  await campo('Prorrogação (dias)').fill('30');
  await retrato(p, 'experiencia', V);
  await fContrato.getByRole('button', { name: 'Confirmar e salvar prazos' }).click();
  ok((await texto(janela)).includes('Confirmar os períodos?'), 'pede confirmação');
  await p.evaluate(() => { window.recusar = 'Outra pessoa mudou.'; });
  await janela.getByRole('button', { name: 'Confirmar e salvar' }).click();
  await janela.getByText('Outra pessoa mudou.').waitFor();
  ok(true, 'a recusa do servidor aparece na janela');
  await p.evaluate(() => { window.recusar = ''; });
  await janela.getByRole('button', { name: 'Confirmar e salvar' }).click();
  await fechada();
  ok(JSON.stringify(await p.evaluate(() => window.gravadas.at(-1))) === '{"id":"c1","start":"2026-11-20","stage1Days":30,"stage2Days":30,"notes":"","versao":2}', 'manda ao servidor com a versão: ' + JSON.stringify(await p.evaluate(() => window.gravadas.at(-1))));
  ok((await texto(fContrato)).includes('Prazos salvos: ') && (await tabela()).some((x) => x.startsWith('Experiência — 1ª etapa 30 dia(s)')), 'a tela mostra os prazos novos');
  ok((await fContrato.locator('[role=alert]').allInnerTexts()).join('') === '' && !(await janela.count()), 'confirmar a janela não envia o formulário de trás');
  await p.evaluate(() => { window.semPermissao = true; });
  await fContrato.getByRole('button', { name: 'Confirmar e salvar prazos' }).click();
  ok((await texto(fContrato)).includes('Só quem edita colaboradores grava o contrato de experiência.'), 'sem permissão, avisa e não grava');
  await p.evaluate(() => { window.semPermissao = false; });

  // ---------- Modelo oficial ----------
  await enviar(fModelo);
  ok((await texto(fModelo.locator('[role=alert]'))) === 'Informe o nome do modelo. Escolha o arquivo PDF do modelo. Confirme que é o modelo oficial aprovado.', 'diz tudo o que falta no modelo');
  await campo('Nome do modelo').fill('Modelo A');
  await campo('Arquivo do modelo (PDF)').setInputFiles({ name: 'modelo.pdf', mimeType: 'application/pdf', buffer: PDF });
  await fModelo.locator('input[type=checkbox]').evaluate((c) => c.click()); // o site mostra uma chave Sim/Não no lugar da caixa
  await enviar(fModelo);
  await fModelo.getByText('Modelo oficial cadastrado.').waitFor();
  const comModelo = await texto(fModelo);
  ok(comModelo.includes('Modelo oficial disponível: Modelo A') && comModelo.includes('Modelo A · modelo.pdf'), 'o modelo entra na lista');
  ok((await campo('Nome do modelo').inputValue()) === '' && !(await fModelo.locator('input[type=checkbox]').isChecked()), 'e o formulário fica em branco');
  ok((await texto(fContrato)).includes('Pronto para gerar') && (await campo('Modelo oficial').locator('option:checked').textContent()) === 'Modelo A', 'a pessoa fica pronta para gerar');
  await retrato(p, 'pronto', V);
  await fModelo.getByRole('button', { name: 'Desativar', exact: true }).click();
  ok((await texto(fModelo)).includes('(inativo)') && (await texto(fContrato)).includes('Pendente de modelo'), 'desativar o modelo tira da escolha');
  await fModelo.getByRole('button', { name: 'Reativar', exact: true }).click();

  // ---------- Gerar ----------
  await enviar(fContrato);
  ok((await texto(janela)).includes('Será registrada a versão do contrato de Ana Teste com o modelo "Modelo A"'), 'gerar pede confirmação');
  await retrato(p, 'gerar', janela);
  await janela.getByRole('button', { name: 'Gerar contrato' }).click();
  await fechada();
  ok((await texto(fContrato)).includes('Versão gerada e enviada a Documentos Colaboradores'), 'avisa para onde foi');
  const versoes = V.locator('.uniforms-table').last();
  ok((await texto(versoes)).includes('Ana Teste 1 Modelo A 08/12/2026 Gerado · aguardando assinatura'), 'a versão entra na lista: ' + (await texto(versoes)));
  const doc = await documento(KEY);
  ok(Object.keys(doc.versions[0]).join() === 'id,personId,number,modelId,modelName,start,at,by,snapshot,docRecordId' && doc.versions[0].by === 'Revisão local' && doc.versions[0].start === '2026-11-20', 'o documento gravado tem o mesmo formato: ' + Object.keys(doc.versions[0]).join());
  ok(await p.evaluate(([a, b]) => { const r = window.CicluzDocuments.recordById('c1', b); return !!r && window.CicluzContracts.versionsOf('c1')[0].id === a && window.CicluzContracts.experienceOf('c1').d1 === 30; }, [doc.versions[0].id, doc.versions[0].docRecordId]), 'Documentos recebe o registro e a ponte responde');
  if (PASTA) guardar(PASTA, 'gravados.json', { modelo: { ...doc.models[0], id: 0, file: { ...doc.models[0].file, id: 0 } }, versao: { ...doc.versions[0], id: 0, modelId: 0, docRecordId: 0 }, experiencia: await p.evaluate(() => window.CicluzContracts.experienceOf('c1')) });
  await V.getByRole('button', { name: 'Ver versão 1 de Ana Teste' }).click();
  ok((await texto(janela)).includes('Contrato — versão 1 — Ana Teste') && (await texto(janela)).includes('Dados congelados na geração desta versão.'), 'a versão mostra os dados congelados');
  await retrato(p, 'versao', janela);
  await janela.getByRole('button', { name: 'Marcar como impresso' }).click();
  await fechada();
  ok((await texto(versoes)).includes('Impresso · aguardando assinatura') && !!(await documento(KEY)).versions[0].printedAt, 'marcar como impresso muda a situação');
  await retrato(p, 'versoes', V);
  await p.evaluate((id) => window.CicluzContracts.showVersion(id), doc.versions[0].id);
  ok(!(await janela.getByRole('button', { name: 'Marcar como impresso' }).count()), 'impresso uma vez, o botão sai (e a ponte abre a versão)');
  await janela.getByRole('button', { name: 'Abrir em Documentos Colaboradores' }).click();
  ok(await p.evaluate(() => document.getElementById('documents-view').classList.contains('show')), 'abre em Documentos');

  await p.evaluate(() => window.showContracts({ personId: 'c2' }));
  ok((await campo('Colaborador').inputValue()) === 'c2' && (await campo('1ª etapa (dias)').inputValue()) === '', 'abre já na pessoa pedida');
  await p.evaluate(() => { window.abriuTeste = 0; window.showTrial = () => { window.abriuTeste++; }; });
  await fContrato.getByRole('button', { name: 'Ver vencimentos em DES - Período de Teste' }).click();
  ok(await p.evaluate(() => window.abriuTeste === 1), 'o atalho leva aos vencimentos');
  for (const w of [1440, 768, 390]) ok((await sobra(p, w)) <= 0, w + 'px sem rolagem para o lado');
  await ctx.close();

  const ruim = await abrir('{"version":9}');
  await ruim.p.evaluate(() => window.showContracts({ personId: 'c1' }));
  // Só quem pode ter contrato: quem foi inativado sai da tela, e outra tela não consegue abrir em quem não pode.
  const eleg = await abrir({ version: 1, models: [{ id: 'm1', name: 'Modelo A', file: { id: 'f1', name: 'a.pdf', type: 'application/pdf', size: 9 }, active: true, approvedAt: '2026-12-01T10:00:00.000Z' }], versions: [] });
  const E = eleg.p.locator('#contracts-view'), quem = E.getByLabel('Colaborador', { exact: true }), gerarE = E.getByRole('button', { name: 'Gerar contrato' });
  await eleg.p.evaluate(() => window.showContracts({ personId: 'c1' }));
  ok((await quem.inputValue()) === 'c1' && (await gerarE.isEnabled()), 'pessoa ativa pode gerar');
  await E.getByLabel('Modelo oficial', { exact: true }).selectOption('');
  ok(await gerarE.isDisabled(), 'sem modelo escolhido não gera');
  await E.getByLabel('Modelo oficial', { exact: true }).selectOption('m1');
  await eleg.p.evaluate(() => { window.CicluzPeople.byId('c1').status = 'INATIVO'; window.showContracts(); });
  ok((await quem.inputValue()) === '' && (await gerarE.isDisabled()) && (await E.getByRole('button', { name: 'Gerar prévia demonstrativa' }).isDisabled()), 'inativado depois de escolhido, sai da tela');
  await eleg.p.evaluate(() => window.showContracts({ personId: 'c3' }));
  ok((await quem.inputValue()) === '' && (await gerarE.isDisabled()), 'candidato sem o Completo não abre');
  await eleg.ctx.close();
  const VR = ruim.p.locator('#contracts-view');
  ok(limpo(await VR.locator('.uniforms-content > .people-alert').innerText()).startsWith('Não foi possível ler os contratos salvos'), 'documento ilegível: avisa');
  ok(await VR.getByRole('button', { name: 'Gerar contrato' }).isDisabled(), 'e não deixa gerar');
  ok((await ruim.documento(KEY)).version === 9, 'nem grava por cima');
  t.fim(erros);
} finally {
  await navegador.close();
  site.servidor.close();
}
