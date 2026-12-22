// Pastas Documentos › DES/MER - Contratos Fornecedores e VND - Contratos Clientes (telas novas em React, migração 22/12/2026) no navegador,
// com a API de verdade e dados fictícios: a lista com o estado; o contrato incompleto avisa; o documento é IGUAL, seção por seção, ao que o
// site antigo ainda monta no cadastro (contratos.js › secoesContrato); imprimir; o cartão do site abre a tela nova; o caminho antigo saiu;
// larguras 320/390/1024 claro e escuro.
// Rodar: node tests/pastas-contratos-navegador.mjs (precisa do Postgres de teste)
import assert from 'node:assert/strict';
import { abrirNavegador } from './navegador.mjs';
import { iniciarApi } from './servidor-api.mjs';

const [navegador, api] = await Promise.all([abrirNavegador(), iniciarApi()]);
const erros = [];
let verificacoes = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); verificacoes++; console.log('ok  ' + msg); };
const contexto = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
const ENDERECO = { cep: '01001-000', logradouro: 'Rua Teste', numero: '10', complemento: 'Sala 1', bairro: 'Centro', cidade: 'São Paulo', uf: 'SP' };
const completo = {
  tem: true, contratanteEmpresaId: 'emp-matriz', valorCentavos: 123456, recorrencia: 'mes', formaPagamento: 'boleto', vencimentoDia: 10, inicio: '2026-01-10', fim: '2026-12-31',
  renovacao: 'automatica', reajuste: 'percentual', reajustePercentual: 4.5, rescisao: 'Aviso de 30 dias.\nPor escrito.', observacoes: 'Entregar pela porta lateral.',
  atividadesIncluidas: [{ id: 'a', texto: 'Entrega diária' }, { id: 'b', texto: 'Troca de avaria' }], atividadesExcluidas: [{ id: 'c', texto: 'Descarga noturna' }],
  modeloNome: 'Fornecimento', modeloVersao: 2, clausulas: [{ titulo: 'Prazo', texto: 'Doze meses.' }, { titulo: '', texto: 'Foro da cidade.' }],
  camposAdicionaisDef: [{ id: 'x', rotulo: 'Multa', tipo: 'moeda' }, { id: 'y', rotulo: 'Revisão', tipo: 'data' }, { id: 'z', rotulo: 'Local', tipo: 'texto' }], camposAdicionais: { x: 5000, y: '2026-06-01', z: 'Loja Centro' },
  objeto: { produtoGrupoIds: ['mer-t', 'mer-t|mer-t1', 'sumiu'], produtoIds: ['p-sumiu'], despesaIds: ['des-t|des-t1', 'sumiu'], patrimonioGrupoIds: ['ret-t'], patrimonioIds: ['b-sumiu'] },
};
await api.entrar(contexto, {
  'cicluz-financial-hierarchy-v1': {
    vendas: [], mercadorias: [{ id: 'mer-t', name: 'FARINHAS TESTE', active: true, children: [{ id: 'mer-t1', name: 'TRIGO', active: true }] }],
    despesas: [{ id: 'des-t', name: 'Limpeza Teste', active: true, children: [{ id: 'des-t1', name: 'Vidros', active: true }] }],
    retiradas: [{ id: 'ret-t', name: 'INVESTIMENTO TESTE', active: true, children: [] }],
  },
  'cicluz-compras-v1': {
    versao: 1, produtos: [],
    empresas: [{ id: 'emp-matriz', vinculo: 'matriz', situacao: 'ativo', cnpj: '11.222.333/0001-81', razaoSocial: 'Padaria Teste Ltda', nomeFantasia: 'Padaria Teste', regimeTributario: 'simples', endereco: ENDERECO,
      responsaveis: [{ id: 'r1', cargo: 'socio-proprietario', nome: 'Pessoa Assinante Teste', cpf: '529.982.247-25', rg: '1.234', rgOrgao: 'SSP', nacionalidade: 'brasileira', estadoCivil: 'casado', profissao: 'Empresária', endereco: ENDERECO }] }],
    fornecedores: [
      { id: 'f1', nome: 'Moinho Teste', razaoSocial: 'Moinho Teste Ltda', tipoPessoa: 'juridica', documento: '11.444.777/0001-61', situacao: 'ativo', categorias: ['produto'], endereco: ENDERECO, representante: { nome: 'Pessoa Moinho', cargoEmpresa: 'procurador', cpf: '390.533.447-05' }, contrato: completo },
      { id: 'f2', nome: 'Limpeza Teste', documento: '11.444.777/0001-61', situacao: 'inativo', categorias: ['servico'], contrato: { ...completo, inicio: '' } },
      { id: 'f3', nome: 'Pessoa Autônoma Teste', tipoPessoa: 'fisica', documento: '390.533.447-05', situacao: 'ativo', categorias: ['servico'], endereco: ENDERECO, contrato: { ...completo, diaPagamento: 'sexta', recorrencia: 'personalizado', reajuste: 'sem' } },
    ],
  },
});
const p = await contexto.newPage();
p.on('pageerror', (e) => erros.push(e.message));
await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
const lista = p.getByRole('list', { name: 'Contratos' });
const texto = async (loc) => (await loc.textContent()).replace(/\s+/g, ' ');

