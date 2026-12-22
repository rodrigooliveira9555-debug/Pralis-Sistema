/* CONFERÊNCIA AUTOMÁTICA DO DESIGN SYSTEM (19/11/2026, pedido do Rodrigo).
   Abre, uma a uma, as telas e janelas da lista ROTEIRO, mede o que está na tela e acusa o que foge das regras do DESIGN_SYSTEM.md.
   Nada é salvo: a rotina só abre telas, toca no botão que abre a janela de cadastro e fecha em seguida (Cancelar).
   Cada regra tem um nome curto, para o relatório dizer QUAL regra falhou e ONDE. Tela nova entra no ROTEIRO; regra nova entra em REGRAS. */
(() => {
  'use strict';
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const visivel = (x) => { if (!x || !x.isConnected) return false; const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden'; };
  const px = (x) => Math.round(x.getBoundingClientRect().height);
  const lg = (x) => Math.round(x.getBoundingClientRect().width);
  const nome = (x) => (x.getAttribute('aria-label') || x.title || x.textContent || x.placeholder || x.className || x.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const corDe = (x) => getComputedStyle(x).backgroundColor;
  const todos = (raiz, sel) => [...raiz.querySelectorAll(sel)].filter(visivel);

  /* Cada regra recebe a raiz (a tela ou a janela aberta) e devolve uma lista de frases, uma por problema. */
  const REGRAS = [
    ['Cabeçalho com título e caminho', (r) => {
      const cab = r.querySelector(':scope > .panel > .head') || r.querySelector(':scope > .head') || r.querySelector('.head');
      const h = (cab || r).querySelector('h2'); const p = cab && cab.querySelector('p');
      const f = []; if (!h || !visivel(h) || !h.textContent.trim()) f.push('sem título no cabeçalho'); if (cab && (!p || !p.textContent.trim())) f.push('sem o caminho da tela embaixo do título'); return f; }],
    ['Sem rolagem para o lado', (r) => {
      const f = []; if (document.documentElement.scrollWidth > innerWidth + 1) f.push('a página rola para o lado');
      for (const c of [r, ...r.querySelectorAll('.content, form')]) if (visivel(c) && c.scrollWidth > c.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(c).overflowX)) f.push('rola para o lado: ' + nome(c));
      return f; }],
    ['Janela com Cancelar · Salvar à vista', (r) => {
      if (r.tagName !== 'DIALOG') return [];
      const botoes = todos(r, '.actions button, .compras-dialog-acoes button, .compras-etapas-nav button'); // só a linha de botões da própria janela conta (a barra de baixo não)
      const tem = (re) => botoes.some((b) => re.test((b.textContent || '').trim()));
      const f = []; if (!tem(/^(Cancelar|Fechar|Voltar)/)) f.push('falta o botão Cancelar (ou Fechar) por extenso'); if (!tem(/^(Salvar|Avançar|Confirmar|Vincular|Fechar)/)) f.push('falta o botão Salvar por extenso');
      for (const b of botoes.filter((x) => /^(Cancelar|Salvar)$/.test((x.textContent || '').trim()) && x.closest('.actions'))) if (px(b) !== 40) f.push('botão ' + b.textContent.trim() + ' com ' + px(b) + ' px de altura (padrão 40)');
      return f; }],
    ['Linha de formulário com 52 px (todas iguais)', (r) => todos(r, '.transferencia-linha, .compras-fieldset > .compras-campo, .compras-fieldset > .compras-interruptor, .form-fields[data-quadro] > label, .grupo-quadro > label, .doc-capture-type, .people-complete-pickbox > label').filter((l) => !l.querySelector('small, .profiles-note, .campo-aviso, textarea') && !l.closest('.transferencia-valor-cab, .ds-corpo') && Math.abs(px(l) - 52) > 1).slice(0, 6).map((l) => 'linha "' + nome(l) + '" com ' + px(l) + ' px (padrão 52)')],
    ['Sem botão de rádio solto', (r) => todos(r, 'input[type=radio]').slice(0, 3).map((i) => 'botão de rádio em "' + nome(i.closest('fieldset, label') || i) + '": use lista de escolha ou interruptor')],
    ['Nome do campo em 15 px, peso 500, como a Nova Transferência', (r) => todos(r, '.transferencia-linha > .transferencia-linha-rotulo, .compras-fieldset > .compras-campo > .compras-rotulo, .form-fields[data-quadro] > label, .grupo-quadro > label, .doc-capture-type, .people-complete-pickbox > label > .uniforms-enum-label').filter((l) => { const c = getComputedStyle(l); return Math.round(parseFloat(c.fontSize)) !== 15 || Number(c.fontWeight) !== 500; }).slice(0, 6).map((l) => 'nome "' + nome(l) + '" em ' + getComputedStyle(l).fontSize + ' peso ' + getComputedStyle(l).fontWeight)],
    ['Sem fio nas laterais do bloco de documento e sem fundo branco largo', (r) => todos(r, '.doc-capture').filter((b) => { const c = getComputedStyle(b); return parseFloat(c.borderLeftWidth) > 0 || parseFloat(c.borderRightWidth) > 0 || (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent'); }).slice(0, 3).map(() => 'o bloco de documento tem borda lateral ou fundo próprio (só o quadro interno tem moldura)')],
    ['Botão redondo, chip e chave parados no mesmo cinza (fundo cinza clarinho, ícone cinza)', (r) => { const p = document.createElement('span'); p.style.cssText = 'position:absolute;background:color-mix(in srgb,var(--muted,#6e6e73) 18%,transparent);color:var(--muted,#6e6e73)'; r.append(p); const ref = getComputedStyle(p); const fundo = ref.backgroundColor, icone = ref.color; p.remove(); const f = []; const fora = (b) => b.matches(':hover, :focus-visible, .ativo, .is-selected, [aria-pressed=true], .x1, .x2, :disabled') || b.closest('.people-bottom-header, .transferencia-valor-cab, .compras-etapas-nav, .compras-dialog-acoes'); todos(r, 'button').forEach((b) => { if (f.length >= 4 || fora(b)) return; const c = getComputedStyle(b); const q = b.getBoundingClientRect(); if (b.matches('.account-status-switch')) { if (b.getAttribute('aria-checked') === 'true') return; const k = b.firstElementChild && getComputedStyle(b.firstElementChild); if (c.backgroundColor !== fundo || !k || k.backgroundColor !== icone) f.push('chave "' + (b.getAttribute('aria-label') || '').slice(0, 40) + '" desligada fora do cinza do botão redondo'); return; } const redondo = q.width >= 20 && q.width <= 48 && Math.abs(q.width - q.height) <= 3 && parseFloat(c.borderTopLeftRadius) >= q.width / 2 - 2; const chip = b.matches('.compras-chip, .occurrences-day-chips .btn'); if ((redondo || chip) && (c.backgroundColor !== fundo || c.color !== icone)) f.push((chip ? 'chip' : 'botão redondo') + ' "' + (b.getAttribute('aria-label') || b.textContent.trim() || b.className).slice(0, 40) + '" parado fora do cinza (' + c.backgroundColor + ' / ' + c.color + ')'); }); return f; }],
    ['Explicação da lista dentro do quadro (linha com !, texto e fechar)', (r) => todos(r, 'p.profiles-note').filter((p) => p.textContent.trim() && p.nextElementSibling && p.nextElementSibling.matches('.compras-secao')).slice(0, 3).map((p) => 'texto solto acima do quadro da lista ("' + p.textContent.trim().slice(0, 40) + '…"): use U.infoDaLista')],
    ['Sem vão vazio entre linhas do quadro', (r) => todos(r, '.compras-fieldset > p.profiles-note').filter((p) => !p.textContent.trim()).slice(0, 3).map(() => 'nota vazia ocupando espaço entre duas linhas')],
    ['Texto espremido', (r) => todos(r, 'label, span, b, small, button').filter((x) => { const t = [...x.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(''); if (t.length < 3 || x.closest('svg, .sigla-text, .location-icon, .compras-hier-icone') || /^vertical/.test(getComputedStyle(x).writingMode)) return false; /* texto escrito na vertical de propósito (cabeçalho de quadro) não é texto espremido */ const linha = parseFloat(getComputedStyle(x).lineHeight) || parseFloat(getComputedStyle(x).fontSize) * 1.3; return x.getBoundingClientRect().height > linha * 2.6 && lg(x) < parseFloat(getComputedStyle(x).fontSize) * 3; }).slice(0, 5).map((x) => 'texto quebrando letra por letra: "' + nome(x) + '"')],
    ['Linha de lista com 52 px', (r) => todos(r, '.compras-lista > .compras-linha, .compras-lista-grade > .compras-linha').filter((l) => !l.closest('.uniforms-options') && !l.classList.contains('compras-linha-cabecalho')).filter((l) => ![...l.querySelectorAll('small')].some((m) => m.textContent.length > 40)).filter((l) => !(l.classList.contains('em-colunas') && l.parentElement && l.parentElement.clientWidth < 760)).filter((l) => px(l) < 50 || px(l) > 60).slice(0, 3).map((l) => 'linha "' + nome(l.querySelector('b') || l) + '" com ' + px(l) + ' px')],
    ['Lista de escolha compacta (44 px, ícone 26, caixa 20)', (r) => {
      const f = [];
      for (const l of todos(r, '.compras-hier-linha, .uniforms-options .uniforms-escolha, .unidades-arvore .location-area-frame > .location-row').slice(0, 40)) {
        if (Math.abs(px(l) - 44) > 3 && !(l.matches('.uniforms-escolha') && px(l) <= 48)) { f.push('linha de escolha "' + nome(l.querySelector('b, .location-name') || l) + '" com ' + px(l) + ' px'); break; }
      }
      const cx = todos(r, 'input.compras-hier-caixa').find((c) => lg(c) !== 20); if (cx) f.push('caixa de marcar com ' + lg(cx) + ' px (padrão 20)');
      const ic = todos(r, '.compras-hier-icone, .unidades-arvore .location-icon, .uniforms-escolha > .compras-linha-icone').find((i) => lg(i) !== 26); if (ic) f.push('ícone da lista de escolha com ' + lg(ic) + ' px (padrão 26)');
      return f; }],
    ['Expandir / recolher: um botão só, de 32 px (a cor segue a regra dos botões redondos)', (r) => {
      const f = [];
      for (const barra of todos(r, '.escolha-barra')) {
        const bs = todos(barra, 'button'); if (bs.length !== 1) { f.push(bs.length + ' botões de expandir/recolher na barra (padrão: 1)'); continue; }
        if (lg(bs[0]) !== 32) f.push('botão de expandir com ' + lg(bs[0]) + ' px (padrão 32)');
      }
      return f; }],
    ['Botão redondo de ação com 32 px', (r) => todos(r, '.compras-redondo, .account-row-actions button').filter((b) => !b.closest('.people-bottom-header')).filter((b) => lg(b) !== 32 || px(b) !== 32).slice(0, 3).map((b) => 'botão redondo "' + nome(b) + '" com ' + lg(b) + '×' + px(b) + ' px')],
    ['Coluna depois da divisória com 12 px de respiro', (r) => todos(r, '.compras-lista-grade > .compras-linha > .c-nome + .compras-celula').filter((c) => parseFloat(getComputedStyle(c).paddingLeft) < 8).slice(0, 2).map(() => 'o texto da coluna depois do nome encosta na linha divisória')],
    ['Afastamento de 8 px entre a marcação e o ícone', (r) => todos(r, '.compras-linha-icones > input.compras-selecao-bolinha + .compras-linha-icone').filter((s) => Math.abs((s.getBoundingClientRect().left - s.previousElementSibling.getBoundingClientRect().right) - 8) > 1).slice(0, 2).map(() => 'a marcação e o ícone da linha não estão a 8 px um do outro')],
    ['Espaçamento da linha: ícone a 12 px da borda e nome a 22 px do ícone (64 px; 90 px com bolinha ou alça)', (r) => todos(r, '.compras-lista-grade').filter((l) => l.scrollLeft === 0).flatMap((l) => { const x = l.getBoundingClientRect().left + l.clientLeft; const lin = [...l.querySelectorAll(':scope > .compras-linha:not(.compras-linha-cabecalho)')].find((k) => k.querySelector('.c-nome')); if (!lin) return []; const f = []; const nome = lin.querySelector('.c-nome').getBoundingClientRect().left - x; const padrao = lin.querySelector('input.compras-selecao-bolinha, .menu-item-move') ? 90 : 64; if (Math.abs(nome - padrao) > 1) f.push('o nome começa a ' + Math.round(nome) + ' px da borda (padrão ' + padrao + ')'); const solto = !lin.querySelector('input.compras-selecao-bolinha, .menu-item-move'); const ic = lin.querySelector('.compras-linha-icone'); if (solto && ic && Math.abs(ic.getBoundingClientRect().left - x - 12) > 1) f.push('o ícone fica a ' + Math.round(ic.getBoundingClientRect().left - x) + ' px da borda (padrão 12)'); return f; }).slice(0, 3)],
    ['Altura das linhas do Acesso por Tela', (r) => todos(r, '.acessos-tl-grupo-lin, .acessos-tl-sec, .acessos-tl-tela, .acessos-cabecalho > .acessos-tl:not(.acessos-cab-colunas)').filter((l) => px(l) < 50 || (px(l) > 60 && !l.closest('.acessos-cabecalho'))).slice(0, 3).map((l) => 'linha do Acesso por Tela com ' + px(l) + ' px (padrão 52)')],
    ['Cabeçalho da lista congelado', (r) => todos(r, '.compras-lista-grade').filter((l) => { const c = l.querySelector(':scope > .compras-linha-cabecalho'); return c && getComputedStyle(c).position !== 'sticky'; }).slice(0, 2).map(() => 'o cabeçalho das colunas da lista não fica preso no alto ao rolar')],
    ['Marcação redonda com 22 px', (r) => todos(r, 'input.compras-selecao-bolinha').filter((b) => lg(b) !== 22 || px(b) !== 22).slice(0, 2).map((b) => 'marcação redonda "' + nome(b) + '" com ' + lg(b) + '×' + px(b) + ' px')],
    ['Ícone da linha com 30 px', (r) => todos(r, '.compras-lista > .compras-linha > .compras-linha-icone').filter((i) => !i.closest('.uniforms-options')).filter((i) => lg(i) !== 30).slice(0, 2).map((i) => 'ícone de linha com ' + lg(i) + ' px')],
  ];

  function conferir(raiz) {
    const achados = [];
    for (const [regra, fn] of REGRAS) { let f = []; try { f = fn(raiz) || []; } catch (e) { f = ['a regra não pôde ser medida (' + e.message + ')']; } for (const x of f) achados.push({ regra, problema: x }); }
    return achados;
  }
  /** A janela aberta por cima de tudo, ou a tela à vista. */
  function raizAtual() { const d = [...document.querySelectorAll('dialog[open]')].pop(); return d || document.querySelector('.view.show'); }

  const cartaoNovo = (v) => v && [...v.querySelectorAll('.compras-secao-cab button')].find(visivel);
  const chamar = (n, ...a) => () => { if (typeof window[n] !== 'function') throw new Error('tela indisponível: ' + n); window[n](...a); };
  /* Telas e janelas conferidas. abrir() mostra a tela; janela:true toca no botão do título para abrir a janela de cadastro. */
  const ROTEIRO = [
    ['DES - Emissão da Guia', chamar('showExams'), true],
    ['DES - Resultado de Exames', chamar('showExamsResult'), false],
    ['DES - Tipos de Exame', chamar('showExamTypes'), false],
    ['DES - Vinculação Rápida', chamar('showQuickLink'), false],
    ['DES - Uniformes Entrega (-) Recebimento (+)', chamar('showUniforms'), true],
    ['DES - Ocorrências', chamar('showOccurrences'), true],
    ['DES - Período de Teste', chamar('showTrial'), true],
    ['DES - Admissão / Contratação', chamar('showAdmission'), false],
    ['DES - Demissão / Desligamento', chamar('showDismissal'), false],
    ['DES - Tipos de Uniforme', chamar('showUniformTypes'), true],
    ['DES - Horário / Escala', chamar('showJornada', 'shifts'), true],
    ['DES - Tipos de Ocorrência', chamar('showOccurrenceCatalog'), false],
    ['DES - Documentos Colaboradores', chamar('showDocuments'), false],
    ['DES - Uniformes (estoque)', chamar('showUniforms', 'stock'), false],
    ['DES - Contratos Fornecedores', () => window.CicluzContratos.abrirPastaContratos('des-contratos-fornecedores'), false],
    ['MER - Contratos Fornecedores', () => window.CicluzContratos.abrirPastaContratos('mer-contratos-fornecedores'), false],
    ['VND - Contratos Clientes', () => window.CicluzContratos.abrirPastaContratos('vnd-contratos-clientes'), false],
    ['DES - Folha de Pagamento', chamar('showFolhaCustos'), false],
    ['DES - Folha de Pagamento Importação Contabilidade', chamar('showFolhaImportacao'), false],
    ['DES - Ponto Eletrônico Importação', chamar('showPontoEletronico'), false],
    ['Janela de escolha (árvore do contrato)', () => window.CicluzComprasUI.seletorArvore({ titulo: 'Conferência', sigla: 'MER', nos: () => [{ id: 'a', nome: 'Grupo', ativo: true, filhos: [{ id: 'a|b', nome: 'Subgrupo', ativo: true }] }], marcados: new Set(), aoConfirmar: () => {} }), 'ja-e-janela'],
  ];
  const fecharJanelas = async () => { for (let i = 0; i < 4 && document.querySelector('dialog[open]'); i++) { const d = [...document.querySelectorAll('dialog[open]')].pop(); d.close(); await esperar(150); } };

  async function conferirTudo(aoAndar) {
    const voltar = document.querySelector('.view.show'); const relatorio = [];
    for (const [titulo, abrir, janela] of ROTEIRO) {
      if (aoAndar) aoAndar(titulo);
      const item = { titulo, achados: [] };
      try {
        await fecharJanelas(); abrir(); await esperar(450);
        if (janela === 'ja-e-janela') { item.achados = conferir(raizAtual()); }
        else {
          const tela = document.querySelector('.view.show'); item.achados = conferir(tela);
          if (janela) { const b = cartaoNovo(tela); if (!b) item.achados.push({ regra: 'Lista com o botão de criar no título', problema: 'não achei o botão do título que abre o cadastro' }); else { b.click(); await esperar(600); const d = document.querySelector('dialog[open]'); if (!d) item.achados.push({ regra: 'Cadastro em janela', problema: 'o botão do título não abriu uma janela' }); else for (const a of conferir(raizAtual())) item.achados.push({ regra: a.regra, problema: 'na janela de cadastro: ' + a.problema }); } }
        }
      } catch (e) { item.achados.push({ regra: 'Abrir a tela', problema: e.message }); }
      await fecharJanelas(); relatorio.push(item);
    }
    document.querySelectorAll('.view').forEach((x) => x.classList.remove('show')); if (voltar) voltar.classList.add('show');
    return relatorio;
  }

  /** Quadro para a tela Configurações → Design System → Conferência Final. */
  function painel() {
    const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
    const caixa = el('div', 'ds-conferencia compras-largo'); const estado = el('p', 'profiles-note'); estado.setAttribute('role', 'status'); const saida = el('div', 'ds-conferencia-saida');
    const U = window.CicluzComprasUI; let rodando = false;
    const rodar = async () => {
      if (rodando) return; rodando = true; saida.replaceChildren(); estado.textContent = 'Conferindo…';
      const rel = await conferirTudo((t) => { estado.textContent = 'Conferindo: ' + t + '…'; });
      const comProblema = rel.filter((r) => r.achados.length); const total = rel.reduce((n, r) => n + r.achados.length, 0);
      estado.textContent = rel.length + ' telas conferidas com ' + REGRAS.length + ' regras: ' + (total ? total + ' ponto(s) fora do padrão em ' + comProblema.length + ' tela(s).' : 'nenhum ponto fora do padrão.');
      for (const r of rel) {
        const fs = el('fieldset', 'quadro-interno'); fs.append(el('legend', null, r.titulo + (r.achados.length ? ' — ' + r.achados.length + ' ponto(s)' : ' — no padrão')));
        if (!r.achados.length) fs.append(el('small', 'profiles-note', 'Nenhuma das regras medidas falhou.'));
        else { const ul = el('ul', 'ds-conferencia-lista'); for (const a of r.achados) { const li = el('li'); li.append(el('b', null, a.regra + ': '), document.createTextNode(a.problema)); ul.append(li); } fs.append(ul); }
        saida.append(fs);
      }
      rodando = false;
    };
    const botao = U ? U.botaoTitulo('Conferir as telas agora', 'Abrir cada tela e medir contra o Design System', rodar) : Object.assign(el('button', 'btn', 'Conferir as telas agora'), { type: 'button', onclick: rodar });
    caixa.append(botao, estado, saida); return caixa;
  }

  window.CicluzDesignCheck = { conferir, conferirTudo, raizAtual, painel, REGRAS: REGRAS.map((r) => r[0]), ROTEIRO: ROTEIRO.map((r) => r[0]) };
})();
