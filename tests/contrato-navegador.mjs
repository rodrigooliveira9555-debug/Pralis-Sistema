// A etapa Contrato do cadastro de cliente (peça única em React: servidor/telas/src/paginas/compras-empresa/fornecedor/EtapaDoContrato.tsx, com o
// desenho do site em servidor/telas-site/src/telas/contrato/). Preenche o contrato inteiro de uma PJ e o de uma PF, imprime, visualiza, tenta a
// assinatura digital e salva; no fim compara o papel impresso e o que ficou gravado com o que a etapa antiga (dist/compras/contratos.js) dava no
// MESMO roteiro: tests/contrato-gravado.json, feito com CONTRATO_DIST=<pasta com o dist antigo>. Só dados fictícios.
// Uso: node tests/contrato-navegador.mjs · refazer o esperado: git archive 4ce18bba dist | tar -x -C <pasta>, e rodar com CONTRATO_DIST=<pasta>/dist
import fs from 'node:fs';
import path from 'node:path';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

const REF = process.env.CONTRATO_DIST || '';
const ESPERADO = new URL('./contrato-gravado.json', import.meta.url);
const agora = '2026-12-08T10:00:00.000Z';
const END = { cep: '36000-000', logradouro: 'Rua das Flores', numero: '10', complemento: 'Casa', bairro: 'Centro', cidade: 'Cidade Exemplo', uf: 'MG' };
const PESSOA = { rg: '1.234', rgOrgao: 'SSP', nacionalidade: 'brasileira', estadoCivil: 'casado', profissao: 'Comerciante', endereco: END };
const EMPRESAS = [
  { id: 'e-matriz', vinculo: 'matriz', situacao: 'ativo', cnpj: '11.222.333/0001-81', razaoSocial: 'Padaria Teste Ltda', nomeFantasia: 'Padaria Teste', regimeTributario: 'simples', endereco: END,
    responsaveis: [{ id: 'r1', cargo: 'socio-proprietario', nome: 'Pessoa Assinante Teste', cpf: '529.982.247-25', ...PESSOA }] },
  { id: 'e-filial', vinculo: 'filial', situacao: 'ativo', cnpj: '11.222.333/0002-62', razaoSocial: 'Filial Teste Ltda', nomeFantasia: '', endereco: END, responsaveis: [] },
];
const HIERARQUIA = {
  vendas: [], retiradas: [{ id: 'ret-g0', name: 'INVESTIMENTO', active: true, children: [{ id: 'ret-g0s1', name: 'FORNOS', active: true }] }],
  mercadorias: [{ id: 'mer-t', name: 'FARINHAS TESTE', active: true, children: [{ id: 'mer-t1', name: 'TRIGO DE TESTE', active: true }] }],
  despesas: [{ id: 'des-t', name: 'Limpeza Teste', active: true, children: [{ id: 'des-t1', name: 'Vidros', active: true }] }],
};
const MODELOS = [{ id: 'mc1', nome: 'Fornecimento', versao: 2, ativo: true, descricao: '', clausulas: [{ titulo: 'Prazo', texto: 'Doze meses.' }], incluidas: [{ id: 'mi', texto: 'Troca de avaria' }], excluidas: [], valorCentavos: null, recorrencia: '', vigenciaMeses: null, renovacao: 'automatica',
  camposAdicionais: [{ id: 'x', rotulo: 'Multa', tipo: 'moeda', obrigatorio: true }, { id: 'z', rotulo: 'Local', tipo: 'texto', obrigatorio: false }], criadoEm: agora, atualizadoEm: agora }];
const CLIENTES = [
  { id: 'cl-pf', tipoPessoa: 'fisica', cadastro: 'simples', situacao: 'ativo', nome: 'Ana Exemplo', whatsapp: '(31) 98888-0000', email: 'ana@exemplo.test', aniversario: '08-15', cpf: '390.533.447-05', ...PESSOA,
    contrato: { tem: true, temDocumento: true }, criadoEm: agora, atualizadoEm: agora },
  { id: 'cl-pj', tipoPessoa: 'juridica', cadastro: 'completo', situacao: 'ativo', cnpj: '11.444.777/0001-61', razaoSocial: 'Alfa Exemplo Ltda', nomeFantasia: 'Alfa Exemplo', regimeTributario: 'simples', endereco: END,
    whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test', contatoNome: 'Bia Exemplo', contatoAniversario: '03-10', financeiro: { mesmo: true, nome: 'Bia Exemplo', whatsapp: '(31) 97777-0000', email: 'financeiro@alfa.test' },
    representante: { mesmo: false, nome: 'Caio Exemplo', cargoEmpresa: 'socio-proprietario', cargo: 'financeiro', whatsapp: '(31) 97777-1111', email: 'caio@alfa.test', aniversario: '03-11', cpf: '529.982.247-25', ...PESSOA },
    contrato: { tem: true, temDocumento: true, clienteMensal: false }, criadoEm: agora, atualizadoEm: agora },
];

