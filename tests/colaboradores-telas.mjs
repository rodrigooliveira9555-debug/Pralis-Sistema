// DES - Simples Colaborador no site (servidor/telas-site/src/telas/cadastro) gravando no servidor — DP bloco 04a. A API é FINGIDA, com o
// contrato de servidor/api/src/dp/colaboradores.controller.ts (as regras e o banco estão em
// servidor/tests/integracao/dp-colaboradores.test.ts). Dados fictícios; os CPFs são números de teste válidos, de ninguém.
// Uso: node tests/colaboradores-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

// Dia local, como o site (U.today()); em UTC, depois das 21h de Brasília o teste já estaria no dia seguinte.
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const L = (id, paiId, nivel, ordem, nome) => ({ id, paiId, nivel, ordem, nome, sigla: null, cor: null });
const P = (id, localId, cargoNome, horarioNome, vagasPrevistas) => ({ id, localId, cargoId: 'ref:' + id, cargoNome, horarioId: horarioNome ? 'h-' + id : null, horarioNome, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas });
const POSTOS = {
  lugares: [L('a1', null, 1, 0, 'Loja Teste'), L('s1', 'a1', 2, 0, 'Padaria')],
  postos: [P('pd', 's1', 'Padeiro', 'Manhã', 2), P('cx', 's1', 'Operador de Caixa', null, 1)],
  situacao: { assunto: 'locais', situacao: 'ok', mensagem: null },
};
const postoDe = (id, inicio) => {
  const posto = POSTOS.postos.find((x) => x.id === id) ?? null;
  return id ? { postoId: id, inicio, posto, localNome: posto ? 'Padaria' : null } : null;
};
const mascara = (cpf) => '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••';
const pessoa = (id, nome, situacao, cpf, postoId) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: postoDe(postoId, '2026-12-01'),
  contato: { cpfMascarado: mascara(cpf), whatsapp: '32999990001', email: null, nascimento: '1990-05-10' }, cpf,
});
const colaboradores = [pessoa('c1', 'Ana Teste', 'candidato', '52998224725', 'pd'), pessoa('c2', 'Bruno Teste', 'ativo', '11144477735', 'cx')];
// Bloco 05a: o período de teste vem do servidor (a cópia antiga do aparelho, de 01/12, é trocada por esta).
colaboradores[0].admissao = { periodoTeste: { inicio: '2026-12-02', fim: '2026-12-31', dias: 30, cancelado: false, observacoes: '', decisao: null, decididoEm: null, versao: 1, criadoEm: '2026-12-02T10:00:00Z', atualizadoEm: '2026-12-02T10:00:00Z' }, completoEm: null, ativadoEm: null };
const pedidos = [];
const resposta = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });

