// Lançamentos no padrão de referência (Rodrigo, 14/12/2026): Nova Mercadoria, Nova Despesa, Nova Retirada (dist/lancamentos/lancamentos.js)
// e Nova Transferência (dist/transferencias/transferencias.js), no navegador, em 320/390/1024, claro e escuro. Confere:
//  A. o cartão BRANCO do valor: colado na faixa de 60 do cabeçalho, a 12 das laterais, canto 30; o valor em 700 24/36;
//  B. a calculadora dentro do cartão: 16 teclas de 36 de altura (72 de largura; 54 até 359 de tela), 6 entre elas, ponta de 18;
//     Notas e Moedas desmarcadas ao abrir; e a CONTA, que não mudou (1, 2, 5, 0 e "=" dão R$ 12,50);
//  C. os quadros: compras-fieldset a 12 das laterais, canto 30, título 700 14 px a 12; linhas de 60; chave 84 × 24 (Rodrigo, 16/12/2026); rodapé padrão;
//  D. o quadro "Anexar" é o primeiro depois do valor (a Retirada não tem anexos), com o botão Foto (126 × 36, acao-com-circulo) na linha do
//     título, à direita; a foto entra na lista de anexos, o aviso neutro aparece e NENHUM campo é preenchido (não há leitura por IA: P-66);
//  E. a data e o "Outros anexos" abrem na FOLHA que sobe de baixo (Rodrigo, 15/12/2026: volta a folha em todas as expansões): fixa, na largura da tela,
//     encostada no pé, no máximo 3/4 da altura, com o fundo escurecido; a data com o campo de digitar;
//  F. sem rolagem lateral e sem erro de JavaScript;
//  G. o envio ao servidor (rota simulada): mesmas chaves e valorOriginal "12.50"; valor aberto pede o "=".
// Não grava nada: o servidor de teste não tem as rotas de lançamento. Dados fictícios. Uso: node tests/lancamentos-telas.mjs
import { abrirNavegador } from './navegador.mjs';
import { iniciar } from './servidor.mjs';

const TELAS = {
  mercadoria: ['#/saidas-mercadorias/lancamentos', () => { window.CicluzLancamentos.abrir('mercadorias'); }, 'Nova Mercadoria'],
  despesa: ['#/saidas-despesas/lancamentos', () => { window.CicluzLancamentos.abrir('despesas'); }, 'Nova Despesa'],
  retirada: ['#/saidas-retiradas/lancamentos', () => { window.CicluzLancamentos.abrir('retiradas'); }, 'Nova Retirada'],
  transferencia: ['#/transferencias-contas/lancamentos', () => { window.CicluzTransferencias.abrir(); }, 'Nova Transferência'],
};
const AVISO = 'Foto anexada. O preenchimento automático liga quando a Leitura por IA for configurada.';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

let feitos = 0; const falhas = [];
const confere = (onde, nome, ok, visto) => { feitos += 1; if (!ok) falhas.push(onde + ' · ' + nome + (visto === undefined ? '' : ' (visto: ' + JSON.stringify(visto) + ')')); };
const prox_ok = (f) => f.fioSeguinte !== '';
const perto = (a, b, folga = 1) => Math.abs(a - b) <= folga;
/** Folha no pé da tela: na largura toda e colada no pé, ou na moldura do menu secundário (Rodrigo, 18/12/2026), a 6 da tela dos lados e do pé. */
const naTela = (f) => (perto(f.largura, f.tela, 1) && perto(f.pe, 0, 1)) || (perto(f.largura, f.tela - 12, 1) && perto(f.pe, 6, 1));

