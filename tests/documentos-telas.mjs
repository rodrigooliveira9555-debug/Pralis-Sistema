// DES - Documentos Colaboradores e DES - Receber Documentos: a lista de categorias, os colaboradores de cada documento, anexar, conferir,
// substituir, remover, editar, registro novo, não aplicável, a assinatura (física e externa), os documentos pessoais do Cadastro Completo,
// os comprovantes de uniformes, a seção na Ficha, o recebimento e o documento ilegível. Tudo no aparelho: cicluz-documentos-v1 e, para os
// arquivos, IndexedDB. Dados fictícios. Uso: node tests/documentos-telas.mjs [pasta]  (com a pasta, guarda retratos para comparar)
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';
import { abrirSite, contador, guardar, retratista, sobra } from './tela-do-site.mjs';

const PASTA = process.argv[2];
const KEY = 'cicluz-documentos-v1';
const t = contador(), ok = t.ok.bind(t), retrato = retratista(PASTA), erros = [];
const navegador = await abrirNavegador();
const site = await iniciar();
const limpo = (s) => s.replace(/\s+/g, ' ').trim();
const arq = (id, name, type = 'application/pdf') => ({ id, name, type, size: 2048 });
const reg = (id, m = {}) => ({ id, label: '', files: [], versions: [], createdAt: '2026-11-01T10:00:00.000Z', ...m });
const SEMENTE = {
  version: 1,
  people: {
    c1: {
      cats: {
        armario: { na: null, records: [reg('r1', { files: [arq('f1', 'armario.pdf')], receivedAt: '2026-11-02', origin: 'WhatsApp', checkedAt: '2026-11-03T12:00:00.000Z', checkedBy: 'DP Teste' })] },
        saude: { na: null, records: [reg('r2', { files: [arq('f2', 'saude.pdf')], receivedAt: '2026-11-04' })] },
        conduta: { na: { reason: 'Não usa', at: '2026-11-05T12:00:00.000Z', by: 'DP Teste' }, records: [] },
        contrato: { na: null, records: [reg('r3', { label: 'Contrato — versão 1', generated: { versionId: 'v1', at: '2026-11-06T12:00:00.000Z', model: 'Modelo A' } })] },
      },
      history: [],
      personal: [
        { id: 'p1', docType: 'RG (frente)', owner: 'colaborador', dependent: null, dependentName: '', origin: 'Cadastro Completo', at: '2026-11-07T12:00:00.000Z', file: arq('f3', 'rg.jpg', 'image/jpeg'), checkedAt: null, checkedBy: '' },
        { id: 'p2', docType: 'Certidão', owner: 'dependente', dependent: 0, dependentName: 'Lia', origin: 'Cadastro Completo', at: '2026-11-08T12:00:00.000Z', file: arq('f4', 'certidao.pdf'), checkedAt: '2026-11-09T12:00:00.000Z', checkedBy: 'DP Teste' },
        { id: 'p3', docType: 'CPF', owner: 'colaborador', dependent: null, dependentName: '', origin: 'Cadastro Completo', at: '2026-11-01T12:00:00.000Z', replacedAt: '2026-11-02T12:00:00.000Z', file: arq('f5', 'cpf.pdf'), checkedAt: null, checkedBy: '' },
      ],
    },
    c4: { cats: { armario: { na: null, records: [reg('r9', { files: [arq('f9', 'antigo.pdf')], receivedAt: '2026-01-02' })] } }, history: [] },
  },
};
const abrir = (doc) => abrirSite({
  navegador, url: site.url, erros, docs: doc ? { [KEY]: doc } : {},
  globais: ['showDocuments', 'showDocReceive', 'CicluzDocuments', 'CicluzPeople', 'CicluzUniformReceipt', 'CicluzUniformStore', 'CicluzDocCapture', 'CicluzTransferencias'],
  preparar: () => {
    const P = window.CicluzPeople, get = P.get;
    const pessoas = [
      { id: 'c1', name: 'Ana Teste', status: 'ATIVO', cpf: '11144477735', jobName: 'Atendente', email: 'ana@teste.example' },
      { id: 'c2', name: 'Bruno Teste', status: 'ATIVO', cpf: '', jobName: '' },
      { id: 'c3', name: 'Caio Teste', status: 'CANDIDATO', cpf: '' },
      { id: 'c4', name: 'Dora Teste', status: 'INATIVO', cpf: '' },
    ];
    P.load = () => {};
    P.get = () => ({ ...get(), people: pessoas });
    P.byId = (id) => pessoas.find((x) => x.id === id);
    P.selectable = () => pessoas.map((x) => ({ id: x.id, name: x.name, jobName: x.jobName, active: x.status === 'ATIVO' }));
    window.CicluzUniformStore.load = () => {};
    window.CicluzUniformStore.get = () => ({
      movements: [
        { id: 'm1', type: 'ENTREGUE', status: 'ATIVO', date: '2026-11-10', createdAt: '2026-11-10T10:00:00Z', collaboratorId: 'c1', collaboratorName: 'Ana Teste', items: [{ uniformId: 'camiseta', quantity: 2 }] },
        { id: 'm2', type: 'DEVOLVIDO', status: 'CANCELADO', date: '2026-11-12', createdAt: '2026-11-12T10:00:00Z', collaboratorId: 'x9', collaboratorName: 'Pessoa Antiga', items: [{ uniformId: 'touca', quantity: 1 }] },
      ],
    });
    window.CicluzUniformUI.uniformName = (id) => ({ camiseta: 'Camiseta', touca: 'Touca' })[id] || id;
    window.abertos = [];
    window.CicluzUniformReceipt.open = (id) => window.abertos.push('recibo ' + id);
    window.abrirFicha = window.showCollaborators;
    window.showCollaborators = (o) => window.abertos.push('ficha ' + o.personId);
    window.CicluzContracts.showVersion = (id) => window.abertos.push('versao ' + id);
    window.open = (u) => { window.abertos.push('janela ' + new URL(u).pathname); return null; };
  },
});
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const pdf = (name = 'assinado.pdf') => ({ name, mimeType: 'application/pdf', buffer: PDF });
const semIds = (v) => JSON.parse(JSON.stringify(v), (k, x) => (/^(id|docRecordId)$/.test(k) && /^[0-9a-f-]{30,}$/.test(x) ? 'novo' : x));

