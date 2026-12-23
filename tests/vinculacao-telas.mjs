// DES - Vinculação Rápida (22/12/2026): as tabelas cargo × uniforme, EPI, risco e exame, no lugar do quadro que ficava em DES - Tipos de
// Uniforme. Confere: o cartão do menu; preencher, desfazer e aplicar a coluna aos cargos à mostra; um Salvar para as quatro abas, com o
// corpo certo em cada rota; a confirmação antes de tirar risco; o EPI que o PGR pede; outro aparelho que gravou antes (relê e mantém o que
// foi marcado); falha numa rota sem perder a mudança; mudança que fica ao sair e voltar; "Editar" de Tipos de Uniforme e o Voltar; quem só
// vê; as setas do teclado; 390/768/1024/1440, claro e escuro, sem rolagem para o lado e sem erro de JavaScript. API FINGIDA, dados
// fictícios (as regras do servidor: servidor/tests/integracao/dp-pgr.test.ts e dp-exames-cargo.test.ts).
// Uso: node tests/vinculacao-telas.mjs [pasta-dos-prints]
import fs from 'node:fs';
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';
import { fingirTiposDeExame } from './tipos-exame-fingido.mjs';

const prints = process.argv[2] || '';
if (prints) fs.mkdirSync(prints, { recursive: true });
const HOJE = new Date().toISOString().slice(0, 10);
const TIPOS = [
  { id: 'uni-01', name: 'LOJA/ATENDIMENTO - BONÉ UC', category: 'Boné ou Touca', family: 'LOJA/ATENDIMENTO', active: true },
  { id: 'uni-05', name: 'LOJA/ATENDIMENTO - CAMISA M', category: 'Camisa', family: 'LOJA/ATENDIMENTO', active: true },
  { id: 'uni-13', name: 'PRODUÇÃO - AVENTAL', category: 'Avental', family: 'PRODUÇÃO', active: true },
  { id: 'uni-60', name: 'EPI - LUVA TÉRMICA', category: 'EPI', family: 'EPI', active: true },
  { id: 'uni-61', name: 'EPI - ÓCULOS DE PROTEÇÃO', category: 'EPI', family: 'EPI', active: true },
];

