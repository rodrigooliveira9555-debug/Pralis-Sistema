/*
 * Caixa — interface comum (casca): tela no padrão do S2 (criarTela), diálogo na cor de Vendas (dialogo), "Ver como" (seletorPerfil,
 * faixaDemo) e o registro/abertura das telas. O estado e as ações moram em modulo.js (CicluzCaixa); aqui só se desenha.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const telas = {};

  /* ---------- Telas, diálogos e "Ver como" ---------- */

  /** "Ver como": uma escolha só, guardada no C.estado. `perfis` limita as opções da tela. */
  function seletorPerfil(aoMudar, perfis) {
    const opcoes = perfis ? C.PERFIS.filter(([v]) => perfis.includes(v)) : C.PERFIS;
    if (!opcoes.some(([v]) => v === C.estado.perfil)) C.estado.perfil = opcoes[0][0];
    const box = U.el('div', 'caixa-perfil');
    box.append(U.el('span', 'compras-rotulo', 'Ver como'), U.chips(opcoes, C.estado.perfil, (v) => { C.estado.perfil = v; aoMudar(); }));
    return box;
  }
  function faixaDemo(texto, aoMudar, perfis) {
    const f = U.el('div', 'caixa-aviso caixa-faixa');
    f.append(U.el('p', 'profiles-note', texto));
    // Conta de posto (P-66): opera só o próprio caixa, como Operador, e não troca de perfil (o "Ver como" é da demonstração).
    const posto = C.postoDaSessao && C.postoDaSessao();
    if (posto) { C.estado.perfil = 'operador'; f.append(U.el('p', 'profiles-note', 'Conta do posto PDV' + posto.pdv + ' · ' + (posto.turno === 'T' ? 'Tarde' : 'Manhã') + ': só este caixa e só as telas de Abertura, Turno e Fechamento.')); }
    else if (aoMudar) f.append(seletorPerfil(aoMudar, perfis));
    return f;
  }

  /** Tela no padrão do S2 (view > panel > head + content), na cor de Vendas. */
  function criarTela({ id, titulo, caminho, voltar }) {
    const view = U.el('section', 'view caixa-view');
    view.id = id;
    const panel = U.el('div', 'panel');
    const head = U.el('div', 'head');
    const badge = U.el('span', 'sector-icon config-inherit-icon header-origin-icon');
    badge.setAttribute('aria-hidden', 'true');
    const heading = U.el('div');
    heading.append(U.el('h2', null, titulo), U.el('p', null, caminho));
    head.append(badge, heading);
    const body = U.el('div', 'content profiles-content compras-content caixa-content');
    panel.append(head, body);
    view.append(panel);
    document.querySelector('main').append(view);
    setViewOriginColor(view, C.COR);
    panel.style.setProperty('--panel-text', C.COR_TEXTO);
    addShortcuts(id, voltar || C.voltar);
    return {
      view, body,
      ativar() {
        badge.innerHTML = C.icone();
        badge.style.background = '';
        document.querySelectorAll('.view').forEach((x) => x.classList.remove('show'));
        view.classList.add('show');
        const crumb = document.getElementById('crumb');
        if (crumb) crumb.textContent = caminho;
        const t = document.getElementById('title');
        if (t) t.textContent = titulo;
        normalizeHeaderActions(view);
        body.scrollTop = 0;
      },
    };
  }
  /* ---------- Formulário linha por linha (padrão da Nova Transferência, 27/11/2026) ----------
   * Peças únicas para TODAS as telas e janelas do Caixa que pedem dados: grupo com título, quadro com linhas de 52 px (nome à esquerda,
   * valor à direita) e, quando a tela tem um valor principal em dinheiro, o quadro grande desse valor no topo (quadroValor).
   * As peças vêm de CicluzTransferencias.pecas (a Transferência carrega depois deste arquivo: só se lê na hora de desenhar).
   * Linha que aparece e some entra e sai do quadro (replaceChildren): a linha é display:flex e o atributo hidden não a esconde. */
  const P = () => window.CicluzTransferencias.pecas;
  const valorDa = (texto) => U.el('span', 'transferencia-linha-valor', texto);
  /** Contêiner do formulário: leva a classe da referência (transferencia-tela) para valer as mesmas medidas, sem CSS paralelo. */
  const formulario = (...filhos) => { const f = U.el('div', 'transferencia-tela transferencia-corpo caixa-formulario'); f.append(...filhos); return f; };
  /** Grupo: título pequeno acima e o quadro com as linhas. Notas e avisos entram depois das linhas, fora do quadro. */
  const grupo = (titulo, linhas, ...depois) => P().secao(titulo, P().quadro(...linhas), ...depois);
  /** Linha de leitura (nome à esquerda, valor à direita, sem caixa). */
  const linhaLeitura = (rotulo, texto) => P().linha(rotulo, valorDa(texto));
  /** Linha com um campo de digitar ou escolher (o nome fica dentro da linha; obrigatorio põe o asterisco). */
  const linhaCampo = (rotulo, controle, obrigatorio) => P().linhaDe(rotulo + (obrigatorio ? ' *' : ''), controle);
  /**
   * A máscara de dinheiro do sistema (field-validation.js: R$ 1.234,56, os dígitos entram pela direita) aplicada NA HORA da digitação, antes de quem ouve o campo.
   * Sem isto a máscara global roda depois do ouvinte da tela, que guarda o texto cru ("R$ 3,540"), e o valor lido sai errado (35,400 em vez de 354,00).
   * Todo campo de dinheiro do Caixa que guarda o que se digita chama isto logo ao criar o campo, antes de registrar o próprio ouvinte.
   */
  const mascaraDinheiro = (input) => {
    input.addEventListener('input', () => {
      const R = window.CicluzFieldRules;
      if (!R) return;
      input.value = R.moneyMask(input.value);
      input.setSelectionRange(input.value.length, input.value.length);
    });
    return input;
  };
  /** Linha de dinheiro: campo decimal em reais; devolve { no, input }. */
  const linhaDinheiro = (rotulo, valor, aoDigitar, obrigatorio) => {
    const input = mascaraDinheiro(U.entrada('text', valor || '', { inputMode: 'decimal', placeholder: '0,00', autocomplete: 'off' }));
    if (aoDigitar) input.addEventListener('input', () => aoDigitar(input.value));
    return { no: linhaCampo(rotulo, input, obrigatorio), input };
  };
  /** Linha de escolha em lista (a seleção abre em painel). aoMudar recebe o valor escolhido. */
  const linhaEscolha = (rotulo, opcoes, valor, aoMudar, obrigatorio = true) => {
    const s = U.seletor(opcoes, valor, 'Escolha…');
    if (obrigatorio) s.required = true;
    s.addEventListener('change', () => { if (aoMudar) aoMudar(s.value); });
    return { no: linhaCampo(rotulo, s, obrigatorio), controle: s };
  };
  /**
   * Quadro grande do valor principal (o laranja da Transferência, na cor da origem), fixo no topo: rótulo, o valor digitável e uma linha
   * de resumo embaixo (para a soma, a diferença ou o total). Devolve { no, input, resumo }. Vai como PRIMEIRO item do formulário.
   */
  const quadroValor = (rotulo, input, aoDigitar) => {
    mascaraDinheiro(input);
    input.classList.add('transferencia-calc-tela'); input.setAttribute('aria-label', rotulo.replace(/ *$/, ''));
    if (!input.placeholder) input.placeholder = 'R$ 0,00';
    if (aoDigitar) input.addEventListener('input', () => aoDigitar(input.value));
    const resumo = U.el('p', 'transferencia-calc-resumo'); resumo.setAttribute('role', 'status');
    const no = U.el('div', 'transferencia-valor-cab'); no.append(U.el('span', 'transferencia-valor-rotulo', rotulo), input, resumo);
    return { no, input, resumo };
  };
  /**
   * Quadro grande com um TOTAL só de leitura (a soma de linhas que se digitam embaixo): mesmo quadro do valor, mas o número é um <output>, não um campo
   * (nas telas de setor as regras dos campos pintam o texto de escuro). Devolve { no, definir(texto) }.
   */
  const quadroTotal = (rotulo, texto) => {
    const saida = U.el('output', 'transferencia-valor-total', texto || ''); saida.setAttribute('aria-label', rotulo);
    const no = U.el('div', 'transferencia-valor-cab'); no.append(U.el('span', 'transferencia-valor-rotulo', rotulo), saida);
    return { no, definir: (v) => { saida.textContent = v; } };
  };
  Object.assign(C, { pecas: P, valorDa, formulario, grupo, linhaLeitura, linhaCampo, linhaDinheiro, linhaEscolha, quadroValor, quadroTotal, mascaraDinheiro });

  function dialogo(opcoes) {
    // padrao: true = janela no padrão linha por linha (classe transferencia-tela, cabeçalho sem o caminho repetido no corpo).
    if (opcoes && opcoes.padrao) { opcoes = { ...opcoes, classe: ((opcoes.classe || '') + ' compras-form-padrao transferencia-tela').trim() }; }
    const d = U.dialogo(opcoes);
    d.style.setProperty('--menu-accent', C.COR);
    d.style.setProperty('--dialog-accent', C.COR);
    d.classList.add('caixa-dialog');
    return d;
  }
  const registrar = (nome, abrir) => { telas[nome] = abrir; };
  // "vendas@<id do grupo>" abre a tela daquele grupo de vendas (cartões do Criar / Lançar de Entradas).
  function abrir(nome) {
    const [chave, arg] = String(nome).split('@');
    const t = telas[chave];
    if (t) return t(arg);
    console.warn('Caixa: tela não encontrada', nome);
  }

  /**
   * Bloco que recolhe (Washington, 30/11/2026): a setinha padrão do sistema (a "^" da barra de baixo, 20 px) na ponta direita do cabeçalho do bloco,
   * para baixo quando recolhido e para cima quando aberto; tocar na setinha ou no cabeçalho alterna. Recolhido, sobra só o cabeçalho.
   * O estado vive na sessão (por chave), então as telas que se redesenham sozinhas (Turno) não reabrem o bloco.
   */
  const recolhidos = new Set();
  const vistos = new Set();
  function recolhivel(secao, chaveBase, aberta = false) {
    // Todo bloco recolhível nasce RECOLHIDO quando o caixa abre (P-66, Washington, 30/11/2026); a chave leva o id do caixa, então um caixa novo recomeça recolhido. aberta=true nasce aberto.
    const chave = (C.estado.abertura ? C.estado.abertura.caixaId : '') + '|' + chaveBase;
    if (!vistos.has(chave)) { vistos.add(chave); if (!aberta) recolhidos.add(chave); }
    const cab = secao.querySelector('.compras-secao-cab');
    const seta = U.el('button', 'caixa-seta');
    seta.type = 'button';
    seta.innerHTML = U.svg('<path d="m5 9 7 7 7-7"/>');
    const titulo = (cab.querySelector('h3') || {}).textContent || 'bloco';
    const aplicar = () => {
      const fechado = recolhidos.has(chave);
      secao.classList.toggle('caixa-recolhida', fechado);
      seta.setAttribute('aria-expanded', String(!fechado));
      seta.setAttribute('aria-label', (fechado ? 'Expandir ' : 'Recolher ') + titulo);
      seta.title = (fechado ? 'Expandir ' : 'Recolher ') + titulo;
    };
    const alternar = () => { if (recolhidos.has(chave)) recolhidos.delete(chave); else recolhidos.add(chave); aplicar(); };
    seta.onclick = (e) => { e.stopPropagation(); alternar(); };
    cab.classList.add('caixa-cab-recolhe');
    cab.onclick = (e) => { if (!e.target.closest('button, a, input, select')) alternar(); };
    cab.append(seta);
    secao.classList.add('caixa-recolhivel');
    aplicar();
    return secao;
  }

  /**
   * Comparativo Folha × PDV × Maquininha (P-66, Washington, 30/11/2026: organizar melhor a tela). Uma linha compara a Folha e a Maquininha com o PDV; o PDV é a referência.
   * maq: undefined = forma sem maquininha; null = maquininha sem leitura; número = centavos. Sem tolerância: qualquer diferença aparece. Devolve a linha com os problemas em texto.
   */
  function compararLinha({ rotulo, folha, pdv, maq }) {
    const moeda = C.moeda;
    const problemas = [];
    let maior = 0;
    if (folha === null) problemas.push('Sem valor na folha');
    else if (folha !== pdv) { problemas.push('Folha ' + moeda(Math.abs(folha - pdv)) + (folha > pdv ? ' a mais' : ' a menos') + ' que o PDV'); maior = Math.max(maior, Math.abs(folha - pdv)); }
    if (maq === null) problemas.push('Maquininha sem leitura');
    else if (maq !== undefined && maq !== pdv) { problemas.push('Maquininha ' + moeda(Math.abs(maq - pdv)) + (maq > pdv ? ' a mais' : ' a menos') + ' que o PDV'); maior = Math.max(maior, Math.abs(maq - pdv)); }
    return { rotulo, folha, pdv, maq, problemas, maior };
  }
  /**
   * A grade do comparativo: cabeçalho e linhas na MESMA grade (colunas alinhadas, números e títulos à direita); a linha que diverge ganha a marca vermelha à esquerda e a situação diz o que
   * difere, uma frase por linha. No celular cada linha vira um cartão: campo em cima, três valores com o nome de cada um e a situação embaixo. comMaquininha:false tira a coluna.
   */
  function comparativo(linhas, { comMaquininha = true } = {}) {
    const moeda = C.moeda;
    const cel = (classe, conteudo, rotulo) => { const c = U.el('span', classe); if (rotulo) c.dataset.rotulo = rotulo; if (conteudo instanceof Node) c.append(conteudo); else c.textContent = conteudo; return c; };
    const grade = U.el('div', 'caixa-comp' + (comMaquininha ? '' : ' sem-maq'));
    grade.setAttribute('role', 'table');
    const cab = U.el('div', 'caixa-comp-cab');
    cab.setAttribute('role', 'row');
    [['Campo', ''], ['Folha', ' num'], ['PDV', ' num'], ...(comMaquininha ? [['Maquininha', ' num']] : []), ['Situação', '']].forEach(([r, x]) => { const c = cel('caixa-comp-th' + x, r); c.setAttribute('role', 'columnheader'); cab.append(c); });
    grade.append(cab);
    linhas.forEach((l) => {
      const row = U.el('div', 'caixa-comp-linha' + (l.problemas.length ? ' diverge' : ''));
      row.setAttribute('role', 'row');
      const sit = U.el('span', 'caixa-comp-sit');
      if (!l.problemas.length) sit.append(U.situacao('✓ Confere', 'positivo'));
      else { sit.append(U.situacao(l.maior ? '▲▼ Diferença ' + moeda(l.maior) : 'Sem valor', 'negativo')); l.problemas.forEach((p) => sit.append(U.el('small', null, p))); }
      const campo = cel('caixa-comp-campo', l.rotulo);
      campo.setAttribute('role', 'rowheader');
      row.append(campo, cel('caixa-comp-val', l.folha === null ? '—' : moeda(l.folha), 'Folha'), cel('caixa-comp-val', moeda(l.pdv), 'PDV'),
        ...(comMaquininha ? [cel('caixa-comp-val', l.maq === undefined ? '—' : l.maq === null ? 'sem leitura' : moeda(l.maq), 'Maquininha')] : []), sit);
      grade.append(row);
    });
    return grade;
  }

  Object.assign(C, { compararLinha, comparativo, criarTela, dialogo, seletorPerfil, faixaDemo, registrar, abrir, recolhivel });
})();
