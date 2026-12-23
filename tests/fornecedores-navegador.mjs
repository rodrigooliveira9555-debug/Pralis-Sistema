// MER e DES - Fornecedores (tela nova em React, migração 22/12/2026) no navegador, com a API de verdade (Playwright + Postgres limpo, dados
// fictícios): os cartões abrem a tela na cor de onde vieram; os dados pessoais saem do documento para o servidor (cifrados); cadastro de
// empresa em etapas, com o CNPJ, "O mesmo da etapa anterior", vínculos e contrato (tipo de contrato, salário mínimo, visualizar); pessoa física
// de serviço com funções e segundo prestador; inativar o que está em uso e excluir o que não está; quem não é liberado não vê os dados
// pessoais; quem só vê não edita; larguras 320/390/1024 claro e escuro. O link de cadastro: tests/fornecedor-link-navegador.mjs.
// Rodar: npm run test:telas-api  (ou node tests/fornecedores-navegador.mjs; precisa do Postgres de teste)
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
const END = { cep: '01001-000', logradouro: 'Rua Teste', numero: '10', complemento: 'Sala 1', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP' };
const CPF = '529.982.247-25'; // número inventado, dígitos válidos
await api.entrar(contexto, {
  'cicluz-financial-hierarchy-v1': { despesas: [{ id: 'g-man', name: 'Manutenção', active: true, children: [{ id: 's-ele', name: 'Elétrica', active: true }] }] },
  'cicluz-compras-v1': {
    versao: 1,
    produtos: [{ id: 'p1', descricao: 'Farinha Teste', unidade: 'KG', status: 'ativo', liberadoCompra: true }, { id: 'p2', descricao: 'Fermento Teste', unidade: 'KG', status: 'ativo', liberadoCompra: true }],
    catalogo: [{ id: 'v1', fornecedorId: 'f1', produtoId: 'p1', status: 'aprovado' }],
    empresas: [{ id: 'e1', vinculo: 'matriz', situacao: 'ativo', cnpj: '11.222.333/0001-81', razaoSocial: 'Padaria Teste Ltda', nomeFantasia: 'Padaria Teste', regimeTributario: 'simples', endereco: END, responsaveis: [{ id: 'r1', cargo: 'socio-proprietario', nome: 'Pessoa Assinante Teste' }] }],
    fornecedores: [
      { id: 'f1', nome: 'Moinho Teste', categorias: ['produto'], situacao: 'ativo', tipoPessoa: 'juridica', razaoSocial: 'Moinho Teste Ltda', documento: '11.222.333/0001-81', endereco: END, contatoNome: 'Vendedor Teste', whatsapp: '(31) 99999-0000', email: 'vendas@exemplo.test', financeiro: { mesmo: true }, representante: { nome: 'Dona do Moinho', cpf: CPF }, contrato: { tem: false } },
      { id: 'f2', nome: 'Sem Uso Teste', categorias: ['produto'], situacao: 'ativo', tipoPessoa: 'juridica', documento: '', contrato: { tem: false } },
    ],
  },
});
const novaPagina = async (ctx) => {
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => erros.push(e.message));
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await pg.route('https://brasilapi.com.br/**', (r) => (r.request().url().includes('/cnpj/v1/11444777000161')
    ? r.fulfill({ json: { razao_social: 'DISTRIBUIDORA TESTE LTDA', nome_fantasia: 'DISTRIBUIDORA TESTE', cep: '30130000', descricao_tipo_de_logradouro: 'AVENIDA', logradouro: 'AFONSO PENA', numero: '100', complemento: 'LOJA 1', bairro: 'CENTRO', municipio: 'BELO HORIZONTE', uf: 'MG' } })
    : r.fulfill({ status: 404, json: {} })));
  return pg;
};
const p = await novaPagina(contexto);
const main = p.locator('main');
const botao = (nome, onde = p) => onde.getByRole('button', { name: nome, exact: true });
const mensagem = (t) => p.getByText(t, { exact: true }).first().waitFor({ timeout: 20000 });
const lista = p.getByRole('list', { name: 'Fornecedores cadastrados' });
const item = (nome) => lista.getByRole('listitem').filter({ hasText: nome });
const docServidor = async () => JSON.parse((await (await contexto.request.get(api.url + '/api/documentos?chaves=cicluz-compras-v1')).json()).data.documentos[0].valor);
const naApi = async (nome) => { const l = (await (await contexto.request.get(api.url + '/api/fornecedores')).json()).data.fornecedores.find((x) => x.nome === nome); return (await (await contexto.request.get(api.url + '/api/fornecedores/' + l.id)).json()).data; };

