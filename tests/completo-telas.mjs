// DES - Completo Colaborador C/Dependente no site (a tela de sempre, 4 etapas) gravando no servidor — DP bloco 04b. A API é FINGIDA,
// com o contrato de servidor/api/src/dp/colaboradores.controller.ts (as regras e o banco estão em
// servidor/tests/integracao/dp-completo.test.ts). Dados fictícios; os CPFs são números de teste válidos, de ninguém.
// Uso: node tests/completo-telas.mjs [pasta-de-prints]   (com a pasta: prints em 390/768/1024/1440, claro e escuro)
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

// Dia local, como o site (U.today()); em UTC, depois das 21h de Brasília o teste já estaria no dia seguinte.
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const mascara = (cpf) => '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••';
const pessoa = (id, nome, situacao, cpf) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-12-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: mascara(cpf), whatsapp: '32999990001', email: null, nascimento: '1990-05-10' }, cpf,
});
const colaboradores = [pessoa('c1', 'Ana Teste', 'candidato', '52998224725'), pessoa('c2', 'Bruno Teste', 'ativo', '11144477735')];
const dadosDe = (nome, cpf, extra = {}) => ({
  pessoais: { nomeCompleto: nome, cpf, nascimento: '1990-05-10', sexo: 'Feminino', estadoCivil: 'Solteiro(a)', racaCor: 'Parda', nacionalidade: 'Brasileira', qualNacionalidade: '', naturalidade: 'Cidade Fictícia', ufNascimento: 'MG', escolaridade: 'Ensino médio completo', primeiroEmprego: 'Não', seguroDesemprego: 'Não', nomeMae: 'Maria Teste', nomePai: '', nomeSocial: '' },
  endereco: { cep: '36000000', logradouro: 'Rua Fictícia', numero: '10', complemento: '', bairro: 'Centro', municipio: 'Cidade Fictícia', uf: 'MG', telefone: '32999990001', email: '' },
  temDependentes: 'Sim',
  dependentes: [{ nome: 'Caio Teste', nascimento: '2018-02-03', parentesco: 'Filho(a)', sexo: 'Masculino', estadoCivil: '', escolaridade: '', nacionalidade: '', cpf: '', impostoRenda: true, salarioFamilia: false, planoSaude: false, auxilioCreche: false }],
  ...extra,
});
const completos = { c1: { colaboradorId: 'c1', dados: dadosDe('Ana Teste', '52998224725'), dependentes: 1, versao: 1, concluidoEm: '2026-12-02T10:00:00Z', atualizadoEm: '2026-12-02T10:00:00Z' } };
const pedidos = [];
// Bloco 05a: a lista diz quando cada pessoa concluiu o Completo (o aparelho não decide mais isso sozinho).
const resposta = () => ({ hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores: colaboradores.map((c) => ({ ...c, admissao: { periodoTeste: null, completoEm: completos[c.id]?.concluidoEm ?? null, ativadoEm: null } })) });
const gravar = (id, dados) => {
  const antes = completos[id];
  completos[id] = { colaboradorId: id, dados, dependentes: dados.dependentes.length, versao: antes ? antes.versao + 1 : 1, concluidoEm: antes?.concluidoEm ?? HOJE + 'T10:00:00Z', atualizadoEm: HOJE + 'T11:00:00Z' };
  return completos[id];
};