try {
  const { p, documento, ctx } = await abrir(SEMENTE);
  const V = p.locator('#documents-view'), painel = V.locator('.docs-person-panel');
  const texto = async (l) => limpo(await l.innerText());
  const janela = p.locator('dialog[open]').last();
  const fechada = () => p.waitForFunction(() => !document.querySelector('dialog[open]'));
  const gravado = async (pessoa, cat) => (await documento(KEY)).people[pessoa].cats[cat];
  const historico = async (pessoa) => (await documento(KEY)).people[pessoa].history.map((h) => h.text);
  const botao = (onde, nome) => onde.getByRole('button', { name: nome, exact: true });
  const salvar = () => janela.locator('form.account-editor').evaluate((f) => f.requestSubmit());
  const anexar = async (alvo, arquivos) => {
    const [escolha] = await Promise.all([p.waitForEvent('filechooser'), alvo.click()]);
    await escolha.setFiles(arquivos);
    await janela.waitFor();
  };
  const linha = (nome) => V.locator('.docs-table tbody tr').filter({ hasText: nome });

  // A lista de documentos
  await p.evaluate(() => window.showDocuments());
  ok((await texto(p.locator('#crumb'))).includes('DES - Documentos Colaboradores') && (await texto(p.locator('#title'))) === 'DES - Documentos Colaboradores', 'o topo mostra a tela');
  const itens = (await V.locator('.docs-nav-item').allInnerTexts()).map(limpo);
  ok(itens.length === 15 && itens[0] === '1 Termo de Responsabilidade pelo Uso do Armário e Guarda de Pertences Pessoais 1 de 2 concluído(s)', '13 documentos, os pessoais e os comprovantes: ' + itens[0]);
  ok(itens[6].endsWith('0 de 2 concluído(s) · 1 a conferir') && itens[7].endsWith('0 de 1 concluído(s) · 1 não aplicável'), 'conta o que está a conferir e o não aplicável');
  ok(itens[13] === '• Documentos pessoais e cadastrais 2 recebido(s) pelo Cadastro Completo · 1 a conferir' && itens[14] === '• Comprovantes de uniformes 2 comprovante(s) de entrega, venda ou devolução', 'conta os pessoais e os comprovantes');
  await retrato(p, 'lista', V);

  // Um documento: modelo, colaboradores ativos e situação
  await V.locator('.docs-nav-item').nth(1).click();
  ok((await texto(V.locator('h2'))) === 'Termo de Recebimento e Responsabilidade de Uniforme' && (await texto(V.locator('.head p').first())) .startsWith('Documentos Colaboradores / 2 de 1'), 'abre o documento');
  ok((await V.locator('.docs-table tbody tr').count()) === 2 && (await texto(linha('Bruno'))) === 'Bruno Teste — Pendente', 'só os ativos, com a situação: ' + (await texto(linha('Bruno'))));
  ok((await V.getByRole('link', { name: 'Baixar Modelo' }).getAttribute('download')) === 'Termo de Recebimento e Responsabilidade de Uniforme.pdf', 'baixa o modelo com o nome do documento');
  await retrato(p, 'documento', V);

  // Anexar: arquivo ruim, conferência antes, data obrigatória
  const anexo = V.getByRole('button', { name: 'Anexar documento assinado de Ana Teste' });
  await anexar(anexo, { name: 'texto.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  ok((await texto(janela)).includes('Nada foi anexado. texto.txt: formato não aceito (use JPG, PNG, WEBP ou PDF).'), 'recusa formato');
  await botao(janela, 'Fechar').first().click(); await fechada();
  await anexar(anexo, { name: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('nada') });
  ok((await texto(janela)).includes('falso.pdf: o conteúdo não é um PDF válido'), 'recusa PDF falso');
  await botao(janela, 'Fechar').first().click(); await fechada();
  await anexar(anexo, [pdf(), { name: 'pagina2.png', mimeType: 'image/png', buffer: PNG }]);
  ok((await texto(janela)).includes('Ana Teste · 2 arquivo(s).') && (await janela.locator('figure').count()) === 2, 'mostra os arquivos antes de anexar');
  await janela.getByLabel('Data do recebimento').fill('31/12/2026');
  await salvar();
  ok((await texto(janela)).includes('A data do recebimento não pode ser futura.'), 'não aceita data futura');
  await janela.getByLabel('Data do recebimento').fill('');
  await salvar();
  ok((await texto(janela)).includes('Informe a data do recebimento (DD/MM/AAAA).'), 'exige a data');
  await janela.getByLabel('Data do recebimento').fill('07/12/2026');
  await janela.getByLabel('Origem do recebimento').selectOption('E-mail');
  await janela.getByLabel('Observações').fill('Duas páginas');
  await salvar(); await fechada();
  await V.getByText('Documento anexado: Termo de Recebimento e Responsabilidade de Uniforme aguarda conferência.').waitFor();
  let k = await gravado('c1', 'uniforme');
  ok(Object.keys(k.records[0]).join() === 'id,label,files,versions,createdAt,receivedAt,checkedAt,checkedBy,notes,origin' && Object.keys(k.records[0].files[0]).join() === 'id,name,type,size', 'grava no mesmo formato: ' + Object.keys(k.records[0]).join());
  ok((await historico('c1')).at(-1) === 'Termo de Recebimento e Responsabilidade de Uniforme: documento anexado (origem: E-mail); aguardando conferência.', 'registra no histórico');
  ok((await texto(linha('Ana'))) === 'Ana Teste Atendente Aguardando conferência', 'a lista muda para aguardando conferência');

  // Painel da pessoa
  await V.getByRole('button', { name: 'Mais opções de Ana Teste' }).click();
  await painel.waitFor();
  ok((await texto(painel)).includes('111.444.777-35') && (await texto(painel)).includes('Origem do recebimento E-mail'), 'o painel traz os dados e o registro');
  ok((await painel.locator('.docs-actions').first().locator('button').evaluateAll((b) => b.map((x) => x.textContent + (x.disabled ? ' (desligado)' : '')))).join('|') === 'Tirar Foto (desligado)|Selecionar Arquivo (desligado)|Visualizar Documento|Marcar como Conferido|Substituir Documento|Remover Anexo|Editar dados', 'botões conforme a situação');
  await retrato(p, 'painel', V);
  await botao(painel, 'Marcar como Conferido').click();
  await salvar();
  ok((await texto(janela)).includes('Marque a confirmação da conferência.'), 'conferir exige a confirmação');
  await janela.locator('input[type=checkbox]').evaluate((c) => c.click());
  await salvar(); await fechada();
  k = await gravado('c1', 'uniforme');
  ok(!!k.records[0].checkedAt && (await texto(V.locator('p[role=status]').first())) === 'Documento conferido: Termo de Recebimento e Responsabilidade de Uniforme.', 'confere o documento');
  ok((await texto(linha('Ana'))).endsWith('Concluído'), 'a lista mostra Concluído');

  // Substituir, editar, remover
  await anexar(botao(painel, 'Substituir Documento'), pdf('novo.pdf'));
  ok((await texto(janela)).includes('a conferência anterior deixa de valer'), 'substituir avisa da conferência');
  await salvar(); await fechada();
  await V.getByText('aguarda nova conferência.').waitFor();
  k = await gravado('c1', 'uniforme');
  ok(Object.keys(k.records[0].versions[0]).join() === 'files,receivedAt,checkedAt,checkedBy,endedAt,reason' && k.records[0].versions[0].reason === 'substituído' && k.records[0].checkedAt === null, 'o anterior vai para o histórico');
  await botao(painel, 'Editar dados').click();
  await salvar();
  ok((await texto(janela)).includes('Informe a descrição do registro.'), 'editar exige a descrição do registro');
  await janela.getByLabel('Descrição do registro').fill('Entrega de dezembro');
  await janela.getByLabel('Data do recebimento').fill('');
  await salvar();
  ok((await texto(janela)).includes('Documento anexado precisa da data do recebimento.'), 'com arquivo, a data é obrigatória');
  await janela.getByLabel('Data do recebimento').fill('06/12/2026');
  await janela.getByLabel('Observações').fill('Conferir manga');
  await salvar(); await fechada();
  k = await gravado('c1', 'uniforme');
  ok(k.records[0].label === 'Entrega de Dezembro' && k.records[0].receivedAt === '2026-12-06' && k.records[0].notes === 'Conferir manga', 'edita os dados do registro');
  await botao(painel, 'Remover Anexo').click();
  await salvar(); await fechada();
  k = await gravado('c1', 'uniforme');
  ok(!k.records[0].files.length && k.records[0].versions[1].reason === 'removido' && (await texto(painel)).includes('Removido em 08/12/2026 · não conferido'), 'remover guarda no histórico de anexos');
  await retrato(p, 'historico', V);

  // Registro novo e não aplicável
  await botao(painel, 'Adicionar novo registro').click();
  await salvar();
  ok((await texto(janela)).includes('Informe a descrição do registro.'), 'registro novo exige descrição');
  await janela.getByLabel('Descrição do registro').fill('Entrega de janeiro');
  await salvar(); await fechada();
  ok((await gravado('c1', 'uniforme')).records.length === 2 && (await painel.locator('.docs-record').count()) === 2, 'cria o segundo registro');
  await botao(painel, 'Marcar como Não aplicável').click();
  await janela.getByLabel('Justificativa').fill('não');
  await salvar();
  ok((await texto(janela)).includes('Informe a justificativa (mínimo de 5 caracteres).'), 'não aplicável exige justificativa');
  await janela.getByLabel('Justificativa').fill('Usa roupa própria');
  await salvar(); await fechada();
  ok((await texto(painel)).includes('Marcado como não aplicável em 08/12/2026') && (await texto(painel)).includes('Justificativa: Usa roupa própria'), 'mostra o não aplicável');
  await botao(painel, 'Desfazer Não aplicável').click();
  await salvar(); await fechada();
  ok((await gravado('c1', 'uniforme')).na === null, 'desfaz o não aplicável');
  await botao(painel, 'Ver ficha do colaborador').click();
  ok((await p.evaluate(() => window.abertos.at(-1))) === 'ficha c1', 'abre a ficha');

  // Assinatura física
  const cartao = painel.locator('.docs-record').first(), sinal = cartao.locator('.docs-sign');
  await botao(sinal, 'Visualizar modelo').click();
  ok((await p.evaluate(() => window.abertos.at(-1))).endsWith('/modelos/uniforme.pdf') && !!(await gravado('c1', 'uniforme')).records[0].viewedAt, 'visualizar o modelo marca a etapa');
  await botao(sinal, 'Registrar impressão').click();
  ok(await sinal.getByRole('button', { name: 'Impressão registrada em 08/12/2026' }).isDisabled(), 'registra a impressão uma vez');
  await botao(sinal, 'Registrar assinatura coletada').click();
  await janela.getByLabel('Data em que a assinatura foi coletada').fill('09/12/2026');
  await salvar();
  ok((await texto(janela)).includes('A data não pode ser futura.'), 'assinatura não pode ser futura');
  await janela.getByLabel('Data em que a assinatura foi coletada').fill('08/12/2026');
  await salvar(); await fechada();
  ok((await texto(sinal)).includes('Assinatura coletada em 08/12/2026') && (await historico('c1')).at(-1).endsWith('assinatura coletada em 08/12/2026; falta anexar e conferir.'), 'registra a assinatura coletada');
  await retrato(p, 'assinatura', V);
  // Assinatura em serviço externo
  await sinal.getByLabel('Forma de assinatura').selectOption({ index: 1 });
  await sinal.getByRole('button', { name: 'Preparar solicitação' }).click();
  ok((await janela.getByLabel(/^Contato do signatário/).inputValue()) === 'ana@teste.example', 'traz o contato do cadastro');
  await salvar(); await fechada();
  ok((await texto(sinal)).includes('Preparada — aguardando integração com o serviço de assinatura'), 'prepara a solicitação');
  await sinal.getByRole('button', { name: 'Registrar assinatura feita em serviço externo' }).click();
  await salvar();
  ok((await texto(janela)).includes('Informe o identificador externo. Anexe o arquivo final assinado.'), 'sem arquivo nem identificador, não registra');
  await janela.getByLabel('Identificador externo').fill('EXT-1');
  await janela.getByLabel('Arquivo final assinado').setInputFiles(pdf('final.pdf'));
  await salvar(); await fechada();
  k = await gravado('c1', 'uniforme');
  ok(k.records[0].origin === 'Assinatura eletrônica (serviço externo)' && k.records[0].esign.status === 'external' && k.records[0].files[0].name === 'final.pdf', 'guarda a assinatura externa');
  ok(Object.keys(k.records[0].esign).join() === 'signer,contact,modality,status,preparedAt,preparedBy,externalId,signedAt,finalFile,evidence,evidenceNote,registeredAt,registeredBy', 'no mesmo formato: ' + Object.keys(k.records[0].esign).join());
  await retrato(p, 'assinatura-externa', V);

  // Trocar de documento, fechar o painel e voltar
  await botao(painel, 'Fechar').click();
  ok(!(await painel.count()), 'fecha o painel');
  await V.locator('.transferencia-corpo select').selectOption('saude');
  ok((await texto(V.locator('h2'))).startsWith('Formulário de Autodeclaração') && (await texto(V)).includes('Documento com dados de saúde'), 'troca de documento e avisa da saúde');
  await V.getByRole('button', { name: 'Visualizar documento de Ana Teste' }).click();
  ok((await texto(janela)).includes('Abrir documento de saúde?'), 'saúde pede confirmação para abrir');
  await salvar();
  await p.getByText('1 arquivo(s) não estão mais neste navegador').waitFor();
  ok(true, 'avisa quando o arquivo não está no aparelho');
  await botao(janela, 'Fechar').first().click(); await fechada();
  await retrato(p, 'saude', V);
  await botao(V, 'Documentos Colaboradores').click();
  ok((await V.locator('.docs-nav-item').count()) === 15, 'volta para a lista');

  // Contrato: a versão gerada e a pessoa inativa
  await p.evaluate(() => window.showDocuments({ cat: 'contrato', personId: 'c1' }));
  ok((await texto(painel)).includes('Gerado pela plataforma em 06/11/2026 (modelo Modelo A)'), 'mostra a versão gerada do contrato');
  await botao(painel, 'Ver dados da versão').click();
  ok((await p.evaluate(() => window.abertos.at(-1))) === 'versao v1', 'abre os dados da versão');
  await retrato(p, 'contrato', V);
  await p.evaluate(() => window.showDocuments({ cat: 'armario', personId: 'c4' }));
  ok((await texto(painel)).includes('Colaborador inativo: documento preservado somente para consulta.') && (await botao(painel, 'Remover Anexo').isDisabled()), 'inativo é só consulta');
  await retrato(p, 'inativo', V);

  // Pessoais e comprovantes
  await p.evaluate(() => window.showDocuments());
  await V.locator('.docs-nav-item').nth(13).click();
  const pessoais = async () => (await V.locator('.docs-personal-table tbody tr').allInnerTexts()).map(limpo);
  ok((await pessoais()).join(' / ') === 'Ana Teste Certidão Dependente: Lia Cadastro Completo 08/11/2026 Conferido / Ana Teste RG (frente) Colaborador Cadastro Completo 07/11/2026 Recebido · a conferir', 'lista os pessoais: ' + (await pessoais()).join(' / '));
  await retrato(p, 'pessoais', V);
  await V.getByRole('button', { name: 'Marcar como conferido: RG (frente) de Ana Teste' }).click();
  await salvar(); await fechada();
  ok((await pessoais())[1].endsWith('Conferido') && (await documento(KEY)).people.c1.personal[0].checkedAt, 'confere o documento pessoal');
  await V.getByLabel('Filtrar colaborador').selectOption('c1');
  ok((await texto(V)).includes('2 documento(s) · 0 a conferir.'), 'filtra por colaborador');
  await p.evaluate(() => window.showDocuments());
  await V.locator('.docs-nav-item').nth(14).click();
  const recibos = (await V.locator('.docs-receipt-table tbody tr').allInnerTexts()).map(limpo);
  ok(recibos.join(' / ') === 'Pessoa Antiga 12/11/2026 Devolução Touca ×1 Cancelado / Ana Teste 10/11/2026 Entrega Camiseta ×2 Registrado', 'lista os comprovantes: ' + recibos.join(' / '));
  await V.getByRole('button', { name: 'Ver comprovante de Ana Teste em 10/11/2026' }).click();
  ok((await p.evaluate(() => window.abertos.at(-1))) === 'recibo m1', 'abre o comprovante');
  await V.getByLabel('Filtrar colaborador').selectOption('c1');
  ok((await texto(V)).includes('1 comprovante(s).'), 'filtra os comprovantes');
  await retrato(p, 'comprovantes', V);

  // A ponte: contrato gerado e situação, lidos pelas outras telas
  const ponte = await p.evaluate(() => {
    const D = window.CicluzDocuments;
    const rid = D.linkGenerated('c2', { versionId: 'v2', label: 'Contrato — versão 1', at: '2026-12-08T12:00:00.000Z', model: 'Modelo A' });
    return { gerado: D.recordById('c2', rid)?.state, cats: D.CATS.length, modelo: D.MODELS.conduta.pdf, situacao: [D.catState('c1', 'armario'), D.catLabel('c1', 'conduta')].join('|'), registros: D.records('c1', 'armario').map((r) => r.state).join() };
  });
  ok(ponte.gerado === 'pending' && ponte.cats === 13 && ponte.modelo === 'conduta.pdf' && ponte.situacao === 'done|Não aplicável' && ponte.registros === 'done', 'a ponte responde às outras telas');

  // A seção de documentos na Ficha do colaborador
  await p.evaluate(() => window.abrirFicha({ personId: 'c1' }));
  const secao = p.locator('.docs-file-section');
  ok(/^Documentos Pendente 1 concluída\(s\) · 11 pendente\(s\) \(2 a conferir\) · 1 não aplicável\(is\) · 1[13] categorias/.test(await texto(secao)), 'a seção da Ficha resume os documentos: ' + (await texto(secao)).slice(0, 130));
  ok((await secao.locator('.docs-personal-table tbody tr').count()) === 2 && (await secao.locator('.docs-receipt-table tbody tr').count()) === 1, 'com os pessoais e os comprovantes da pessoa');
  await retrato(p, 'secao', secao);
  await secao.getByRole('button', { name: 'Abrir em Documentos Colaboradores: Termo de Compromisso' }).click();
  ok((await texto(V.locator('h2'))) === 'Termo de Compromisso' && (await painel.count()) === 1, 'da seção abre o documento na pessoa');

  // Cadastro Completo: a foto entra no documento da pessoa aberta
  const captura = await p.evaluate(async () => {
    const cc = document.getElementById('cadastro-completo'), bloco = [...cc.querySelectorAll('.doc-capture')].find((b) => !b.querySelector('.doc-capture-type') && !b.closest('.dep-card'));
    if (!bloco) return { bloco: false };
    const estado = () => bloco.querySelector('.doc-capture-status').textContent;
    document.dispatchEvent(new CustomEvent('cicluz-complete-bound', { detail: { id: 'c2' } }));
    const antes = estado(), file = new File(['%PDF-1.4 teste'], 'comprovante.pdf', { type: 'application/pdf' });
    bloco.dispatchEvent(new CustomEvent('doc-capture', { bubbles: true, detail: { file, source: 'file', side: 'unica', block: bloco } }));
    for (let i = 0; i < 60 && !/anexado em/.test(estado()); i++) await new Promise((r) => setTimeout(r, 50));
    const depois = estado();
    document.dispatchEvent(new CustomEvent('cicluz-complete-bound', { detail: {} }));
    return { bloco: true, antes, depois, solto: estado(), pessoais: window.CicluzDocuments.personal('c2') };
  });
  ok(captura.antes === 'Nenhum arquivo anexado' && /: anexado em 08\/12\/2026 · comprovante\.pdf$/.test(captura.depois), 'o Cadastro Completo guarda o arquivo: ' + captura.depois);
  ok(captura.solto === 'Disponível ao abrir pelo link do candidato', 'sem pessoa, avisa que precisa do link');
  ok(Object.keys(captura.pessoais[0]).join() === 'id,docType,owner,dependent,dependentName,origin,at,file,checkedAt,checkedBy' && captura.pessoais[0].owner === 'colaborador', 'no mesmo formato');

  // Receber Documentos
  const R = p.locator('#doc-receive-view');
  await p.evaluate(() => window.showDocReceive());
  const campo = (n) => R.getByLabel(n, { exact: true });
  ok((await texto(p.locator('#title'))) === 'DES - Receber Documentos' && (await campo('Data do recebimento').inputValue()) === '08/12/2026', 'abre com a data de hoje');
  await R.locator('form.uniforms-form').evaluate((f) => f.requestSubmit());
  ok((await texto(R.locator('[role=alert]').first())) === 'Selecione o colaborador. Selecione o documento pendente. Anexe o arquivo recebido.', 'diz tudo o que falta');
  await campo('Colaborador').selectOption('c1');
  const opcoes = await campo('Documento pendente').locator('option').allTextContents();
  ok(opcoes[0] === 'Selecione o documento' && !opcoes.some((o) => /Armário|Código de Conduta/.test(o)) && opcoes.some((o) => o === 'Termo de Compromisso — pendente'), 'só os documentos pendentes: ' + (opcoes.length - 1));
  await retrato(p, 'receber', R);
  await campo('Documento pendente').selectOption('compromisso');
  await campo('Origem do recebimento').selectOption('WhatsApp');
  await R.getByLabel(/^Arquivo recebido/).setInputFiles(pdf('compromisso.pdf'));
  await campo('Observações').fill('Veio pelo celular');
  await R.locator('form.uniforms-form').evaluate((f) => f.requestSubmit());
  await R.getByText('Documento recebido (WhatsApp) e vinculado ao histórico de Ana Teste. Aguardando conferência.').waitFor();
  ok((await gravado('c1', 'compromisso')).records[0].notes === 'Veio pelo celular', 'grava no mesmo registro de Documentos');
  await campo('Colaborador').selectOption('c2');
  await campo('Documento pendente').selectOption('compromisso');
  await R.getByLabel(/^Arquivo recebido/).setInputFiles(pdf('compromisso2.pdf'));
  await R.locator('input[type=checkbox]').evaluate((c) => c.click());
  await R.locator('form.uniforms-form').evaluate((f) => f.requestSubmit());
  await R.getByText('conferido e vinculado ao histórico de Bruno Teste.').waitFor();
  ok(!!(await gravado('c2', 'compromisso')).records[0].checkedAt, 'já conferido sai como concluído');
  ok((await R.locator('tbody tr').allInnerTexts()).map(limpo).some((l) => l === '08/12/2026 Bruno Teste Termo de Compromisso WhatsApp Concluído'), 'a lista mostra os recebimentos: ' + limpo(await R.locator('tbody').innerText()).slice(0, 160));
  await retrato(p, 'recebidos', R);
  guardar(PASTA, 'gravado.json', semIds(await documento(KEY)));
  // Desligado depois de escolhido: o campo volta vazio e nada é anexado para ele
  await p.evaluate(() => { window.CicluzPeople.byId('c2').status = 'INATIVO'; window.showDocuments(); window.showDocReceive(); });
  ok((await campo('Colaborador').inputValue()) === '' && (await campo('Documento pendente').locator('option').allTextContents()).join() === 'Escolha o colaborador primeiro', 'quem foi desligado sai do campo Colaborador e dos pendentes');
  await R.getByLabel(/^Arquivo recebido/).setInputFiles(pdf('desligado.pdf'));
  await R.locator('form.uniforms-form').evaluate((f) => f.requestSubmit());
  ok((await texto(R.locator('[role=alert]').first())).startsWith('Selecione o colaborador.') && !JSON.stringify(await documento(KEY)).includes('desligado.pdf'), 'e não recebe documento');
  await p.evaluate(() => { window.CicluzPeople.byId('c2').status = 'ATIVO'; });
  for (const largura of [1440, 768, 390]) ok((await sobra(p, largura)) <= 0, `Receber: ${largura}px sem rolagem para o lado`);
  await p.evaluate(() => window.showDocuments({ cat: 'uniforme', personId: 'c1' }));
  for (const largura of [1440, 768, 390]) ok((await sobra(p, largura)) <= 0, `Documentos: ${largura}px sem rolagem para o lado`);
  await ctx.close();

  // Sem ninguém e documento ilegível
  const b = await abrir('{quebrado');
  const VB = b.p.locator('#documents-view');
  await b.p.evaluate(() => { window.CicluzPeople.get = () => ({ people: [], exams: [] }); window.CicluzUniformStore.get = () => ({ movements: [] }); window.showDocuments({ cat: 'regimento' }); });
  ok(limpo(await VB.innerText()).includes('Nenhum colaborador ativo.') && limpo(await VB.innerText()).includes('Modelo deste documento ainda não disponibilizado pela empresa'), 'sem ativos, explica');
  await retrato(b.p, 'vazio', VB);
  const recusou = await b.p.evaluate(() => window.CicluzDocuments.linkGenerated('c1', { versionId: 'v', label: 'x', at: '2026-12-08', model: '' }));
  ok(recusou === null && (await b.p.evaluate((c) => localStorage.getItem(c), KEY)) === '{quebrado', 'documento ilegível: nada é gravado por cima');
  await b.ctx.close();
  t.fim(erros);
} catch (e) {
  console.log('FALHOU parou no meio:', e.message.slice(0, 900), (e.stack || '').split('\n').find((l) => l.includes('documentos-telas')) || '', 'erros da página:', erros.join(' | '));
  process.exitCode = 1;
} finally {
  await navegador.close();
  site.servidor.close();
}