/* ---------- 1) Os cartões e a cópia dos dados pessoais ---------- */
await p.goto(api.url + '/index.html#/saidas-mercadorias/cadastros-geral/compras-fornecedores', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/fornecedores\?volta=/, { timeout: 60000 });
await lista.waitFor({ timeout: 30000 });
ok((await texto(main)).length && (await p.getByRole('heading', { name: 'MER - Fornecedores' }).count()) > 0, 'MER - Fornecedores abre a tela nova');
ok((await texto(item('Moinho Teste'))).includes('(31) 99999-0000') && (await texto(item('Sem Uso Teste'))).includes('Completar cadastro'), 'A lista mostra o contato e avisa o cadastro incompleto');
const bruto = JSON.stringify(await docServidor());
ok(!/529\.982|99999-0000|Vendedor Teste|vendas@/.test(bruto) && bruto.includes('Moinho Teste'), 'Os dados pessoais saíram do documento (foram cifrados para o servidor)');
await p.goto(api.url + '/index.html#/saidas-despesas/cadastros-geral/compras-fornecedores-des', { waitUntil: 'load' });
await p.waitForURL(/\/novo\/fornecedores-servico\?volta=/, { timeout: 60000 });
await p.getByRole('heading', { name: 'DES - Fornecedores' }).first().waitFor({ timeout: 30000 });
ok(true, 'DES - Fornecedores abre o mesmo cadastro, em Despesas');

/* ---------- 2) Tipos de contrato ---------- */
await p.goto(api.url + '/novo/fornecedores', { waitUntil: 'load' });
await botao('Contratos').click();
const jt = p.getByRole('dialog');
await botao('Novo tipo de contrato', jt).click();
await jt.getByLabel('Nome do tipo de contrato *').fill('Fornecimento Teste');
await botao('Adicionar cláusula', jt).click();
await jt.getByLabel('Texto da cláusula 1').fill('Texto aprovado de teste.');
await botao('Salvar tipo', jt).click();
await jt.getByText('Fornecimento Teste').waitFor();
ok((await texto(jt)).includes('Versão 1 · 1 cláusula(s)'), 'Tipo de contrato criado no servidor');
await botao('Fechar', jt).last().click();

