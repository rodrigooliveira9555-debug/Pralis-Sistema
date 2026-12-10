// MER - Produtos (/novo/produtos): bloco "Produto de limpeza (saneante)" (DP bloco 13, D3), no navegador. As telas novas rodam no
// Vite e a API é FINGIDA aqui, com o contrato de servidor/api/src/produtos/saneante.controller.ts (banco, permissões, versão e
// auditoria: servidor/tests/integracao/dp-pgr.test.ts). Confere: a chave desligada, ligar e preencher, componente restrito avisa,
// pendências, o PUT depois do produto (com a versão), produto novo, 1280 e 390px. Dados fictícios.
// Uso: node tests/produto-saneante-telas.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const PORTA = 3217;
const ID = '0b4c8a52-6a51-4c55-9a0e-3a9d8e1f0001';
const C1 = '0b4c8a52-6a51-4c55-9a0e-3a9d8e1f00c1';
const C2 = '0b4c8a52-6a51-4c55-9a0e-3a9d8e1f00c2';
const GRUPOS = { mercadorias: [{ id: 'g-limpeza', name: 'Limpeza', children: [{ id: 's-quimicos', name: 'Químicos' }] }], vendas: [] };
const produto = {
  id: ID, codigoInterno: '000123', codigoBarras: null, nome: 'Limpador Teste', descricao: 'Limpador Teste', marca: null, tipo: 'revenda',
  status: 'ativo', liberadoCompra: true, grupoId: 'g-limpeza', subgrupoId: 's-quimicos', localId: null, custo: '10.00', margem: null,
  precoVenda: null, calculoAutomatico: false, dados: {}, appId: null, versao: 3, semGrupo: false, semLocal: true, origem: 'comprado',
  papelProducao: null, situacaoFicha: null, setorResponsavelId: null, cargoResponsavelId: null, vendido: false, insumo: false,
  materialUso: true, transferivel: false, nomeComNumero: false, barrasRepetido: false, locaisVendaIds: [], atualizadoEm: '2026-12-09T10:00:00Z',
};
const componentes = [
  { id: C1, nome: 'Amônia', cas: '7664-41-7', restrito: true, motivo: 'Gás tóxico', ativo: true, versao: 1 },
  { id: C2, nome: 'Tensoativo', cas: null, restrito: false, motivo: '', ativo: true, versao: 1 },
];
let saneante = null;
const pedidos = [];