// ---------- Servidor fingido ----------
const uni = { pecas: [], cargos: [{ cargoChave: 'ref:0', cargoNome: 'FAXINEIRO', itens: [{ pecaId: 'uni-05', quantidade: 2 }], versao: 1 }], movimentos: [], compras: [] };
const pgr = {
  cargos: [], componentes: [], usos: [], epis: TIPOS.filter((t) => t.category === 'EPI').map((t) => ({ id: t.id, nome: t.name })),
  riscos: [
    { id: 'r1', cargoChave: 'ref:0', tipo: 'acidente', perigo: 'Piso molhado', nivel: 'medio', componenteId: null, medidas: 'Calçado fechado', epiPecas: [], versao: 1 },
    { id: 'r2', cargoChave: 'ref:1', tipo: 'fisico', perigo: 'Calor do forno', nivel: 'alto', componenteId: null, medidas: 'Pausas', epiPecas: ['uni-60'], versao: 1 },
  ],
};
let exames = [{ cargoChave: 'ref:0', periodicidadeMeses: 12, complementares: ['Audiometria'], observacao: 'PCMSO fictício', versao: 1, atualizadoEm: '' }];
const pedidos = [];
const cfg = { edita: true, foraExames: false, conflitoRisco: false };
const erro = (status, code, title) => [status, { title, status, code }];
const certo = (data) => [200, { ok: true, data }];
let n = 10;
function atender(metodo, caminho, corpo) {
  if (metodo !== 'GET') pedidos.push({ metodo, caminho, corpo });
  if (caminho === '/api/dp/uniformes') return certo({ hoje: HOJE, podeEditar: cfg.edita, ...uni });
  if (caminho === '/api/dp/uniformes/cargos') {
    for (const c of corpo.cargos) uni.cargos = [...uni.cargos.filter((x) => x.cargoChave !== c.cargoChave), { ...c, versao: (c.versao || 0) + 1 }];
    return certo({ hoje: HOJE, podeEditar: true, ...uni });
  }
  if (caminho === '/api/dp/pgr' && metodo === 'GET' && cfg.foraPgr) return erro(503, 'FORA', 'O PGR não respondeu.');
  if (caminho === '/api/dp/pgr' && metodo === 'GET') return certo({ ...pgr, podeEditar: cfg.edita });
  if (caminho === '/api/dp/pgr/riscos' && metodo === 'PUT') {
    if (cfg.conflitoRisco) {
      cfg.conflitoRisco = false;
      pgr.riscos.find((r) => r.id === 'r2').versao++;
      return erro(409, 'DP_PGR_VERSAO', 'Outro aparelho mudou este risco agora.');
    }
    if (corpo.gravar.some((r) => !r.id && pgr.riscos.some((x) => x.cargoChave === r.cargoChave && x.perigo === r.perigo))) return erro(409, 'DP_PGR_RISCO_REPETIDO', 'O cargo já tem o risco.');
    for (const x of corpo.excluir) pgr.riscos = pgr.riscos.filter((r) => r.id !== x.id);
    for (const { id, versao, ...r } of corpo.gravar) {
      pgr.riscos = id ? pgr.riscos.map((x) => (x.id === id ? { ...r, id, versao: versao + 1 } : x)) : [...pgr.riscos, { ...r, id: 'r' + ++n, versao: 1 }];
    }
    // A resposta se perde no caminho, mas o servidor gravou.
    if (cfg.perdeResposta) { cfg.perdeResposta = false; return erro(502, 'FORA', 'O servidor não respondeu.'); }
    return certo({ ...pgr, podeEditar: true });
  }
  if (caminho === '/api/dp/exames-cargo') {
    if (metodo === 'PUT') {
      if (cfg.foraExames) return erro(503, 'FORA', 'O servidor não respondeu.');
      for (const c of corpo.cargos) exames = [...exames.filter((x) => x.cargoChave !== c.cargoChave), { ...c, versao: (c.versao || 0) + 1, atualizadoEm: '' }];
    }
    return certo({ hoje: HOJE, avisoDias: 30, cargos: exames, postos: [] });
  }
  return erro(404, 'NOT_FOUND', 'Rota não fingida: ' + caminho);
}
const ultimo = (caminho) => [...pedidos].reverse().find((p) => p.caminho === caminho)?.corpo;