/* ---------- 3) Empresa nova, em etapas, com contrato ---------- */
await botao('Novo Fornecedor').click();
await botao('Avançar').click();
await mensagem('Informe o nome fantasia ou a razão social.');
await p.getByLabel('CNPJ *').fill('11.444.777/0001-61');
await mensagem('Dados do CNPJ conferidos; só os campos vazios foram preenchidos. Confira antes de salvar.');
ok(await p.getByLabel('Nome fantasia').inputValue() === 'Distribuidora Teste' && await p.getByLabel('Rua / logradouro').first().inputValue() === 'Avenida Afonso Pena', 'O CNPJ busca o nome, a razão social e o endereço');
await botao('Avançar').click();
await botao('Avançar').click();
await mensagem('Informe o WhatsApp do vendedor ou prestador.');
await p.getByLabel('Nome do vendedor').fill('Vendedora Teste');
await p.getByLabel('WhatsApp do vendedor *').fill('31977770000');
await p.getByLabel('Aniversário').fill('3002');
ok((await texto(main)).includes('não tem dia 30'), 'Aniversário que não existe avisa no campo');
await p.getByLabel('Aniversário').fill('1503');
await botao('Avançar').click();
await p.getByRole('switch', { name: 'O mesmo da etapa anterior' }).click();
ok((await texto(main)).includes('Vendedora Teste') && (await texto(main)).includes('(31) 97777-0000'), '"O mesmo da etapa anterior" traz o vendedor');
await botao('Avançar').click();
await p.getByRole('switch', { name: 'Terá contrato?' }).click();
await p.getByRole('button', { name: /Etapa 6: Contrato/ }).waitFor();
ok(true, 'Com "Terá contrato?", aparece a etapa Contrato');
await p.getByLabel('WhatsApp do assinante').fill('3199');
await botao('Avançar').click();
await mensagem('WhatsApp do assinante inválido: informe o DDD e o número.');
ok(true, 'Com contrato, quem assina é conferido por completo');
await p.getByLabel('WhatsApp do assinante').fill('');
await p.getByRole('switch', { name: 'Terá contrato?' }).click();
await botao('Avançar').click();
await botao('Escolher os produtos que este fornecedor fornece').click();
await p.getByRole('dialog').getByRole('checkbox', { name: /Fermento Teste/ }).click();
await p.getByRole('dialog').getByRole('button', { name: /^Confirmar/ }).click();
ok((await texto(main)).includes('1 produto vinculado (1 a vincular ao salvar)'), 'Vínculo com produto');
await botao('Avançar').click();
await botao('Salvar').click();
await mensagem('Fornecedor salvo.');
let novo = await naApi('Distribuidora Teste');
ok(novo.fornecedor.vendedorAniversario === '03-15' && novo.fornecedor.financeiro.nome === 'Vendedora Teste' && novo.produtosVinculados.join() === 'p2' && novo.fornecedor.endereco.complemento, 'Gravado no servidor, com o vínculo');

/* ---------- 4) O contrato no fornecedor antigo, com quem assina ---------- */
await botao('Abrir Moinho Teste').click();
await botao('Editar Quem assina pela empresa').click();
await p.getByRole('switch', { name: 'Terá contrato?' }).click();
await p.getByRole('button', { name: /Etapa 6: Contrato/ }).click();
const bloco = (n) => p.getByRole('heading', { name: n }).locator('xpath=ancestor::section[1]');
ok(await p.getByLabel('Empresa contratante').inputValue() === 'e1' && (await texto(main)).includes('Padaria Teste Ltda'), 'O contrato já vem com a Matriz como contratante');
await p.getByLabel('Forma de pagamento').selectOption('dinheiro');
ok((await texto(main)).includes('Toda sexta-feira'), 'Dinheiro: toda sexta-feira');
await p.getByLabel('Forma de pagamento').selectOption('boleto');
await p.getByLabel('Data de vencimento do boleto').fill('2027-01-10');
await p.getByLabel('Valor (R$)').fill('150000');
await p.getByLabel('Tipo de contrato', { exact: true }).selectOption({ label: 'Fornecimento Teste' });
ok((await texto(main)).includes('Texto aprovado de teste.') && (await texto(main)).includes('cópia da versão 1'), 'O tipo de contrato traz as cláusulas');
await botao('Usar texto sugerido').click();
ok((await p.getByLabel('Condições de rescisão', { exact: true }).inputValue()).length > 40, 'Rescisão: texto sugerido');
await botao('Visualizar contrato').click();
ok(await p.getByRole('alert').count() === 1, 'Contrato incompleto: diz o que falta e não abre (' + (await texto(p.getByRole('alert'))).slice(0, 90) + ')');
ok(await bloco('9 · Assinaturas e documento').count() === 1, 'Os nove blocos do contrato');
await botao('Cancelar').click();
// Quem cadastra sem poder ver os dados pessoais: o assinante da empresa vem só com o nome, e o contrato não sai com o CPF em branco.
await p.route('**/api/fornecedores/apoio', async (r) => {
  const resposta = await r.fetch(); const corpo = await resposta.json();
  corpo.data.assinantesOcultos = true; corpo.data.empresas.forEach((e) => { e.responsaveis = [{ id: 'r1', cargo: 'proprietario', nome: 'Assinante Teste', cpf: '' }]; });
  await r.fulfill({ response: resposta, json: corpo });
});
await p.goto(api.url + '/novo/fornecedores', { waitUntil: 'load' });
await botao('Abrir Moinho Teste').click();
await botao('Editar Quem assina pela empresa').click();
await p.getByRole('switch', { name: 'Terá contrato?' }).click();
await p.getByRole('button', { name: /Etapa 6: Contrato/ }).click();
await botao('Visualizar contrato').click();
ok((await texto(p.getByRole('alert'))).includes('quem assina pela empresa estão ocultos para você'), 'Assinante da empresa oculto: o contrato não abre e avisa');
await p.unroute('**/api/fornecedores/apoio');

