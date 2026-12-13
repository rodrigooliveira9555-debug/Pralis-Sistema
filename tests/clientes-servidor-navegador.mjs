// VND - Clientes com login: a lista vem do servidor (window.CicluzClientesServidor, bundle React), o administrador leva os clientes do
// aparelho para o servidor (cópia idempotente, sem apagar o documento) e os dados pessoais só aparecem para quem o administrador
// liberou (Rodrigo, 13/12/2026). A API é FINGIDA (contrato em servidor/api/src/clientes/clientes.controller.ts). Dados fictícios.
// Uso: node tests/clientes-servidor-navegador.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const doAparelho = [
  { id: 'cl-a', tipoPessoa: 'fisica', cadastro: 'simples', situacao: 'ativo', nome: 'Ana Teste', whatsapp: '(31) 98888-0000', email: 'ana@exemplo.test', aniversario: '08-15' },
  { id: 'cl-b', tipoPessoa: 'juridica', cadastro: 'simples', situacao: 'ativo', cnpj: '11.222.333/0001-81', razaoSocial: 'Alfa Teste Ltda', nomeFantasia: 'Alfa' },
];
let servidor = new Map();
let podeVer = true;
let falharLista = false;
const pedidos = [];
const PESSOAIS = ['cpf', 'whatsapp', 'email', 'aniversario', 'razaoSocial', 'nascimento', 'endereco'];
function resposta(c) {
  if (podeVer) return { cliente: c, versao: 1, ocultos: [], podeCadastrar: true, podeVerDadosPessoais: true, avisos: [] };
  const cliente = { ...c }; const ocultos = [];
  PESSOAIS.forEach((k) => { if (cliente[k]) ocultos.push(k); delete cliente[k]; });
  return { cliente, versao: 1, ocultos, podeCadastrar: true, podeVerDadosPessoais: false, avisos: [] };
}
function atender(metodo, url, corpo) {
  const c = url.pathname.replace(/^\/api/, '');
  pedidos.push({ metodo, caminho: c, corpo });
  if (c === '/clientes' && metodo === 'GET') {
    if (falharLista) return [503, { title: 'Sem conexão com o servidor.', status: 503 }];
    return [200, {
      podeCadastrar: true, podeVerDadosPessoais: podeVer,
      clientes: [...servidor.values()].map((x) => ({ id: x.id, tipoPessoa: x.tipoPessoa, cadastro: x.cadastro, situacao: x.situacao, nome: x.nome || x.nomeFantasia,
        email: podeVer ? x.email || null : null, emailOculto: !podeVer && Boolean(x.email), whatsapp: podeVer ? x.whatsapp || null : null, whatsappOculto: !podeVer && Boolean(x.whatsapp),
        temContrato: false, recebido: false, versao: 1 })),
    }];
  }
  if (c === '/clientes/transferencia' && metodo === 'GET') return [200, { situacao: servidor.size ? 'concluida' : 'nao_iniciada', esperados: servidor.size, recebidos: servidor.size, quarentena: 0 }];
  if (c === '/clientes/transferencia' && metodo === 'POST') {
    corpo.clientes.forEach((x) => { if (!servidor.has(x.id)) servidor.set(x.id, x); });
    return [200, { situacao: 'concluida', esperados: corpo.esperados, recebidos: servidor.size, quarentena: 0 }];
  }
  if (c === '/clientes/contratos' && metodo === 'GET') return [200, [...servidor.values()].filter((x) => x.contrato && x.contrato.temDocumento).map(resposta)];
  const em = c.match(/^\/clientes\/empresa-em-contrato\/([^/]+)$/);
  if (em && metodo === 'GET') return [200, { contratos: [...servidor.values()].filter((x) => x.contrato && x.contrato.temDocumento && x.contrato.contratadaEmpresaId === em[1]).length }];
  const m = c.match(/^\/clientes\/item\/([^/]+)$/);
  if (m && metodo === 'GET') return [200, resposta(servidor.get(m[1]))];
  if (m && metodo === 'PUT') { servidor.set(m[1], { ...servidor.get(m[1]), ...corpo.cliente }); return [200, resposta(servidor.get(m[1]))]; }
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; };

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const abrirComo = async (perfil) => {
    const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
    await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify({ ...SESSAO_LOCAL, perfil }));
    const s = await ctx.newPage();
    s.on('pageerror', (e) => erros.push(e.message));
    await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
    await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
    await s.route(/\/api\/clientes/, async (r) => {
      const req = r.request();
      const [status, dados] = atender(req.method(), new URL(req.url()), req.postData() ? JSON.parse(req.postData()) : null);
      await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? { ok: true, data: dados } : dados) });
    });
    await s.goto(site.url, { waitUntil: 'load' });
    await s.waitForFunction(() => window.CicluzCompras && window.CicluzClientesServidor && window.CicluzComprasDados);
    return { ctx, s };
  };
  const tela = (s) => s.locator('#vnd-clientes-view, [data-tela="vnd-clientes"]').first();
  const abrirClientes = (s) => s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzCompras.abrir('clientes-vnd'); });

  // 1) Administrador: os clientes do aparelho vão para o servidor e a lista vem de lá; o documento não é apagado.
  const adm = await abrirComo({ usuarioId: 'u-adm', nome: 'Adm Teste', papel: 'administrador', permissoes: [], empresa: { id: 'e1', nome: 'Empresa Teste' } });
  await adm.s.evaluate((lista) => window.CicluzComprasDados.transacao((d) => { d.clientes = lista; }), doAparelho);
  await abrirClientes(adm.s);
  await adm.s.getByText('Alfa', { exact: true }).first().waitFor();
  const copia = pedidos.find((p) => p.metodo === 'POST' && p.caminho === '/clientes/transferencia');
  ok(copia && copia.corpo.esperados === 2 && copia.corpo.clientes.length === 2, 'administrador: copia os 2 clientes do aparelho (esperados = ids diferentes)');
  ok(await adm.s.getByText('Ana Teste').first().isVisible(), 'a lista mostra o cliente vindo do servidor');
  ok(await adm.s.evaluate(() => window.CicluzComprasDados.dados.clientes.length) === 2, 'o documento do aparelho continua com os clientes (nada é apagado)');
  pedidos.length = 0;
  await abrirClientes(adm.s);
  await adm.s.getByText('Alfa', { exact: true }).first().waitFor();
  ok(!pedidos.some((p) => p.metodo === 'POST'), 'abrir de novo, com tudo copiado, não copia outra vez');
  await adm.ctx.close();

  // 2) Quem cadastra sem a permissão dos dados pessoais: e-mail oculto na lista, Visualizar mostra "Oculto", Editar avisa.
  podeVer = false;
  const at = await abrirComo({ usuarioId: 'u-at', nome: 'Atendente', papel: 'usuario', permissoes: ['clientes_visualizar', 'clientes_cadastrar'], empresa: { id: 'e1', nome: 'Empresa Teste' } });
  await abrirClientes(at.s);
  await at.s.getByText('Ana Teste').first().waitFor();
  ok(!(await at.s.getByText('ana@exemplo.test').count()), 'sem a permissão: o e-mail não aparece na lista');
  ok(!pedidos.some((p) => p.caminho === '/clientes/transferencia' && p.metodo === 'POST'), 'quem não é administrador não copia');
  await at.s.getByText('Ana Teste').first().click();
  await at.s.locator('dialog[open]').getByText(/Oculto \(só com autorização do administrador\)/).first().waitFor();
  ok(true, 'Visualizar: os dados pessoais aparecem como "Oculto (só com autorização do administrador)"');
  ok(!(await at.s.locator('dialog[open]').getByText('(31) 98888-0000').count()), 'Visualizar: o WhatsApp não chega à tela');
  await at.s.keyboard.press('Escape');
  await at.s.waitForFunction(() => !document.querySelector('dialog[open]'));
  await at.s.getByText('Ana Teste').first().dblclick();
  await at.s.getByText(/peça ao administrador o acesso aos dados pessoais/).first().waitFor();
  ok(!(await at.s.locator('dialog[open]').count()), 'Editar: sem a permissão, avisa e não abre o cadastro');
  await at.ctx.close();

  // 2b) Pasta VND - Contratos Clientes lê do servidor; sem a permissão o contrato não abre. Dados da Empresa confere no servidor.
  servidor.set('cl-a', { ...servidor.get('cl-a'), contrato: { tem: true, temDocumento: true, contratadaEmpresaId: 'emp-doc-1' } });
  const ct = await abrirComo({ usuarioId: 'u-at', nome: 'Atendente', papel: 'usuario', permissoes: ['clientes_visualizar', 'clientes_cadastrar'], empresa: { id: 'e1', nome: 'Empresa Teste' } });
  await ct.s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzContratos.abrirPastaContratos('vnd-contratos-clientes'); });
  await ct.s.getByText('Dados ocultos').first().waitFor();
  ok(await ct.s.getByText('Ana Teste').first().isVisible() && !(await ct.s.getByText('Alfa', { exact: true }).count()), 'pasta de contratos: vem do servidor, só quem tem contrato gerado');
  await ct.s.getByText('Ana Teste').first().click();
  await ct.s.getByText(/O contrato só é aberto por quem tem acesso aos dados pessoais/).first().waitFor();
  ok(!(await ct.s.locator('dialog[open]').count()), 'pasta de contratos: sem a permissão, avisa e não abre o documento');
  await ct.s.evaluate(() => window.CicluzComprasDados.transacao((d) => { d.clientes = []; d.empresas = [{ id: 'emp-doc-1', vinculo: 'matriz', nomeFantasia: 'Matriz Teste', situacao: 'ativo' }]; }));
  await ct.s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzEmpresa.abrir(); });
  const linhaEmp = ct.s.locator('.account-list-row, .compras-lista > *').filter({ hasText: 'Matriz Teste' }).first();
  await linhaEmp.locator('.account-action-toggle').click();
  await linhaEmp.getByRole('button', { name: /Excluir/ }).click();
  await ct.s.locator('dialog[open]').getByText(/está em 1 contrato de cliente/).waitFor();
  ok(pedidos.some((p) => p.caminho === '/clientes/empresa-em-contrato/emp-doc-1'), 'Dados da Empresa: com o documento sem clientes, a exclusão confere os contratos no servidor e é impedida');
  await ct.ctx.close();

  // 3) Sem conexão: aviso no lugar da lista (nunca uma lista vazia que levaria a cadastrar de novo).
  falharLista = true;
  const sem = await abrirComo({ usuarioId: 'u-at', nome: 'Atendente', papel: 'usuario', permissoes: ['clientes_visualizar'], empresa: { id: 'e1', nome: 'Empresa Teste' } });
  await abrirClientes(sem.s);
  await sem.s.getByText('Sem conexão com o servidor.').first().waitFor();
  ok(!(await sem.s.getByText('Nenhum cliente cadastrado.').count()), 'sem conexão: avisa e não mostra "Nenhum cliente cadastrado"');
  await sem.ctx.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