// O mesmo comportamento do servidor para o que a tela usa: ler, gravar com versão, CPF de outro, promoção pelo CPF.
function atender(metodo, caminho, corpo) {
  const partes = caminho.split('/');
  const [id, acao] = [partes[4], partes[5]];
  if (metodo === 'GET' && !id) return [200, { ok: true, data: resposta() }];
  pedidos.push({ metodo, id: id ?? null, acao: acao ?? null, corpo });
  if (id === 'completo' && metodo === 'POST') {
    // O servidor tira a máscara do CPF (completo.ts) antes de procurar a pessoa.
    const cpf = corpo.dados.pessoais.cpf.replace(/\D/g, '');
    const ja = colaboradores.find((x) => x.cpf === cpf);
    if (ja) return [409, { title: `Já existe cadastro com este CPF: ${ja.nome}.`, status: 409, code: 'COLABORADOR_CPF_REPETIDO', details: { id: ja.id, nome: ja.nome } }];
    const novo = pessoa('c' + (colaboradores.length + 1), corpo.dados.pessoais.nomeCompleto, 'candidato', cpf);
    colaboradores.push(novo);
    return [201, { ok: true, data: { id: novo.id, completo: gravar(novo.id, corpo.dados) } }];
  }
  if (acao !== 'completo') return [404, { title: 'Não usado neste teste.', status: 404, code: 'X' }];
  if (metodo === 'GET') return [200, { ok: true, data: { completo: completos[id] ?? null } }];
  const atual = completos[id];
  if ((atual ? atual.versao : null) !== corpo.versao) return [409, { title: 'Outro aparelho gravou este Cadastro Completo agora.', status: 409, code: 'COMPLETO_VERSAO' }];
  return [200, { ok: true, data: { completo: gravar(id, corpo.dados) } }];
}