/* ---------- 5) Pessoa física de serviço, com funções e segundo prestador ---------- */
await p.goto(api.url + '/novo/fornecedores-servico', { waitUntil: 'load' });
await botao('Novo Fornecedor').click();
await p.getByRole('radio', { name: 'PF - Pessoa Física' }).click();
await p.getByLabel('Nome completo *').fill('Eletricista Teste');
await p.getByLabel('WhatsApp *').fill('31966660000');
await p.getByLabel('CPF *').fill('52998224725');
for (const [r, v] of [['CEP *', '01001000'], ['Rua / logradouro *', 'Rua Teste'], ['Número *', '5'], ['Complemento *', 'Casa'], ['Bairro *', 'Centro'], ['Cidade *', 'São Paulo']]) await p.getByLabel(r).fill(v);
await p.getByLabel('UF *').selectOption('SP');
await p.getByRole('checkbox', { name: 'Eletricista' }).first().click();
await botao('Acrescentar função para o prestador 1').click();
await p.getByLabel('Nova função').fill('Vidraceiro');
await botao('Salvar função').click();
await p.getByRole('checkbox', { name: 'Vidraceiro' }).waitFor();
ok(await p.getByRole('checkbox', { name: 'Vidraceiro' }).isChecked(), 'A função nova entra na lista e já fica marcada');
await botao('Adicionar prestador').click();
await botao('Avançar').click();
await mensagem('Informe o nome do prestador 2 (ou remova o quadro dele).');
await p.getByLabel('Nome do prestador *').fill('Ajudante Teste');
await botao('Avançar').click();
await botao('Avançar').click();
await botao('Avançar').click();
await botao('Escolher os grupos e subgrupos de despesa deste prestador').click();
await p.getByRole('dialog').getByRole('checkbox', { name: /Manutenção/ }).first().click();
await p.getByRole('dialog').getByRole('button', { name: /^Confirmar/ }).click();
await botao('Avançar').click();
ok((await texto(main)).includes(CPF) && (await texto(main)).includes('Ajudante Teste') && (await texto(main)).includes('Vidraceiro'), 'A Revisão mostra tudo');
await botao('Salvar').click();
await mensagem('Fornecedor salvo.');
novo = await naApi('Eletricista Teste');
ok(novo.fornecedor.prestadores.length === 2 && novo.fornecedor.gruposDespesaIds.length === 1 && novo.fornecedor.documento === CPF && !JSON.stringify(await docServidor()).includes('Ajudante'), 'Pessoa física gravada; o ajudante e o CPF só no servidor, cifrados');

/* ---------- 6) Excluir e inativar ---------- */
await botao('Excluir Moinho Teste').click();
await botao('Excluir').click();
await p.getByText(/não pode ser excluído/).waitFor({ timeout: 15000 });
await botao('Inativar').click();
await mensagem('Fornecedor inativado.');
ok((await docServidor()).fornecedores.find((x) => x.id === 'f1').situacao === 'inativo', 'Em uso não exclui: fica inativo');
await botao('Excluir Sem Uso Teste').click();
await botao('Excluir').click();
await mensagem('Fornecedor excluído.');
await item('Sem Uso Teste').waitFor({ state: 'detached' });
ok(await item('Sem Uso Teste').count() === 0, 'Sem uso, sai da lista');

