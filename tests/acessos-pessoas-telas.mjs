// Configurações › Usuários › Pessoas com Acesso em React (servidor/telas-site/src/telas/acessos/pessoas; DP/Acessos, 22/12/2026; antes
// dist/acessos/usuarios.js). A API é FINGIDA (contratos em servidor/api/src/usuarios e acessos). Confere: a lista com filtros e busca, a
// grade dos postos, criar conta de pessoa (com o colaborador, que manda antes os colaboradores ao servidor) e de posto (nome e cargo Caixa
// sozinhos), editar só o que mudou, o administrador sem tipo de conta, quem não pode ver, o erro com "Tentar de novo", 320/390/1024 claro
// e escuro sem rolagem lateral e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/acessos-pessoas-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const cargos = [
  { id: 'k-dp', nome: 'DP', descricao: 'Departamento pessoal', ativo: true, permissoes: ['pessoas_visualizar'] },
  { id: 'k-cx', nome: 'Caixa', descricao: '', ativo: true, permissoes: [] },
];
const conta = (id, nome, extra = {}) => ({ id, nome, email: id + '@teste.local', papel: 'usuario', ativo: true, posto: null, colaboradorId: null, legado: false, cargos: [], ...extra });
let usuarios = [];
const reiniciar = () => {
  usuarios = [
    conta('local', 'Revisão local', { papel: 'administrador' }),
    conta('u-carla', 'Carla Teste', { cargos: [{ id: 'k-dp', nome: 'DP' }], colaboradorId: 'p1' }),
    conta('u-fora', 'Fora do Ar', { ativo: false, cargos: [{ id: 'k-dp', nome: 'DP' }] }),
    conta('u-pdv', 'PDV1 · Manhã', { posto: { pdv: 1, turno: 'manha' }, cargos: [{ id: 'k-cx', nome: 'Caixa' }] }),
  ];
};
reiniciar();
let perfil;
const admin = { usuarioId: 'local', nome: 'Revisão local', papel: 'administrador', permissoes: [], empresa: { id: 'local', nome: 'Local' } };
let falharUsuarios = false;
const pedidos = [];
function atender(metodo, url, corpo) {
  const c = url.pathname.replace(/^\/api/, '');
  pedidos.push({ metodo, caminho: c, corpo });
  if (c === '/sessao') return [200, { perfil }];
  if (c === '/acessos/catalogo') return [200, { senhaMinima: 8, postos: { pdvs: [1, 2], turnos: [{ id: 'manha', nome: 'Manhã' }, { id: 'tarde', nome: 'Tarde' }] } }];
  if (c === '/usuarios' && metodo === 'GET') return falharUsuarios ? [503, { title: 'Fora do ar', status: 503 }] : [200, { usuarios }];
  if (c === '/usuarios' && metodo === 'POST') { const nova = conta('u-' + usuarios.length, corpo.nome, { email: corpo.email || 'posto@teste.local', posto: corpo.posto }); usuarios.push(nova); return [200, nova]; }
  if (c === '/cargos-acesso') return [200, { cargos }];
  if (c === '/acessos-por-tela/sincronizar') return [200, { configs: {}, areaPais: {}, colaboradores: [] }];
  const m = c.match(/^\/usuarios\/([^/]+)(\/acessos)?$/);
  if (m && m[2]) return [200, { excecoes: {} }];
  if (m && metodo === 'PATCH') { const u = usuarios.find((x) => x.id === m[1]); Object.assign(u, corpo); return [200, u]; }
  return [404, { title: 'Rota não fingida.', status: 404 }];
}

