// Telas de pessoas do DP enriquecidas (10/12/2026, pedido do Marco: "mais ricas, profissionais, fáceis de usar"): DES - Simples
// Colaborador (etapas da admissão), DES - Completo Colaborador C/Dependente (resumo), DES - Admissão / Contratação (resumo, andamento,
// barra, pendências em destaque), DES - Período de Teste (resumo, Mostrar, barra dos dias), DES - Demissão / Desligamento (resumo,
// exame demissional e o que a pessoa tem a devolver) e DES - Cadastro Colaborador (resumo, Mostrar e a pasta da pessoa). A API é
// FINGIDA, com os contratos de servidor/api/src/dp (colaboradores, exames, checklist, uniformes); nada é gravado. Confere também
// 390/768/1024/1440 em claro e escuro sem rolagem para o lado, o teclado e nenhum erro de JavaScript. Dados fictícios.
// Prints em D:\DevCaches\tmp\prints-dp-rico (só para conferir a olho). Uso: node tests/dp-pessoas-rico-telas.mjs
import { mkdirSync } from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const PRINTS = process.env.PRINTS_DP_RICO || 'D:/DevCaches/tmp/prints-dp-rico';
// Dia local, como o site (U.today()).
const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const dia = (n) => new Date(Date.parse(HOJE + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const agora = () => new Date().toISOString();
const pessoa = (id, nome, situacao, cpf, admissao) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao,
});
const periodo = (inicio, fim, decisao) => ({ inicio, fim, dias: 30, cancelado: false, observacoes: '', decisao, decididoEm: decisao ? agora() : null, versao: 1, criadoEm: agora(), atualizadoEm: agora() });
const desligamento = { id: 'd4', situacao: 'andamento', iniciadoEm: dia(-3) + 'T10:00:00.000Z', dataDesligamento: null, observacoes: '', exameId: null, concluidoEm: null, canceladoEm: null, versao: 1 };
const colaboradores = [
  pessoa('c1', 'Ana Teste', 'candidato', '52998224725', { periodoTeste: periodo(dia(-60), dia(-31), 'aprovado'), completoEm: dia(-20) + 'T10:00:00Z', ativadoEm: null }),
  pessoa('c2', 'Bruno Teste', 'candidato', '11144477735', { periodoTeste: null, completoEm: null, ativadoEm: null }),
  pessoa('c3', 'Carla Teste', 'candidato', '39053344705', { periodoTeste: periodo(dia(-40), dia(-11), null), completoEm: null, ativadoEm: null }),
  pessoa('c4', 'Davi Teste', 'ativo', '86288366757', { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento }),
  pessoa('c5', 'Eva Teste', 'ativo', '71428793860', { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null }),
];
const dadosExame = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exame = (id, colaboradorId, tipo, agenda, resultado, data) => ({ id, colaboradorId, tipo, agenda, data, hora: '08:00', resultado, resultadoEm: resultado === 'apto' ? agora() : null, versao: 1, criadoEm: agora(), atualizadoEm: agora(), dados: dadosExame });
const exames = [
  exame('ex1', 'c1', 'admissional', 'realizado', 'apto', dia(-62)),
  exame('ex3', 'c3', 'admissional', 'realizado', 'apto', dia(-42)),
  exame('ex4', 'c4', 'demissional', 'agendado', 'aguardando', dia(2)),
];
const vazio = { estado: null, destino: null, motivo: null, percentualSugerido: null, valorSugeridoCentavos: null, contestacao: null };
const uniformes = {
  hoje: HOJE, podeEditar: true, podeAutorizarExcecao: false, compras: [], cargos: [],
  pecas: [{ pecaId: 'uni-05', estoqueInicial: 10, custoCentavos: null, vendaCentavos: null, versao: 1 }],
  movimentos: [{ id: 'm1', tipo: 'entregue', data: '2026-10-12', colaboradorId: 'c4', colaboradorNome: 'Davi Teste', cargoNome: null, devolucaoDe: null, situacao: 'ativo', versao: 1, criadoEm: '2026-10-12T10:00:00Z', atualizadoEm: '2026-10-12T10:00:00Z', excecaoMotivo: null, termoAssinadoEm: null, itens: [{ pecaId: 'uni-05', quantidade: 2, valorUnitarioCentavos: null, ...vazio }] }],
};
const json = (r, data) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });
const gravacoes = [];

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};

