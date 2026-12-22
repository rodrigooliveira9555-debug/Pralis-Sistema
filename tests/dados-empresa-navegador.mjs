// Configurações › Empresa › Dados da Empresa (tela nova em React, migração 22/12/2026) no navegador, com a API de verdade (Playwright +
// Chromium + Postgres limpo, dados fictícios): o cartão abre a tela nova; a empresa e o assinante de antes aparecem, e os dados pessoais
// do assinante saem do documento para o servidor (cifrados); a ficha em três etapas (Revisão só para leitura, Editar do bloco, as
// conferências de antes, a busca do CNPJ e do CEP); a filial com os assinantes da Matriz; a idade que liga o representante; excluir com a
// proteção da Matriz; o contrato do site antigo lê os assinantes do servidor; o caminho antigo saiu; quem grava sem a liberação não vê os
// dados pessoais; quem só vê não edita; Estrutura de Dados da Empresa; larguras 320/390/1024 claro e escuro.
// Rodar: npm run test:telas-api  (ou node tests/dados-empresa-navegador.mjs; precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const navegador = await abrirNavegador();
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');

const api = await iniciarApi();
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
const ENDERECO = { cep: '01001-000', logradouro: 'Rua Teste', numero: '10', complemento: 'Sala 1', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP' };
// CPF de teste (número inventado, dígitos válidos).
const CPF = '529.982.247-25';
await api.entrar(contexto, {
  'cicluz-compras-v1': {
    versao: 1, produtos: [],
    empresas: [{ id: 'emp-matriz', vinculo: 'matriz', situacao: 'ativo', cnpj: '11.222.333/0001-81', razaoSocial: 'Padaria Teste Ltda', nomeFantasia: 'Padaria Teste', regimeTributario: 'simples', endereco: ENDERECO,
      responsaveis: [{ id: 'resp-1', cargo: 'socio-proprietario', nome: 'Pessoa Assinante Teste', cpf: CPF, rg: 'MG-00.000.001', rgOrgao: 'SSP/MG', nacionalidade: 'Brasileira', estadoCivil: 'casado', profissao: 'Empresária', whatsapp: '(31) 99999-0000', email: 'assinante@exemplo.test', endereco: ENDERECO }] }],
  },
});
const novaPagina = async (ctx) => {
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await pg.route('https://fonts.gstatic.com/**', (r) => r.abort());
  // A BrasilAPI de mentira: o CNPJ da filial e um CEP; nada sai para a internet.
  await pg.route('https://brasilapi.com.br/**', (r) => {
    const u = r.request().url();
    if (u.includes('/cnpj/v1/11444777000161')) return r.fulfill({ json: { razao_social: 'PADARIA TESTE FILIAL LTDA', nome_fantasia: 'PADARIA TESTE FILIAL', cep: '30130000', descricao_tipo_de_logradouro: 'AVENIDA', logradouro: 'AFONSO PENA', numero: '100', complemento: '', bairro: 'CENTRO', municipio: 'BELO HORIZONTE', uf: 'MG' } });
    if (u.includes('/cep/v2/')) return r.fulfill({ json: { cep: '30130000', street: 'Avenida Afonso Pena', neighborhood: 'Centro', city: 'Belo Horizonte', state: 'MG' } });
    return r.fulfill({ status: 404, json: {} });
  });
  return pg;
};
const p = await novaPagina(contexto);
const botao = (nome) => p.getByRole('button', { name: nome, exact: true });
const mensagem = (t) => p.getByText(t, { exact: true }).first().waitFor({ timeout: 20000 });
const lista = p.getByRole('list', { name: 'Empresas cadastradas' });
const docServidor = async () => JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);