/* ---------- 7) Quem grava sem a liberação; quem só vê ---------- */
async function pessoa(nome, permissoes) {
  const email = 'pessoa.' + randomBytes(5).toString('hex') + '@exemplo.test';
  const senha = 'T-' + randomBytes(12).toString('hex');
  const post = (u, data) => contexto.request.post(api.url + u, { data, headers: { origin: api.url } });
  const cargo = (await (await post('/api/cargos-acesso', { nome, permissoes })).json()).data;
  const criada = await post('/api/usuarios', { nome: nome + ' Pessoa', email, senha, papel: 'usuario', cargos: [cargo.id] });
  if (!criada.ok()) throw new Error('Criar a pessoa: ' + criada.status() + ' ' + (await criada.text()));
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.request.post(api.url + '/api/auth/sign-in/email', { data: { email, password: senha }, headers: { origin: api.url } });
  const pg = await novaPagina(ctx);
  await pg.goto(api.url + '/novo/fornecedores', { waitUntil: 'load' });
  await pg.getByRole('list', { name: 'Fornecedores cadastrados' }).waitFor({ timeout: 30000 });
  return { ctx, pg };
}
const grava = await pessoa('Compras teste', ['compras_solicitar']);
ok(!/99999-0000|97777-0000|Vendedora/.test(await texto(grava.pg.locator('main'))), 'Quem grava sem a liberação: a lista não traz os contatos');
await grava.pg.getByRole('button', { name: 'Abrir Distribuidora Teste' }).click();
await grava.pg.getByText(/ficam ocultos/).waitFor();
await grava.pg.getByRole('button', { name: 'Editar Dados da empresa' }).click();
await grava.pg.getByLabel('Nome fantasia').fill('Distribuidora Teste Centro');
await grava.pg.getByRole('button', { name: 'Salvar', exact: true }).click();
await grava.pg.getByText('Fornecedor salvo.').waitFor({ timeout: 20000 });
novo = await naApi('Distribuidora Teste Centro');
ok(novo.fornecedor.whatsapp === '(31) 97777-0000' && novo.fornecedor.contatoNome === 'Vendedora Teste', 'Ela edita a parte aberta e os dados pessoais continuam como estavam');
await grava.ctx.close();
const so = await pessoa('Só ver teste', ['compras_visualizar']);
ok(await so.pg.getByRole('button', { name: 'Novo Fornecedor' }).count() === 0 && await so.pg.getByRole('button', { name: /^Excluir/ }).count() === 0, 'Quem só vê não tem botão de gravar');
await so.ctx.close();

/* ---------- 8) A tela antiga saiu ---------- */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzComprasCadastros && window.CicluzCompras, null, { timeout: 60000 });
ok(await p.evaluate(() => !('abrirFornecedores' in window.CicluzComprasCadastros) && !('validarFornecedorEtapas' in window.CicluzComprasDominio)), 'A tela antiga e a cópia das regras saíram do site');

/* ---------- 9) Larguras e temas ---------- */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/fornecedores', { waitUntil: 'load' });
    await lista.waitFor({ timeout: 30000 });
    const sobra = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const medidas = [await sobra()];
    let fonte = 99;
    await botao('Abrir Moinho Teste').click();
    await botao('Editar Quem assina pela empresa').click();
    await p.getByRole('switch', { name: 'Terá contrato?' }).click();
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      await p.getByRole('button', { name: new RegExp('^Etapa ' + n + ':') }).click();
      medidas.push(await sobra());
      fonte = Math.min(fonte, await p.evaluate(() => Math.min(99, ...[...document.querySelectorAll('main input:not([type=checkbox]):not([type=radio]), main select, main textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize)))));
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/forn-${largura}-${tema}-${n}.png`, fullPage: true });
    }
    ok(medidas.every((x) => x <= 0) && fonte >= 16, `Sem rolagem lateral e campos de 16 px: ${largura}px ${tema} (${medidas.join(', ')}; ${fonte})`);
    await p.goto('about:blank');
    await p.goto(api.url + '/novo/fornecedores');
  }
}

ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações de Fornecedores passaram.`);