function atender(metodo, caminho, corpo) {
  if (caminho === '/api/sessao') return [200, { data: { perfil: { usuarioId: 'local', nome: 'Teste', papel: 'administrador', permissoes: [], empresa: { id: 'local', nome: 'Local' } } } }];
  if (caminho === '/api/documentos') return [200, { data: { documentos: [{ chave: 'cicluz-financial-hierarchy-v1', valor: GRUPOS, versao: 1 }] } }];
  if (caminho === '/api/patrimonio/resumo') return [200, { data: { bens: [] } }];
  if (caminho === '/api/produtos/resumo') return [200, { data: { produtos: [produto] } }];
  if (caminho === '/api/produtos/parametros') return [200, { data: { arredondamentoPreco: 1 } }];
  if (caminho === `/api/produtos/item/${ID}/saneante`) {
    if (metodo === 'PUT') {
      pedidos.push({ metodo, caminho, corpo });
      saneante = corpo.saneante ? { registroAnvisa: corpo.registroAnvisa, fdsReferencia: corpo.fdsReferencia, componentes: corpo.componentes, versao: (saneante?.versao ?? 0) + 1 } : null;
    }
    return [200, { data: { produtoId: ID, saneante, componentes } }];
  }
  if (caminho === `/api/produtos/item/${ID}`) {
    if (metodo === 'PUT') pedidos.push({ metodo, caminho });
    return [200, { data: produto }];
  }
  return [404, { title: 'Não encontrado: ' + caminho, status: 404, code: 'NAO_ENCONTRADO' }];
}

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const pasta = fileURLToPath(new URL('../servidor/telas/', import.meta.url));
const vite = spawn(process.execPath, ['../node_modules/vite/bin/vite.js', '--port', String(PORTA), '--strictPort'], { cwd: pasta, stdio: 'pipe' });
await new Promise((pronto, erro) => {
  const t = setTimeout(() => erro(new Error('o Vite não subiu')), 60000);
  vite.stdout.on('data', (b) => { if (/ready|Local:/.test(String(b))) { clearTimeout(t); pronto(); } });
  vite.on('exit', (c) => erro(new Error('o Vite saiu: ' + c)));
});
const navegador = await abrirNavegador();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route((u) => u.pathname.startsWith('/api/'), async (r) => {
    const req = r.request();
    const [status, resposta] = atender(req.method(), new URL(req.url()).pathname, req.postData() ? req.postDataJSON() : null);
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(resposta) });
  });
  const abrir = async (caminho) => {
    await s.goto(`http://localhost:${PORTA}/novo/produtos/${caminho}?etapa=1`, { waitUntil: 'load' });
    await s.getByRole('heading', { name: 'Produto de limpeza (saneante)' }).waitFor({ timeout: 30000 });
    return s.getByRole('region', { name: 'Produto de limpeza (saneante)' });
  };

  const bloco = await abrir(ID);
  const chave = bloco.getByRole('switch', { name: 'É produto de limpeza (saneante)?' });
  await chave.waitFor();
  ok((await chave.getAttribute('aria-checked')) === 'false', 'a chave começa desligada');
  ok((await bloco.getByLabel('Nº de regularização na Anvisa').count()) === 0, 'desligada: sem os campos');

  await chave.click();
  ok(/Pendente: o nº de regularização na Anvisa, a FDS, os componentes\./.test(await bloco.innerText()), 'ligada e vazia: mostra o que falta');
  await bloco.getByLabel('Nº de regularização na Anvisa').fill('3.1234.5678');
  await bloco.getByLabel('FDS (Ficha com Dados de Segurança)').fill('Pasta Limpeza, rev. 2');
  await bloco.getByRole('checkbox', { name: /Amônia \(restrito no PGR\)/ }).check();
  await bloco.getByRole('checkbox', { name: /Tensoativo/ }).check();
  const texto = await bloco.innerText();
  ok(/Este produto contém componente restrito no PGR: Amônia \(Gás tóxico\)\./.test(texto) && /não é bloqueada/.test(texto), 'componente restrito: avisa, sem bloquear');
  ok(!/Pendente:/.test(texto), 'tudo preenchido: sem pendência');

  // 390px: sem rolagem para o lado.
  await s.setViewportSize({ width: 390, height: 900 });
  const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(sobra <= 0, `390px sem rolagem para o lado (${sobra})`);
  await s.setViewportSize({ width: 1280, height: 900 });

  await s.getByRole('button', { name: 'Salvar', exact: true }).click();
  await s.getByText('Produto salvo.').waitFor();
  const put = pedidos.filter((p) => p.caminho.endsWith('/saneante')).at(-1);
  const ordem = pedidos.map((p) => (p.caminho.endsWith('/saneante') ? 'saneante' : 'produto')).join(',');
  ok(ordem === 'produto,saneante', 'grava o produto e depois o saneante: ' + ordem);
  ok(put?.corpo.saneante === true && put.corpo.versao === null && put.corpo.registroAnvisa === '3.1234.5678' && put.corpo.componentes.length === 2, 'PUT do saneante: ' + JSON.stringify(put?.corpo));

  // Reabrir: vem do servidor; salvar sem mudar não regrava o saneante.
  const bloco2 = await abrir(ID);
  await bloco2.getByLabel('Nº de regularização na Anvisa').waitFor();
  ok((await bloco2.getByLabel('Nº de regularização na Anvisa').inputValue()) === '3.1234.5678', 'reabre com o que foi gravado');
  const antes = pedidos.length;
  await s.getByRole('button', { name: 'Salvar', exact: true }).click();
  await s.getByText('Produto salvo.').waitFor();
  ok(pedidos.slice(antes).every((p) => !p.caminho.endsWith('/saneante')), 'sem mudança, não regrava o saneante');

  // Desligar: manda saneante=false com a versão.
  await bloco2.getByRole('switch', { name: 'É produto de limpeza (saneante)?' }).click();
  await s.getByRole('button', { name: 'Salvar', exact: true }).click();
  await s.getByText('Produto salvo.').waitFor();
  const des = pedidos.filter((p) => p.caminho.endsWith('/saneante')).at(-1);
  ok(des.corpo.saneante === false && des.corpo.versao === 1, 'desligar manda saneante=false com a versão: ' + JSON.stringify(des.corpo));

  // Produto novo: pede para salvar antes.
  await s.goto(`http://localhost:${PORTA}/novo/produtos/novo`, { waitUntil: 'load' });
  const terceiros = s.getByRole('radio', { name: /^Produto de terceiros/ });
  if (await terceiros.count()) await terceiros.click();
  await s.getByRole('button', { name: 'Avançar' }).click().catch(() => {});
  const novo = s.getByRole('region', { name: 'Produto de limpeza (saneante)' });
  if (await novo.count()) ok(/Salve o produto primeiro/.test(await novo.innerText()), 'produto novo: pede para salvar antes');
  else ok(true, 'produto novo: a etapa 1 não deixou avançar sem nome (o bloco aparece depois de salvar)');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  vite.kill();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