/* ---------- 1) O cartão abre a tela nova; a empresa de antes; os dados pessoais vão para o servidor ---------- */
const GRUPO = '#/configuracoes/empresa';
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-empresa', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/dados-empresa\?volta=/, { timeout: 60000 });
ok(new URL(p.url()).searchParams.get('volta') === '/index.html' + GRUPO, 'O cartão Dados da Empresa abre a tela nova e o Voltar aponta para os cartões de Empresa');
await lista.waitFor({ timeout: 30000 });
ok((await texto(lista.getByRole('listitem').first())).includes('Padaria Teste') && (await texto(lista)).includes('Matriz · 11.222.333/0001-81 · Padaria Teste Ltda · 1 assinante'), 'A Matriz de antes, com o resumo de sempre');
let doc = await docServidor();
ok(JSON.stringify(doc.empresas[0].responsaveis) === JSON.stringify([{ id: 'resp-1', cargo: 'socio-proprietario', nome: 'Pessoa Assinante Teste' }]) && !JSON.stringify(doc).includes('529.982') && Array.isArray(doc.produtos), 'O documento ficou só com id, cargo e nome do assinante (o CPF foi para o servidor, cifrado)');

/* ---------- 2) A ficha: Revisão só para leitura; Editar do bloco ---------- */
await botao('Ver dados de Padaria Teste').click();
await p.getByRole('heading', { name: 'Assinante da empresa — Sócio-proprietário' }).waitFor({ timeout: 15000 });
const main = p.locator('main');
ok((await texto(main)).includes(CPF) && (await texto(main)).includes('MG-00.000.001 (SSP/MG)') && (await texto(main)).includes('Dados gravados. Toque em Editar'), 'A Revisão mostra o assinante com os dados pessoais (administrador), só para leitura');
ok(await p.getByRole('list', { name: 'Etapas dos dados da empresa' }).getByRole('listitem').nth(2).getAttribute('aria-current') === 'step', 'Com dados gravados, a ficha abre na Revisão');
await botao('Editar Dados da empresa').click();
await p.getByLabel('Nome Fantasia *').fill('Padaria Teste Centro');
await p.getByLabel('Complemento *').fill('');
await botao('Avançar').click();
await mensagem('Informe o complemento.');
ok(true, 'Avançar confere a etapa com as mensagens de antes (complemento obrigatório)');
await p.getByLabel('Complemento *').fill('Loja 2');
await botao('Avançar').click();
ok(await p.getByLabel('Nacionalidade').inputValue() === 'br' && (await texto(main)).includes('Informe o gênero para a nacionalidade sair certa no contrato.'), 'A nacionalidade de antes ("Brasileira") abre com o país marcado');
await p.getByLabel('Gênero').selectOption('feminino');
ok((await texto(main)).includes('No contrato: brasileira.'), 'Com o gênero, a nacionalidade no gênero da pessoa');
await botao('Salvar').click();
await mensagem('Dados da empresa salvos.');
doc = await docServidor();
ok(doc.empresas[0].nomeFantasia === 'Padaria Teste Centro' && doc.empresas[0].endereco.complemento === 'Loja 2' && doc.empresas[0].responsaveis.length === 1 && !('cpf' in doc.empresas[0].responsaveis[0]), 'Salvo no documento (empresa e endereço), o assinante continua só com id, cargo e nome');

/* ---------- 3) Nova empresa: a filial, a busca do CNPJ, os assinantes da Matriz ---------- */
await botao('Nova Empresa').click();
await p.getByLabel('Tipo de vínculo com a matriz *').selectOption('filial');
await p.getByLabel('CNPJ *').fill('11.444.777/0001-61');
await mensagem('Dados do CNPJ conferidos; só os campos vazios foram preenchidos. Confira o regime tributário e salve.');
ok(await p.getByLabel('Razão Social *').inputValue() === 'Padaria Teste Filial Ltda' && await p.getByLabel('Rua / logradouro *').inputValue() === 'Avenida Afonso Pena', 'A busca do CNPJ preenche a razão social e o endereço, no padrão de nomes do sistema');
await p.getByLabel('Regime tributário *').selectOption('simples');
await p.getByLabel('Complemento *').fill('Térreo');
await botao('Avançar').click();
ok(await p.getByRole('switch', { name: 'Mesmos assinantes da Matriz' }).getAttribute('aria-checked') === 'true' && (await texto(main)).includes('Preenchido com os assinantes da Matriz'), 'Filial: os assinantes da Matriz, já ligados, só para leitura');
await botao('Avançar').click();
await botao('Salvar').click();
await mensagem('Dados da empresa salvos.');
ok(await lista.getByRole('listitem').count() === 2 && (await texto(lista)).includes('Filial · 11.444.777/0001-61 · Padaria Teste Filial Ltda · assinantes da Matriz'), 'A filial entrou na lista, com "assinantes da Matriz"');

