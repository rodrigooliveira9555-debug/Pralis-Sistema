// Onde se libera o dado de saúde (decisão do Marco, 08/12/2026): Configurações › Pessoas com Acesso › editar a conta, grupo "Dado de
// saúde" (Não vê · Vê). Grava como ajuste da pessoa em PUT /api/usuarios/:id/acessos, que TROCA o mapa inteiro de ajustes: os outros
// ajustes vão como vieram. Sem ajuste quando a escolha já é o que o cargo dá. Não aparece em conta de posto, na própria conta nem para
// quem não vê saúde; conta de antes dos cargos só tem a nota. Se o servidor recusar a saúde, o resto da conta não é gravado.
// A API é FINGIDA (contrato em servidor/api/src/acessos/acessos.controller.ts). 4 larguras e sem erro de JavaScript. Dados fictícios.
// Uso: node tests/saude-na-conta-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const SAUDE = 'dp_saude_visualizar';
const cargos = [
  { id: 'k-dp', nome: 'DP', descricao: '', ativo: true, permissoes: ['pessoas_visualizar', 'pessoas_editar'] },
  { id: 'k-dir', nome: 'Diretor', descricao: '', ativo: true, permissoes: ['pessoas_visualizar', SAUDE] },
];
const conta = (id, nome, extra = {}) => ({ id, nome, email: id + '@teste.local', papel: 'usuario', ativo: true, posto: null, colaboradorId: null, legado: false, cargos: [], ...extra });
const usuarios = [
  conta('u-carla', 'Carla DP', { cargos: [{ id: 'k-dp', nome: 'DP' }] }),
  conta('u-eva', 'Eva Diretora', { cargos: [{ id: 'k-dir', nome: 'Diretor' }] }),
  conta('u-davi', 'Davi Antigo', { legado: true }),
  conta('u-pdv', 'PDV1 · Manhã', { posto: { pdv: 1, turno: 'manha' }, cargos: [] }),
];
const acessos = {
  'u-carla': { legado: false, cargos: ['k-dp'], excecoes: {}, efetivas: [{ chave: 'pessoas_visualizar', origem: { tipo: 'cargo', cargos: ['DP'] } }] },
  'u-eva': { legado: false, cargos: ['k-dir'], excecoes: { caixa_sangria: false }, efetivas: [{ chave: SAUDE, origem: { tipo: 'cargo', cargos: ['Diretor'] } }] },
};
let perfil = { usuarioId: 'local', nome: 'Revisão local', papel: 'administrador', permissoes: [], empresa: { id: 'local', nome: 'Local' } };
let recusarSaude = false;
const pedidos = [];