let falhas = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`); if (!cond) falhas++; };

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  perfil = admin;
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route(/\/api\/(sessao|acessos\/catalogo|usuarios|cargos-acesso|acessos-por-tela)/, async (r) => {
    const req = r.request();
    const [status, dados] = atender(req.method(), new URL(req.url()), req.postData() ? JSON.parse(req.postData()) : null);
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(status === 200 ? { ok: true, data: dados } : dados) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzAcessos && window.CicluzComprasUI && window.CicluzHierarquia && window.CicluzAcessosPessoas);
  ok(!(await s.evaluate(() => [...document.scripts].some((x) => /acessos\/usuarios\.js/.test(x.src)))), 'o arquivo antigo acessos/usuarios.js não carrega mais');
  await s.evaluate(() => { window.CicluzHierarquia.pessoas = () => [{ id: 'p1', name: 'Ana Teste', jobName: 'Caixa', active: true }, { id: 'p2', name: 'Beto Teste', active: true }]; });

  const tela = s.locator('#acessos-usuarios-view');
  const dialogo = s.locator('dialog[open]');
  const abrirTela = async (espera = 'Carla Teste') => {
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzAcessos.abrir('usuarios'); });
    await tela.getByText(espera).first().waitFor();
  };
  const fechou = () => s.waitForFunction(() => !document.querySelector('dialog[open]'));
  const ultimo = (metodo, fim) => [...pedidos].reverse().find((p) => p.metodo === metodo && p.caminho.endsWith(fim));

  // 1) Lista e filtros.
  await abrirTela();
  ok(await tela.locator('.acessos-pessoa').count() === 4, 'lista: as 4 contas');
  ok(await tela.getByText('Revisão local (você)').count() === 1, 'lista: a própria conta com "(você)"');
  await tela.getByRole('button', { name: 'Sem Acesso · 1' }).click();
  ok(await tela.locator('.acessos-pessoa').count() === 1 && await tela.getByRole('heading', { name: /Contas sem acesso/ }).count() === 1, 'filtro Sem Acesso: só a conta fora do ar');
  await tela.getByRole('button', { name: 'Postos do Caixa' }).click();
  ok(await tela.locator('.acessos-posto').count() === 4 && await tela.locator('.acessos-posto.ocupado').count() === 1, 'postos: 2 PDVs × 2 turnos, um ocupado');
  await tela.getByRole('button', { name: 'Todas' }).click();
  await s.evaluate(() => { const i = document.querySelector('#acessos-usuarios-view .compras-busca'); i.value = 'CARLA'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  ok(await tela.locator('.acessos-pessoa').count() === 1, 'busca: acha pelo nome, sem diferença de maiúscula');
  await s.evaluate(() => { const i = document.querySelector('#acessos-usuarios-view .compras-busca'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });

  // 2) Conta nova de pessoa: pede o colaborador; com ele, o nome vem sozinho e os colaboradores vão antes ao servidor.
  await tela.getByRole('button', { name: 'Novo usuário' }).last().click();
  await dialogo.waitFor();
  await dialogo.getByRole('button', { name: 'Salvar', exact: true }).click();
  await dialogo.getByText('Escolha o colaborador dono desta conta.').waitFor({ timeout: 3000 }).catch(() => {});
  ok(await dialogo.getByText('Informe o nome.').count() === 1 || await dialogo.getByText('Escolha o colaborador dono desta conta.').count() === 1, 'conta nova: não salva vazia');
  await dialogo.getByRole('group', { name: 'Colaborador' }).locator('select').selectOption('p2');
  ok(await dialogo.getByRole('textbox', { name: 'Nome' }).inputValue() === 'Beto Teste', 'conta nova: o nome vem do colaborador');
  await dialogo.getByRole('textbox', { name: 'E-mail' }).fill('beto@teste.local');
  await dialogo.locator('input[type=password]').fill('senha-teste-1');
  await dialogo.getByRole('button', { name: 'Mostrar senha inicial' }).click();
  ok(await dialogo.locator('.acessos-senha-linha input').getAttribute('type') === 'text', 'senha: "Mostrar" deixa conferir o que foi digitado');
  await dialogo.getByRole('group', { name: 'Cargos de acesso' }).getByRole('button', { name: 'DP' }).click();
  pedidos.length = 0;
  await dialogo.getByRole('button', { name: 'Salvar', exact: true }).click();
  await fechou();
  const post = ultimo('POST', '/usuarios');
  const sinc = pedidos.findIndex((p) => p.caminho === '/acessos-por-tela/sincronizar');
  ok(post && post.corpo.email === 'beto@teste.local' && post.corpo.colaboradorId === 'p2' && post.corpo.cargos.join() === 'k-dp' && post.corpo.posto === null, 'conta nova: grava nome, e-mail, colaborador e cargo');
  ok(sinc >= 0 && sinc < pedidos.indexOf(post), 'conta nova: os colaboradores vão ao servidor antes da conta');
  await tela.getByText('Beto Teste').first().waitFor();
  ok(true, 'depois de salvar, a lista mostra a conta nova');

  // 3) Posto livre da grade: nome e cargo Caixa sozinhos; trocar para um posto ocupado avisa.
  await tela.getByRole('button', { name: 'Postos do Caixa' }).click();
  await tela.locator('.acessos-posto', { hasText: 'PDV2 · Tarde' }).getByRole('button', { name: 'Criar conta' }).click();
  await dialogo.waitFor();
  ok(await dialogo.getByRole('textbox', { name: 'Nome' }).inputValue() === 'PDV2 · Tarde', 'posto: o nome vem do posto');
  ok(await dialogo.getByRole('group', { name: 'Cargos de acesso' }).getByRole('button', { name: 'Caixa' }).getAttribute('aria-pressed') === 'true', 'posto: o cargo Caixa vem marcado');
  ok(!(await dialogo.getByRole('group', { name: 'Colaborador' }).isVisible()), 'posto: sem colaborador');
  await dialogo.getByRole('combobox', { name: 'PDV' }).selectOption('1');
  await dialogo.getByRole('group', { name: 'Turno' }).getByRole('button', { name: 'Manhã' }).click();
  await dialogo.getByText('Este posto já é da conta PDV1 · Manhã.').waitFor();
  ok(await dialogo.getByRole('textbox', { name: 'Nome' }).inputValue() === 'PDV1 · Manhã', 'posto: o nome acompanha a troca de posto');
  await dialogo.getByRole('group', { name: 'Turno' }).getByRole('button', { name: 'Tarde' }).click();
  pedidos.length = 0;
  await dialogo.getByRole('button', { name: 'Salvar', exact: true }).click();
  await dialogo.getByText(/Informe um e-mail válido/).waitFor();
  ok(!pedidos.some((p) => p.metodo === 'POST'), 'posto: sem e-mail não grava');
  await dialogo.getByRole('textbox', { name: 'E-mail' }).fill('pdv1t@teste.local');
  await dialogo.locator('input[type=password]').fill('senha-teste-2');
  await dialogo.getByRole('button', { name: 'Salvar', exact: true }).click();
  await fechou();
  const postPosto = ultimo('POST', '/usuarios');
  ok(postPosto && JSON.stringify(postPosto.corpo.posto) === JSON.stringify({ pdv: 1, turno: 'tarde' }) && postPosto.corpo.colaboradorId === null && postPosto.corpo.cargos.join() === 'k-cx', 'posto: grava o posto, o cargo Caixa e nenhum colaborador');
  ok(!pedidos.some((p) => p.caminho === '/acessos-por-tela/sincronizar'), 'posto: não manda os colaboradores');

  // 4) Editar: só o que mudou; administrador some o tipo de conta e os cargos.
  await tela.getByRole('button', { name: 'Todas' }).click();
  await tela.locator('.acessos-pessoa', { hasText: 'Carla Teste' }).click();
  await dialogo.waitFor();
  await dialogo.getByRole('group', { name: 'Papel' }).getByRole('button', { name: 'Administrador' }).click();
  ok(!(await dialogo.getByRole('group', { name: 'Tipo de conta' }).isVisible()) && !(await dialogo.getByRole('group', { name: 'Cargos de acesso' }).isVisible()), 'administrador: sem tipo de conta e sem cargos');
  await dialogo.getByText('Administrador tem todos os acessos; cargo não muda nada para ele.').waitFor();
  await dialogo.getByRole('group', { name: 'Papel' }).getByRole('button', { name: 'Usuário' }).click();
  await dialogo.getByRole('group', { name: 'Acesso ao sistema' }).getByRole('button', { name: 'Sem acesso' }).click();
  pedidos.length = 0;
  await dialogo.getByRole('button', { name: 'Salvar', exact: true }).click();
  await fechou();
  const patch = ultimo('PATCH', '/usuarios/u-carla');
  ok(patch && JSON.stringify(patch.corpo) === JSON.stringify({ ativo: false }), 'editar: manda só o que mudou (ativo)');
  await s.locator('.compras-aviso, [role=status]').getByText('Conta de Carla Teste atualizada.').first().waitFor({ timeout: 4000 }).then(() => ok(true, 'editar: avisa que a conta foi atualizada'), () => ok(false, 'editar: avisa que a conta foi atualizada'));

  // 5) Larguras e temas, com a lista e com a janela.
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [320, 390, 1024]) {
      await s.setViewportSize({ width: largura, height: 800 });
      await abrirTela();
      const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sobra <= 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: lista sem rolagem lateral (${sobra})`);
      await tela.locator('.acessos-pessoa', { hasText: 'Carla Teste' }).click();
      await dialogo.waitFor();
      const sobraJ = await s.evaluate(() => { const d = document.querySelector('dialog[open]'); return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, d.scrollWidth - d.clientWidth); });
      ok(sobraJ <= 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: janela sem rolagem lateral (${sobraJ})`);
      await dialogo.getByRole('button', { name: /Cancelar|Fechar/ }).first().click();
      await fechou();
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  await s.setViewportSize({ width: 1024, height: 900 });

  // 6) Quem só vê: sem "Novo usuário" e as linhas não abrem.
  perfil = { ...admin, usuarioId: 'u-ver', papel: 'usuario', permissoes: ['usuarios_visualizar'] };
  await abrirTela();
  await tela.locator('div.acessos-pessoa').first().waitFor();
  ok(await tela.locator('button.acessos-pessoa').count() === 0 && await tela.locator('div.acessos-pessoa').count() > 0, 'só ver: as linhas não são botões');
  ok(await tela.getByRole('button', { name: 'Novo usuário' }).count() === 0 || !(await tela.locator('.header-add-circle').isVisible()), 'só ver: sem "Novo usuário"');

  // 7) Sem permissão: o aviso no lugar da lista.
  perfil = { ...admin, usuarioId: 'u-nada', papel: 'usuario', permissoes: [] };
  await abrirTela('Sem acesso a esta tela');
  ok(true, 'sem permissão: "Sem acesso a esta tela"');

  // 8) Servidor fora: o motivo e "Tentar de novo".
  perfil = admin;
  falharUsuarios = true;
  await abrirTela('Não deu para carregar');
  falharUsuarios = false;
  await tela.getByRole('button', { name: 'Tentar de novo' }).click();
  await tela.getByText('Carla Teste').first().waitFor();
  ok(true, 'servidor fora: "Tentar de novo" carrega a lista');

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