/* ---------- 4) Um assinante novo menor de idade liga o representante; o CEP busca o endereço ---------- */
await botao('Editar Padaria Teste Centro').click();
await p.getByRole('button', { name: /Etapa 2/ }).click();
await botao('Adicionar responsável').click();
const blocos = p.locator('.compras-assinante');
const novo = blocos.nth(1);
await novo.getByLabel('Nome completo do assinante').fill('Pessoa Menor Teste');
const ano = Number(new Date().toISOString().slice(0, 4)) - 15;
await novo.getByLabel('Data de nascimento').fill(ano + '-01-01');
ok(await novo.getByRole('switch', { name: 'O assinante precisa de alguém que assine por ele?' }).getAttribute('aria-checked') === 'true' && await novo.getByLabel('Motivo da representação *').inputValue() === 'menor-16', 'Menor de 16: liga o representante e sugere o motivo');
await novo.getByLabel('CEP do assinante *').fill('30130-000');
await novo.getByText('Endereço do CEP conferido. Confira e informe o número.').waitFor({ timeout: 15000 });
ok(await novo.getByLabel('Cidade *').first().inputValue() === 'Belo Horizonte', 'O CEP do assinante busca o endereço');
await botao('Salvar').click();
await mensagem('Informe o nome do representante legal do responsável 2.');
ok(true, 'Representante sem nome: o aviso de antes');
await novo.getByLabel('Nome completo do representante *').fill('Pessoa Mãe Teste');
await novo.getByLabel('Vínculo com o assinante').selectOption('mae');
await botao('Salvar').click();
await mensagem('Endereço do representante do responsável 2: falta CEP, rua, número, complemento, bairro, cidade, UF.');
await novo.getByLabel('CEP do representante *').fill('30130-000');
await novo.getByText('Endereço do CEP conferido. Confira e informe o número.').last().waitFor({ timeout: 15000 });
await novo.getByLabel('Número *').last().fill('5');
await novo.getByLabel('Complemento *').last().fill('Casa');
await botao('Salvar').click();
await mensagem('Endereço do responsável 2: falta número, complemento.');
ok(true, 'Endereço incompleto do assinante e do representante: os avisos de antes, na ordem de antes');
await novo.getByLabel('Número *').first().fill('5');
await novo.getByLabel('Complemento *').first().fill('Casa');
await botao('Salvar').click();
await mensagem('Dados da empresa salvos.');
const viaApi = (await (await contexto.request.get(api.url + '/api/empresas')).json()).data.empresas.find((x) => x.vinculo === 'matriz');
ok(viaApi.responsaveis.length === 2 && viaApi.responsaveis[1].representacao.precisa && viaApi.responsaveis[1].representacao.representantes[0].nome === 'Pessoa Mãe Teste' && viaApi.responsaveis[0].cpf === CPF, 'Os dois assinantes no servidor, com o representante; o CPF do primeiro continua');

/* ---------- 5) Excluir: a Matriz por último; a filial sai ---------- */
await botao('Excluir Padaria Teste Centro').click();
await mensagem('A Matriz só pode ser excluída depois das outras empresas. Exclua antes as outras, ou edite os dados da Matriz.');
ok(await botao('Excluir').count() === 0, 'A Matriz não sai antes das outras (sem botão de excluir)');
await botao('Voltar').click();
await botao('Excluir Padaria Teste Filial').click();
await botao('Excluir').click();
await mensagem('Empresa excluída.');
ok(await lista.getByRole('listitem').count() === 1, 'A filial foi excluída');