mkdirSync(PRINTS, { recursive: true });
const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route(/\/api\/dp\//, async (r) => {
    const req = r.request();
    const u = new URL(req.url());
    if (req.method() !== 'GET') { gravacoes.push(req.method() + ' ' + u.pathname); return r.fulfill({ status: 404, contentType: 'application/json', body: '{"title":"Teste só lê.","status":404,"code":"NOT_FOUND"}' }); }
    if (u.pathname === '/api/dp/colaboradores') return json(r, { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores });
    if (u.pathname === '/api/dp/exames') return json(r, { hoje: HOJE, exames });
    if (u.pathname === '/api/dp/checklist') return json(r, { itens: [], responsaveis: [{ id: 'u1', nome: 'Dora DP' }] });
    if (u.pathname === '/api/dp/uniformes') return json(r, uniformes);
    if (u.pathname === '/api/dp/postos') return json(r, { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } });
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{"title":"Rota não fingida.","status":404,"code":"NOT_FOUND"}' });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople && window.CicluzDPTopo && window.CicluzPeople.get().people.length === 5);
  await s.waitForFunction(() => window.CicluzPeople.get().exams.length === 3);
  await s.waitForFunction(() => window.CicluzUniformStore?.pecasComColaborador('c4') === 2);
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });

  const linha = (tela, titulo) => tela.locator('.compras-linha', { has: s.locator('.compras-linha-texto > b', { hasText: new RegExp('^' + titulo + '$') }) });
  const valor = async (tela, titulo) => (await linha(tela, titulo).locator('.compras-linha-direita b').first().innerText()).trim();
  const ambar = async (tela, titulo) => (await linha(tela, titulo).locator('.compras-linha-direita b.compras-alerta-texto').count()) === 1;
  const abrirCartao = async (nome) => {
    await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
    await s.locator('#sector-content .section-card', { hasText: nome }).click();
  };

  // ---------- DES - Simples Colaborador: etapas da admissão ----------
  await abrirCartao('DES - Simples Colaborador');
  const simples = s.locator('#cadastro-simples');
  const etapas = simples.locator('.dp-topo-entrada .compras-secao', { hasText: 'Etapas da admissão' });
  await etapas.waitFor();
  ok((await etapas.locator('.compras-contagem').count()) === 0, 'Simples: sem contagem repetida (a do quadro Candidatos já mostra)');
  ok((await etapas.locator('.compras-linha').count()) === 5, 'Simples: as 5 etapas, de Cadastro Simples a Ativação');
  ok(await valor(etapas, 'Exame Admissional') === '1' && /Bruno Teste/.test(await linha(etapas, 'Exame Admissional').innerText()), 'Simples: Bruno parado no Exame Admissional');
  ok(await valor(etapas, 'Período de Teste') === '1' && await ambar(etapas, 'Período de Teste'), 'Simples: Carla no Período de Teste, em âmbar (prazo encerrado pede o DP)');
  ok(await valor(etapas, 'Ativação') === '1', 'Simples: Ana só falta ativar');
  ok((await linha(etapas, 'Cadastro Completo').getByRole('button').count()) === 0, 'Simples: sem Abrir em etapa sem tela própria');
  ok((await simples.locator('.gp-entrada > .dp-topo-entrada + .compras-secao').count()) === 1, 'Simples: o topo fica antes do quadro "Candidatos" de sempre');
  await s.screenshot({ path: PRINTS + '/simples-1440.png', fullPage: true });
  await linha(etapas, 'Período de Teste').getByRole('button', { name: 'Abrir DES - Período de Teste' }).click();
  const periodoTela = s.locator('#trial-view');
  await periodoTela.waitFor({ state: 'visible' });
  ok(true, 'Simples: o atalho da etapa abre o DES - Período de Teste');

  // ---------- DES - Período de Teste ----------
  // Por etapas (16/12/2026): "Para fazer agora" no lugar do resumo de números e dos avisos soltos; a lista em linhas que abrem o período.
  const fazerP = periodoTela.locator('.compras-secao', { hasText: 'Para fazer agora' }).first();
  ok(/Carla Teste/.test(await fazerP.innerText()) && (await fazerP.getByRole('button', { name: 'Registrar a decisão do período de teste de Carla Teste' }).count()) === 1, 'Período: a Carla (prazo encerrado) está no "Para fazer agora"');
  ok(!/Ana Teste/.test(await fazerP.innerText()), 'Período: a Ana, já decidida, não pede nada');
  ok((await periodoTela.locator('.people-alerts').count()) === 0 && (await periodoTela.locator('table').count()) === 0, 'Período: sem avisos soltos e sem tabela');
  const mostrarP = periodoTela.getByLabel('Mostrar', { exact: true });
  ok((await mostrarP.locator('option').allInnerTexts()).includes('Aguardando decisão (1)'), 'Período: o Mostrar conta cada opção');
  await mostrarP.selectOption('decidir');
  const linhasP = await periodoTela.locator('.exames-lista > .compras-linha').allInnerTexts();
  ok(linhasP.length === 1 && /Carla Teste/.test(linhasP[0]), 'Período: Mostrar "Aguardando decisão" deixa só a Carla: ' + JSON.stringify(linhasP));
  const barraP = periodoTela.locator('.exames-lista [role=progressbar]').first();
  ok((await barraP.getAttribute('aria-valuetext')) === '30 de 30', 'Período: a barra dos dias da Carla está cheia (30 de 30)');
  await mostrarP.selectOption('todos');
  ok((await periodoTela.locator('.exames-lista > .compras-linha').count()) === 2, 'Período: Mostrar "Todos" volta a lista inteira');
  await s.screenshot({ path: PRINTS + '/periodo-1440.png', fullPage: true });

  // ---------- DES - Completo Colaborador C/Dependente ----------
  await abrirCartao('DES - Completo Colaborador');
  const completo = s.locator('#cadastro-completo');
  const resumoC = completo.locator('.dp-topo-entrada .compras-secao', { hasText: 'Resumo' });
  await resumoC.waitFor();
  ok(await valor(resumoC, 'Concluídos aguardando ativação') === '1' && /Ana Teste/.test(await linha(resumoC, 'Concluídos aguardando ativação').innerText()), 'Completo: Ana concluída aguardando ativação');
  ok(await valor(resumoC, 'Aguardando o período de teste') === '1' && /Carla Teste/.test(await linha(resumoC, 'Aguardando o período de teste').innerText()), 'Completo: Carla espera o período de teste');
  ok(/APTO e Período de Teste aprovado|Ana Teste/.test(await completo.innerText()), 'Completo: lista de sempre continua');

  // ---------- DES - Admissão / Contratação ----------
  await s.evaluate(() => { window.showAdmission(); });
  const adm = s.locator('#admission-view');
  await adm.locator('h3', { hasText: 'Admissões em aberto' }).waitFor();
  await s.waitForFunction(() => !document.querySelector('#admission-view [role=status]').textContent);
  const resumoA = adm.locator('.compras-secao', { hasText: 'Resumo' }).first();
  ok(await valor(resumoA, 'Admissões em aberto') === '5', 'Admissão: 5 admissões em aberto (3 candidatos e 2 ativos com checklist pendente)');
  ok(await ambar(resumoA, 'Itens sem responsável'), 'Admissão: itens sem responsável em âmbar');
  ok(await valor(resumoA, 'Período de teste aguardando decisão') === '1', 'Admissão: 1 período aguardando decisão');
  ok((await linha(resumoA, 'Prontos para ativar').getByRole('button', { name: 'Abrir DES - Cadastro Colaborador' }).count()) === 1 && await valor(resumoA, 'Prontos para ativar') === '1', 'Admissão: atalho para ativar em DES - Cadastro Colaborador');
  ok((await adm.locator('table').last().locator('[role=progressbar]').count()) === 5, 'Admissão: a lista mostra o progresso em barra');
  await adm.locator('tbody tr', { hasText: 'Carla Teste' }).getByRole('button', { name: 'Ver checklist de Carla Teste' }).click();
  const andamento = adm.locator('.compras-secao', { hasText: 'Andamento de Carla Teste' });
  await andamento.waitFor();
  ok((await adm.locator('.compras-secao', { hasText: 'Prontos para ativar' }).count()) === 0, 'Admissão: com a pessoa escolhida, o resumo geral sai da frente da ficha');
  ok(/Etapa atual: Período de Teste/.test(await andamento.innerText()), 'Admissão: a etapa atual da Carla');
  ok(/Prazo encerrado/.test(await linha(andamento, 'Período de teste').innerText()), 'Admissão: o prazo do período de teste visível');
  ok((await linha(andamento, 'Decisão do DP').count()) === 1, 'Admissão: o alerta da decisão do DP em destaque');
  const barraA = adm.locator('.dp-progresso-pessoa [role=progressbar]');
  ok(/de 9$/.test(await barraA.getAttribute('aria-valuetext')), 'Admissão: barra do progresso da admissão: ' + (await barraA.getAttribute('aria-valuetext')));
  const ficha = adm.locator('table').first();
  const grupos = await ficha.locator('tr.dp-grupo').allInnerTexts();
  ok(grupos.length === 2 && /^Pendências · \d+ itens$/i.test(grupos[0].trim()) && /^Feitos ou não aplicáveis/i.test(grupos[1].trim()), 'Admissão: pendências primeiro, depois os feitos: ' + JSON.stringify(grupos));
  ok((await ficha.locator('tbody tr:not(.dp-grupo)').count()) === 9, 'Admissão: os 9 itens continuam na ficha');
  await s.screenshot({ path: PRINTS + '/admissao-1440.png', fullPage: true });

  // ---------- DES - Demissão / Desligamento ----------
  await s.evaluate(() => { window.showDismissal(); });
  const dem = s.locator('#dismissal-view');
  await dem.locator('h3', { hasText: 'Desligamentos em aberto' }).waitFor();
  await s.waitForFunction(() => !document.querySelector('#dismissal-view [role=status]').textContent);
  const resumoD = dem.locator('.compras-secao', { hasText: 'Resumo' }).first();
  ok(await valor(resumoD, 'Desligamentos em andamento') === '1', 'Demissão: 1 desligamento em andamento');
  ok(await valor(resumoD, 'Exame demissional pendente') === '1' && await ambar(resumoD, 'Exame demissional pendente'), 'Demissão: exame demissional pendente em âmbar');
  ok(await valor(resumoD, 'Uniforme a devolver') === '1' && /Davi Teste/.test(await linha(resumoD, 'Uniforme a devolver').innerText()), 'Demissão: Davi com uniforme a devolver');
  await dem.locator('tbody tr', { hasText: 'Davi Teste' }).getByRole('button', { name: 'Ver checklist de Davi Teste' }).click();
  const sit = dem.locator('.compras-secao', { hasText: 'Situação de Davi Teste' });
  await sit.waitFor();
  ok(await valor(sit, 'A devolver') === '2 peças' && /Uniforme: .+ ×2\./.test(await linha(sit, 'A devolver').innerText()), 'Demissão: o que a pessoa tem a devolver, por peça: ' + (await linha(sit, 'A devolver').innerText()).replace(/\n/g, ' '));
  ok(/AGENDADO|Agendado/.test(await linha(sit, 'Exame demissional').innerText()) && await ambar(sit, 'Exame demissional'), 'Demissão: o exame demissional agendado, em âmbar até o APTO');
  ok((await dem.getByRole('button', { name: 'Concluir desligamento' }).count()) === 1, 'Demissão: os atos continuam abaixo da situação');
  await s.screenshot({ path: PRINTS + '/demissao-1440.png', fullPage: true });

  // ---------- DES - Cadastro Colaborador: resumo, Mostrar e a pasta ----------
  await s.evaluate(() => { window.showCollaborators(); });
  const col = s.locator('#collaborators-view');
  const resumoCol = col.locator('.compras-secao', { hasText: 'Resumo' }).first();
  await resumoCol.waitFor();
  ok(await valor(resumoCol, 'Ativos') === '2' && /Davi Teste/.test(await linha(resumoCol, 'Ativos').innerText()), 'Cadastro: 2 ativos, Davi em desligamento');
  ok(await valor(resumoCol, 'Aguardando ativação') === '1' && await ambar(resumoCol, 'Aguardando ativação'), 'Cadastro: Ana aguardando ativação, em âmbar');
  const mostrarC = col.getByLabel('Mostrar', { exact: true });
  await mostrarC.selectOption('desligando');
  const linhasC = await col.locator('table tbody tr').allInnerTexts();
  ok(linhasC.length === 1 && /Davi Teste/.test(linhasC[0]), 'Cadastro: Mostrar "Em desligamento" deixa só o Davi');
  await col.getByRole('button', { name: 'Davi Teste', exact: true }).click();
  const pasta = col.locator('.dp-pasta');
  await pasta.waitFor();
  ok((await pasta.locator('h3').innerText()).trim() === 'Pasta de Davi Teste', 'Cadastro: a pasta abre a ficha');
  const blocos = await pasta.locator('.compras-linha-texto > b').allInnerTexts();
  ok(['Admissão', 'Desligamento', 'Dados pessoais', 'Documentos', 'Exames', 'Ocorrências', 'Avaliações', 'Uniformes', 'Contratos'].every((b) => blocos.includes(b)), 'Cadastro: blocos da pasta: ' + blocos.join(', '));
  ok(await valor(pasta, 'Uniformes') === '2' && await valor(pasta, 'Exames') === '1', 'Cadastro: a pasta conta as peças e os exames');
  // Teclado: o bloco é um botão; Enter leva o foco ao título da seção.
  await pasta.getByRole('button', { name: /^Uniformes \(2\)/ }).focus();
  await s.keyboard.press('Enter');
  ok(await s.evaluate(() => document.activeElement?.tagName === 'H3' && document.activeElement.textContent.trim() === 'Uniformes'), 'Cadastro: Enter no bloco leva o foco à seção Uniformes');
  await s.screenshot({ path: PRINTS + '/cadastro-pasta-1440.png', fullPage: true });
  // Pasta de candidato (ainda não ativado): a admissão aparece e não há bloco de desligamento.
  await s.evaluate(() => { window.showCollaborators({ personId: 'c1' }); });
  const pastaAna = col.locator('.dp-pasta', { hasText: 'Pasta de Ana Teste' });
  await pastaAna.waitFor();
  const blocosAna = await pastaAna.locator('.compras-linha-texto > b').allInnerTexts();
  ok(blocosAna.includes('Admissão') && !blocosAna.includes('Desligamento'), 'Cadastro: pasta de candidato: ' + blocosAna.join(', '));

  // ---------- Larguras e temas: sem rolagem para o lado ----------
  const telas = [
    ['simples', async () => { await abrirCartao('DES - Simples Colaborador'); await s.locator('#cadastro-simples .dp-topo-entrada').waitFor(); }],
    ['completo', async () => { await abrirCartao('DES - Completo Colaborador'); await s.locator('#cadastro-completo .dp-topo-entrada').waitFor(); }],
    ['admissao', async () => { await s.evaluate(() => { window.showAdmission({ personId: 'c3' }); }); await s.locator('#admission-view .dp-progresso-pessoa:not([hidden])').waitFor(); }],
    ['periodo', async () => { await s.evaluate(() => { window.showTrial(); }); await s.locator('#trial-view .compras-secao').first().waitFor(); }],
    ['demissao', async () => { await s.evaluate(() => { window.showDismissal({ personId: 'c4' }); }); await s.locator('#dismissal-view .compras-secao', { hasText: 'Situação de Davi Teste' }).waitFor(); }],
    ['cadastro', async () => { await s.evaluate(() => { window.showCollaborators({ personId: 'c4' }); }); await s.locator('#collaborators-view .dp-pasta').waitFor(); }],
  ];
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 900 });
      for (const [nome, abrir] of telas) {
        await abrir();
        await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
        const sobra = await s.evaluate(() => {
          const v = document.querySelector('.view.show');
          return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, v ? v.scrollWidth - v.clientWidth : 0);
        });
        ok(sobra <= 0, `${nome} ${largura}px ${escuro ? 'escuro' : 'claro'}: sem rolagem para o lado (${sobra})`);
        if (largura === 390 || (largura === 1024 && escuro)) await s.screenshot({ path: `${PRINTS}/${nome}-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
      }
    }
  }
  await s.evaluate(() => document.body.classList.remove('dark-theme'));
  ok(gravacoes.length === 0, 'nada foi gravado no servidor' + (gravacoes.length ? ': ' + gravacoes.join(' | ') : ''));
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await ctx.close();
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