/* 1) As pastas */
await p.goto(api.url + '/novo/contratos-fornecedores-des', { waitUntil: 'load' });
await lista.waitFor({ timeout: 30000 });
ok(await lista.getByRole('listitem').count() === 2 && (await texto(lista)).includes('Contrato de prestação de serviços · sem data de início · fornecedor inativoIncompleto'), 'DES: os de serviço, com a vigência, o inativo e o incompleto');
await p.getByRole('button', { name: 'Ver o contrato de Limpeza Teste' }).click();
await p.getByText('O documento só é gerado com o contrato completo. Falta: início da vigência.').waitFor();
ok(true, 'Contrato incompleto: diz o que falta e não abre o documento');
await p.goto(api.url + '/novo/contratos-clientes', { waitUntil: 'load' });
await p.getByText('Nenhum cliente com contrato.', { exact: false }).waitFor({ timeout: 30000 });
ok(true, 'VND: sem cliente com contrato, a explicação de onde preencher');

/* 2) O documento e a impressão */
await p.goto(api.url + '/novo/contratos-fornecedores-mer', { waitUntil: 'load' });
await p.getByRole('button', { name: 'Ver o contrato de Moinho Teste' }).click();
await p.getByRole('heading', { name: 'Assinaturas' }).waitFor({ timeout: 15000 });
const tela = await texto(p.locator('main'));
ok(tela.includes('R$ 1.234,56') && tela.includes('CPF 529.982.247-25') && tela.includes('Grupo: Farinhas Teste › Trigo') && tela.includes('Pessoa Assinante Teste — Sócio-proprietário'), 'MER: o documento com o valor, a qualificação de quem assina e o objeto pelos nomes do cadastro');
// No navegador de teste a impressão termina na hora e o quadro some: o papel é lido quando a tela manda imprimir.
await p.evaluate(() => {
  window.__papel = ''; const por = document.body.append.bind(document.body);
  document.body.append = (...nos) => { por(...nos); nos.forEach((n) => { if (n.tagName === 'IFRAME') n.contentWindow.print = () => { window.__papel = n.contentDocument.body.textContent; }; }); };
});
await p.getByRole('button', { name: 'Imprimir / Assinatura Física' }).click();
const papel = await p.evaluate(() => window.__papel);
ok(papel.includes('Local e data:') && papel.includes('Contratante: Padaria Teste Ltda') && papel.includes('Entrega diária'), 'Imprimir: o papel com o conteúdo e as linhas de assinatura');

/* 3) Igual ao documento do site antigo; o caminho antigo saiu; o cartão */
await p.goto(api.url + '/index.html', { waitUntil: 'load' });
await p.waitForFunction(() => window.CicluzContratos && window.CicluzEmpresaServidor && window.CicluzEmpresa && window.CicluzComprasDados?.dados?.fornecedores?.length, null, { timeout: 60000 });
await p.evaluate(() => window.CicluzEmpresaServidor.atualizar());
for (const [id, pasta] of [['f1', 'mer-fornecedores'], ['f3', 'des-fornecedores']]) {
  const antigo = await p.evaluate((x) => window.CicluzContratos.secoesContrato(window.CicluzComprasDados.dados.fornecedores.find((f) => f.id === x), 'fornecedor').map(([t, l]) => [t, Array.isArray(l) ? l.map(([k, v]) => [k, String(v)]) : l]), id);
  const novo = (await (await contexto.request.get(api.url + '/api/contratos/' + pasta + '/' + id)).json()).data.secoes;
  const plano = (x) => JSON.parse(JSON.stringify(x).replace(/\u00a0/g, ' '));
  assert.deepEqual(plano(novo), plano(antigo));
  ok(novo.length >= 11, 'O documento de ' + id + ' é igual ao do site antigo, seção por seção (' + novo.length + ' seções)');
}
ok(await p.evaluate(() => !('abrirPastaContratos' in window.CicluzContratos)), 'A pasta antiga saiu do site');
await p.evaluate(() => { const s = document.getElementById('sector-content'); const c = document.createElement('div'); c.className = 'section-card'; c.dataset.target = 'vz-doc-mer-contratos-fornecedores'; s.append(c); c.click(); });
await p.waitForURL(/\/novo\/contratos-fornecedores-mer\?volta=/, { timeout: 30000 });
ok(true, 'O cartão da pasta abre a tela nova, com o Voltar');

/* 4) Larguras e temas */
for (const tema of ['luz', 'sombra']) {
  await p.evaluate((t) => localStorage.setItem('cicluz-tema', t), tema);
  for (const largura of [320, 390, 1024]) {
    await p.setViewportSize({ width: largura, height: 800 });
    await p.goto(api.url + '/novo/contratos-fornecedores-mer', { waitUntil: 'load' });
    await lista.waitFor({ timeout: 30000 });
    const medir = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const a = await medir();
    await p.getByRole('button', { name: 'Ver o contrato de Moinho Teste' }).click();
    await p.getByRole('heading', { name: 'Assinaturas' }).waitFor();
    const b = await medir();
    ok(a <= 0 && b <= 0, `Sem rolagem lateral: pasta e documento ${largura}px ${tema} (${a}, ${b})`);
  }
}
ok(erros.length === 0, 'nenhum erro de página: ' + erros.join(' | '));
await navegador.close();
api.parar();
console.log(`\n${verificacoes} verificações das Pastas de Contratos passaram.`);
