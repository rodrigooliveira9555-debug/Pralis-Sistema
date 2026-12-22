// Exames e Uniformes mais ricos (10/12/2026): DES - Exames Ocupacionais (resumo de vencimentos, filtros do histórico, vencimento por
// colaborador com a linha do tempo), o relatório (vencidos e a vencer), DES - Uniformes (resumo do estoque e filtros), DES - Uniformes
// Entrega (-) Recebimento (+) (resumo, colaborador em destaque com o bonequinho e o histórico, filtros) e DES - Tipos de Uniforme
// (resumo, uniforme por cargo e o total do quadro). A API é FINGIDA, com os contratos de exames-cargo-telas.mjs e uniformes-telas.mjs.
// Confere também 390/768/1024/1440 sem rolagem para o lado, tema claro e escuro e nenhum erro de JavaScript. Dados fictícios.
// Uso: node tests/dp-rico-exames-uniformes-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const HOJE = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const diaMais = (n) => { const d = new Date(HOJE + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const agora = () => new Date().toISOString();
const posto = (cargoId, cargoNome) => ({ postoId: 'p-' + cargoId, inicio: '2026-10-01', localNome: 'Padaria', posto: { id: 'p-' + cargoId, localId: 's1', cargoId, cargoNome, horarioId: null, horarioNome: null, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas: 1 } });
const pessoa = (id, nome, cpf, postoAtual) => ({
  id, nome, situacao: 'ativo', turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: postoAtual,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao: { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null },
});
const colaboradores = [
  pessoa('c1', 'Ana Teste', '52998224725', posto('ref:0', 'FAXINEIRO')),
  pessoa('c2', 'Bruno Teste', '11144477735', null),
  pessoa('c3', 'Caio Teste', '39053344705', null),
];
const dadosExame = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exame = (id, colaboradorId, data, venceEm) => ({ id, colaboradorId, tipo: 'admissional', agenda: 'realizado', data, hora: '08:00', resultado: 'apto', resultadoEm: data + 'T12:00:00.000Z', venceEm, versao: 2, criadoEm: '2025-12-01T10:00:00.000Z', atualizadoEm: agora(), dados: dadosExame });
const exames = [
  exame('ex1', 'c1', diaMais(-355), diaMais(10)), // a vencer (dentro de 30 dias)
  exame('ex2', 'c2', diaMais(-370), diaMais(-5)), // vencido
  exame('ex3', 'c3', diaMais(-200), diaMais(90)), // em dia
];