/* ---------- 6) O site antigo: os contratos leem os assinantes do servidor; a tela antiga saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzEmpresa && window.CicluzEmpresaServidor, null, { timeout: 60000 });
await p.evaluate(() => window.CicluzEmpresaServidor.atualizar());
ok(await p.evaluate(() => window.CicluzEmpresa.todas()[0].responsaveis[0].cpf) === CPF, 'O contrato do site antigo (CicluzEmpresa.todas) recebe o assinante completo do servidor');
ok(await p.evaluate(() => !('abrir' in window.CicluzEmpresa) && ![...document.scripts].some((s) => /acessos\/empresa\.js/.test(s.getAttribute('src') || '')) && typeof window.CicluzEmpresa.blocoResponsavel === 'function'), 'A tela antiga (acessos/empresa.js) saiu; ficaram as peças do assinante que os cadastros antigos usam');

/* ---------- 7) Quem grava sem a liberação dos dados pessoais; quem só vê ---------- */
async function pessoa(nome, permissoes, largura) {
  const email = 'pessoa.' + randomBytes(5).toString('hex') + '@exemplo.test';
  const senha = 'T-' + randomBytes(12).toString('hex');
  const cargo = (await (await contexto.request.post(api.url + '/api/cargos-acesso', { data: { nome, permissoes }, headers: { origin: api.url } })).json()).data;
  const criada = await contexto.request.post(api.url + '/api/usuarios', { data: { nome: nome + ' Pessoa', email, senha, papel: 'usuario', cargos: [cargo.id] }, headers: { origin: api.url } });
  if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));
  const ctx = await navegador.newContext({ viewport: { width: largura, height: 800 } });
  await ctx.request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
  return ctx;
}
const grava = await pessoa('Compras teste', ['compras_solicitar'], 390);
const q = await novaPagina(grava);
await q.goto(api.url + '/novo/dados-empresa', { waitUntil: 'load' });
await q.getByRole('button', { name: 'Editar Padaria Teste Centro' }).click();
await q.getByRole('button', { name: /Etapa 2/ }).click();
ok((await texto(q.locator('main'))).includes('ficam ocultos') && await q.getByLabel('CPF do assinante').count() === 0, 'Quem grava sem a liberação: o cargo e o nome, e os dados pessoais ocultos');
await grava.close();
const so = await pessoa('Só ver teste', ['compras_visualizar'], 390);
const r = await novaPagina(so);
await r.goto(api.url + '/novo/dados-empresa', { waitUntil: 'load' });
await r.getByRole('list', { name: 'Empresas cadastradas' }).waitFor({ timeout: 30000 });
ok(await r.getByRole('button', { name: 'Nova Empresa' }).count() === 0 && await r.getByRole('button', { name: /^Editar / }).count() === 0, 'Quem só vê compras lê sem editar');
await r.getByRole('button', { name: 'Ver dados de Padaria Teste Centro' }).click();
await r.getByRole('heading', { name: 'Assinante da empresa — Sócio-proprietário' }).waitFor({ timeout: 15000 });
ok(!(await texto(r.locator('main'))).includes(CPF), 'E sem os dados pessoais na Revisão');
await so.close();

/* ---------- 8) Estrutura de Dados da Empresa ---------- */
await p.goto(api.url + '/index.html' + GRUPO + '/acessos-empresa-estrutura', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/estrutura-empresa\?volta=/, { timeout: 60000 });
await mensagem('O conteúdo desta tela ainda vai ser definido. Nada é gravado aqui por enquanto.');
ok(true, 'Estrutura de Dados da Empresa: a tela nova, "Em definição"');

/* ---------- 9) Larguras e temas: sem rolagem para o lado; campos de 16 px ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/dados-empresa', { waitUntil: 'load' });
    await lista.waitFor({ timeout: 30000 });
    const medir = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const naLista = await medir();
    await botao('Ver dados de Padaria Teste Centro').click();
    await p.getByRole('heading', { name: 'Assinante da empresa — Sócio-proprietário' }).waitFor();
    const naRevisao = await medir();
    await botao('Editar Dados da empresa').click();
    const naEtapa1 = await medir();
    await p.getByRole('button', { name: /Etapa 2/ }).click();
    await p.getByLabel('CPF do assinante').first().waitFor();
    const naEtapa2 = await medir();
    const fonte = await p.evaluate(() => Math.min(...[...document.querySelectorAll('input, select')].map((i) => parseFloat(getComputedStyle(i).fontSize))));
    ok([naLista, naRevisao, naEtapa1, naEtapa2].every((x) => x <= 0) && fonte >= 16, `Sem rolagem lateral e campos de 16 px: dados da empresa ${largura}px ${tema} (${naLista}, ${naRevisao}, ${naEtapa1}, ${naEtapa2}, ${fonte})`);
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações dos Dados da Empresa passaram.`);
