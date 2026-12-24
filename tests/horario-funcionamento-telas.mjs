// VND - Horário de Funcionamento (Entradas › Vendas › Cadastros Geral), no navegador. Escrito ANTES da migração para React (P-92, 12/12/2026)
// contra a tela antiga (dist/compras/horario-funcionamento.js, 144 verificações verdes), para a tela nova (servidor/telas-site/src/telas/
// horario-funcionamento) provar que faz o mesmo. Esta tela GRAVA NO APARELHO
// (cicluz-horarios-funcionamento-v2, e converte a v1 uma vez): o teste confere o conteúdo exato gravado, campo a campo e na mesma ordem.
// Confere: a ponte window.CicluzHorarioFuncionamento (mesmas funções, mesmas respostas), o cartão e o endereço do menu, a lista (ordem,
// textos, identificador, contagem, busca), ativar e desativar (regrava byte a byte o que estava), o cadastro (novo, editar, ícone, faixas,
// cada mensagem de validação), a gravação, a conversão v1 → v2 (uma vez só, a v1 fica guardada), a leitura que falha (nada é tocado) e
// 320/390/1024 no claro e no escuro sem rolagem lateral e sem erro de JavaScript.
// tests/dados/horario-funcionamento-gravado-pela-antiga.json é o que a TELA ANTIGA gravou ao fim deste teste: a tela nova precisa ler,
// mostrar e regravar idêntico. GRAVAR_DADOS_HORARIO=1 regrava esse arquivo (só com a tela antiga).
// Dados fictícios; relógio fixo. Uso: node tests/horario-funcionamento-telas.mjs   (PRINTS_HORARIO=<pasta> guarda prints, HTML e JSON)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

const ROTA = '#/entradas-vendas/cadastros-geral/compras-horario-funcionamento';
const KEY = 'cicluz-horarios-funcionamento-v2';
const KEY_V1 = 'cicluz-horarios-funcionamento-v1';
// "Agora" fixo: 12/12/2026 15:00 em São Paulo.
const AGORA = Date.parse('2026-12-12T18:00:00Z');
const DADOS_DA_ANTIGA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dados', 'horario-funcionamento-gravado-pela-antiga.json');

// Conjunto fictício v2 (ordem dos campos como a tela grava): um ativo com sigla e faixas nomeadas, um com ícone e faixa que passa da
// meia-noite, um inativo; e um campo a mais no topo (convertidoDaV1Em), que precisa ficar.
const V2 = {
  version: 2,
  convertidoDaV1Em: '2026-11-26T10:00:00.000Z',
  itens: [
    { id: 'hf-teste-b', nome: 'Loja Bairro', identidade: { modo: 'sigla', sigla: 'LBA', icone: 'relogio' }, faixas: [{ id: 'fx-b1', nome: 'Normal', dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '20:00' }, { id: 'fx-b2', nome: 'Sábado', dias: ['6'], abre: '06:00', fecha: '14:00' }, { id: 'fx-b3', nome: 'Feriado', dias: ['feriado'], abre: '07:00', fecha: '12:00' }], ativo: true, criadoEm: '2026-11-26T10:00:00.000Z' },
    { id: 'hf-teste-a', nome: 'Antigo Centro', identidade: { modo: 'sigla', sigla: 'ANT', icone: 'relogio' }, faixas: [{ id: 'fx-a1', dias: ['1', '3', '5'], abre: '08:00', fecha: '12:00' }], ativo: false, criadoEm: '2026-11-20T10:00:00.000Z' },
    { id: 'hf-teste-c', nome: 'Café Noturno', identidade: { modo: 'icone', sigla: 'CAF', icone: 'relogio' }, faixas: [{ id: 'fx-c1', nome: '', dias: ['5', '6', '0'], abre: '18:00', fecha: '02:00' }], ativo: true, criadoEm: '2026-11-27T10:00:00.000Z' },
  ],
};
// Conjunto fictício v1 (um nome com dias e horas).
const V1 = {
  version: 1,
  itens: [
    { id: 'hf-v1-a', nome: 'Ção Teste', dias: ['1', '2'], abre: '06:00', fecha: '12:00', ativo: true, criadoEm: '2026-11-25T09:00:00.000Z' },
    { id: 'hf-v1-b', nome: 'b x', dias: ['feriado'], abre: '22:00', fecha: '04:00', criadoEm: '2026-11-25T09:30:00.000Z' },
    { id: 'hf-v1-c', nome: 'Sem dias', abre: '07:00', fecha: '08:00', ativo: false, criadoEm: '2026-11-25T09:40:00.000Z' },
  ],
};