const { servidor, url } = await iniciar(0);
const nav = await abrirNavegador();
try {
  for (const tema of ['luz', 'sombra']) for (const largura of [320, 390, 1024]) {
    const ctx = await nav.newContext({ viewport: { width: largura, height: 844 } });
    await ctx.addInitScript((t) => { localStorage.setItem('cicluz-tema', t); }, tema);
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(e.message));
    await p.goto(url + 'local.html'); await p.waitForURL('**/index.html*');
    await p.waitForFunction(() => window.CicluzLancamentos && window.CicluzTransferencias && window.CicluzRotas && document.readyState === 'complete');
    await p.evaluate(() => { if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click(); });
    const semLateral = () => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && [...document.querySelectorAll('dialog[open] *')].every((e) => !(e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX) && !e.closest('[hidden]'))));

    for (const [nome, [rota, abre, titulo]] of Object.entries(TELAS)) {
      const onde = nome + ' ' + largura + (tema === 'luz' ? ' claro' : ' escuro');
      await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      await p.evaluate((h) => { window.CicluzRotas.abrir(h); }, rota); await p.waitForTimeout(300);
      await p.evaluate(abre);
      const d = p.locator('dialog[open]');
      await d.waitFor({ timeout: 5000 }); await p.waitForTimeout(500);
      confere(onde, 'título da janela', (await d.locator('h2').first().textContent()).trim() === titulo);
      confere(onde, 'sem rolagem lateral', await semLateral());

      // A e C: medidas paradas
      const m = await d.evaluate((dlg) => {
        const W = innerWidth; const q = (s) => dlg.querySelector(s);
        const r = (e) => { const b = e.getBoundingClientRect(); const c = getComputedStyle(e); return { x: b.left, y: b.top, d: W - b.right, w: b.width, h: b.height, baixo: b.bottom, raio: c.borderRadius, fundo: c.backgroundColor, letra: c.fontWeight + ' ' + c.fontSize + '/' + c.lineHeight }; };
        const quadros = [...dlg.querySelectorAll('fieldset.compras-fieldset')];
        const chave = q('.account-status-switch');
        return {
          cabeca: r(q('.panel > .head')), cartao: r(q('.lancamento-valor')), numero: r(q('.lancamento-valor-numero')), redondo: r(q('.lancamento-valor-redondo')),
          padrao: dlg.matches('.padrao-piloto') && !dlg.matches('.transferencia-tela'), velho: dlg.querySelectorAll('.transferencia-linha, .transferencia-quadro, .transferencia-valor-cab, .transferencia-tecla').length,
          quadros: quadros.map((f) => ({ nome: f.querySelector('legend').firstChild.textContent, ...r(f), legenda: r(f.querySelector('legend')) })),
          linhas: [...dlg.querySelectorAll('fieldset > .compras-campo:not(.compras-campo-barra):not(.campo-aberto)')].map((l) => Math.round(l.getBoundingClientRect().height)),
          chave: chave ? r(chave) : null, rodape: !!q('.standard-form-action'), semEstilo: dlg.querySelectorAll('style, [style*="important"]').length,
        };
      });
      confere(onde, 'janela no padrão de referência, sem a classe transferencia-tela', m.padrao);
      confere(onde, 'nenhuma peça do desenho antigo na janela', m.velho === 0, m.velho);
      confere(onde, 'faixa do cabeçalho com 60', perto(m.cabeca.h, 60), m.cabeca.h);
      confere(onde, 'cartão do valor colado na faixa', perto(m.cartao.y, m.cabeca.baixo), [m.cartao.y, m.cabeca.baixo]);
      confere(onde, 'cartão do valor a 12 das laterais', perto(m.cartao.x, 12) && perto(m.cartao.d, 12), [m.cartao.x, m.cartao.d]);
      confere(onde, 'cartão do valor com canto 30', m.cartao.raio === '30px', m.cartao.raio);
      if (tema === 'luz') confere(onde, 'cartão do valor branco', m.cartao.fundo === 'rgb(255, 255, 255)', m.cartao.fundo);
      confere(onde, 'valor em 700 24/36', m.numero.letra === '700 24px/36px', m.numero.letra);
      confere(onde, 'redondo da calculadora com 36', perto(m.redondo.w, 36) && perto(m.redondo.h, 36), [m.redondo.w, m.redondo.h]);
      confere(onde, 'tem quadros', m.quadros.length >= 2, m.quadros.length);
      for (const f of m.quadros) {
        confere(onde, 'quadro "' + f.nome + '" a 12 das laterais, canto 30', perto(f.x, 12) && perto(f.d, 12) && f.raio === '30px', [f.x, f.d, f.raio]);
        confere(onde, 'título "' + f.nome + '" em 700 14 px a 12', f.legenda.letra.startsWith('700 14px/') && perto(f.legenda.x, 12), [f.legenda.letra, f.legenda.x]);
      }
      confere(onde, 'linhas simples com 60 ou mais (nome em duas linhas)', m.linhas.length > 0 && m.linhas.every((h) => h >= 60), m.linhas);
      if (m.chave) confere(onde, 'chave em pílula 84 × 24', perto(m.chave.w, 84) && perto(m.chave.h, 24), [m.chave.w, m.chave.h]);
      confere(onde, 'rodapé padrão (standard-form-action)', m.rodape);
      confere(onde, 'sem <style> em linha', m.semEstilo === 0, m.semEstilo);

      // D: Anexar em primeiro; a primeira linha tem o clipe, "Anexar foto" e, na ponta da MESMA linha, o botão redondo da câmera (36) a 12 da lateral (Rodrigo, 15/12/2026)
      if (nome === 'retirada') confere(onde, 'Retirada continua sem anexos', !m.quadros.some((f) => f.nome === 'Anexar'));
      else {
        confere(onde, '"Anexar" é o primeiro quadro', m.quadros[0].nome === 'Anexar', m.quadros.map((f) => f.nome));
        const foto = await d.evaluate((dlg) => { const b = dlg.querySelector('.lancamento-anexar .lancamento-foto'); const l = dlg.querySelector('.lancamento-anexar-linha'); const f = dlg.querySelector('.lancamento-anexar'); const prox = [...f.children].filter((x) => x.classList.contains('compras-campo'))[1]; const rb = b.getBoundingClientRect(); const rl = l.getBoundingClientRect(); const rf = f.getBoundingClientRect(); const ic = b.querySelector('svg').getBoundingClientRect(); return { rodape: (dlg.querySelector('.compras-dialog-acoes button[type=submit]') || b).getBoundingClientRect().width, lw: rl.width, w: rb.width, h: rb.height, esquerda: rb.left - rl.left, cima: rb.top - rl.top, fundo: rl.bottom - rb.bottom, linha: rl.height, primeira: f.querySelector(':scope > .compras-campo') === l, rotulo: l.querySelector('.compras-rotulo').textContent, fioDaLinha: getComputedStyle(l, '::before').content, fioSeguinte: prox ? getComputedStyle(prox, '::before').left : '', classe: b.className, texto: b.textContent.trim(), tipo: b.type, icone: [ic.width, ic.height] }; });
        // Foto (Rodrigo, 15/12/2026): só o botão redondo da câmera, 36 × 36 (como o + do Anexar outros), com o ícone de 18, na ponta da linha.
        confere(onde, 'botão da câmera redondo de 36 × 36 (compras-redondo)', perto(foto.w, 36) && perto(foto.h, 36) && /\bcompras-redondo\b/.test(foto.classe) && foto.tipo === 'button', foto);
        confere(onde, 'ícone da câmera com 18', perto(foto.icone[0], 18) && perto(foto.icone[1], 18), foto.icone);
        confere(onde, 'linha "Anexar" é a primeira do quadro, com 60 (com a barra embaixo no estreito: 60 + 24 + 12)', foto.primeira && foto.rotulo === (nome === 'mercadoria' ? 'Anexar doc conferência' : 'Anexar foto') && perto(foto.linha, nome === 'mercadoria' && largura < 561 ? 96 : 60, 1.5), foto);
        confere(onde, 'Foto na ponta da linha do nome, a 12 da lateral, no meio dos 60', perto(foto.lw - foto.esquerda - foto.w, 12, 1.5) && perto(foto.cima, 12, 1.5), foto);
        if (nome !== 'transferencia') confere(onde, 'fio interno começa no texto (46)', !prox_ok(foto) || foto.fioSeguinte === '46px', foto);
        const antes = await d.evaluate((dlg) => [...dlg.querySelectorAll('input:not([type=file]), textarea, select')].map((i) => (i.type === 'checkbox' || i.type === 'radio' ? String(i.checked) : i.value)).join('|'));
        const [fc] = await Promise.all([p.waitForEvent('filechooser'), d.locator('.lancamento-foto').first().click()]);
        const alvo = await fc.element().evaluate((i) => [i.type, i.accept, i.getAttribute('capture')]);
        confere(onde, 'Foto abre câmera ou imagem (file, image/*, capture=environment)', alvo[0] === 'file' && alvo[1] === 'image/*' && alvo[2] === 'environment', alvo);
        await fc.setFiles({ name: 'nota-ficticia.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(250);
        confere(onde, 'a foto entra na lista de anexos', await d.locator('.lancamento-anexar .lancamento-anexo').count() === 1);
        const aviso = d.locator('.lancamento-anexar .lancamento-foto-aviso').first();
        confere(onde, 'aviso neutro da foto (role=status)', (await aviso.textContent()) === AVISO && (await aviso.getAttribute('role')) === 'status', await aviso.textContent());
        const depois = await d.evaluate((dlg) => [...dlg.querySelectorAll('input:not([type=file]), textarea, select')].map((i) => (i.type === 'checkbox' || i.type === 'radio' ? String(i.checked) : i.value)).join('|'));
        confere(onde, 'a foto não preenche campo nenhum (sem leitura por IA)', antes === depois);
        confere(onde, 'valor continua vazio depois da foto', (await d.locator('.lancamento-valor-numero').textContent()) === 'R$ 0,00');
        confere(onde, 'sem rolagem lateral com o anexo', await semLateral());
      }

      if (nome === 'transferencia') { // as outras formas de anexar continuam, na folha de baixo
        await d.locator('.lancamento-anexar .lancamento-linha-acao').click(); await p.waitForTimeout(600);
        const outros = await p.evaluate(() => { const f = document.querySelector('dialog[open] .lancamento-anexar .compras-folha:not([hidden]) > .compras-folha-caixa'); if (!f) return null; const b = f.getBoundingClientRect(); return { fixa: getComputedStyle(f.parentElement).position, largura: b.width, tela: innerWidth, pe: innerHeight - b.bottom, alto: b.height / innerHeight, opcoes: f.querySelectorAll('.lancamento-acoes > *').length }; });
        confere(onde, '"Outros anexos" abre na folha que sobe de baixo (largura da tela, no pé, até 3/4), com as 7 opções (Foto, Imagem, Vídeo, Áudio, Documento, Texto, Localização)', !!outros && outros.fixa === 'fixed' && naTela(outros) && outros.alto <= 0.76 && outros.opcoes === 7, outros);
        await d.locator('.lancamento-anexar .compras-folha-botao.fechar').first().click(); await p.waitForTimeout(300);
      }
      // E: a data abre na folha que sobe de baixo, com o campo de digitar
      await d.locator('.compras-data-campo input').first().click(); await p.waitForTimeout(600);
      const folha = await p.evaluate(() => { const f = [...document.querySelectorAll('dialog[open] .compras-data-painel')].find((x) => x.getBoundingClientRect().height > 0); if (!f) return null; const b = f.getBoundingClientRect(); const fo = f.closest('.compras-folha'); return { fixa: getComputedStyle(fo).position, fundo: getComputedStyle(fo, '::before').backgroundColor, largura: b.width, tela: innerWidth, pe: innerHeight - b.bottom, alto: b.height / innerHeight, cab: !!f.querySelector('.compras-folha-cab'), digitar: !!document.activeElement && document.activeElement.tagName === 'INPUT' }; });
      confere(onde, 'data abre na folha que sobe de baixo (largura da tela, no pé, até 3/4, fundo escurecido), com o cabeçalho e o campo de digitar', !!folha && folha.fixa === 'fixed' && /rgba?\(0, 0, 0/.test(folha.fundo) && naTela(folha) && folha.alto <= 0.76 && folha.cab && folha.digitar, folha);
      confere(onde, 'sem rolagem lateral com a data aberta', await semLateral());
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      if (await p.evaluate(() => [...document.querySelectorAll('dialog[open] .compras-data-painel')].some((x) => x.getBoundingClientRect().height > 0))) { await d.locator('.compras-folha-botao.fechar').first().click(); await p.waitForTimeout(300); }

      // B: a calculadora
      const tela = d.locator('.lancamento-valor-tela');
      await tela.click(); await p.waitForTimeout(300);
      const c = await d.evaluate((dlg) => {
        const t = [...dlg.querySelectorAll('.lancamento-tecla')].map((b) => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, raio: getComputedStyle(b).borderRadius, fundo: getComputedStyle(b).backgroundColor }; });
        const chips = [...dlg.querySelectorAll('.lancamento-calc-tipos > .compras-chip')].map((b) => { const r = b.getBoundingClientRect(); return { texto: b.textContent.trim(), h: r.height, x: r.left, d: r.right, marcado: b.classList.contains('ativo') || b.getAttribute('aria-pressed') === 'true' }; });
        const cartao = dlg.querySelector('.lancamento-valor').getBoundingClientRect(); const teclado = dlg.querySelector('.lancamento-teclado').getBoundingClientRect();
        return { t, chips, dentro: teclado.left - cartao.left >= 12 && cartao.right - teclado.right >= 12 && cartao.bottom - teclado.bottom >= 12, fundoBody: getComputedStyle(dlg.querySelector('.lancamento-valor-redondo')).backgroundColor };
      });
      const lado = largura < 360 ? 54 : 72;
      // Tela muito estreita (até 380): as teclas viram redondas de 36, no meio de cada coluna (Rodrigo, 14/12/2026).
      const redonda = largura <= 380; const teclaL = redonda ? 36 : lado; const folga = (lado - teclaL) / 2;
      confere(onde, '16 teclas', c.t.length === 16, c.t.length);
      confere(onde, redonda ? 'teclas redondas de 36' : 'teclas de ' + lado + ' × 36, ponta de 18', c.t.every((k) => perto(k.w, teclaL) && perto(k.h, 36) && k.raio === (redonda ? '50%' : '18px')), c.t[0]);
      confere(onde, '6 entre as colunas e as linhas das teclas', perto(c.t[1].x - (c.t[0].x + c.t[0].w), 6 + 2 * folga) && perto(c.t[4].y - (c.t[0].y + c.t[0].h), 6), [c.t[1].x - (c.t[0].x + c.t[0].w), c.t[4].y - (c.t[0].y + c.t[0].h)]);
      confere(onde, 'tecla parada em cinza e "=" na cor da origem', c.t[0].fundo !== c.t[14].fundo && c.t[0].fundo === c.t[1].fundo, [c.t[0].fundo, c.t[14].fundo]);
      confere(onde, 'teclado a 12 ou mais das bordas do cartão', c.dentro);
      confere(onde, 'Notas e Moedas de 36, desmarcadas, na largura do teclado', c.chips.length === 2 && c.chips[0].texto === 'Notas' && c.chips[1].texto === 'Moedas' && c.chips.every((k) => perto(k.h, 36) && !k.marcado) && perto(c.chips[0].x, c.t[0].x - folga) && perto(c.chips[1].d, c.t[3].x + c.t[3].w + folga) && perto(c.chips[1].x - c.chips[0].d, 6), c.chips);
      confere(onde, 'sem rolagem lateral com a calculadora aberta', await semLateral());
      await d.locator('.lancamento-tecla').first().hover(); await p.waitForTimeout(250);
      const passando = await d.locator('.lancamento-tecla').first().evaluate((b) => getComputedStyle(b).backgroundColor);
      confere(onde, 'tecla na cor da origem ao passar o mouse', passando !== c.t[0].fundo, passando);
      for (const n of ['1', '2', '5', '0']) await d.locator('.lancamento-tecla', { hasText: new RegExp('^' + n + '$') }).click();
      await d.locator('.lancamento-tecla.igual').click(); await p.waitForTimeout(200);
      confere(onde, 'a conta é a mesma: 1, 2, 5, 0 e "=" dão R$ 12,50', (await d.locator('.lancamento-valor-numero').textContent()) === 'R$ 12,50', await d.locator('.lancamento-valor-numero').textContent());
      confere(onde, '"=" fecha a calculadora', (await tela.getAttribute('aria-expanded')) === 'false' && await d.locator('.lancamento-calc').isHidden());
      confere(onde, 'sem erro de JavaScript', erros.length === 0, erros.splice(0));
    }
    await ctx.close();
  }
  // G: o que vai para o servidor não mudou (rota simulada; nada é gravado). Valor aberto pede o "=" e traz o teclado de volta.
  {
    const ctx = await nav.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const pedidos = [];
    await p.route('**/api/lancamentos/**', (r) => { const q = r.request(); if (q.method() === 'GET') return r.fulfill({ contentType: 'application/json', body: '[]' }); pedidos.push([q.method(), new URL(q.url()).pathname, JSON.parse(q.postData())]); return r.fulfill({ contentType: 'application/json', status: 201, body: JSON.stringify({ id: 'ficticio-1' }) }); });
    await p.goto(url + 'local.html'); await p.waitForURL('**/index.html*');
    await p.waitForFunction(() => window.CicluzLancamentos && window.CicluzRotas && document.readyState === 'complete');
    await p.evaluate(() => { window.CicluzRotas.abrir('#/saidas-mercadorias/lancamentos'); }); await p.waitForTimeout(300);
    await p.evaluate(() => { window.CicluzLancamentos.abrir('mercadorias'); });
    const d = p.locator('dialog[open]'); await d.waitFor(); await p.waitForTimeout(500);
    const salvar = async () => { await d.locator('button[type=submit].standard-form-action').last().click(); await p.waitForTimeout(600); };
    const avisos = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] [role=alert]')].map((e) => e.textContent.trim()).filter(Boolean));
    // Observação na Nova Mercadoria (Rodrigo, 14/12/2026): primeiro a chave 'Tem observação'; com Sim, o quadro de texto.
    await d.getByRole('switch', { name: 'Tem observação' }).click(); await d.getByLabel('Observação', { exact: true }).fill('Lançamento fictício');
    await salvar();
    confere('salvar', 'sem valor: "Informe o valor." e nada enviado', (await avisos()).includes('Informe o valor.') && pedidos.length === 0, await avisos());
    await d.locator('.lancamento-valor-tela').click();
    for (const n of ['1', '2', '5', '0']) await d.locator('.lancamento-tecla', { hasText: new RegExp('^' + n + '$') }).click();
    await salvar();
    confere('salvar', 'valor aberto: pede o "=", nada enviado e o teclado volta à vista', (await avisos()).includes('Clique em = para fechar o valor.') && pedidos.length === 0 && await d.locator('.lancamento-tecla.igual').isVisible(), await avisos());
    await d.locator('.lancamento-tecla.igual').click();
    await salvar();
    confere('salvar', 'um POST em /api/lancamentos/mercadorias', pedidos.length === 1 && pedidos[0][0] === 'POST' && pedidos[0][1] === '/api/lancamentos/mercadorias', pedidos.map((x) => x.slice(0, 2)));
    const corpo = pedidos[0] ? pedidos[0][2] : {};
    confere('salvar', 'valorOriginal no formato de sempre ("12.50")', corpo.valorOriginal === '12.50', corpo.valorOriginal);
    confere('salvar', 'as mesmas chaves de sempre no envio', Object.keys(corpo).sort().join() === ['contaNome', 'dataDocumentoFiscal', 'dataPagamento', 'dataReferencia', 'dataVencimento', 'descontoGeralTipo', 'descontoGeralValor', 'grupoId', 'itens', 'jurosTipo', 'jurosValorInformado', 'numeroDocumentoFiscal', 'observacao', 'valorOriginal'].join(), Object.keys(corpo));
    await ctx.close();
  }
} finally { await nav.close(); servidor.close(); }

if (falhas.length) { console.error('lancamentos-telas: ' + falhas.length + ' falha(s) em ' + feitos + ' conferência(s)\n - ' + falhas.join('\n - ')); process.exit(1); }
console.log('lancamentos-telas: ' + feitos + ' conferências, todas certas');