const falhas = [];
const ok = (cond, texto) => { console.log((cond ? 'ok   ' : 'FALHA ') + texto); if (!cond) falhas.push(texto); };
const tipos = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml' };
const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 900 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
  await ctx.addInitScript(([s, h]) => { sessionStorage.setItem('cicluz-sync-aba', s); localStorage.setItem('cicluz-financial-hierarchy-v1', h); }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify(HIERARQUIA)]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(60000);
  await p.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
  p.on('pageerror', (x) => erros.push(x.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com|brasilapi|viacep|receitaws|cnpj\.ws|opencep/, (r) => r.abort());
  if (REF) await p.route(/\.(html|js|css|svg)(\?.*)?$/, (r) => {
    const f = new URL(r.request().url()).pathname.slice(1);
    const a = path.join(REF, decodeURIComponent(f)); return fs.existsSync(a) ? r.fulfill({ contentType: tipos[f.split('.').pop()], body: fs.readFileSync(a) }) : r.fulfill({ status: 404, body: '' });
  });
  await p.goto(site.url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.CicluzCompras && window.CicluzComprasDados && window.CicluzComprasClientes && window.CicluzProducaoDados && window.CicluzSalarioMinimo, null, { timeout: 60000 });
  await p.evaluate(([clientes, empresas, modelos]) => {
    window.CicluzComprasDados.transacao((d) => { d.clientes = clientes; d.empresas = empresas; d.modelosContrato = modelos; d.produtos = [{ id: 'p1', descricao: 'Pão de Teste', status: 'ativo', grupoId: 'mer-t', subgrupoId: 'mer-t1' }]; });
    window.CicluzEmpresa.todas = () => empresas;
    window.CicluzProducaoDados.patrimonio.dados.bens = [{ id: 'b1', nome: 'Forno de Teste', grupoRetId: 'ret-g0', subgrupoRetId: 'ret-g0s1' }];
    window.CicluzSalarioMinimo.vigente = () => ({ valorCentavos: 150000, inicio: '2026-01-01' }); window.CicluzSalarioMinimo.alerta = () => '';
    // O papel: o texto é lido na hora em que o site manda imprimir.
    window.papeis = []; const por = document.body.append.bind(document.body);
    document.body.append = (...nos) => { por(...nos); nos.forEach((n) => { if (n.tagName === 'IFRAME') n.contentWindow.print = () => window.papeis.push([...n.contentDocument.body.children].map((x) => x.tagName + ': ' + x.textContent).join('\n').replace(/\u00a0/g, ' ')); }); };
  }, [CLIENTES, EMPRESAS, MODELOS]);
  await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); window.CicluzCompras.abrir('clientes-vnd'); });
  await p.waitForFunction(() => document.querySelector('.view.show')?.textContent.includes('Alfa Exemplo'));

  // A janelinha que abre por cima do cadastro (folha) fica DENTRO do diálogo; sem ela, vale o diálogo.
  const TOPO = "[...document.querySelectorAll('dialog[open], dialog[open] .compras-dialogo-folha')].filter((x) => x.getClientRects().length).pop()";
  const dlg = () => p.locator('dialog[open], dialog[open] .compras-dialogo-folha:visible').last();
  const campo = (rotulo) => dlg().locator(`[aria-label="${rotulo}"]:visible`).first();
  const botao = async (texto) => {
    await p.evaluate(([t, topo]) => {
      const raiz = eval(topo) || document.querySelector('.view.show');
      const b = [...raiz.querySelectorAll('button')].find((x) => x.offsetParent && (x.getAttribute('aria-label') === t || x.textContent.trim() === t || x.title === t));
      if (!b) throw new Error('botão não achado: ' + t + ' | ' + [...raiz.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.getAttribute('aria-label') || x.textContent.trim()).join(' · '));
      b.click();
    }, [texto, TOPO]);
    await p.waitForTimeout(200);
  };
  const adicionar = async (i) => { await dlg().locator('.compras-atividades').nth(i).getByText('Adicionar', { exact: true }).click(); await p.waitForTimeout(150); };
  const data = async (rotulo, digitos) => { await campo(rotulo).fill(digitos); await campo(rotulo).blur(); };
  const marcar = async (nome) => { await p.evaluate(([t, topo]) => { const d = eval(topo); const x = [...d.querySelectorAll('input[type=checkbox]')].find((i) => (i.closest('li, label, .compras-hier-linha, div')?.textContent || '').includes(t) || (i.getAttribute('aria-label') || '').includes(t)); if (!x) throw new Error('caixa não achada: ' + t + ' | ' + d.innerText.slice(0, 400)); x.click(); }, [nome, TOPO]); };
  const abrirCadastro = async (nome) => { const l = p.locator('.view.show .compras-linha.com-acoes', { hasText: nome }); await l.click(); await l.click(); await dlg().waitFor(); };

  /* 1. PJ: o contrato inteiro. */
  await abrirCadastro('Alfa Exemplo');
  await botao('Editar Contrato');
  const texto1 = await dlg().innerText();
  ok(['Contratante', 'Objeto do contrato', 'Condições de rescisão', 'Assinaturas e documento'].every((t) => texto1.includes(t)) && texto1.includes('Alfa Exemplo Ltda'), 'PJ: a etapa Contrato mostra os blocos e os dados do cliente');
  await botao('Imprimir o contrato para assinar à mão').catch(() => botao('Imprimir / Assinatura Física'));
  ok(/Falta/i.test((await dlg().locator('.profiles-error:visible').allTextContents()).join(' ')) && !(await p.evaluate(() => window.papeis.length)), 'PJ: sem início nem atividade, não imprime e diz o que falta');
  await campo('Empresa contratada').selectOption('e-filial');
  await campo('Empresa contratada').selectOption('e-matriz');
  for (const [linha, item] of [['MER - Grupos de Mercadorias: Escolher grupos, subgrupos ou produtos deste contrato', 'FARINHAS TESTE'], ['DES - Grupos de Despesas: Escolher os grupos e subgrupos de despesa deste contrato', 'Limpeza Teste'], ['RET - Patrimônios: Escolher grupos ou patrimônios deste contrato', 'INVESTIMENTO']]) {
    await botao(linha); await marcar(item);
    await p.evaluate((topo) => { const d = eval(topo); const b = [...d.querySelectorAll('button')].filter((x) => x.offsetParent); const c = b.find((x) => /^(Confirmar|Usar|Aplicar|Salvar|Vincular)/.test(x.textContent.trim())); if (!c) throw new Error('sem confirmar: ' + b.map((x) => x.textContent.trim() || x.title).join(' · ')); c.click(); }, TOPO);
    await p.waitForTimeout(250);
  }
  ok((await dlg().innerText()).split('1 vinculado').length === 4, 'PJ: os três vínculos do objeto aparecem na etapa');
  await campo('Forma de pagamento').selectOption('boleto');
  await p.waitForTimeout(100);
  await data('Data de vencimento do boleto', '100227');
  await campo('Tipo de recorrência').selectOption('mes');
  await campo('Valor (R$)').fill('75000');
  ok(/750,00/.test(await campo('Valor (R$)').inputValue()), 'PJ: o valor ganha a máscara de dinheiro');
  await botao('Referência do salário mínimo');
  await campo('Percentual sobre o mínimo (%)').fill('60');
  ok(/900,00/.test(await campo('Valor (R$)').inputValue()), 'PJ: 60% do salário mínimo calcula o valor (R$ 900,00)');
  await campo('Valor (R$)').fill('75000');
  ok(/^50/.test(await campo('Percentual sobre o mínimo (%)').inputValue()), 'PJ: o valor digitado calcula o percentual (50%)');
  ok(await campo('Reajuste').isDisabled(), 'PJ: com o salário mínimo, o reajuste fica travado');
  await data('Início da vigência', '100127');
  await data('Término da vigência', '311227');
  await campo('Observações do contrato').fill('  Entregar pela porta lateral.  ');
  await campo('Nova atividade incluída').fill('Entrega diária');
  await adicionar(0);
  await campo('Nova atividade não incluída').fill('Entrega diária');
  await adicionar(1);
  ok(await dlg().locator('.compras-atividades').nth(1).locator('li button').count() === 0 && /Entrega diária|já está/i.test(await dlg().locator('.compras-atividades').nth(1).innerText()), 'PJ: a mesma atividade não entra nas duas listas');
  await campo('Nova atividade não incluída').fill('Descarga noturna');
  await campo('Nova atividade não incluída').press('Enter');
  await p.waitForTimeout(200);
  await botao('Editar atividade Entrega diária');
  await campo('Atividade').fill('Entrega diária cedo');
  await botao('Confirmar').catch(() => botao('Salvar'));
  await botao('Usar texto sugerido');
  ok((await campo('Condições de rescisão').inputValue()).startsWith('Qualquer das partes'), 'PJ: o texto sugerido entra na rescisão');
  await campo('Tipo de contrato').selectOption('mc1');
  await p.waitForTimeout(200);
  await campo('Multa *').fill('5000');
  await campo('Local').fill('Loja Centro');
  ok((await dlg().innerText()).includes('Doze meses.'), 'PJ: o tipo de contrato traz a cláusula');
  const foto = async (nome) => { if (process.env.PRINTS) await p.screenshot({ path: `${process.env.PRINTS}/${REF ? 'antes' : 'depois'}-${nome}.png` }); };
  // Tipos de contrato (só na etapa nova): criar um, com cláusula, e inativar; nada repetido.
  if (!REF) {
    await botao('Tipos de contrato'); await foto('tipos');
    await botao('Novo tipo de contrato');
    await botao('Confirmar').catch(() => botao('Salvar'));
    ok(await dlg().locator('.profiles-error:visible').first().isVisible(), 'Tipos: sem nome, não salva e diz o que falta');
    await campo('Nome do tipo de contrato *').fill('Aluguel de teste');
    await botao('Adicionar cláusula');
    await campo('Texto da cláusula 1').fill('Texto aprovado.'); await foto('tipo-novo');
    await botao('Confirmar').catch(() => botao('Salvar'));
    await p.waitForTimeout(250);
    const criado = await p.evaluate(() => window.CicluzComprasDados.dados.modelosContrato.map((m) => [m.nome, m.versao, m.ativo, m.clausulas.length]));
    ok(JSON.stringify(criado) === JSON.stringify([['Fornecimento', 2, true, 1], ['Aluguel de teste', 1, true, 1]]), 'Tipos: o novo fica gravado e o que já existia não muda');
    await botao('Inativar o tipo Aluguel de teste');
    ok(await p.evaluate(() => window.CicluzComprasDados.dados.modelosContrato[1].ativo === false), 'Tipos: inativar guarda, sem apagar');
    await botao('Fechar');
  }
  const imprimir = () => botao('Imprimir o contrato para assinar à mão').catch(() => botao('Imprimir / Assinatura Física'));
  // Só na etapa nova: o CPF de quem assina pela empresa que não pôde ser aberto (chave errada; conexão caída) segura o documento, com aviso.
  if (!REF) {
    const semAbrir = async (motivo, ocultos = false) => {
      await p.evaluate(([erro, oculto]) => {
        window.guardado = [window.CicluzEmpresaServidor, window.CicluzEmpresa.todas];
        window.CicluzEmpresaServidor = { preparar: async () => null, atualizar: async () => null, todas: () => (oculto ? [] : null), erro: () => erro, ocultos: () => oculto };
        const abertas = window.CicluzEmpresa.todas().map((e) => ({ ...e, responsaveis: e.responsaveis.map(({ id, cargo, nome }) => ({ id, cargo, nome })) })); window.CicluzEmpresa.todas = () => abertas;
      }, [motivo, ocultos]);
      await imprimir(); await botao('Visualizar contrato');
      const r = [await p.evaluate(() => window.papeis.length), (await dlg().locator('.profiles-error:visible').allTextContents()).join(' ')];
      await p.evaluate(() => { [window.CicluzEmpresaServidor, window.CicluzEmpresa.todas] = window.guardado; });
      return r;
    };
    const chave = await semAbrir('A chave dos dados pessoais não confere.');
    ok(chave[0] === 0 && chave[1].includes('A chave dos dados pessoais não confere.'), 'CPF de quem assina que não abre (chave): não imprime nem mostra; avisa');
    const conexao = await semAbrir('');
    ok(conexao[0] === 0 && conexao[1].includes('não sai com o CPF em branco'), 'CPF de quem assina que não chega (conexão): não imprime nem mostra; avisa');
    const oculto = await semAbrir('', true);
    ok(oculto[0] === 0 && oculto[1].includes('estão ocultos para você'), 'CPF de quem assina oculto para quem está logado: não imprime nem mostra; avisa');
  }
  await imprimir();
  await p.waitForFunction(() => window.papeis.length === 1);
  await botao('Ver o documento do contrato').catch(() => botao('Visualizar contrato'));
  ok((await dlg().innerText()).includes('Loja Centro') && (await dlg().innerText()).includes('Não é um contrato assinado'), 'PJ: Visualizar mostra o documento');
  await botao('Fechar');
  await botao('Enviar o contrato para assinatura digital').catch(() => botao('Enviar / Assinatura Digital'));
  ok((await dlg().innerText()).includes('ainda não está ativa'), 'PJ: assinatura digital avisa que não está ativa');
  await botao('Fechar');
  if (process.env.PRINTS) {
    for (const [nome, w, escuro] of [['320', 320], ['390', 390], ['1024', 1024], ['390-escuro', 390, true]]) {
      await p.setViewportSize({ width: w, height: 900 }); await p.evaluate((e) => document.body.classList.toggle('dark-theme', Boolean(e)), escuro); await p.waitForTimeout(200);
      const sobra = await p.evaluate((topo) => { const d = eval(topo); return d.scrollWidth - d.clientWidth; }, TOPO); ok(sobra <= 0, `${nome}: sem rolagem para o lado`);
      for (const [i, bloco] of ['Contratante', 'Valor, vencimento e reajuste', 'O que está incluso', 'Tipo de contrato e cláusulas'].entries()) { await dlg().locator('legend', { hasText: bloco }).first().scrollIntoViewIfNeeded(); await p.evaluate((t) => [...document.querySelectorAll('dialog[open] legend')].find((x) => x.textContent.includes(t)).scrollIntoView({ block: 'start' }), bloco); await p.screenshot({ path: `${process.env.PRINTS}/${REF ? 'antes' : 'depois'}-${nome}-${i}.png` }); }
    }
    await p.evaluate(() => document.body.classList.remove('dark-theme')); await p.setViewportSize({ width: 390, height: 900 });
  }
  await botao('Avançar');
  await botao('Salvar');
  await p.waitForFunction(() => !document.querySelector('dialog[open]'));

  /* 2. PF: recorrência personalizada, vencimento e o contrato na mesma página. */
  await p.waitForTimeout(300);
  await abrirCadastro('Ana Exemplo');
  await botao('Editar Contrato');
  await campo('Tipo de recorrência').selectOption('personalizado');
  await p.waitForTimeout(250);
  await botao('Confirmar').catch(() => botao('Salvar'));
  ok((await dlg().innerText()).includes('Personalizado — '), 'PF: a recorrência personalizada volta para a etapa com o resumo');
  await campo('Forma de pagamento').selectOption('dinheiro');
  await campo('Reajuste').selectOption('percentual');
  await campo('Percentual do reajuste (%) *').fill('4,5');
  await data('Início da vigência', '100127');
  await campo('Nova atividade incluída').fill('Pão francês todo dia');
  await adicionar(0);
  await imprimir();
  await p.waitForFunction(() => window.papeis.length === 2);
  await botao('Avançar');
  await botao('Salvar');
  await p.waitForFunction(() => !document.querySelector('dialog[open]'));

  const saida = await p.evaluate(() => ({ papeis: window.papeis, contratos: Object.fromEntries(window.CicluzComprasDados.dados.clientes.map((c) => [c.id, c.contrato])) }));
  let n = 0; const ids = new Map();
  const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, k === 'id' && !['x', 'z', 'mi'].includes(v[k]) ? (ids.has(v[k]) ? ids : ids.set(v[k], 'novo-' + ++n)).get(v[k]) : ordenar(v[k])])) : v);
  const texto = JSON.stringify(ordenar(saida), null, 1) + '\n';
  if (REF) fs.writeFileSync(ESPERADO, texto);
  else {
    const antes = fs.readFileSync(ESPERADO, 'utf8').replace(/\r\n/g, '\n');
    const [a, b] = [JSON.parse(antes), JSON.parse(texto)];
    ok(a.papeis[0] === b.papeis[0] && a.papeis[1] === b.papeis[1], 'O papel impresso (PJ e PF) é igual ao da etapa antiga, palavra por palavra');
    ok(texto === antes, 'O que se grava é igual ao da etapa antiga (tests/contrato-gravado.json)');
    if (texto !== antes) { const [x, y] = [antes.split('\n'), texto.split('\n')]; const i = x.findIndex((l, k) => l !== y[k]); console.log('antes:', x.slice(i - 2, i + 6).join('\n'), '\ndepois:', y.slice(i - 2, i + 6).join('\n')); }
  }
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas.length ? `\n${falhas.length} falha(s).` : '\nTudo certo.');
process.exit(falhas.length ? 1 : 0);