function atender(metodo, url, corpo) {
  const c = url.pathname.replace(/^\/api/, '');
  pedidos.push({ metodo, caminho: c, corpo });
  if (c === '/sessao') return [200, { perfil }];
  if (c === '/acessos/catalogo') return [200, { senhaMinima: 8, postos: { pdvs: [1, 2], turnos: [{ id: 'manha', nome: 'Manhã' }, { id: 'tarde', nome: 'Tarde' }] } }];
  if (c === '/usuarios' && metodo === 'GET') return [200, { usuarios }];
  if (c === '/cargos-acesso') return [200, { cargos }];
  const m = c.match(/^\/usuarios\/([^/]+)(\/acessos)?$/);
  if (m && m[2] && metodo === 'GET') return [200, acessos[m[1]]];
  if (m && m[2] && metodo === 'PUT') {
    if (recusarSaude) return [403, { title: 'Você não pode liberar um acesso que não tem.', status: 403, code: 'FORBIDDEN' }];
    return [200, { ...acessos[m[1]], excecoes: corpo.excecoes }];
  }
  if (m && metodo === 'PATCH') return [200, { ...usuarios.find((u) => u.id === m[1]), ...corpo }];
  return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
}

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1024, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route(/\/api\/(sessao|acessos\/catalogo|usuarios|cargos-acesso)/, async (r) => {
    const req = r.request();
    const [status, dados] = atender(req.method(), new URL(req.url()), req.postData() ? JSON.parse(req.postData()) : null);
    const corpo = status === 200 ? { ok: true, data: dados } : dados;
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzAcessos && window.CicluzComprasUI);

  const tela = s.locator('#acessos-usuarios-view');
  const abrirTela = async () => {
    await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzAcessos.abrir('usuarios'); });
    await tela.getByText('Carla DP').first().waitFor();
  };
  const dialogo = s.locator('dialog[open]');
  const editarConta = async (nome) => {
    await tela.locator('.acessos-pessoa', { hasText: nome }).first().click();
    await dialogo.waitFor();
  };
  const grupoSaude = () => dialogo.getByRole('group', { name: 'Dado de saúde' });
  const salvar = () => dialogo.getByRole('button', { name: 'Salvar alterações' }).click();
  const fechouDialogo = () => s.waitForFunction(() => !document.querySelector('dialog[open]'));
  const ultimo = (metodo, fim) => [...pedidos].reverse().find((p) => p.metodo === metodo && p.caminho.endsWith(fim));

  await abrirTela();

  // 1) Carla: cargo DP sem saúde → liga "Vê" → ajuste só da saúde, sem PATCH (nada mais mudou).
  await editarConta('Carla DP');
  await grupoSaude().getByRole('button', { name: 'Não vê' }).waitFor();
  ok(await grupoSaude().getByRole('button', { name: 'Não vê' }).getAttribute('aria-pressed') === 'true', 'Carla: começa em "Não vê" (o cargo DP não dá saúde)');
  await grupoSaude().getByRole('button', { name: 'Vê', exact: true }).click();
  pedidos.length = 0;
  await salvar();
  await fechouDialogo();
  const put1 = ultimo('PUT', '/usuarios/u-carla/acessos');
  ok(put1 && JSON.stringify(put1.corpo) === JSON.stringify({ excecoes: { [SAUDE]: true } }), 'Carla: grava o ajuste da pessoa com a saúde ligada');
  ok(!pedidos.some((p) => p.metodo === 'PATCH'), 'Carla: só a saúde mudou, a conta não é regravada');

  // 2) Eva: saúde vem do cargo Diretor → a linha diz de onde vem; "Não vê" bloqueia e mantém o outro ajuste dela.
  await abrirTela();
  await editarConta('Eva Diretora');
  await grupoSaude().getByText('Vem do cargo Diretor.').waitFor();
  ok(true, 'Eva: diz que a saúde vem do cargo Diretor');
  await grupoSaude().getByRole('button', { name: 'Não vê' }).click();
  await grupoSaude().getByText('Bloqueado nesta conta, mesmo com o cargo Diretor.').waitFor();
  ok(true, 'Eva: com "Não vê", avisa que a conta bloqueia mesmo com o cargo');
  pedidos.length = 0;
  await salvar();
  await fechouDialogo();
  const put2 = ultimo('PUT', '/usuarios/u-eva/acessos');
  ok(put2 && put2.corpo.excecoes.caixa_sangria === false && put2.corpo.excecoes[SAUDE] === false, 'Eva: bloqueia a saúde e manda o ajuste que já existia');

  // 3) Eva de novo, sem mexer: nada é enviado.
  await abrirTela();
  await editarConta('Eva Diretora');
  await grupoSaude().getByRole('button', { name: 'Não vê' }).waitFor();
  pedidos.length = 0;
  await salvar();
  await fechouDialogo();
  ok(!pedidos.some((p) => p.metodo === 'PUT' || p.metodo === 'PATCH'), 'sem mexer, nada é gravado');

  // 3b) Os chips mostram o que vai valer: marcar o cargo Diretor na Carla (sem tocar na saúde) vira "Vê"; salvar grava só o cargo.
  await abrirTela();
  await editarConta('Carla DP');
  await grupoSaude().getByRole('button', { name: 'Não vê' }).waitFor();
  await dialogo.getByRole('group', { name: 'Cargos de acesso' }).getByRole('button', { name: 'Diretor' }).click();
  await grupoSaude().getByText('Vem do cargo Diretor.').waitFor();
  ok(await grupoSaude().getByRole('button', { name: 'Vê', exact: true }).getAttribute('aria-pressed') === 'true', 'Carla: marcar o cargo Diretor já mostra "Vê"');
  pedidos.length = 0;
  await salvar();
  await fechouDialogo();
  const patch3 = ultimo('PATCH', '/usuarios/u-carla');
  ok(!pedidos.some((p) => p.metodo === 'PUT') && patch3 && patch3.corpo.cargos.includes('k-dir'), 'Carla: grava só o cargo, sem ajuste de saúde');

  // 3c) Tirar o cargo Diretor da Eva (sem tocar na saúde) vira "Não vê" e some a linha de origem.
  await abrirTela();
  await editarConta('Eva Diretora');
  await grupoSaude().getByText('Vem do cargo Diretor.').waitFor();
  await dialogo.getByRole('group', { name: 'Cargos de acesso' }).getByRole('button', { name: 'Diretor' }).click();
  ok(await grupoSaude().getByRole('button', { name: 'Não vê' }).getAttribute('aria-pressed') === 'true', 'Eva: tirar o cargo Diretor já mostra "Não vê"');
  ok(!(await grupoSaude().getByText(/Vem do cargo/).isVisible().catch(() => false)), 'Eva: a linha "Vem do cargo" some');
  await dialogo.getByRole('button', { name: /Cancelar|Fechar/ }).first().click();
  await fechouDialogo();

  // 4) Conta de antes dos cargos: só a nota, sem ler os acessos.
  await abrirTela();
  pedidos.length = 0;
  await editarConta('Davi Antigo');
  await grupoSaude().getByText(/salve os cargos de acesso dela primeiro/).waitFor();
  ok(await grupoSaude().getByRole('button', { name: 'Vê', exact: true }).count() === 0, 'conta de antes dos cargos: sem os chips, só a nota');
  ok(!pedidos.some((p) => p.caminho === '/usuarios/u-davi/acessos'), 'conta de antes dos cargos: nem lê os acessos');
  await dialogo.getByRole('button', { name: /Cancelar|Fechar/ }).first().click();
  await fechouDialogo();

  // 5) Conta de posto: o grupo não aparece.
  await editarConta('PDV1 · Manhã');
  ok(!(await grupoSaude().isVisible()), 'conta de posto: sem o grupo Dado de saúde');

  // 6) Larguras com o diálogo aberto (Carla).
  await dialogo.getByRole('button', { name: /Cancelar|Fechar/ }).first().click();
  await fechouDialogo();
  await editarConta('Carla DP');
  await grupoSaude().getByRole('button', { name: 'Não vê' }).waitFor();
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 800 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px: sem rolagem para o lado (${sobra})`);
  }
  await s.setViewportSize({ width: 1024, height: 900 });

  // 7) Servidor recusa a saúde: o diálogo fica aberto com o motivo e o resto da conta não é gravado.
  recusarSaude = true;
  await grupoSaude().getByRole('button', { name: 'Vê', exact: true }).click();
  await dialogo.getByLabel('Nome').fill('Carla do DP');
  pedidos.length = 0;
  await salvar();
  await dialogo.getByText('Você não pode liberar um acesso que não tem.').waitFor();
  ok(!pedidos.some((p) => p.metodo === 'PATCH'), 'recusa da saúde: o nome não é gravado');
  recusarSaude = false;
  await dialogo.getByRole('button', { name: /Cancelar|Fechar/ }).first().click();
  await fechouDialogo();

  // 7b) Dados pessoais de clientes e fornecedores (Rodrigo, 13/12/2026): o administrador libera na pessoa, na mesma peça da saúde.
  await abrirTela();
  await editarConta('Carla DP');
  const grupoClientes = () => dialogo.getByRole('group', { name: 'Dados pessoais dos clientes' });
  await grupoClientes().getByRole('button', { name: 'Não vê' }).waitFor();
  ok(await dialogo.getByRole('group', { name: 'Dados pessoais dos fornecedores' }).isVisible(), 'administrador: vê os grupos dos dados pessoais de clientes e de fornecedores');
  await grupoClientes().getByRole('button', { name: 'Vê', exact: true }).click();
  await grupoClientes().getByText('Liberado nesta conta.').waitFor();
  pedidos.length = 0;
  await salvar();
  await fechouDialogo();
  const put7 = ultimo('PUT', '/usuarios/u-carla/acessos');
  ok(put7 && put7.corpo.excecoes.clientes_dados_pessoais === true && !('fornecedores_dados_pessoais' in put7.corpo.excecoes), 'administrador: libera só os dados pessoais dos clientes, como ajuste da pessoa');

  // 8) Quem monta permissões mas não vê saúde: o grupo não aparece (ninguém libera o que não tem).
  perfil = { ...perfil, usuarioId: 'u-outro', papel: 'usuario', permissoes: ['usuarios_visualizar', 'usuarios_gerenciar', 'permissoes_gerenciar'] };
  await abrirTela();
  await editarConta('Carla DP');
  ok(await grupoSaude().count() === 0, 'sem a permissão de saúde, quem monta permissões não vê o grupo');
  await dialogo.getByRole('button', { name: /Cancelar|Fechar/ }).first().click();
  await fechouDialogo();

  // 9) Quem monta permissões e já tem saúde e dados pessoais, mas não é administrador: vê o grupo da saúde, nunca os dos dados pessoais.
  perfil = { ...perfil, permissoes: [...perfil.permissoes, SAUDE, 'clientes_dados_pessoais'] };
  await abrirTela();
  await editarConta('Carla DP');
  await grupoSaude().getByRole('button', { name: 'Não vê' }).waitFor();
  ok(await dialogo.getByRole('group', { name: /Dados pessoais/ }).count() === 0, 'só o administrador vê os grupos dos dados pessoais');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