const prints = process.argv[2] || '';
if (prints) (await import('node:fs')).mkdirSync(prints, { recursive: true });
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
  // Aparelho de antes: rascunho solto do Completo e o Completo da Ana com os dados guardados (os dois têm de sumir).
  await ctx.addInitScript((v) => {
    if (sessionStorage.getItem('teste-semeado')) return;
    sessionStorage.setItem('teste-semeado', '1');
    localStorage.setItem('cicluz-cadastro-completo-v1', JSON.stringify({ version: 1, dependents: 0, fields: [{ type: 'text', value: 'Rascunho Antigo' }] }));
    localStorage.setItem('cicluz-pessoas-v1', v);
  }, JSON.stringify({
    version: 1,
    people: [{ id: 'c1', name: 'Ana Teste', status: 'CANDIDATO', complete: { status: 'concluido', token: 't1', dependents: 1, fields: [{ type: 'text', value: 'Maria Teste' }], summary: [['Nome da mãe', 'Maria Teste']], deps: [] } }],
    exams: [],
    companies: [],
  }));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: { lugares: [], postos: [], situacao: null } }) }));
  await s.route('**/api/dp/colaboradores**', async (r) => {
    const req = r.request();
    const [status, corpo] = atender(req.method(), new URL(req.url()).pathname, req.postDataJSON() ?? {});
    await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => typeof menuBack === 'function' && window.CicluzPeople && window.CicluzCadastroCompleto);
  await s.waitForFunction(() => window.CicluzPeople.get().people.some((x) => x.name === 'Bruno Teste'));

  // Nada do Completo fica no aparelho: o rascunho solto sai e a cópia da pessoa guarda só a etapa.
  ok(await s.evaluate(() => localStorage.getItem('cicluz-cadastro-completo-v1') === null), 'rascunho solto do navegador apagado');
  const ana = await s.evaluate(() => window.CicluzPeople.byId('c1').complete);
  ok(ana?.status === 'concluido' && ana.token === 't1' && !('fields' in ana) && !('summary' in ana) && !('deps' in ana), 'cópia da Ana sem os dados do Completo: ' + JSON.stringify(ana));
  ok(!(await s.evaluate(() => localStorage.getItem('cicluz-pessoas-v1'))).includes('Maria Teste'), 'nome da mãe não está no aparelho');

  // O cartão abre a tela de sempre; abrir a Ana lê o Completo do servidor.
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  const cartao = s.locator('#sector-content .section-card', { hasText: 'DES - Completo Colaborador' });
  ok((await cartao.count()) === 1, 'um cartão só do Completo');
  await cartao.click();
  const tela = s.locator('#cadastro-completo');
  await tela.waitFor({ state: 'visible' });
  ok(!s.url().includes('/novo/'), 'continua no site');
  await tela.getByText('Ana Teste').first().click();
  await tela.getByText('Cadastro Completo de Ana Teste aberto do servidor.').waitFor();
  const lido = await s.evaluate(() => window.CicluzCadastroCompleto.coletar(document.getElementById('form-steps')));
  ok(lido.pessoais.nomeMae === 'Maria Teste' && lido.endereco.uf === 'MG' && lido.dependentes.length === 1 && lido.dependentes[0].impostoRenda === true && lido.dependentes[0].nascimento === '2018-02-03', 'campos e dependente preenchidos do servidor: ' + JSON.stringify(lido.dependentes));
  ok((await tela.locator('.dep-card').count()) === 1, 'um cartão de dependente');
  ok(/Filhos informados: 1/.test(await tela.evaluate((n) => n.textContent)), 'conta o filho informado');

  // Em etapas (16/12/2026): o anel, uma etapa à vista e Voltar · Cancelar · Avançar; a etapa 1 antiga virou duas e a última é a revisão.
  const form = tela.locator('#form-steps');
  const etapas = form.locator(':scope > .compras-etapa');
  const aVista = () => etapas.evaluateAll((l) => l.findIndex((e) => e.style.display !== 'none'));
  ok((await etapas.count()) === 6 && (await form.locator('.stepper-anel').count()) === 1, 'seis etapas no cartão de anel');
  ok((await aVista()) === 0 && (await form.getByRole('button', { name: 'Avançar' }).isVisible()), 'abre na primeira etapa, com Avançar');
  ok((await tela.locator('#prev-step, #next-step, .registration-next, .form-step').count()) === 0, 'o assistente antigo saiu');
  const avancar = () => form.getByRole('button', { name: 'Avançar' }).click();
  await avancar();
  ok((await aVista()) === 1, 'Avançar passa para Origem e família');
  await tela.getByRole('textbox', { name: 'Nome da mãe' }).fill('Maria Teste Silva');
  for (let i = 0; i < 4; i++) await avancar();
  ok((await aVista()) === 5, 'chega à revisão');
  const revisao = await etapas.nth(5).innerText();
  ok(/Maria Teste Silva/.test(revisao) && /Dependente 1/.test(revisao) && /Caio Teste/.test(revisao), 'a revisão mostra o que foi preenchido, por etapa');
  await etapas.nth(5).getByRole('button', { name: 'Editar Origem e família' }).click();
  ok((await aVista()) === 1, 'Editar volta à etapa do bloco');
  // Gravar a Ana: PUT com a versão lida e os campos com nome (o Salvar da última etapa).
  const salvar = async () => {
    await s.evaluate(() => window.CicluzCadastroCompleto.irPara(5));
    await form.getByRole('button', { name: 'Salvar', exact: true }).click();
  };
  await salvar();
  await tela.getByText(/Cadastro Completo gravado no servidor para Ana Teste/).waitFor();
  const put = pedidos.at(-1);
  ok(put.metodo === 'PUT' && put.id === 'c1' && put.corpo.versao === 1 && put.corpo.dados.pessoais.nomeMae === 'Maria Teste Silva' && put.corpo.dados.pessoais.cpf.replace(/\D/g, '') === '52998224725', 'PUT com versão e dados: ' + JSON.stringify({ versao: put.corpo.versao, mae: put.corpo.dados.pessoais.nomeMae }));
  await salvar();
  await s.waitForTimeout(300);
  ok(pedidos.at(-1).corpo.versao === 2, 'gravar de novo usa a versão nova');

  // Novo Colaborador sem escolher a pessoa, com o CPF do Bruno: pergunta e completa o cadastro dele (sem duplicar).
  const novo = async (nome, cpf) => {
    const quantos = pedidos.length;
    // O "voltar" do formulário (o mesmo que a seta ‹ da barra de baixo usa) volta à lista do Completo.
    await s.evaluate(() => document.getElementById('back-forms').click());
    const botaoNovo = tela.locator('.compras-secao-cab h3 button').first();
    ok(/Novo Colaborador/.test(await botaoNovo.innerText()), 'botão Novo Colaborador no título da lista');
    await botaoNovo.click();
    ok((await tela.locator('[name="pessoais.nomeMae"]').inputValue()) === '', 'Novo Colaborador abre em branco');
    ok((await aVista()) === 0, 'Novo Colaborador abre na primeira etapa');
    if (nome === 'Bruno Teste') {
      await avancar();
      ok((await aVista()) === 0 && /Nome completo/.test(await form.locator('.profiles-error').innerText()), 'em branco, o Avançar fica na etapa e diz o que falta');
      await salvar();
      ok((await aVista()) === 0 && pedidos.length === quantos, 'Salvar em branco volta à primeira etapa com erro e não grava');
    }
    await s.evaluate(([n, c, d]) => window.CicluzCadastroCompleto.preencher(document.getElementById('form-steps'), { ...d, pessoais: { ...d.pessoais, nomeCompleto: n, cpf: c } }), [nome, cpf, dadosDe('', '', { temDependentes: 'Não', dependentes: [] })]);
    await salvar();
  };
  await novo('Bruno Teste', '111.444.777-35');
  const dlg = s.locator('dialog[open]');
  await dlg.getByText(/O CPF é de Bruno Teste/).waitFor();
  ok(pedidos.at(-1).metodo === 'GET' && pedidos.at(-1).id === 'c2', 'antes de perguntar, lê o Completo do Bruno');
  await dlg.getByRole('button', { name: 'Completar' }).click();
  await tela.getByText(/Cadastro Completo gravado no servidor para Bruno Teste/).waitFor();
  const promo = pedidos.at(-1);
  ok(promo.metodo === 'PUT' && promo.id === 'c2' && promo.corpo.versao === null, 'completa o cadastro do Bruno (PUT, primeira versão)');
  ok(colaboradores.length === 2, 'nenhum cadastro novo');

  // CPF novo: cria o candidato com o Completo.
  await novo('Carla Teste', '390.533.447-05');
  await tela.getByText(/Cadastro Completo gravado no servidor para Carla Teste/).waitFor();
  ok(pedidos.at(-1).metodo === 'POST' && colaboradores.at(-1).nome === 'Carla Teste', 'CPF novo cria o candidato');
  ok(await s.evaluate(() => window.CicluzPeople.get().people.some((x) => x.name === 'Carla Teste' && x.complete?.status === 'concluido')), 'o aparelho relê e marca a etapa concluída');

  // Ficha do colaborador: o Completo vem do servidor.
  await s.evaluate(() => window.showCollaborators({ personId: 'c1' }));
  await s.waitForTimeout(500);
  const ficha = await s.evaluate(() => document.querySelector('.view.show')?.innerText || '');
  ok(/Maria Teste Silva/.test(ficha) && /Caio Teste/.test(ficha), 'ficha mostra o Completo e o dependente lidos do servidor');

  // Responsivo: sem rolagem para o lado, na tela do Completo.
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  await cartao.click();
  for (const largura of [390, 768, 1024, 1440]) {
    await s.setViewportSize({ width: largura, height: 900 });
    const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(sobra <= 0, `${largura}px sem rolagem para o lado (${sobra})`);
  }
  // As etapas nas quatro larguras, no claro e no escuro: sem rolagem para o lado em nenhuma (e os prints, com a pasta).
  await tela.getByText('Ana Teste').first().click();
  await tela.getByText('Cadastro Completo de Ana Teste aberto do servidor.').waitFor();
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 900 });
      for (const [i, nome] of [[0, 'identificacao'], [1, 'origem'], [4, 'dependentes'], [5, 'revisao']]) {
        await s.evaluate((n) => window.CicluzCadastroCompleto.irPara(n), i);
        await s.waitForTimeout(80);
        const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (sobra > 0) ok(false, `${nome} ${largura}px ${escuro ? 'escuro' : 'claro'} sem rolagem para o lado (${sobra})`);
        if (prints) await s.screenshot({ path: `${prints}/completo-${nome}-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
        if (prints) {
          // O fim da etapa (o rodapé Voltar · Cancelar · Avançar): a tela rola por dentro.
          await s.evaluate(() => { let n = document.getElementById('form-steps'); while (n && !(n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; (n || document.scrollingElement).scrollTo({ top: 1e6 }); });
          await s.screenshot({ path: `${prints}/completo-${nome}-${largura}-${escuro ? 'escuro' : 'claro'}-fim.png` });
        }
      }
    }
  }
  ok(true, 'etapas em 390/768/1024/1440, claro e escuro, sem rolagem para o lado');
  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