const limpo = (t) => String(t).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
let falhas = 0;
let verificacoes = 0;
const ok = (cond, msg) => {
  verificacoes++;
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
/**
 * O JSON gravado com os ids e as datas que nascem na hora trocados por marcas na ordem em que aparecem (o resto, inclusive a ordem
 * dos campos, fica como está): dá para comparar com o esperado sem depender do relógio nem do sorteio.
 */
function normalizar(texto, conhecidos = []) {
  const mapa = new Map();
  return String(texto)
    .replace(/"id":"((?:hf|fx)-[0-9a-z-]+)"/g, (m, id) => {
      if (conhecidos.includes(id)) return m;
      if (!mapa.has(id)) mapa.set(id, (id.startsWith('fx-') ? 'fx-novo-' : 'hf-novo-') + (mapa.size + 1));
      return '"id":"' + mapa.get(id) + '"';
    })
    .replace(/"(criadoEm|convertidoDaV1Em)":"2026-12-12T\d\d:\d\d:\d\d\.\d{3}Z"/g, '"$1":"<agora>"');
}
const idsConhecidos = (dados) => JSON.stringify(dados).match(/(?:hf|fx)-[0-9a-z-]+/g) || [];

const navegador = await abrirNavegador();
const { servidor, url } = await iniciar();
const base = url.replace(/\/[^/]*$/, '/');
const erros = [];
const pasta = process.env.PRINTS_HORARIO;
if (pasta) fs.mkdirSync(pasta, { recursive: true });
const guardar = (nome, conteudo) => pasta && fs.writeFileSync(path.join(pasta, nome), conteudo);

/** Contexto novo com o aparelho já preenchido (uma vez por contexto: recarregar a página não regrava). */
async function novaPagina(semente) {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.clock.install({ time: AGORA });
  await ctx.addInitScript((sem) => {
    if (sessionStorage.getItem('teste-horario-semente')) return;
    sessionStorage.setItem('teste-horario-semente', '1');
    Object.entries(sem).forEach(([k, v]) => localStorage.setItem(k, v));
  }, semente);
  const s = await ctx.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.goto(base + 'local.html');
  await s.waitForURL('**/index.html*');
  await s.waitForFunction(() => window.CicluzHorarioFuncionamento && window.CicluzRotas && window.CicluzComprasUI && document.readyState === 'complete');
  await s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
  return { ctx, s };
}
const lerChave = (s, k = KEY) => s.evaluate((x) => localStorage.getItem(x), k);
const tela = (s) => s.locator('#vnd-horario-funcionamento');
const janela = (s) => s.locator('dialog[open]');
const linhas = (s) => tela(s).locator('.compras-lista .compras-linha.com-acoes');
const textoDasLinhas = (s) => linhas(s).evaluateAll((ls) => ls.map((l) => [...l.children].filter((c) => !c.matches('.account-row-actions')).map((c) => c.textContent.replace(/\u00a0/g, ' ').trim()).join(' | ')));
/** O aviso de lista vazia: o título e o texto, separados por espaço. */
const textoDoVazio = (s) => tela(s).locator('.compras-vazio').evaluate((v) => [...v.children].map((c) => c.textContent.trim()).join(' '));
/** A lupa do cabeçalho (o rodapé fixo a aciona): abre e fecha a busca; fechar limpa. */
const alternarBusca = (s) => s.evaluate(() => document.querySelector('#vnd-horario-funcionamento .head button[title="Buscar"].compras-atalho').click());
async function abrirTela(s) {
  await s.evaluate((h) => { window.CicluzRotas.abrir(h); }, ROTA);
  await tela(s).locator('.compras-secao').first().waitFor();
}
async function salvar(s) {
  await janela(s).locator('.compras-dialog-acoes button[type=submit]').click();
  await s.waitForTimeout(60);
  return limpo((await janela(s).locator('.profiles-error').count()) ? await janela(s).locator('.profiles-error').textContent() : '');
}
/** Corpo da tela e da janela sem o que muda a cada abertura (ids sorteados de painéis), para comparar a antiga com a nova. */
const htmlDe = (loc) => loc.evaluate((n) => n.outerHTML.replace(/ style="[^"]*"/g, ''));

try {
  /* ================= 1. Conjunto v2 fictício ================= */
  {
    const { ctx, s } = await novaPagina({ [KEY]: JSON.stringify(V2) });
    const original = JSON.stringify(V2);
    ok((await lerChave(s)) === original, 'abrir o site não regrava nada (o conjunto fica byte a byte)');
    ok((await lerChave(s, KEY_V1)) === null, 'sem v1, nenhuma v1 aparece');
    // A tela é React (servidor/telas-site/src/telas/horario-funcionamento, no bundle dist/dp/react/telas-dp.js): o script antigo saiu.
    ok(await s.evaluate(() => ![...document.querySelectorAll('script[src]')].some((n) => /compras\/horario-funcionamento\.js/.test(n.getAttribute('src')))), 'nenhum <script> de dist/compras/horario-funcionamento.js no index.html');
    ok(await s.evaluate(async () => (await fetch('compras/horario-funcionamento.js', { cache: 'no-store' })).status === 404), 'dist/compras/horario-funcionamento.js não existe mais');

    // A ponte, como caixa/dados.js, vendas-pdv (React), groups.js e horarios-dos-caixas.js a usam.
    const chaves = await s.evaluate(() => Object.keys(window.CicluzHorarioFuncionamento).sort().join(','));
    ok(chaves === 'abrir,cartoesDasFaixas,converterV1,criarHorario,cruzamento,itens,nomearFaixasSemNome,novo,selo,textoDaFaixa,textoDosDias', 'CicluzHorarioFuncionamento com a mesma interface: ' + chaves);
    const ponte2 = await s.evaluate((V) => {
      const HF = window.CicluzHorarioFuncionamento;
      const itens = HF.itens();
      itens.push('lixo');
      return {
        itens: JSON.stringify(HF.itens()),
        copia: HF.itens().length,
        dias: [HF.textoDosDias(['1', '2', '3', '4', '5']), HF.textoDosDias(['feriado', '0', '6', '1']), HF.textoDosDias(['1', '2', '4']), HF.textoDosDias(['1', '3', '5', 'feriado']), HF.textoDosDias([]), HF.textoDosDias(['2', '3', '4', '5', '6', '0'])],
        faixa: [HF.textoDaFaixa({ dias: ['1', '2', '3'], abre: '06:00', fecha: '20:00' }), HF.textoDaFaixa({ dias: ['6'], abre: '22:00', fecha: '02:00' })],
        cruza: [
          JSON.stringify(HF.cruzamento([{ dias: ['1'], abre: '06:00', fecha: '12:00' }, { dias: ['1'], abre: '14:00', fecha: '20:00' }])),
          JSON.stringify(HF.cruzamento([{ dias: ['1'], abre: '06:00', fecha: '12:00' }, { dias: ['1', '2'], abre: '11:00', fecha: '13:00' }])),
          JSON.stringify(HF.cruzamento([{ dias: ['0'], abre: '22:00', fecha: '03:00' }, { dias: ['1'], abre: '02:00', fecha: '06:00' }])),
          JSON.stringify(HF.cruzamento([{ dias: ['feriado'], abre: '07:00', fecha: '12:00' }, { dias: ['feriado'], abre: '11:00', fecha: '13:00' }])),
          JSON.stringify(HF.cruzamento([{ dias: ['feriado'], abre: '22:00', fecha: '02:00' }, { dias: ['1'], abre: '01:00', fecha: '05:00' }])),
          JSON.stringify(HF.cruzamento([{ dias: ['6'], abre: '08:00', fecha: '10:00' }, { dias: ['6'], abre: '10:00', fecha: '12:00' }])),
        ],
        selo: [HF.selo(V.itens[0]), HF.selo(V.itens[2]), HF.selo({ identidade: { modo: 'sigla', sigla: '<&>' } }), HF.selo({ identidade: { modo: 'icone', icone: 'nao-existe' } })],
        conv: JSON.stringify(HF.converterV1({ version: 1, itens: [{ id: 'x1', nome: 'Pão de mel', dias: ['1'], abre: '06:00', fecha: '07:00', ativo: false, criadoEm: 'c' }] })),
      };
    }, V2);
    ok(ponte2.itens === JSON.stringify(V2.itens) && ponte2.copia === 3, 'itens() devolve os horários gravados, como estão, numa cópia da lista');
    ok(JSON.stringify(ponte2.dias) === JSON.stringify(['Seg a Sex', 'Seg, Sáb, Dom, Feriado', 'Seg, Ter, Qui', 'Seg, Qua, Sex, Feriado', '—', 'Ter a Dom']), 'textoDosDias: ' + JSON.stringify(ponte2.dias));
    ok(JSON.stringify(ponte2.faixa) === JSON.stringify(['Seg a Qua 06:00–20:00', 'Sáb 22:00–02:00 (dia seguinte)']), 'textoDaFaixa: ' + JSON.stringify(ponte2.faixa));
    ok(JSON.stringify(ponte2.cruza) === JSON.stringify(['null', '{"a":0,"b":1,"dia":"Segunda-feira"}', '{"a":0,"b":1,"dia":"Domingo"}', '{"a":0,"b":1,"dia":"Feriado"}', 'null', 'null']), 'cruzamento: ' + JSON.stringify(ponte2.cruza));
    const RELOGIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/></svg>';
    ok(JSON.stringify(ponte2.selo) === JSON.stringify(['<span class="sigla-text">LBA</span>', RELOGIO, '<span class="sigla-text">&lt;&amp;&gt;</span>', RELOGIO]), 'selo: a sigla (escapada) ou o desenho do ícone: ' + JSON.stringify(ponte2.selo));
    ok(normalizar(ponte2.conv) === '{"version":2,"convertidoDaV1Em":"<agora>","itens":[{"id":"x1","nome":"Pão de mel","ativo":false,"criadoEm":"c","identidade":{"modo":"sigla","sigla":"PÃO","icone":"relogio"},"faixas":[{"id":"fx-novo-1","dias":["1"],"abre":"06:00","fecha":"07:00"}]}]}', 'converterV1 (pela ponte): ' + ponte2.conv);

    // O cartão do menu abre a tela pelo endereço de sempre.
    await abrirTela(s);
    ok(await s.evaluate(() => location.hash === '#/entradas-vendas/cadastros-geral/compras-horario-funcionamento'), 'o endereço do cartão é o mesmo: ' + (await s.evaluate(() => location.hash)));
    ok(limpo(await tela(s).locator('.head h2').textContent()) === 'VND - Horário de Funcionamento', 'título da tela');
    ok(limpo(await tela(s).locator('.head p').first().textContent()) === 'Entradas · Vendas / Faturamento / Cadastros Geral / VND - Horário de Funcionamento', 'caminho: ' + limpo(await tela(s).locator('.head p').first().textContent()));
    ok((await tela(s).locator('.head button.header-add-circle[aria-label="Novo horário"]').count()) === 1, 'atalho "Novo horário" (o + do menu rápido) no cabeçalho');
    ok((await tela(s).locator('.head button[title="Buscar"].compras-atalho').count()) === 1, 'botão Buscar no cabeçalho (a lupa do rodapé)');
    const titulo = tela(s).locator('.compras-secao-cab h3 .compras-titulo-botao');
    ok(limpo(await titulo.textContent()) === 'Novo Horário' && (await titulo.getAttribute('aria-label')) === 'Cadastrar horário de funcionamento', 'o título da lista é o botão "Novo Horário"');
    const conta = tela(s).locator('.compras-secao-ponta .compras-contagem');
    ok(limpo(await conta.textContent()) === '2' && (await conta.getAttribute('aria-label')) === '2 horários ativos', 'a ponta conta os ativos: 2');
    ok(limpo(await tela(s).locator('.compras-info-texto').textContent()) === '3 horário(s). Cada horário tem um nome, um identificador e uma ou mais faixas de dias com a hora de abrir e de fechar. Um toque abre o cadastro para editar. Horário não é excluído: use a seta da linha para desativar.', 'a explicação da lista');
    const cab = await tela(s).locator('.compras-linha-cabecalho .compras-coluna-titulo').allTextContents();
    ok(JSON.stringify(cab) === JSON.stringify(['Horário', 'Dias e horas', 'Situação']), 'colunas: ' + JSON.stringify(cab));
    const txt = await textoDasLinhas(s);
    ok(JSON.stringify(txt) === JSON.stringify([
      ' | Café Noturno | Sex a Dom 18:00–02:00 (dia seguinte) | Ativo | ',
      'LBA | Loja Bairro | Seg a Sex 06:00–20:00 · Sáb 06:00–14:00 · Feriado 07:00–12:00 | Ativo | ',
      'ANT | Antigo Centro | Seg, Qua, Sex 08:00–12:00 | Inativo | ',
    ]), 'linhas: ativos primeiro, por nome; faixas numa linha só: ' + JSON.stringify(txt));
    ok(await linhas(s).nth(2).evaluate((l) => l.classList.contains('inativo')), 'o inativo fica marcado (classe inativo)');
    ok((await linhas(s).nth(0).locator('.compras-linha-icone svg').count()) === 1 && (await linhas(s).nth(0).locator('.compras-linha-icone').getAttribute('aria-label')) === 'Identificador de Café Noturno', 'o identificador de ícone é o desenho, com o nome acessível');
    ok((await linhas(s).nth(1).getAttribute('aria-label')) === 'Editar Loja Bairro' && (await linhas(s).nth(1).locator('.compras-horario-faixas').getAttribute('title')) === 'Seg a Sex 06:00–20:00 · Sáb 06:00–14:00 · Feriado 07:00–12:00', 'a linha diz "Editar …" e o texto inteiro das faixas aparece ao parar o mouse');
    guardar('lista.html', await htmlDe(tela(s).locator('.content')));

    // Busca pela lupa (nome, sigla e as faixas, sem acento).
    await alternarBusca(s);
    await s.locator('input[aria-label="Buscar horário"]').fill('cafe');
    await s.waitForTimeout(300);
    ok(JSON.stringify((await textoDasLinhas(s)).map((t) => t.split(' | ')[1])) === '["Café Noturno"]', 'busca "cafe" acha Café Noturno');
    await s.locator('input[aria-label="Buscar horário"]').fill('feriado');
    await s.waitForTimeout(300);
    ok(JSON.stringify((await textoDasLinhas(s)).map((t) => t.split(' | ')[1])) === '["Loja Bairro"]', 'busca "feriado" acha pelas faixas');
    await s.locator('input[aria-label="Buscar horário"]').fill('ant');
    await s.waitForTimeout(300);
    ok(JSON.stringify((await textoDasLinhas(s)).map((t) => t.split(' | ')[1])) === '["Antigo Centro"]', 'busca "ant" acha pela sigla e pelo nome');
    await s.locator('input[aria-label="Buscar horário"]').fill('zzz');
    await s.waitForTimeout(300);
    ok(await textoDoVazio(s) === 'Nenhum horário encontrado.', 'busca sem resultado: "Nenhum horário encontrado."');
    await alternarBusca(s);
    await s.waitForTimeout(300);
    ok((await linhas(s).count()) === 3, 'fechar a busca limpa e volta a lista inteira');

    // Desativar e ativar: o aviso, a gravação e, de volta, o mesmo texto de antes (byte a byte).
    await linhas(s).nth(1).locator('.account-action-toggle').click();
    const off = linhas(s).nth(1).locator('.account-row-actions button[aria-label="Desativar Loja Bairro"]');
    ok((await off.count()) === 1, 'a seta revela "Desativar Loja Bairro"');
    await off.click();
    ok(limpo(await s.locator('#compras-aviso').textContent()) === 'Loja Bairro desativado.', 'aviso "Loja Bairro desativado."');
    const desativado = JSON.parse(await lerChave(s));
    ok(desativado.itens[0].ativo === false && JSON.stringify({ ...desativado, itens: desativado.itens.map((x, i) => (i === 0 ? { ...x, ativo: true } : x)) }) === original, 'desativar grava só ativo:false no horário (o resto igual)');
    ok(limpo(await conta.textContent()) === '1', 'a ponta passa a contar 1');
    const linhaInativa = linhas(s).filter({ hasText: 'Loja Bairro' });
    ok(await linhaInativa.evaluate((l) => l.classList.contains('inativo')), 'a linha desativada vai para baixo, marcada');
    await linhaInativa.locator('.account-action-toggle').click();
    await linhaInativa.locator('.account-row-actions button[aria-label="Ativar Loja Bairro"]').click();
    ok(limpo(await s.locator('#compras-aviso').textContent()) === 'Loja Bairro ativado.', 'aviso "Loja Bairro ativado."');
    ok((await lerChave(s)) === original, 'ativar de novo regrava exatamente o que estava (byte a byte)');

    // Editar sem mudar nada: a gravação da janela (faixa sem nome ganha nome:"", como sempre gravou).
    await linhas(s).filter({ hasText: 'Antigo Centro' }).click();
    await janela(s).waitFor();
    ok(limpo(await janela(s).locator('h2').textContent()) === 'Editar horário', 'tocar na linha abre "Editar horário"');
    ok((await janela(s).getByRole('textbox', { name: 'Nome do horário *' }).inputValue()) === 'Antigo Centro', 'o nome vem preenchido');
    ok((await janela(s).getByRole('textbox', { name: 'Até 3 caracteres *' }).inputValue()) === 'ANT', 'a sigla vem preenchida');
    ok((await janela(s).getByRole('textbox', { name: 'Abre às' }).inputValue()) === '08:00' && (await janela(s).getByRole('textbox', { name: 'Fecha às' }).inputValue()) === '12:00', 'as horas vêm preenchidas');
    const marcados = await janela(s).locator('.compras-dias-grade button[aria-pressed=true]').evaluateAll((b) => b.map((x) => x.textContent).join(','));
    ok(marcados === 'Seg,Qua,Sex', 'os dias vêm marcados: ' + marcados);
    ok((await janela(s).locator('.account-status-switch').getAttribute('aria-checked')) === 'false' && limpo(await janela(s).locator('.account-status-text').textContent()) === 'Inativo', 'a situação vem Inativo');
    guardar('janela-editar.html', await htmlDe(janela(s)));
    if (pasta) await s.screenshot({ path: `${pasta}/janela-editar-1280.png` });
    ok((await salvar(s)) === '' && (await janela(s).count()) === 0, 'salvar sem mudar fecha a janela');
    ok(limpo(await s.locator('#compras-aviso').textContent()) === 'Horário atualizado.', 'aviso "Horário atualizado."');
    const esperadoEdit = JSON.parse(original);
    esperadoEdit.itens[1] = { id: 'hf-teste-a', nome: 'Antigo Centro', identidade: { modo: 'sigla', sigla: 'ANT', icone: 'relogio' }, faixas: [{ id: 'fx-a1', nome: '', dias: ['1', '3', '5'], abre: '08:00', fecha: '12:00' }], ativo: false, criadoEm: '2026-11-20T10:00:00.000Z' };
    ok((await lerChave(s)) === JSON.stringify(esperadoEdit), 'editar e salvar sem mudar grava o mesmo horário (faixa sem nome ganha nome:"")');

    // Novo horário: cada mensagem, na ordem da tela antiga.
    await titulo.click();
    await janela(s).waitFor();
    const j = janela(s);
    ok(limpo(await j.locator('h2').textContent()) === 'Novo horário de funcionamento', 'o botão do título abre "Novo horário de funcionamento"');
    ok(limpo(await j.locator('.compras-dialog-sub').textContent()) === 'Entradas · Vendas / Faturamento / Cadastros Geral / VND - Horário de Funcionamento', 'a janela mostra o caminho');
    ok((await j.locator('legend').allTextContents()).join('|') === 'Horário|Faixa 1', 'quadros: Horário e Faixa 1');
    ok((await j.locator('.account-status-switch').getAttribute('aria-checked')) === 'true', 'novo nasce Ativo');
    ok(limpo(await j.locator('.profiles-note').last().textContent()) === 'Cada faixa tem os dias e a hora de abrir e de fechar. Para fechar no almoço, use duas faixas com o mesmo dia (ex.: 06:00–12:00 e 14:00–20:00). Se fechar depois da meia-noite, informe a hora do dia seguinte (ex.: abre 18:00, fecha 02:00).', 'a nota das faixas');
    ok((await j.locator('.compras-excluir-item').count()) === 0 && (await j.locator('.compras-adicionar-item').count()) === 1, 'com uma faixa só: sem Excluir faixa, com Adicionar faixa');
    guardar('janela-novo.html', await htmlDe(j));
    // Nome vazio: o campo é obrigatório (required), o navegador segura o envio antes do salvar da tela.
    const semNome = await salvar(s);
    const invalido = await j.getByRole('textbox', { name: 'Nome do horário *' }).evaluate((i) => i.matches(':invalid'));
    ok(semNome === '' && invalido && (await janela(s).count()) === 1, 'sem nome: o campo obrigatório segura o envio (janela aberta, nome inválido)' + (semNome ? ': ' + semNome : ''));
    const nome = j.getByRole('textbox', { name: 'Nome do horário *' });
    await nome.fill('L');
    ok((await salvar(s)) === 'Informe o nome do horário.', 'nome de 1 letra: "Informe o nome do horário."');
    await nome.fill('  loja   bairro ');
    ok((await j.getByRole('textbox', { name: 'Até 3 caracteres *' }).inputValue()) === 'LOJ', 'a sigla nasce do nome: LOJ');
    // Ao sair do campo o site põe o nome no formato do sistema ("Loja Bairro"); a conta de repetido ignora maiúscula, acento e espaço.
    ok((await salvar(s)) === 'Já existe um horário com o nome "Loja Bairro". Escolha outro nome.', 'nome repetido (sem diferença de maiúscula e espaço): ' + (await salvar(s)));
    await nome.fill('Padaria Ça Teste');
    ok((await j.getByRole('textbox', { name: 'Até 3 caracteres *' }).inputValue()) === 'PAD', 'a sigla acompanha o nome: PAD');
    ok((await salvar(s)) === 'marque pelo menos um dia.', 'sem dia: "marque pelo menos um dia."');
    for (const d of ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira']) await j.getByRole('button', { name: d, exact: true }).click();
    ok((await j.locator('.compras-dias-grade button[aria-pressed=true]').count()) === 5, 'tocar nos dias marca');
    await j.getByRole('button', { name: 'Quarta-feira', exact: true }).click();
    await j.getByRole('button', { name: 'Quarta-feira', exact: true }).click();
    ok((await salvar(s)) === 'informe a hora em que abre (HH:MM).', 'sem hora de abrir: "informe a hora em que abre (HH:MM)."');
    await j.getByRole('textbox', { name: 'Abre às' }).fill('06:00');
    ok((await salvar(s)) === 'informe a hora em que fecha (HH:MM).', 'sem hora de fechar: "informe a hora em que fecha (HH:MM)."');
    await j.getByRole('textbox', { name: 'Fecha às' }).fill('06:00');
    ok((await salvar(s)) === 'abrir e fechar na mesma hora não é um horário. Informe horas diferentes.', 'mesma hora: "abrir e fechar na mesma hora não é um horário…"');
    await j.getByRole('textbox', { name: 'Fecha às' }).fill('12:00');
    await j.getByRole('textbox', { name: 'Nome da faixa' }).fill('  Manhã   cedo ');
    // Segunda faixa: no almoço não cruza; depois cruza na quarta.
    await j.locator('.compras-adicionar-item').click();
    ok((await j.locator('legend').allTextContents()).join('|') === 'Horário|Faixa 1|Faixa 2', 'Adicionar faixa: Faixa 2');
    ok((await j.locator('.compras-excluir-item').count()) === 2, 'com duas faixas: Excluir faixa nas duas');
    ok((await salvar(s)) === 'Faixa 2: marque pelo menos um dia.', 'com duas faixas a mensagem diz qual: "Faixa 2: marque pelo menos um dia."');
    const f2 = j.locator('fieldset').nth(2);
    await f2.getByRole('button', { name: 'Quarta-feira', exact: true }).click();
    await f2.getByRole('textbox', { name: 'Abre às' }).fill('11:00');
    await f2.getByRole('textbox', { name: 'Fecha às' }).fill('18:00');
    ok((await salvar(s)) === 'A Faixa 1 (06:00–12:00) e a Faixa 2 (11:00–18:00) se cruzam na Quarta-feira. Ajuste as horas ou os dias.', 'faixas que se cruzam: ' + (await salvar(s)));
    await f2.getByRole('button', { name: 'Sábado', exact: true }).click();
    await f2.getByRole('button', { name: 'Quarta-feira', exact: true }).click();
    await f2.getByRole('button', { name: 'Feriado', exact: true }).click();
    await f2.getByRole('textbox', { name: 'Abre às' }).fill('22:00');
    await f2.getByRole('textbox', { name: 'Fecha às' }).fill('01:30');
    // Terceira faixa, que sai (Excluir pede o segundo toque).
    await j.locator('.compras-adicionar-item').click();
    const exc = j.locator('.compras-excluir-item').nth(2);
    await exc.click();
    ok(limpo(await exc.textContent()) === 'Toque de novo', 'Excluir faixa pede o segundo toque');
    await exc.click();
    ok((await j.locator('legend').allTextContents()).join('|') === 'Horário|Faixa 1|Faixa 2', 'a Faixa 3 saiu');
    if (pasta) await s.screenshot({ path: `${pasta}/janela-novo-1280.png`, fullPage: true });
    ok((await salvar(s)) === '' && (await janela(s).count()) === 0, 'salvar o novo fecha a janela');
    ok(limpo(await s.locator('#compras-aviso').textContent()) === 'Horário cadastrado.', 'aviso "Horário cadastrado."');
    let gravado = await lerChave(s);
    const esperadoNovo = JSON.parse(JSON.stringify(esperadoEdit));
    esperadoNovo.itens.push({ id: 'hf-novo-1', nome: 'Padaria Ça Teste', identidade: { modo: 'sigla', sigla: 'PAD', icone: 'relogio' }, faixas: [{ id: 'fx-novo-2', nome: 'Manhã Cedo', dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '12:00' }, { id: 'fx-novo-3', nome: '', dias: ['6', 'feriado'], abre: '22:00', fecha: '01:30' }], ativo: true, criadoEm: '<agora>' });
    ok(normalizar(gravado, idsConhecidos(V2)) === JSON.stringify(esperadoNovo), 'o novo horário gravado, campo a campo e na ordem: ' + normalizar(gravado, idsConhecidos(V2)));
    ok(JSON.stringify((await textoDasLinhas(s)).map((t) => t.split(' | ')[1])) === '["Café Noturno","Loja Bairro","Padaria Ça Teste","Antigo Centro"]', 'o novo entra na lista, por nome');

    // Ícone no lugar da sigla, sigla digitada à mão, desativar pelo quadro da situação.
    await linhas(s).filter({ hasText: 'Padaria Ça Teste' }).click();
    await janela(s).waitFor();
    const sigla = janela(s).getByRole('textbox', { name: 'Até 3 caracteres *' });
    await sigla.fill('xyzw');
    ok((await sigla.inputValue()) === 'XYZ', 'a sigla digitada vira maiúscula e para em 3: XYZ');
    await janela(s).getByRole('textbox', { name: 'Nome do horário *' }).fill('Padaria Nova');
    ok((await sigla.inputValue()) === 'XYZ', 'sigla digitada à mão não acompanha mais o nome');
    await janela(s).getByRole('combobox', { name: 'Identificador' }).selectOption('icone').catch(async () => {
      await janela(s).getByRole('button', { name: 'Ícone', exact: true }).click();
    });
    ok((await janela(s).getByRole('textbox', { name: 'Até 3 caracteres *' }).count()) === 0 && (await janela(s).locator('.compras-icone-escolhido').count()) === 1, 'Ícone: a linha da sigla sai e entra a do ícone');
    const escolhido = janela(s).locator('.compras-icone-escolhido');
    ok((await escolhido.getAttribute('aria-label')) === 'Ícone: Relógio. Tocar para trocar', 'o ícone começa no Relógio');
    await escolhido.click();
    const opcoes = janela(s).locator('.compras-icone-painel .compras-icone-opcao');
    const nOpcoes = await opcoes.count();
    ok(nOpcoes > 1 && (await opcoes.first().getAttribute('aria-pressed')) === 'true', 'o painel mostra os ícones, com o escolhido marcado (' + nOpcoes + ')');
    const segundo = await opcoes.nth(1).getAttribute('aria-label');
    await opcoes.nth(1).click();
    ok((await escolhido.getAttribute('aria-label')) === 'Ícone: ' + segundo + '. Tocar para trocar' && (await janela(s).locator('.compras-icone-painel').isHidden()), 'escolher fecha o painel e troca o ícone: ' + segundo);
    await janela(s).locator('.account-status-switch').click();
    ok(limpo(await janela(s).locator('.account-status-text').textContent()) === 'Inativo', 'a chave da situação desliga');
    ok((await salvar(s)) === '', 'salvar com ícone');
    const iconeId = await s.evaluate(() => (window.CicluzBakeryIcons || [])[0]?.id || '');
    gravado = await lerChave(s);
    const esperadoIcone = JSON.parse(JSON.stringify(esperadoNovo));
    Object.assign(esperadoIcone.itens[3], { nome: 'Padaria Nova', identidade: { modo: 'icone', sigla: 'XYZ', icone: iconeId }, faixas: [{ id: 'fx-novo-2', nome: 'Manhã Cedo', dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '12:00' }, { id: 'fx-novo-3', nome: '', dias: ['6', 'feriado'], abre: '22:00', fecha: '01:30' }], ativo: false });
    ok(normalizar(gravado, idsConhecidos(V2)) === JSON.stringify(esperadoIcone), 'ícone gravado pelo id, a sigla fica guardada: ' + normalizar(gravado, idsConhecidos(V2)));
    ok((await linhas(s).filter({ hasText: 'Padaria Nova' }).locator('.compras-linha-icone svg').count()) === 1, 'a linha mostra o ícone');

    // Ponte: criarHorario (o "por código" dos caixas), nomearFaixasSemNome, novo(aoSalvar) e cartoesDasFaixas.
    const criar = await s.evaluate(() => {
      const HF = window.CicluzHorarioFuncionamento;
      return [
        HF.criarHorario({ nome: 'x' }),
        HF.criarHorario({ nome: 'Café  noturno' }),
        HF.criarHorario({ nome: 'Caixa Teste', faixas: [] }),
        HF.criarHorario({ nome: 'Caixa Teste', faixas: [{ dias: ['1'], abre: '6:00', fecha: '07:00' }] }),
        HF.criarHorario({ nome: 'Caixa Teste', faixas: [{ dias: ['1'], abre: '06:00', fecha: '12:00' }, { dias: ['1'], abre: '11:00', fecha: '13:00' }] }),
        HF.criarHorario({ id: 'hf-caixa-1M', nome: ' Caixa   Teste 1M ', faixas: [{ dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '14:00' }, { nome: '  Sábado comprido demais para caber no nome da faixa', dias: ['6'], abre: '06:00', fecha: '12:00' }] }),
        HF.criarHorario({ id: 'hf-caixa-1M', nome: 'Outro' }),
        HF.criarHorario({ id: 'hf-caixa-2T', nome: 'Caixa Teste 2T', sigla: 'c2t', faixas: [{ dias: ['feriado'], abre: '14:00', fecha: '22:00' }] }),
      ].map((r) => JSON.stringify(r));
    });
    ok(criar[0] === '{"ok":false,"erro":"Informe o nome do horário."}', 'criarHorario sem nome: ' + criar[0]);
    ok(criar[1] === '{"ok":false,"erro":"Já existe um horário com o nome \\"Café noturno\\"."}', 'criarHorario repetido: ' + criar[1]);
    ok(criar[2] === '{"ok":false,"erro":"Inclua pelo menos uma faixa de dias e horas."}', 'criarHorario sem faixa: ' + criar[2]);
    ok(criar[3] === '{"ok":false,"erro":"Faixa inválida."}', 'criarHorario com hora errada: ' + criar[3]);
    ok(criar[4] === '{"ok":false,"erro":"As faixas se cruzam em Segunda-feira."}', 'criarHorario com faixas que se cruzam: ' + criar[4]);
    ok(normalizar(criar[5]) === '{"ok":true,"item":{"id":"hf-caixa-1M","nome":"Caixa Teste 1M","identidade":{"modo":"sigla","sigla":"CAI","icone":"relogio"},"faixas":[{"id":"fx-novo-1","dias":["1","2","3","4","5"],"abre":"06:00","fecha":"14:00"},{"id":"fx-novo-2","nome":"Sábado comprido demais para ca","dias":["6"],"abre":"06:00","fecha":"12:00"}],"ativo":true},"jaExistia":false}', 'criarHorario cria: ' + criar[5]);
    ok(JSON.parse(criar[6]).jaExistia === true && JSON.parse(criar[6]).item.nome === 'Caixa Teste 1M', 'criarHorario com id que já existe devolve o que está lá');
    ok(normalizar(criar[7]) === '{"ok":true,"item":{"id":"hf-caixa-2T","nome":"Caixa Teste 2T","identidade":{"modo":"sigla","sigla":"C2T","icone":"relogio"},"faixas":[{"id":"fx-novo-1","dias":["feriado"],"abre":"14:00","fecha":"22:00"}],"ativo":true},"jaExistia":false}', 'criarHorario com sigla: ' + criar[7]);
    const nomear = await s.evaluate(() => {
      const HF = window.CicluzHorarioFuncionamento;
      const a = HF.nomearFaixasSemNome('hf-caixa-', (f) => (f.dias.includes('feriado') ? 'Feriado' : 'Normal'));
      const b = HF.nomearFaixasSemNome('hf-nada-', () => 'X');
      return [a, b];
    });
    ok(JSON.stringify(nomear) === '[2,0]', 'nomearFaixasSemNome conta os horários do prefixo: ' + JSON.stringify(nomear));
    gravado = await lerChave(s);
    const esperadoCaixas = JSON.parse(JSON.stringify(esperadoIcone));
    esperadoCaixas.itens.push(
      { id: 'hf-caixa-1M', nome: 'Caixa Teste 1M', identidade: { modo: 'sigla', sigla: 'CAI', icone: 'relogio' }, faixas: [{ id: 'fx-novo-4', dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '14:00', nome: 'Normal' }, { id: 'fx-novo-5', nome: 'Sábado comprido demais para ca', dias: ['6'], abre: '06:00', fecha: '12:00' }], ativo: true, criadoEm: '<agora>' },
      { id: 'hf-caixa-2T', nome: 'Caixa Teste 2T', identidade: { modo: 'sigla', sigla: 'C2T', icone: 'relogio' }, faixas: [{ id: 'fx-novo-6', dias: ['feriado'], abre: '14:00', fecha: '22:00', nome: 'Feriado' }], ativo: true, criadoEm: '<agora>' },
    );
    ok(normalizar(gravado, idsConhecidos(V2)) === JSON.stringify(esperadoCaixas), 'criarHorario e nomearFaixasSemNome gravam campo a campo: ' + normalizar(gravado, idsConhecidos(V2)));
    const cartoes = await s.evaluate(() => {
      const HF = window.CicluzHorarioFuncionamento;
      const c = HF.cartoesDasFaixas(HF.itens().find((x) => x.id === 'hf-teste-c'));
      const v = HF.cartoesDasFaixas(null);
      return { classe: c.className, legendas: [...c.querySelectorAll('legend')].map((x) => x.textContent), linhas: [...c.querySelectorAll('.compras-campo')].map((x) => x.textContent), marcados: [...c.querySelectorAll('[aria-pressed=true]')].map((x) => x.textContent).join(','), icones: c.querySelectorAll('.compras-campo-icone').length, vazio: v.className + ':' + v.childElementCount, html: c.outerHTML };
    });
    ok(cartoes.classe === 'compras-etapa' && cartoes.legendas.join('|') === 'Faixa 1' && cartoes.linhas.join('|') === 'Dias' + 'SegTerQuaQuiSexSábDomFer' + '|Abre às18:00|Fecha às02:00 (dia seguinte)' && cartoes.marcados === 'Sex,Sáb,Dom' && cartoes.icones === 3 && cartoes.vazio === 'compras-etapa:0', 'cartoesDasFaixas: ' + JSON.stringify({ ...cartoes, html: undefined }));
    guardar('cartoes-das-faixas.html', cartoes.html);
    // novo(aoSalvar): o "cria e volta" de VND - Grupos de Vendas.
    await s.evaluate(() => { window.__horarioSalvo = 'nada'; window.CicluzHorarioFuncionamento.novo((h) => { window.__horarioSalvo = h; }); });
    await janela(s).waitFor();
    ok(limpo(await janela(s).locator('h2').textContent()) === 'Novo horário de funcionamento', 'novo() abre o cadastro por cima');
    await janela(s).getByRole('textbox', { name: 'Nome do horário *' }).fill('Grupo Teste');
    await janela(s).getByRole('button', { name: 'Domingo', exact: true }).click();
    await janela(s).getByRole('textbox', { name: 'Abre às' }).fill('07:00');
    await janela(s).getByRole('textbox', { name: 'Fecha às' }).fill('11:00');
    ok((await salvar(s)) === '', 'salvar pelo novo()');
    const volta = await s.evaluate(() => JSON.stringify(window.__horarioSalvo));
    ok(normalizar(volta) === '{"id":"hf-novo-1","nome":"Grupo Teste","identidade":{"modo":"sigla","sigla":"GRU","icone":"relogio"},"faixas":[{"id":"fx-novo-2","nome":"","dias":["0"],"abre":"07:00","fecha":"11:00"}],"ativo":true,"criadoEm":"<agora>"}', 'novo(aoSalvar) devolve o horário gravado: ' + volta);
    await s.evaluate(() => { window.__cancelado = 'nada'; window.CicluzHorarioFuncionamento.novo((h) => { window.__cancelado = h; }); });
    await janela(s).waitFor();
    await janela(s).getByRole('button', { name: 'Cancelar' }).click();
    ok((await s.evaluate(() => window.__cancelado)) === 'nada', 'Cancelar no novo() não chama aoSalvar');

    // Enter no nome avança, não salva (o padrão das janelas).
    await titulo.click();
    await janela(s).waitFor();
    await janela(s).getByRole('textbox', { name: 'Nome do horário *' }).fill('Enter Teste');
    const antesEnter = await lerChave(s);
    await janela(s).getByRole('textbox', { name: 'Nome do horário *' }).press('Enter');
    await s.waitForTimeout(80);
    ok((await lerChave(s)) === antesEnter && (await janela(s).count()) === 1, 'Enter no nome não salva nem fecha');
    await janela(s).getByRole('button', { name: 'Cancelar' }).click();
    ok((await lerChave(s)) === antesEnter, 'Cancelar não grava');

    // O que a tela antiga gravou fica guardado para a tela nova provar que lê e regrava idêntico.
    const final = await lerChave(s);
    guardar('gravado-v2.json', final);
    if (process.env.GRAVAR_DADOS_HORARIO) {
      fs.mkdirSync(path.dirname(DADOS_DA_ANTIGA), { recursive: true });
      fs.writeFileSync(DADOS_DA_ANTIGA, final + '\n');
      console.log('gravado ' + DADOS_DA_ANTIGA);
    }

    // 320 / 390 / 1024, claro e escuro: sem rolagem lateral (a lista rola por dentro).
    for (const escuro of [false, true]) {
      await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
      for (const largura of [320, 390, 1024]) {
        await s.setViewportSize({ width: largura, height: 900 });
        await s.waitForTimeout(120);
        const sobra = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(sobra <= 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: lista sem rolagem lateral (sobra ${sobra})`);
        if (pasta) await s.screenshot({ path: `${pasta}/lista-${largura}-${escuro ? 'escuro' : 'claro'}.png`, fullPage: true });
        guardar(`lista-${largura}-${escuro ? 'escuro' : 'claro'}.html`, await htmlDe(tela(s)));
        await linhas(s).filter({ hasText: 'Loja Bairro' }).click();
        await janela(s).waitFor();
        await s.waitForTimeout(80);
        const sobraJ = await s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const cortes = await janela(s).evaluate((d) => d.scrollWidth - d.clientWidth);
        ok(sobraJ <= 0 && cortes <= 0, `${largura} px ${escuro ? 'escuro' : 'claro'}: janela sem rolagem lateral (sobra ${sobraJ}, janela ${cortes})`);
        if (pasta) await s.screenshot({ path: `${pasta}/janela-${largura}-${escuro ? 'escuro' : 'claro'}.png` });
        guardar(`janela-${largura}-${escuro ? 'escuro' : 'claro'}.html`, await htmlDe(janela(s)));
        await janela(s).getByRole('button', { name: 'Cancelar' }).click();
      }
    }
    await s.evaluate(() => document.body.classList.remove('dark-theme'));
    await ctx.close();
  }

  /* ================= 2. O que a tela antiga gravou: ler, mostrar, regravar idêntico ================= */
  if (fs.existsSync(DADOS_DA_ANTIGA)) {
    const daAntiga = fs.readFileSync(DADOS_DA_ANTIGA, 'utf8').trim();
    const { ctx, s } = await novaPagina({ [KEY]: daAntiga });
    ok((await lerChave(s)) === daAntiga, 'o que a tela antiga gravou fica intacto ao abrir o site');
    ok((await s.evaluate(() => JSON.stringify(window.CicluzHorarioFuncionamento.itens()))) === JSON.stringify(JSON.parse(daAntiga).itens), 'itens() devolve o que a tela antiga gravou');
    await abrirTela(s);
    const nomes = (await textoDasLinhas(s)).map((t) => t.split(' | ')[1]);
    ok(JSON.stringify(nomes) === '["Café Noturno","Caixa Teste 1M","Caixa Teste 2T","Grupo Teste","Loja Bairro","Antigo Centro","Padaria Nova"]', 'a lista mostra o que a tela antiga gravou: ' + JSON.stringify(nomes));
    const l = linhas(s).filter({ hasText: 'Caixa Teste 1M' });
    await l.locator('.account-action-toggle').click();
    await l.locator('.account-row-actions button[aria-label="Desativar Caixa Teste 1M"]').click();
    ok((await lerChave(s)) !== daAntiga, 'desativar grava');
    const l2 = linhas(s).filter({ hasText: 'Caixa Teste 1M' });
    await l2.locator('.account-action-toggle').click();
    await l2.locator('.account-row-actions button[aria-label="Ativar Caixa Teste 1M"]').click();
    ok((await lerChave(s)) === daAntiga, 'ativar de novo regrava exatamente o que a tela antiga tinha gravado (byte a byte)');
    // Editar e salvar um que já tem todas as faixas com nome: grava idêntico.
    await linhas(s).filter({ hasText: 'Loja Bairro' }).click();
    await janela(s).waitFor();
    ok((await salvar(s)) === '', 'salvar Loja Bairro sem mudar');
    ok((await lerChave(s)) === daAntiga, 'editar e salvar sem mudar regrava idêntico');
    await ctx.close();
  } else ok(false, 'falta ' + DADOS_DA_ANTIGA + ' (rode com GRAVAR_DADOS_HORARIO=1 contra a tela antiga)');

  /* ================= 3. Conversão v1 → v2 (uma vez só; a v1 fica guardada) ================= */
  {
    const v1 = JSON.stringify(V1);
    const { ctx, s } = await novaPagina({ [KEY_V1]: v1 });
    const v2 = await lerChave(s);
    ok((await lerChave(s, KEY_V1)) === v1, 'a v1 fica guardada como estava (cópia de segurança)');
    const esperado = '{"version":2,"convertidoDaV1Em":"<agora>","itens":['
      + '{"id":"hf-v1-a","nome":"Ção Teste","ativo":true,"criadoEm":"2026-11-25T09:00:00.000Z","identidade":{"modo":"sigla","sigla":"ÇÃO","icone":"relogio"},"faixas":[{"id":"fx-novo-1","dias":["1","2"],"abre":"06:00","fecha":"12:00"}]},'
      + '{"id":"hf-v1-b","nome":"b x","ativo":true,"criadoEm":"2026-11-25T09:30:00.000Z","identidade":{"modo":"sigla","sigla":"BX","icone":"relogio"},"faixas":[{"id":"fx-novo-2","dias":["feriado"],"abre":"22:00","fecha":"04:00"}]},'
      + '{"id":"hf-v1-c","nome":"Sem dias","ativo":false,"criadoEm":"2026-11-25T09:40:00.000Z","identidade":{"modo":"sigla","sigla":"SEM","icone":"relogio"},"faixas":[{"id":"fx-novo-3","dias":[],"abre":"07:00","fecha":"08:00"}]}]}';
    ok(normalizar(v2, idsConhecidos(V1)) === esperado, 'a v1 vira v2 ao abrir o site (sem abrir a tela), campo a campo: ' + v2);
    ok(/"convertidoDaV1Em":"2026-12-12T/.test(v2), 'convertidoDaV1Em é a hora da conversão');
    guardar('convertido-v1.json', v2);
    await s.reload();
    await s.waitForFunction(() => window.CicluzHorarioFuncionamento && document.readyState === 'complete');
    ok((await lerChave(s)) === v2 && (await lerChave(s, KEY_V1)) === v1, 'recarregar não converte de novo (a v2 já existe)');
    await abrirTela(s);
    ok(JSON.stringify((await textoDasLinhas(s)).map((t) => t.split(' | ').slice(0, 4).join(' | '))) === JSON.stringify(['BX | b x | Feriado 22:00–04:00 (dia seguinte) | Ativo', 'ÇÃO | Ção Teste | Seg, Ter 06:00–12:00 | Ativo', 'SEM | Sem dias | — 07:00–08:00 | Inativo']), 'a lista mostra os convertidos: ' + JSON.stringify(await textoDasLinhas(s)));
    await ctx.close();
  }

  /* ================= 4. Com v2 e v1, vale a v2 (nada é convertido) ================= */
  {
    const v1 = JSON.stringify(V1);
    const v2 = JSON.stringify(V2);
    const { ctx, s } = await novaPagina({ [KEY_V1]: v1, [KEY]: v2 });
    ok((await lerChave(s)) === v2 && (await lerChave(s, KEY_V1)) === v1, 'com a v2 gravada, a v1 não é convertida de novo');
    await ctx.close();
  }

  /* ================= 5. Leitura que falha: nada é tocado ================= */
  for (const [nome, semente] of [
    ['v2 que não é JSON', { [KEY]: '{quebrado' }],
    ['v2 de outra versão', { [KEY]: '{"version":3,"itens":[]}' }],
    ['v1 de outra versão', { [KEY_V1]: '{"version":7,"itens":[]}' }],
  ]) {
    const { ctx, s } = await novaPagina(semente);
    await abrirTela(s);
    ok(await textoDoVazio(s) === 'Não foi possível ler os horários guardados neste aparelho. Nada foi alterado. Recarregue a página; se continuar, avise o administrador.', nome + ': a lista avisa que não leu');
    const r = await s.evaluate(() => {
      const HF = window.CicluzHorarioFuncionamento;
      return [JSON.stringify(HF.itens()), JSON.stringify(HF.criarHorario({ nome: 'Teste Falha', faixas: [{ dias: ['1'], abre: '06:00', fecha: '07:00' }] })), HF.nomearFaixasSemNome('hf-', () => 'X')];
    });
    ok(r[0] === '[]' && r[1] === '{"ok":false,"erro":"Não foi possível salvar neste aparelho."}' && r[2] === 0, nome + ': a ponte não grava nada: ' + JSON.stringify(r));
    await tela(s).locator('.compras-titulo-botao').click();
    await janela(s).waitFor();
    await janela(s).getByRole('textbox', { name: 'Nome do horário *' }).fill('Teste Falha');
    await janela(s).getByRole('button', { name: 'Segunda-feira', exact: true }).click();
    await janela(s).getByRole('textbox', { name: 'Abre às' }).fill('06:00');
    await janela(s).getByRole('textbox', { name: 'Fecha às' }).fill('07:00');
    ok((await salvar(s)) === 'Não foi possível salvar neste aparelho. Nada foi alterado.', nome + ': salvar avisa e não grava');
    const depois = await s.evaluate(() => [localStorage.getItem('cicluz-horarios-funcionamento-v2'), localStorage.getItem('cicluz-horarios-funcionamento-v1')]);
    ok(depois[0] === (semente[KEY] ?? null) && depois[1] === (semente[KEY_V1] ?? null), nome + ': o aparelho fica como estava');
    await ctx.close();
  }

  /* ================= 6. Aparelho vazio ================= */
  {
    const { ctx, s } = await novaPagina({});
    await abrirTela(s);
    ok(await textoDoVazio(s) === 'Nenhum horário cadastrado. Use "Novo Horário" para cadastrar, por exemplo, "Loja Centro" com Seg a Sex, Sábado e Feriado em faixas separadas.', 'sem horários: o convite para cadastrar');
    ok(limpo(await tela(s).locator('.compras-secao-ponta .compras-contagem').textContent()) === '0', 'a ponta conta 0');
    ok((await lerChave(s)) === null, 'abrir a tela vazia não grava nada');
    // O + do cabeçalho (o mesmo do menu rápido) abre o novo.
    await s.evaluate(() => document.querySelector('#vnd-horario-funcionamento .head button.header-add-circle[aria-label="Novo horário"]').click());
    await janela(s).waitFor();
    ok(limpo(await janela(s).locator('h2').textContent()) === 'Novo horário de funcionamento', 'o + do cabeçalho abre o novo');
    await janela(s).getByRole('button', { name: 'Cancelar' }).click();
    guardar('vazio.html', await htmlDe(tela(s).locator('.content')));
    await ctx.close();
  }

  /* ================= 7. VND - Grupos de Vendas › subgrupo (groups.js): escolha, selo, cartões das faixas e o "cria e volta" ================= */
  {
    const um = { version: 2, itens: [{ id: 'hf-teste', nome: 'Horário Teste', identidade: { modo: 'sigla', sigla: 'HT', icone: 'relogio' }, faixas: [{ id: 'fx-1', nome: 'Normal', dias: ['1', '2', '3', '4', '5'], abre: '06:00', fecha: '13:30' }, { id: 'fx-2', dias: ['6'], abre: '22:00', fecha: '02:00' }], ativo: true }] };
    const { ctx, s } = await novaPagina({ [KEY]: JSON.stringify(um) });
    await s.evaluate(() => {
      const g = financialGroups.vendas[0];
      g.children[0].horarioId = 'hf-teste';
      showTiGroup('vendas');
      document.querySelector('#sector-view [data-id="' + g.id + '"] .financial-expand')?.click();
      document.querySelector('#sector-view [data-id="' + g.children[0].id + '"]').click();
    });
    await s.waitForFunction(() => [...document.querySelectorAll('#sector-view fieldset.compras-fieldset > legend')].some((x) => x.textContent === 'Horário de funcionamento'));
    const ler = () => s.evaluate(() => {
      const sec = [...document.querySelectorAll('#sector-view fieldset.compras-fieldset')].find((x) => x.querySelector(':scope > legend')?.textContent === 'Horário de funcionamento');
      return {
        selo: sec.querySelector('.compras-escolha-resumo .compras-hier-icone')?.innerHTML,
        resumo: [...sec.querySelectorAll('.compras-escolha-resumo .compras-hier-texto > *')].map((x) => x.textContent).join(' | '),
        legendas: [...sec.querySelectorAll(':scope .compras-etapa legend')].map((x) => x.textContent).join('|'),
        linhas: [...sec.querySelectorAll(':scope .compras-etapa .compras-campo')].map((x) => x.textContent).join('|'),
        icones: sec.querySelectorAll(':scope .compras-etapa .compras-campo .compras-campo-icone').length, /* só os das faixas: a linha da escolha ganhou ícone no padrão de referência (14/12/2026); :scope porque o corpo do grupo também é .compras-etapa (24/12/2026) */
        html: sec.outerHTML,
      };
    });
    let g = await ler();
    ok(g.selo === '<span class="sigla-text">HT</span>' && g.resumo === 'Horário Teste | Seg a Sex 06:00–13:30 · Sáb 22:00–02:00 (dia seguinte)', 'groups.js mostra o horário do subgrupo com o selo e as faixas: ' + JSON.stringify([g.selo, g.resumo]));
    ok(g.legendas === 'Normal|Faixa 2' && g.linhas === 'DiasSegTerQuaQuiSexSábDomFer|Abre às06:00|Fecha às13:30|DiasSegTerQuaQuiSexSábDomFer|Abre às22:00|Fecha às02:00 (dia seguinte)' && g.icones === 6, 'groups.js mostra as faixas em cartões (cartoesDasFaixas): ' + JSON.stringify([g.legendas, g.linhas, g.icones]));
    guardar('groups-horario.html', g.html);
    await s.evaluate(() => [...document.querySelectorAll('#sector-view .compras-adicionar-item')].find((b) => b.getAttribute('aria-label') === 'Novo horário').click());
    await janela(s).waitFor();
    ok(limpo(await janela(s).locator('h2').textContent()) === 'Novo horário de funcionamento', 'o "Novo horário" de groups.js abre o cadastro por cima');
    await janela(s).getByRole('textbox', { name: 'Nome do horário *' }).fill('Grupo Novo');
    await janela(s).getByRole('button', { name: 'Domingo', exact: true }).click();
    await janela(s).getByRole('textbox', { name: 'Abre às' }).fill('08:00');
    await janela(s).getByRole('textbox', { name: 'Fecha às' }).fill('12:00');
    ok((await salvar(s)) === '' && (await janela(s).count()) === 0, 'salvar o novo pela tela de grupos');
    g = await ler();
    ok(g.selo === '<span class="sigla-text">GRU</span>' && g.resumo === 'Grupo Novo | Dom 08:00–12:00' && g.legendas === 'Faixa 1', 'o horário novo volta já escolhido no subgrupo, com os cartões: ' + JSON.stringify([g.selo, g.resumo, g.legendas]));
    const gravadoG = JSON.parse(await lerChave(s));
    ok(gravadoG.itens.length === 2 && JSON.stringify(gravadoG.itens[0]) === JSON.stringify(um.itens[0]) && gravadoG.itens[1].nome === 'Grupo Novo', 'o horário que já estava fica idêntico; o novo entra depois');
    await ctx.close();
  }

  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`${verificacoes} verificações. ` + (falhas ? `${falhas} falha(s).` : 'Tudo certo.'));
process.exit(falhas ? 1 : 0);