let falhas = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${msg}`);
  if (!cond) falhas++;
};
const json = (r, status, corpo) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
const tipos = fingirTiposDeExame();

const navegador = await abrirNavegador();
const site = await iniciar();
const erros = [];
try {
  const ctx = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(([s, t]) => {
    sessionStorage.setItem('cicluz-sync-aba', s);
    localStorage.setItem('cicluz-uniformes-tipos-v1', t);
  }, [JSON.stringify(SESSAO_LOCAL), JSON.stringify({ version: 1, tipos: TIPOS })]);
  const s = await ctx.newPage();
  s.setDefaultTimeout(15000);
  s.on('pageerror', (e) => erros.push(e.message));
  await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await s.route('**/api/dp/postos', (r) => json(r, 200, { ok: true, data: { lugares: [], postos: [], situacao: { assunto: 'locais', situacao: 'ok', mensagem: null } } }));
  await s.route('**/api/dp/colaboradores', (r) => json(r, 200, { ok: true, data: { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores: [] } }));
  await s.route(/\/api\/dp\/(uniformes|pgr|exames-cargo)/, (r) => {
    const req = r.request();
    return json(r, ...atender(req.method(), new URL(req.url()).pathname, req.postData() ? req.postDataJSON() : null));
  });
  await tipos.ligar(s);
  await s.goto(site.url, { waitUntil: 'load' });
  await s.waitForFunction(() => window.showQuickLink && window.CicluzUniformStore?.carregado());
  const semMenu = () => s.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu')?.click(); });
  const abrir = async (f, o) => { await semMenu(); await s.evaluate(([nome, op]) => window[nome](op), [f, o]); };
  const foto = (nome) => (prints ? s.screenshot({ path: `${prints}/${nome}.png` }) : null);
  const nomes = await s.evaluate(() => jobsCurrent().filter((e) => ['ref:0', 'ref:1', 'ref:2'].includes(e.key)).map((e) => e.j.nome));
  const [c0, c1, c2] = nomes;

  // 1. O cartão do menu e a primeira aba.
  await semMenu();
  await s.evaluate(() => menuBack(2, 'Cadastros Geral Colaboradores')());
  await s.getByText('DES - Vinculação Rápida', { exact: true }).filter({ visible: true }).first().click();
  const tela = s.locator('#quick-link-view');
  const aba = (nome) => tela.getByRole('tab', { name: new RegExp('^' + nome) });
  const salvar = tela.getByRole('button', { name: 'Salvar', exact: true }).last();
  const cel = (item, cargo, fim) => tela.getByLabel(`${item} — ${cargo}${fim}`);
  const boneDe = (c) => cel('LOJA/ATENDIMENTO - BONÉ UC', c, ': quantidade');
  await boneDe(c0).waitFor();
  ok(/Saídas · Despesas\s*\/\s*Cadastros Geral Colaboradores\s*\/\s*DES - Vinculação Rápida/.test(await s.locator('#crumb').innerText()), 'o cartão abre a tela, em Gestão de Pessoas / Cadastros');
  ok(await cel('LOJA/ATENDIMENTO - CAMISA M', c0, ': quantidade').inputValue() === '2', 'a tabela mostra o que já estava gravado');
  ok(await tela.locator('thead th.matriz-cargo').count() === 3, 'as colunas do uniforme são as peças que não são EPI');
  ok(await salvar.isDisabled(), 'sem mudança, Salvar fica desligado');

  // 2. Preencher, desfazer, letra fora de 0 a 3, setas.
  await boneDe(c0).fill('7');
  ok(await boneDe(c0).inputValue() === '', 'só aceita de 0 a 3');
  await boneDe(c0).fill('1');
  ok(await aba('Cargo × Uniforme \\(1\\)').count() === 1 && await tela.getByText('1 célula mudada, falta salvar.').isVisible(), 'a aba e o rodapé contam a mudança');
  await boneDe(c0).fill('');
  ok(await salvar.isDisabled(), 'voltar ao que estava gravado deixa de ser mudança');
  await boneDe(c0).focus();
  await s.keyboard.press('ArrowRight');
  ok(await cel('LOJA/ATENDIMENTO - CAMISA M', c0, ': quantidade').evaluate((x) => x === document.activeElement), 'a seta anda para a célula do lado');
  await foto('uniforme-1280');

  // 3. A coluna inteira, só nos cargos à mostra.
  const busca = tela.getByRole('searchbox', { name: 'Buscar cargo', includeHidden: true });
  await tela.getByRole('button', { name: 'Abrir busca: Buscar cargo' }).click();
  await busca.fill(c0);
  const mostra = await tela.locator('tbody tr').count();
  await tela.getByRole('button', { name: /BONÉ UC: aplicar a vários cargos/ }).click();
  const jan = s.locator('dialog[open]');
  await jan.getByLabel('O que aplicar').selectOption('2');
  await foto('aplicar-1280');
  await jan.getByRole('button', { name: 'Aplicar', exact: true }).first().click();
  await jan.waitFor({ state: 'detached' });
  ok(await tela.getByText(new RegExp('Mostrando ' + mostra + ' de ')).isVisible(), 'a tela diz quantos cargos o filtro mostra');
  await tela.getByRole('button', { name: 'Ver todos' }).click();
  ok(await boneDe(c0).inputValue() === '2' && await tela.locator('td.matriz-mudou').count() === mostra, `aplicar vale só para os cargos à mostra (${mostra})`);

  // 4. EPI: o que o PGR pede.
  await aba('Cargo × EPI').click();
  const luva = cel('EPI - LUVA TÉRMICA', c1, '. O PGR pede: Calor do forno: quantidade');
  ok(await luva.count() === 1 && await tela.locator('td.matriz-pede').count() === 1, 'o EPI pedido pelo PGR e sem quantidade fica marcado');
  await foto('epi-1280');
  await luva.fill('1');
  ok(await tela.locator('td.matriz-pede').count() === 0, 'com a quantidade, deixa de pedir');

  // 5. Risco e exame; um Salvar para tudo, com a confirmação do que sai.
  await aba('Cargo × Risco').click();
  await cel('Acidente: Piso molhado', c0, ': nível').selectOption('');
  await cel('Acidente: Piso molhado', c1, ': nível').selectOption('baixo');
  await cel('Físico: Calor do forno', c1, ': nível').selectOption('muito_alto');
  await foto('risco-1280');
  await aba('Cargo × Exame').click();
  await cel('Audiometria', c0, '').uncheck();
  await cel('Hemograma', c2, '').check();
  await foto('exame-1280');
  await salvar.click();
  await jan.getByText('Piso molhado, de ' + c0).waitFor();
  ok(pedidos.length === 0, 'antes de tirar um risco, mostra a lista e não grava nada');
  await foto('tirar-1280');
  await jan.getByRole('button', { name: 'Cancelar' }).first().click();
  await jan.waitFor({ state: 'detached' });
  ok(pedidos.length === 0 && !(await salvar.isDisabled()), 'cancelar a confirmação não grava e mantém as mudanças');
  await salvar.click();
  await jan.getByRole('button', { name: 'Tirar e salvar' }).first().click();
  await tela.getByText('Salvo: Uniforme e EPI, Riscos, Exames.').waitFor();
  const u = ultimo('/api/dp/uniformes/cargos').cargos;
  const u0 = u.find((c) => c.cargoChave === 'ref:0');
  ok(u0.versao === 1 && u0.itens.map((i) => i.pecaId + i.quantidade).sort().join() === 'uni-012,uni-052', 'uniforme: o cargo vai com a versão, a peça nova e a que já estava');
  ok(u.find((c) => c.cargoChave === 'ref:1').itens.some((i) => i.pecaId === 'uni-60' && i.quantidade === 1), 'EPI e uniforme vão juntos, numa gravação só');
  ok(pedidos.filter((p) => p.caminho.startsWith('/api/dp/uniformes')).length === 1, 'uma chamada só para uniforme e EPI');
  const rr = ultimo('/api/dp/pgr/riscos');
  ok(rr.excluir.length === 1 && rr.excluir[0].id === 'r1' && rr.excluir[0].versao === 1, 'risco: o que saiu vai em excluir, com a versão');
  const novo = rr.gravar.find((r) => r.id === null);
  ok(novo.cargoChave === 'ref:1' && novo.perigo === 'Piso molhado' && novo.medidas === 'Calçado fechado' && novo.nivel === 'baixo', 'risco: o cargo novo leva as medidas que o perigo já tinha');
  ok(rr.gravar.find((r) => r.id === 'r2').nivel === 'muito_alto' && rr.gravar.find((r) => r.id === 'r2').medidas === 'Pausas', 'risco: mudar o nível mantém as medidas');
  const ex = ultimo('/api/dp/exames-cargo').cargos;
  ok(JSON.stringify(ex.find((c) => c.cargoChave === 'ref:0')) === JSON.stringify({ cargoChave: 'ref:0', periodicidadeMeses: 12, complementares: [], observacao: 'PCMSO fictício', versao: 1 }), 'exame: tira o exame e mantém o periódico e a observação');
  ok(ex.find((c) => c.cargoChave === 'ref:2').complementares.join() === 'Hemograma' && ex.length === 2, 'exame: só os cargos que mudaram');
  ok(await salvar.isDisabled() && await tela.locator('td.matriz-mudou').count() === 0, 'depois de salvar, nada fica por salvar');

  // 6. A mudança aparece na tela de origem.
  await abrir('showUniformTypes');
  const ti = s.locator('#uniform-types-view');
  await ti.getByRole('group', { name: 'Uniforme por cargo' }).waitFor();
  ok(/BONÉ/.test(await ti.getByRole('group', { name: 'Uniforme por cargo' }).innerText()), 'Tipos de Uniforme já mostra a peça nova do cargo');
  ok(await ti.getByRole('button', { name: /Vínculo|quantidade de peças/ }).count() === 0, 'o quadro antigo saiu de Tipos de Uniforme');
  await ti.getByRole('button', { name: /^Editar o uniforme de/ }).first().click();
  await tela.locator('tbody tr').first().waitFor();
  ok(await aba('Cargo × Uniforme').getAttribute('aria-selected') === 'true' && (await busca.inputValue()) !== '' && await tela.getByRole('button', { name: 'Ver todos' }).isVisible() && await tela.locator('tbody tr').count() >= 1, 'Editar abre a Vinculação Rápida já no cargo');
  await tela.locator('[aria-label="Voltar"]:visible').first().click().catch(() => s.locator('[aria-label="Voltar"]:visible').first().click());
  ok(await ti.evaluate((v) => v.classList.contains('show')), 'o Voltar leva de volta para Tipos de Uniforme');

  // 7. Outro aparelho gravou antes; e uma rota fora do ar.
  await abrir('showQuickLink', { aba: 'risco', busca: '' });
  const calor = cel('Físico: Calor do forno', c1, ': nível');
  await calor.waitFor();
  await calor.selectOption('medio');
  cfg.conflitoRisco = true;
  await salvar.click();
  await tela.getByText(/Riscos: Outro aparelho mudou este risco agora\. Os dados foram relidos/).waitFor();
  ok(await calor.inputValue() === 'medio' && !(await salvar.isDisabled()), 'conflito: relê e mantém o que foi marcado');
  await salvar.click();
  await tela.getByText('Salvo: Riscos.').waitFor();
  ok(ultimo('/api/dp/pgr/riscos').gravar[0].versao === 3, 'salvar de novo usa a versão relida');
  const calor2 = cel('Físico: Calor do forno', c2, ': nível');
  await calor2.selectOption('baixo');
  cfg.perdeResposta = true;
  await salvar.click();
  await tela.getByText('Riscos: O servidor não respondeu.').waitFor();
  await salvar.click();
  await tela.getByText(/já tem o risco/).waitFor();
  ok(pgr.riscos.filter((r) => r.cargoChave === 'ref:2').length === 1 && await salvar.isDisabled(), 'a resposta se perdeu: salvar de novo não repete o risco e a tela fica certa');
  cfg.foraExames = true;
  await boneDe(c2).waitFor({ state: 'detached' }).catch(() => {});
  await aba('Cargo × Uniforme').click();
  await boneDe(c2).fill('1');
  await aba('Cargo × Exame').click();
  await cel('Glicemia', c2, '').check();
  await salvar.click();
  await tela.getByText('Exames: O servidor não respondeu.').waitFor();
  ok(await tela.getByText('Salvo: Uniforme e EPI.').isVisible() && await cel('Glicemia', c2, '').isChecked() && await tela.getByText('1 célula mudada, falta salvar.').isVisible(), 'uma rota falha: a outra fica salva e a mudança que faltou continua');
  cfg.foraExames = false;

  // 8. Sair e voltar mantém; Cancelar descarta com confirmação.
  await abrir('showUniformTypes');
  await abrir('showQuickLink');
  ok(await tela.getByText('As mudanças que você deixou por salvar continuam aqui.').isVisible() && await cel('Glicemia', c2, '').isChecked(), 'sair e voltar mantém a mudança por salvar');
  await tela.getByRole('button', { name: 'Cancelar', exact: true }).last().click();
  await jan.getByRole('button', { name: 'Descartar' }).first().click();
  await tela.getByText('Mudanças descartadas.').waitFor();
  ok(!(await cel('Glicemia', c2, '').isChecked()), 'Cancelar volta ao que estava gravado');

  // Um dos três lugares fora do ar: a aba dele avisa, as outras funcionam e Salvar não trava.
  cfg.foraPgr = true;
  await abrir('showQuickLink', { aba: 'risco' });
  await tela.getByText('O PGR não respondeu.').waitFor();
  await aba('Cargo × Exame').click();
  await cel('Glicemia', c2, '').check();
  await salvar.click();
  await tela.getByText('Salvo: Exames.').waitFor();
  ok(await salvar.isDisabled(), 'com o PGR fora do ar, os exames gravam e a tela não fica presa em Salvando');
  cfg.foraPgr = false;
  await abrir('showQuickLink', { aba: 'risco' });
  await calor2.waitFor();

  // Teclado: o foco se vê na célula e não para atrás do cabeçalho; tela baixa (zoom) mostra as linhas.
  await aba('Cargo × Exame').click();
  const foco = await tela.locator('tbody').evaluate(async (corpo) => {
    const caixa = corpo.closest('.shell-table-scroll'), linhas = corpo.rows;
    caixa.scrollTop = 400;
    const alvo = linhas[9].cells[1].querySelector('input');
    alvo.focus();
    alvo.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    for (let i = 0; i < 6; i++) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    const r = document.activeElement.getBoundingClientRect(), topo = corpo.previousElementSibling.rows[1].getBoundingClientRect().bottom;
    return { livre: r.top >= topo - 2, linha: document.activeElement.closest('tr').sectionRowIndex };
  });
  ok(foco.livre && foco.linha === 2, 'a seta para cima não deixa o foco atrás do cabeçalho preso');
  await s.keyboard.press('ArrowRight');
  ok(await s.evaluate(() => getComputedStyle(document.activeElement.closest('td')).outlineWidth) === '3px', 'a célula com foco tem o anel à vista');
  await s.setViewportSize({ width: 640, height: 400 });
  ok(await tela.locator('.shell-table-scroll:visible').evaluate((c) => c.clientHeight >= c.scrollHeight - 20), 'tela baixa ou zoom: a tabela aparece inteira');
  await s.setViewportSize({ width: 1280, height: 900 });

  // 9. Larguras e temas, nas quatro abas.
  const sobra = () => s.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  for (const escuro of [false, true]) {
    await s.evaluate((e) => document.body.classList.toggle('dark-theme', e), escuro);
    for (const largura of [390, 768, 1024, 1440]) {
      await s.setViewportSize({ width: largura, height: largura < 500 ? 844 : 900 });
      await semMenu();
      const ruins = [];
      for (const k of ['Uniforme', 'EPI', 'Risco', 'Exame']) {
        await aba('Cargo × ' + k).click();
        if ((await sobra()) > 0) ruins.push(k);
        // O nome do cargo fica preso ao rolar a tabela para o lado.
        const presa = await tela.locator('.shell-table-scroll:visible').evaluate((c) => { c.scrollLeft = 200; const r = Math.abs(c.querySelector('tbody th').getBoundingClientRect().left - c.getBoundingClientRect().left) < 3; c.scrollLeft = 0; return r; });
        if (!presa) ruins.push(k + ': nome do cargo solto');
        // O nível cabe na célula, e a marca do exame é uma só: o quadrado do site não aparece por baixo dela.
        const feias = await tela.locator('tbody').evaluate((corpo) => {
          const regua = document.createElement('canvas').getContext('2d'), lista = corpo.querySelector('select'), marca = corpo.querySelector('.matriz-marca');
          const saida = [];
          if (lista) {
            const cs = getComputedStyle(lista);
            regua.font = '700 ' + cs.fontSize + ' ' + cs.fontFamily;
            const maior = Math.max(...[...lista.options].map((o) => regua.measureText(o.text).width));
            if (maior > lista.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) saida.push('nível cortado');
          }
          for (const m of marca ? [marca, corpo.querySelector('.matriz-marca:checked')].filter(Boolean) : []) {
            const cs = getComputedStyle(m);
            if (cs.borderTopWidth !== '0px' || cs.backgroundImage !== 'none' || m.offsetWidth < 40) saida.push('marca dupla');
          }
          return saida;
        });
        if (feias.length) ruins.push(k + ': ' + feias.join());
        if (largura === 390 || largura === 1440) await foto(`${k}-${largura}-${escuro ? 'escuro' : 'claro'}`);
      }
      ok(!ruins.length, `${largura}px ${escuro ? 'escuro' : 'claro'}: sem rolagem para o lado, com o cargo preso` + (ruins.length ? ': ' + ruins.join() : ''));
    }
  }

  // 10. Quem só vê.
  cfg.edita = false;
  await s.setViewportSize({ width: 1280, height: 900 });
  await abrir('showQuickLink', { aba: 'uniforme' });
  await tela.getByText(/Você pode ver, mas não mudar/).waitFor();
  ok(await boneDe(c0).isDisabled(), 'quem só vê não muda a célula');

  await ctx.close();
  ok(erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
} catch (e) {
  console.error(e);
  falhas++;
} finally {
  await navegador.close();
  site.servidor.close();
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
process.exit(falhas ? 1 : 0);