// Uniformes: duas peças com estoque (uma sem custo), o cargo FAXINEIRO com a camisa M ×2 e uma entrega com termo pendente.
const srv = {
  pecas: [
    // Estoque mínimo 9 (11/12/2026): o saldo da camisa M é 9 (10 − 1 entregue), então ela está no mínimo: Estoque baixo.
    { pecaId: 'uni-05', estoqueInicial: 10, custoCentavos: 1500, vendaCentavos: 3990, caNumero: null, caValidade: null, estoqueMinimo: 9, versao: 1 },
    { pecaId: 'uni-06', estoqueInicial: 4, custoCentavos: null, vendaCentavos: null, caNumero: null, caValidade: null, versao: 1 },
  ],
  cargos: [{ cargoChave: 'ref:0', cargoNome: 'FAXINEIRO', itens: [{ pecaId: 'uni-05', quantidade: 2 }], versao: 1 }],
  movimentos: [
    { id: 'm1', tipo: 'entregue', data: diaMais(-2), colaboradorId: 'c1', colaboradorNome: 'Ana Teste', cargoNome: 'FAXINEIRO', devolucaoDe: null, situacao: 'ativo', termoAssinadoEm: null, versao: 1, criadoEm: agora(), atualizadoEm: agora(), itens: [{ pecaId: 'uni-05', quantidade: 1, valorUnitarioCentavos: null }] },
    { id: 'm2', tipo: 'vendido', data: diaMais(-1), colaboradorId: 'c2', colaboradorNome: 'Bruno Teste', cargoNome: '', devolucaoDe: null, situacao: 'ativo', termoAssinadoEm: null, versao: 1, criadoEm: agora(), atualizadoEm: agora(), itens: [{ pecaId: 'uni-06', quantidade: 1, valorUnitarioCentavos: 2000 }] },
  ],
  compras: [],
};
const ESTADO_UNIFORMES = () => ({ hoje: HOJE, podeEditar: true, ...srv });

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, data) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => sessionStorage.setItem('cicluz-sync-aba', s), JSON.stringify(SESSAO_LOCAL));
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => json(r, { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } }));
  await s.route('**/api/dp/colaboradores', (r) => json(r, { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores }));
  await s.route('**/api/dp/exames', (r) => json(r, { hoje: HOJE, exames }));
  await s.route('**/api/dp/exames-cargo', (r) => json(r, { hoje: HOJE, avisoDias: 30, cargos: [] }));
  const pedidosPeca = [];
  await s.route(/\/api\/dp\/uniformes/, (r) => {
    const req = r.request(), m = new URL(req.url()).pathname.match(/\/pecas\/(uni-\d+)$/);
    if (req.method() === 'GET') return json(r, ESTADO_UNIFORMES());
    if (req.method() === 'PUT' && m) {
      const corpo = req.postDataJSON(); pedidosPeca.push(corpo);
      const antes = srv.pecas.find((x) => x.pecaId === m[1]);
      srv.pecas = [...srv.pecas.filter((x) => x.pecaId !== m[1]), { ...antes, pecaId: m[1], estoqueInicial: corpo.estoqueInicial, custoCentavos: corpo.custoCentavos, vendaCentavos: corpo.vendaCentavos, estoqueMinimo: corpo.estoqueMinimo === undefined ? antes?.estoqueMinimo ?? null : corpo.estoqueMinimo, versao: (antes?.versao || 0) + 1 }];
      return json(r, ESTADO_UNIFORMES());
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{"title":"Rota não fingida.","status":404}' });
  });
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.CicluzPeople?.get().exams.length === 3 && window.CicluzExamesCargo?.aviso() === 30 && window.CicluzUniformStore?.carregado());

  const abrir = (f, a) => s.evaluate(([f, a]) => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu')?.click(); a === undefined ? window[f]() : window[f](a); }, [f, a]);

  // A busca do site vira uma lupa (local-search-toggle): abre e escreve.
  const buscar = async (tela, rotulo, texto) => {
    const campo = tela.getByLabel(rotulo, { exact: true });
    if (await campo.isHidden()) await tela.getByRole('button', { name: 'Abrir busca: ' + rotulo }).click();
    await campo.fill(texto);
  };

  // 1. Exames: resumo, filtro pelo resumo e linha do tempo
  await abrir('showExamsResult');
  const ex = s.locator('#exams-result-view');
  await ex.getByText('Exames vencidos', { exact: true }).first().waitFor();
  const linha = (tela, titulo) => tela.locator('.compras-linha', { has: s.getByText(titulo, { exact: true }) }).first();
  ok((await linha(ex, 'Exames vencidos').innerText()).includes('Bruno Teste'), 'exames: o resumo mostra quem está vencido');
  ok(/A vencer em até 30 dias/.test(await ex.innerText()) && (await linha(ex, 'A vencer em até 30 dias').innerText()).includes('Ana Teste'), 'exames: a vencer usa o aviso do DP (30 dias)');
  await ex.getByRole('button', { name: 'Ver os exames vencidos' }).click();
  const porPessoa = ex.getByRole('group', { name: 'Vencimento por colaborador' });
  await s.waitForFunction(() => document.querySelector('#exams-result-view [aria-label="Situação do vencimento"]')?.value === 'vencido');
  const nomes = await porPessoa.innerText();
  ok(nomes.includes('Bruno Teste') && !nomes.includes('Ana Teste') && !nomes.includes('Caio Teste'), '"Ver" do resumo filtra o vencimento por colaborador');
  const tempo = ex.getByRole('button', { name: 'Linha do tempo de Bruno Teste' });
  await tempo.click();
  ok((await tempo.getAttribute('aria-expanded')) === 'true', 'a linha do tempo abre (aria-expanded)');
  ok((await ex.getByRole('list', { name: /Exames de Bruno Teste/ }).locator('li').count()) === 1, 'a linha do tempo lista os exames da pessoa');
  ok((await ex.getByRole('button', { name: /Lançar exame periódico/ }).count()) === 1, 'vencido oferece lançar o periódico');
  await tempo.press('Enter');
  ok((await tempo.getAttribute('aria-expanded')) === 'false', 'fecha pelo teclado (Enter)');

  // Histórico com filtros (aba Resultados; o "Ver" levou à aba Vencimentos)
  await ex.getByRole('tab', { name: 'Resultados' }).click();
  await buscar(ex, 'Buscar exame pelo colaborador', 'Caio');
  await ex.getByText(/Mostrando 1 de 3 exame/).first().waitFor();
  ok(true, 'o histórico filtra pela busca e conta "Mostrando 1 de 3"');
  await buscar(ex, 'Buscar exame pelo colaborador', 'ninguém assim');
  await ex.getByRole('button', { name: 'Limpar os filtros' }).first().click();
  await ex.getByText(/^3 exame\(s\), do/).first().waitFor();
  ok(true, 'sem resultado, "Limpar os filtros" volta a lista inteira');

  // 2. Relatório: vencidos e a vencer
  await abrir('showExamsReport');
  const rel = s.locator('#exams-report-view');
  await rel.getByText('Exames vencidos', { exact: true }).first().waitFor();
  ok(/A vencer em até 30 dias/.test(await rel.innerText()), 'relatório: tem os quadros de vencidos e a vencer');

  // 3. Estoque
  await abrir('showUniforms', 'stock');
  const un = s.locator('#uniforms-view');
  await un.getByText('Valor em estoque (custo)', { exact: true }).first().waitFor();
  ok(/CAMISA G\.?\s+1\s/.test(await linha(un, 'Sem custo unitário').innerText()), 'estoque: conta só a peça em uso sem custo unitário (não o catálogo inteiro)');
  ok((await un.getByRole('button', { name: 'Configurar LOJA/ATENDIMENTO - CAMISA M' }).count()) === 1, 'estoque: a peça continua com o botão Configurar');
  // Estoque mínimo (11/12/2026): o resumo avisa, a linha mostra "Estoque baixo · mín. 9" e a janela Configurar grava o mínimo.
  ok(/CAMISA M\.?\s+1\s/.test(await linha(un, 'Estoque baixo').innerText()), 'estoque mínimo: o resumo conta a peça no mínimo');
  const linhaM = un.locator('#uniforms-panel-stock tbody tr', { hasText: 'LOJA/ATENDIMENTO - CAMISA M' }).first();
  ok((await linhaM.locator('.uniformes-minimo.tom-atencao').innerText()).includes('Estoque baixo · mín. 9'), 'estoque mínimo: a linha avisa embaixo do saldo, em âmbar');
  await un.getByRole('button', { name: 'Configurar LOJA/ATENDIMENTO - CAMISA M' }).click();
  const cfg = s.locator('dialog[open]').last();
  const campoMin = cfg.getByLabel('Estoque mínimo');
  ok((await campoMin.inputValue()) === '9', 'estoque mínimo: a janela Configurar traz o mínimo gravado');
  await campoMin.fill('-1');
  await cfg.locator('button[type=submit]').first().click();
  await s.waitForTimeout(300);
  // O campo é number com min=0 (como o Estoque inicial): o navegador barra antes; o texto da tela cobre o que passar (ex.: colado).
  ok(pedidosPeca.length === 0 && !(await campoMin.evaluate((e) => e.validity.valid)), 'estoque mínimo: negativo é recusado antes de enviar');
  await campoMin.fill('3');
  await cfg.locator('button[type=submit]').first().click();
  await s.waitForFunction(() => !document.querySelector('dialog[open] [aria-label="Estoque mínimo"], dialog[open] input[placeholder="Sem mínimo"]'));
  ok(pedidosPeca.at(-1)?.estoqueMinimo === 3 && pedidosPeca.at(-1)?.custoCentavos === 1500, 'estoque mínimo: vai ao servidor junto do custo e da venda');
  await s.waitForFunction(() => /mín\. 3/.test(document.querySelector('#uniforms-panel-stock')?.innerText || ''));
  ok((await linhaM.locator('.uniformes-minimo.tom-atencao').count()) === 0, 'estoque mínimo: acima do mínimo, sem o aviso');
  await buscar(un, 'Buscar uniforme', 'CAMISA G');
  await s.waitForTimeout(150);
  const linhasEstoque = await un.locator('#uniforms-panel-stock tbody tr').allInnerTexts();
  ok(linhasEstoque.length > 0 && linhasEstoque.every((t) => t.includes('CAMISA G')), 'estoque: a busca filtra a tabela');

  // 4. Entrega: resumo, destaque e filtro de termo
  await abrir('showUniforms');
  await un.getByText('Termos pendentes', { exact: true }).first().waitFor();
  // Desde 16/12/2026 em duas abas: Lançamentos (Para fazer agora e o histórico em linhas) e Por colaborador (o destaque).
  await un.getByRole('tab', { name: 'Por colaborador' }).click();
  await un.getByLabel('Colaborador em destaque').selectOption('c1');
  await un.getByRole('list', { name: /Lançamentos de Ana Teste/ }).waitFor();
  ok((await un.locator('.uniformes-destaque-boneco').locator('*').count()) > 0, 'entrega: o bonequinho aparece em destaque');
  ok(/Termo pendente/.test(await un.getByRole('list', { name: /Lançamentos de Ana Teste/ }).innerText()), 'entrega: o histórico da pessoa mostra o termo pendente');
  ok((await un.getByRole('button', { name: 'Lançar para Ana' }).count()) === 1, 'entrega: botão para lançar para a pessoa');
  await un.getByRole('tab', { name: 'Lançamentos' }).click();
  await un.getByRole('button', { name: 'Ver as entregas com termo pendente' }).click();
  await s.waitForFunction(() => document.querySelector('#uniforms-view [aria-label="Termo de responsabilidade"]')?.value === 'pendente');
  const hist = await un.locator('#uniforms-panel-launch .exames-lista > .compras-linha').allInnerTexts();
  ok(hist.length === 1 && hist[0].includes('Ana Teste'), 'entrega: "Ver" filtra o histórico pelos termos pendentes');

  // 5. Tipos: resumo, uniforme por cargo e o Editar, que abre DES - Vinculação Rápida no cargo
  await abrir('showUniformTypes');
  const ti = s.locator('#uniform-types-view');
  await ti.getByText('Cargos sem uniforme', { exact: true }).first().waitFor();
  const kits = ti.getByRole('group', { name: 'Uniforme por cargo' });
  ok(/Faxineiro\s+CAMISA ×2/i.test(await kits.innerText()), 'tipos: o cargo aparece com as peças e a quantidade');
  await ti.getByRole('button', { name: 'Editar o uniforme de Faxineiro' }).click();
  const rapida = s.locator('#quick-link-view');
  await rapida.locator('tbody th', { hasText: /Faxineiro/i }).first().waitFor();
  ok(/2 peças/i.test(await rapida.locator('tbody tr', { hasText: /Faxineiro/i }).first().innerText()), 'tipos: Editar abre a Vinculação Rápida no cargo, com o total de peças');

  // 6. Larguras e temas
  const telas = [['showExams', '#exams-view'], ['showExamsResult', '#exams-result-view'], ['showExamsReport', '#exams-report-view'], ['showUniforms', '#uniforms-view'], ['showUniformTypes', '#uniform-types-view']];
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: 900 });
      for (const [abrir] of telas) {
        await s.evaluate((f) => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu')?.click(); window[f](); }, abrir);
        const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(sobra <= 0, `${escuro ? 'escuro' : 'claro'} ${largura}px ${abrir}: sem rolagem para o lado (${sobra})`);
      }
    }
  }
  await abrir('showUniforms', 'stock');
  await s.setViewportSize({ width: 390, height: 900 });
  await s.screenshot({ path: process.env.TEMP ? process.env.TEMP + '/rico-estoque-390-escuro.png' : 'rico-estoque-390-escuro.png', fullPage: false });

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