// O mesmo comportamento do servidor para o que a tela usa: criar, editar, trocar de posto, CPF repetido e versão.
function atender(metodo, caminho, corpo) {
  const [, , , , id, acao] = caminho.split('/');
  if (metodo === 'GET') return [200, { ok: true, data: resposta() }];
  pedidos.push({ metodo, id: id ?? null, acao: acao ?? null, corpo });
  if (!id && metodo === 'POST') {
    const outro = colaboradores.find((x) => x.cpf === corpo.cpf);
    if (outro) return [409, { title: `Já existe cadastro com este CPF: ${outro.nome} (candidato). Abra o cadastro existente.`, status: 409, code: 'COLABORADOR_CPF_REPETIDO', details: { id: outro.id } }];
    const novo = { ...pessoa('c' + (colaboradores.length + 1), corpo.nome.trim(), 'candidato', corpo.cpf, corpo.postoId), posto: postoDe(corpo.postoId, HOJE) };
    colaboradores.push(novo);
    return [201, { ok: true, data: { id: novo.id, ...resposta() } }];
  }
  const c = colaboradores.find((x) => x.id === id);
  if (!c) return [404, { title: 'Colaborador não encontrado.', status: 404, code: 'NOT_FOUND' }];
  if (corpo.versao !== c.versao) return [409, { title: 'Versão antiga.', status: 409, code: 'COLABORADOR_VERSAO' }];
  c.versao += 1;
  if (metodo === 'PUT') Object.assign(c, { nome: corpo.nome.trim(), turno: corpo.turno });
  if (acao === 'situacao') c.situacao = corpo.situacao;
  if (acao === 'posto') c.posto = postoDe(corpo.postoId, corpo.inicio);
  return [200, { ok: true, data: resposta() }];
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
  await ctx.addInitScript((v) => { if (!localStorage.getItem('cicluz-pessoas-v1')) localStorage.setItem('cicluz-pessoas-v1', v); }, JSON.stringify({
    version: 1,
    people: [
      { id: 'demo-1', name: 'Demonstração', status: 'ATIVO', demo: true },
      { id: 'fora', name: 'Só no aparelho', status: 'CANDIDATO' },
      { id: 'c1', name: 'Nome antigo', status: 'CANDIDATO', trial: { start: '2026-12-01', end: '2026-12-30' } },
    ],
    exams: [],
    companies: [],
  }));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: POSTOS }) }));
  await s.route('**/api/dp/colaboradores**', async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()).pathname, req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && window.CicluzPeople && window.CicluzSimpleForm);
  await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Bruno Teste'));

  // O aparelho é refeito pelo servidor, inclusive as etapas da admissão (bloco 05a).
  const doAparelho = await s.evaluate(() => window.CicluzPeople.get().people.map((x) => ({ id: x.id, name: x.name, status: x.status, postoId: x.postoId, trial: x.trial && x.trial.start, simple: x.simple && x.simple.status })));
  ok(doAparelho.map((x) => x.id).join(',') === 'c1,c2', 'só quem está no servidor fica (sem demonstração e sem o "só no aparelho"): ' + doAparelho.map((x) => x.id).join(','));
  ok(doAparelho[0].name === 'Ana Teste' && doAparelho[0].trial === '2026-12-02' && doAparelho[0].simple === 'ok', 'nome e período de teste vêm do servidor (a cópia do aparelho sai): ' + doAparelho[0].trial);
  ok(doAparelho[1].status === 'ATIVO' && doAparelho[1].postoId === 'cx', 'situação e posto vêm do servidor');
  const sel = await s.evaluate(() => window.CicluzPeople.selectable().map((x) => x.id + ':' + x.jobName + ':' + x.postoId));
  ok(sel.join('|') === 'c2:Operador de Caixa:cx', 'escolhas de pessoa: ativos e inativos com o cargo do posto: ' + sel.join('|'));

  // O cartão abre a tela de sempre do site (mesmo cabeçalho, mesma barra), não outra tela.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Simples Colaborador' });
  ok((await cartao.count()) === 1, 'um cartão só de DES - Simples Colaborador');
  await cartao.click();
  const tela = s.locator('#cadastro-simples');
  await tela.waitFor({ state: 'visible' });
  ok(!s.url().includes('/novo/'), 'continua no site: ' + s.url());
  await tela.getByText('Ana Teste').first().waitFor();
  ok((await tela.getByText('Bruno Teste').count()) === 0, 'a lista mostra os candidatos (o ativo fica em Colaboradores Cadastrados)');

  // Novo candidato com posto: grava no servidor (POST) e o aparelho relê.
  await s.evaluate(() => window.CicluzSimpleForm.edit(null));
  await tela.getByRole('textbox', { name: 'Nome completo' }).fill('Carla Teste');
  await tela.getByLabel('CPF', { exact: true }).fill('39053344705');
  await tela.getByRole('textbox', { name: 'WhatsApp' }).fill('32988887777');
  await tela.getByRole('textbox', { name: 'Data de nascimento' }).fill('10/05/1995');
  const posto = tela.getByLabel('Posto', { exact: true });
  await s.waitForFunction(() => document.querySelectorAll('#cadastro-simples select[aria-label="Posto"] option').length === 3);
  const opcoes = await posto.locator('option').allTextContents();
  ok(opcoes.join('|') === 'Sem posto (banco de reservas)|Operador de Caixa · Loja Teste › Padaria|Padeiro · Manhã · Loja Teste › Padaria', 'postos do Organograma: ' + opcoes.join('|'));
  await posto.selectOption('pd');
  await tela.getByLabel('Turno', { exact: true }).selectOption('Tarde');
  await tela.getByRole('button', { name: 'Salvar Cadastro' }).click();
  await s.locator('dialog[open]').getByRole('button', { name: 'Salvar Cadastro' }).click();
  await tela.getByText(/Cadastro Simples concluído: Carla Teste/).waitFor();
  const criar = pedidos.at(-1);
  ok(criar?.metodo === 'POST' && !criar.id && criar.corpo.cpf === '39053344705' && criar.corpo.postoId === 'pd' && criar.corpo.turno === 'Tarde' && criar.corpo.whatsapp === '32988887777' && criar.corpo.nascimento === '1995-05-10', 'POST com os dados e o posto: ' + JSON.stringify(criar?.corpo));
  ok(await s.evaluate(() => window.CicluzPeople.get().people.some((x) => x.name === 'Carla Teste' && x.postoId === 'pd')), 'o aparelho relê o servidor depois de gravar');

  // CPF repetido: a tela avisa e oferece abrir o cadastro que já existe.
  await s.evaluate(() => window.CicluzSimpleForm.edit(null));
  await tela.getByRole('textbox', { name: 'Nome completo' }).fill('Outra Pessoa');
  await tela.getByLabel('CPF', { exact: true }).fill('52998224725');
  await tela.getByText(/Já existe cadastro com este CPF: Ana Teste/).waitFor();
  await tela.getByRole('button', { name: 'Abrir cadastro existente' }).click();
  ok((await tela.getByRole('textbox', { name: 'Nome completo' }).inputValue()) === 'Ana Teste', 'CPF repetido abre o cadastro da Ana');

  // Editar só o posto: troca de posto pela API, com a versão; os dados não são reenviados.
  const antes = pedidos.length;
  await posto.selectOption('cx');
  await tela.getByRole('button', { name: 'Salvar Cadastro' }).click();
  await tela.getByText('Cadastro salvo: Ana Teste.').waitFor();
  const novos = pedidos.slice(antes);
  ok(novos.length === 1 && novos[0].id === 'c1' && novos[0].acao === 'posto' && novos[0].corpo.postoId === 'cx' && novos[0].corpo.versao === 1 && novos[0].corpo.inicio === HOJE, 'troca de posto: ' + JSON.stringify(novos));

  // Editar o nome: PUT com a versão nova.
  await tela.getByRole('textbox', { name: 'Nome completo' }).fill('Ana Teste Silva');
  await tela.getByRole('button', { name: 'Salvar Cadastro' }).click();
  await tela.getByText('Cadastro salvo: Ana Teste Silva.').waitFor();
  ok(pedidos.at(-1).metodo === 'PUT' && pedidos.at(-1).id === 'c1' && pedidos.at(-1).corpo.versao === 2, 'PUT com a versão: ' + JSON.stringify(pedidos.at(-1)));

  // Ativo: o CPF não muda mais.
  await s.evaluate(() => window.CicluzSimpleForm.edit('c2'));
  ok(await tela.getByLabel('CPF', { exact: true }).evaluate((x) => x.readOnly), 'CPF travado para quem já é colaborador');

  // Vincular pelo Organograma também passa pela API.
  await s.evaluate(() => window.CicluzPeople.vincularPosto('c2', 'pd'));
  ok(pedidos.at(-1)?.acao === 'posto' && pedidos.at(-1).corpo.postoId === 'pd' && pedidos.at(-1).corpo.versao === 1, 'vincular posto pelo site chama a API com a versão');

  // Responsivo: sem rolagem para o lado.
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 900 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px sem rolagem para o lado (${sobra})`);
  }
  await ctx.close();

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
