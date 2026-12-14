/*
 * MER - Agenda de Produção e MER - Pedidos de Produção (os dois em Saídas · Mercadorias → Lançamentos Produção).
 * "O mesmo fluxo do pedido… a máscara é a mesma… só que um vai para a cotação, o outro vai para o
 * mapa de produção" [33:35]: reaproveita o campo de repetição do Compras; muda a janela de demanda e
 * a entrega (mesmo dia ou dia seguinte). Desde 02/12/2026 a quantidade segue a regra da Ficha do Produto
 * (mínimo, múltiplos, máximo) e só o produto com a ficha completa pode ser pedido (RN02).
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio;
  const S = window.CicluzProducaoDados;
  const SV = window.CicluzProducaoServico;
  const U = window.CicluzComprasUI;
  const CD = window.CicluzComprasDominio;
  const M = window.CicluzProducao;
  const { el, botao, campo, entrada, seletor } = U;
  const FR = () => D.fichaRegras();
  const amanha = () => CD.isoData(CD.somarDias(new Date(), 1));
  const janelaTxt = (x) => x.janelaDe + '–' + x.janelaAte;
  // Janela de demanda sugerida (pedido extra e reposição): a mesma da reposição automática (D.janelaSugerida). A pessoa ajusta se precisar.
  const janelaSugerida = (agora, horas) => D.janelaSugerida(agora, horas);
  // A quantidade do pedido está na unidade do Como se pede (un ou kg); a do cadastro de produtos só vale sem ele.
  const un = (produtoId) => { const r = S.regra(produtoId); if (r && r.unidade) return r.unidade; const p = S.produto(produtoId); return p && p.unidade ? p.unidade.toLowerCase() : 'un'; };
  /** Produtos que a loja pode pedir: os fabricados com o Como se pede, menos o produto base (nunca é vendido, P-72 resposta 1). */
  const pediveis = () => S.produzidos().filter(({ r }) => r.papel !== 'base').sort((x, y) => x.p.descricao.localeCompare(y.p.descricao, 'pt-BR'));

  /** Como se pede, pela regra da Ficha: "De 18 em 18 un · máximo 216 · ASSADEIRA". */
  function textoDaRegra(id, r) {
    const passo = FR().passoDaRegra(r);
    const partes = [passo ? 'De ' + CD.numero(passo) + ' em ' + CD.numero(passo) + ' ' + un(id) : r.minimo != null ? 'Mínimo ' + CD.numero(r.minimo) + ' ' + un(id) : 'Quantidade livre'];
    if (r.maximo != null) partes.push('máximo ' + CD.numero(r.maximo));
    if (r.utensilioPadraoId) partes.push(S.nomeBem(r.utensilioPadraoId));
    return partes.join(' · ');
  }
  /**
   * O pedido da loja (padrão) e o da produção (daProducao, na reposição). No "pede ao estoque" (P-76), as duas regras: "Loja: de 1 em 1
   * un do estoque · produção: De 18 em 18 un · ASSADEIRA".
   */
  function textoRegra(id, daProducao = false) {
    const r = S.regra(id);
    if (!r) return 'Sem o Como se pede (cadastro do produto)';
    if (daProducao || r.modelo !== 'estoque') return textoDaRegra(id, r);
    const loja = D.regraDaLoja(r);
    return 'Loja: de ' + CD.numero(loja.minimo) + ' em ' + CD.numero(loja.minimo) + ' ' + un(id) + ' do estoque · produção: ' + textoDaRegra(id, r);
  }
  /** Ciclos (RN06/RN07) ou horas no contínuo, só como informação: "Isso equivale a 1,5 ciclos." */
  function textoCiclosDe(id, q) {
    const r = S.regra(id);
    if (!r || !(q > 0)) return '';
    const ciclos = FR().ciclosDoPedido(q, r.porUtensilio, r.utensiliosPorCiclo);
    if (ciclos != null) return FR().textoCiclos(ciclos);
    const horas = FR().horasDoPedido(q, r.capacidadeHora);
    return horas != null ? 'Isso equivale a ' + CD.numero(Math.round(horas * 100) / 100, 2) + (Math.round(horas * 100) === 100 ? ' hora de produção.' : ' horas de produção.') : '';
  }

  /**
   * Tabela de quantidades: confere com a regra da Ficha e mostra os ciclos. Produto que não pode ser pedido (sem o Como se pede) fica
   * com o campo desabilitado, sem quantidade, e o motivo; a ficha incompleta só avisa (B7). qtd: { produtoId: valor }
   */
  function tabelaQuantidades(produtoIds, qtd, { opcional = true, aoMudar = null, daProducao = false } = {}) {
    const box = el('div');
    box.append(U.tabela([
      ['Produto', (id) => {
        const s = el('span', 'compras-produto-celula');
        s.append(el('b', null, S.nomeProduto(id)), el('small', null, textoRegra(id, daProducao) + (D.comEstoqueDaRegra(S.regra(id)) ? ' · estoque livre ' + CD.numero(SV.estoqueLivre(id)) : '')));
        return s;
      }],
      ['Quantidade', (id) => {
        const r = daProducao ? S.regra(id) : D.regraDaLoja(S.regra(id));
        const motivo = SV.motivoSemPedido(id);
        // B7: a ficha incompleta não barra o pedido manual; só avisa que a ordem automática espera a ficha completa.
        const avisoFicha = motivo ? '' : SV.avisoFichaIncompleta(id);
        const w = el('span', 'compras-produto-celula');
        if (motivo) qtd[id] = null; // RN01: sem o Como se pede, o pedido deste produto não sai
        const i = entrada('number', qtd[id] ?? '', { min: 0, step: FR().passoDaRegra(r) || 'any', inputMode: 'decimal', placeholder: opcional ? '—' : '0' });
        i.className = 'producao-qtd';
        i.disabled = Boolean(motivo);
        i.setAttribute('aria-label', 'Quantidade de ' + S.nomeProduto(id));
        const dica = el('small');
        const mostra = () => {
          if (motivo) { dica.textContent = motivo; dica.classList.add('producao-erro'); return; }
          const v = Number(i.value);
          if (!String(i.value).trim()) { dica.textContent = avisoFicha; dica.classList.remove('producao-erro'); return; }
          const m = D.validarQuantidade(v, r);
          dica.textContent = m || [textoCiclosDe(id, v), avisoFicha].filter(Boolean).join(' ');
          dica.classList.toggle('producao-erro', Boolean(m));
        };
        i.oninput = () => { qtd[id] = String(i.value).trim() === '' ? null : Number(i.value); mostra(); if (aoMudar) aoMudar(); };
        mostra();
        w.append(i, dica);
        return w;
      }],
    ], produtoIds, { vazioTexto: 'Nenhum produto.' }));
    return box;
  }

  /* Unidade que pede (P-71 F4): só aparece quando há empresas em Configurações › Empresa. */
  const opcoesUnidade = () => S.empresas().map((e) => [e.id, (e.nomeFantasia || e.razaoSocial || 'Empresa') + ' · ' + S.nomeVinculo(e.vinculo)]);
  const seletorUnidade = (valor) => { const op = opcoesUnidade(); if (!op.length) return null; return seletor(op, valor || (op.length === 1 ? op[0][0] : ''), 'Selecione'); };

  /**
   * Painel do motor de ciclo (P-71 F5): para as quantidades digitadas, a massa por massa base, as batidas na masseira e quantos ciclos o
   * pedido ocupa no equipamento da Ficha (somando os produtos que dividem o mesmo equipamento). Só informação: pela resposta 3 do Rodrigo
   * à P-72, não sugere completar a fornada e não trava abaixo do mínimo. Mesma conta do envio (o estoque livre da unidade sai antes).
   */
  function painelMotor(produtoIds, qtd, { unidade = () => '', pedidoId } = {}) {
    const box = el('div', 'producao-motor compras-largo'); box.setAttribute('aria-live', 'polite');
    function atualizar() {
      const itens = produtoIds.filter((id) => qtd[id] > 0).map((id) => ({ produtoId: id, quantidade: qtd[id] }));
      const r = SV.previaDoMotor(itens, { unidadeId: unidade(), pedidoId });
      const linhas = [];
      r.grupos.forEach((g) => linhas.push(el('li', null, D.textoGrupoMassa(g, (v) => CD.numero(v)) + (g.abaixoDoMinimo ? '. Abaixo do mínimo da masseira (só informação).' : ''))));
      r.ciclos.forEach((e) => linhas.push(el('li', null, e.equipamento + ': ' + FR().textoCiclos(e.ciclos) + (e.produtos.length > 1 ? ' (' + e.produtos.map(S.nomeProduto).join(', ') + ')' : ''))));
      const ul = el('ul', 'producao-avisos'); ul.append(...linhas);
      box.replaceChildren(el('span', 'compras-rotulo', 'Motor de ciclo'), linhas.length ? ul : el('p', 'profiles-note', itens.length ? 'Sem peso por unidade nas fichas técnicas nem ciclo na Ficha do Produto: nada a mostrar.' : 'Digite as quantidades para ver a massa, as batidas e os ciclos.'));
    }
    atualizar();
    return { box, atualizar };
  }

  /* =====================================================================
   * Agendamento de pedidos de produção
   * ===================================================================== */
  let telaA = null;
  function abrirAgendamento() {
    if (!telaA) {
      telaA = U.criarTela({ id: 'producao-agendamento', titulo: 'MER - Agenda de Produção', caminho: M.CAMINHO + 'MER - Agenda de Produção', icone: 'agenda', voltar: M.voltarProducao });
      U.atalho(telaA, 'Novo agendamento', 'M12 5v14M5 12h14', () => formularioAgenda(), { criar: true });
      U.topoDoCartao(telaA.view); // cabeçalho e lista no padrão de referência do Design System (VND - Clientes, 13/12/2026)
      document.addEventListener('cicluz-producao-mudou', () => { if (telaA.view.classList.contains('show')) renderAgendas(); });
    }
    telaA.ativar();
    renderAgendas();
  }

  function renderAgendas() {
    const ativas = S.producao.dados.agendas.filter((a) => a.status === 'ativa').sort((a, b) => (a.janelaDe + a.inicio).localeCompare(b.janelaDe + b.inicio));
    const sec = U.faixaDaLista(U.secao('Agendamentos'), { botoes: [U.botaoTitulo('Novo Agendamento', 'Novo agendamento', () => formularioAgenda())], quantidade: ativas.length, descricao: ativas.length + ' agendamento(s) ativo(s)' });
    const lista = el('div', 'compras-lista');
    if (!pediveis().length) lista.append(U.vazio('Nenhum produto com a Ficha do Produto.', 'Cadastre o produto fabricado em Saídas · Mercadorias → Cadastros Geral Produção → MER - Ficha do Produto.'));
    else if (!ativas.length) lista.append(U.vazio('Nenhum agendamento.', 'Crie o primeiro com "Novo Agendamento".'));
    ativas.forEach((a) => {
      const box = el('div', 'compras-agenda');
      box.append(U.linhaLista({
        icone: 'agenda', titulo: 'Janela ' + janelaTxt(a) + ' · ' + a.produtoIds.length + ' produto(s)',
        detalhe: CD.resumoRegra(a.regra, a.inicio) + ' às ' + a.hora + ' · entrega ' + (a.entrega === 'seguinte' ? 'no dia seguinte' : 'no mesmo dia') + ' · ' + S.responsavel(a.responsavelId),
        direita: [botao('Editar', () => formularioAgenda(a)), botao('Excluir todas as futuras', () => U.confirmar('Excluir todas as futuras', 'As próximas datas deixam de existir. Pedidos já gerados continuam.', 'Excluir', () => { const r = SV.encerrarAgenda(a.id); if (r.erro) return r.erro; U.avisar('Agendamento encerrado.'); }), 'btn secondary perigo-texto')],
      }));
      const datas = el('div', 'compras-datas');
      datas.append(el('span', 'compras-rotulo', 'Próximos pedidos'));
      const prox = SV.proximasDatas(a);
      if (!prox.length) datas.append(el('small', 'profiles-note', 'Sem próximas datas.'));
      prox.forEach((o) => datas.append(botao(CD.dataCurta(o.data) + ' ' + o.hora, () => acoesData(a, o), 'compras-chip')));
      box.append(datas);
      lista.append(box);
    });
    sec.append(lista);
    telaA.body.replaceChildren(U.infoDaLista(sec, 'O pedido da loja para a produção, programado: produtos, janela de demanda (ex.: 06:00–08:00) e repetição. Na hora marcada, o pedido aparece em MER - Pedidos de Produção para conferir as quantidades e enviar.', 'producao-agenda'));
  }

  function acoesData(a, o) {
    U.dialogo({
      titulo: 'Pedido de ' + CD.dataLonga(o.data) + ' às ' + o.hora,
      subtitulo: 'Janela ' + janelaTxt(a),
      montar: (form) => {
        form.append(el('p', null, 'Exclua só esta data ou gere o pedido agora para testar. As demais datas continuam iguais.'));
        const rod = el('div', 'compras-form-rodape');
        rod.append(
          botao('Excluir só esta data', () => { const r = SV.cancelarData(a.id, o.previsto); form.closest('dialog').close(); U.avisar(r.erro || 'Data excluída.'); }),
          botao('Gerar o pedido agora (simulação)', () => { form.closest('dialog').close(); const n = SV.processarAgendas({ agendaId: a.id, previsto: o.previsto }); U.avisar(n ? 'Pedido gerado: veja em MER - Pedidos de Produção.' : 'Nada gerado.'); }),
        );
        form.append(rod, U.nota('A simulação faz o papel do agendador: cria o pedido como se a hora tivesse chegado.'));
      },
    });
  }

  /** Sem produto com o Como se pede não há o que pedir: explica o caminho e leva aos produtos fabricados. */
  function semProdutos() {
    U.confirmar('Nenhum produto com o Como se pede',
      'Para pedir à produção, o produto fabricado é cadastrado em MER - Produtos (Novo produto › Produto de fabricação própria): 1) preencha a etapa Como se pede (como fica pronto e como se pede); 2) crie a ficha técnica dele em MER - Ficha Técnica de Produtos, para a ficha ficar completa. Com a ficha incompleta o pedido manual segue, com aviso; a ordem automática espera a ficha completa.',
      'Abrir os produtos fabricados', () => { M.abrir('ficha-produto'); });
  }

  function formularioAgenda(a) {
    const produzidos = pediveis();
    if (!produzidos.length && !a) return semProdutos();
    const marcados = new Set(a ? a.produtoIds : []);
    const qtd = { ...(a?.quantidades || {}) };
    U.dialogo({
      titulo: a ? 'Editar agendamento' : 'Novo agendamento', largo: true,
      montar: (form) => {
        const sec = (t) => { const s = el('fieldset', 'compras-fieldset'); s.append(el('legend', null, t)); form.append(s); return s; };
        const s1 = sec('Quando a loja pede');
        const inicio = entrada('date', a?.inicio || amanha(), { min: a ? '' : S.hojeIso() });
        const hora = entrada('time', a?.hora || '18:00');
        s1.append(campo('Primeiro pedido em *', inicio), campo('Hora do pedido *', hora));
        const repeticao = window.CicluzComprasPedido.campoRepeticao(s1, a?.regra || { tipo: 'diaria' }, a?.termino, inicio);
        s1.append(U.nota('Semestral: escolha "Personalizado…", mensal, a cada 6.'));
        let aPartir = null;
        if (a) { aPartir = entrada('date', S.hojeIso() > a.inicio ? S.hojeIso() : a.inicio); s1.append(campo('Mudanças valem a partir de', aPartir)); }
        const s2 = sec('Para quando');
        const de = entrada('time', a?.janelaDe || '06:00');
        const ate = entrada('time', a?.janelaAte || '08:00');
        const entrega = seletor([['seguinte', 'No dia seguinte (pedido na véspera)'], ['mesmo', 'No mesmo dia']], a?.entrega || 'seguinte');
        s2.append(campo('Janela de demanda: de *', de), campo('Até *', ate), campo('Entrega', entrega));
        const s3 = sec('Quem pede');
        const resp = seletor(S.RESPONSAVEIS.map((u) => [u.id, u.nome]), a?.responsavelId || '', 'Selecione');
        s3.append(campo('Responsável pelo pedido *', resp, 'Pessoas com Acesso. Na hora agendada, o pedido vira tarefa na Agenda dela.'));
        const unidade = seletorUnidade(a?.unidadeId);
        if (unidade) s3.append(campo('Unidade que pede *', unidade, 'A cozinha de cada produto precisa atender esta unidade (MER - Locais de Produção).'));
        const s4 = sec('Produtos');
        s4.classList.add('compras-fieldset-lista');
        const caixa = el('div', 'compras-largo');
        s4.append(U.nota('Marque os produtos. A quantidade é opcional: preenchida, o pedido já nasce com ela (pedido pré-programado); vazia, quem pede informa na hora.'), caixa);
        const desenha = () => {
          caixa.replaceChildren(U.tabela([
            // RN01: produto sem o Como se pede não pode ser marcado (o que já estava marcado pode ser desmarcado). A ficha incompleta só avisa (B7).
            ['', ({ p }) => { const c = entrada('checkbox'); c.checked = marcados.has(p.id); c.disabled = Boolean(SV.motivoSemPedido(p.id)) && !c.checked; c.setAttribute('aria-label', 'Marcar ' + p.descricao); c.onchange = () => { c.checked ? marcados.add(p.id) : marcados.delete(p.id); desenha(); }; return c; }, 'centro'],
            ['Produto', ({ p }) => { const s = el('span', 'compras-produto-celula'); const motivo = SV.motivoSemPedido(p.id); s.append(el('b', null, p.descricao), el('small', motivo ? 'producao-erro' : null, motivo || [textoRegra(p.id), SV.avisoFichaIncompleta(p.id)].filter(Boolean).join(' · '))); return s; }],
          ], produzidos, { vazioTexto: 'Nenhum produto ligado à produção.' }));
          const ids = produzidos.filter(({ p }) => marcados.has(p.id)).map(({ p }) => p.id);
          if (ids.length) { caixa.append(el('span', 'compras-rotulo', 'Quantidade pré-programada (opcional)')); caixa.append(tabelaQuantidades(ids, qtd)); }
        };
        desenha();
        return { inicio, hora, repeticao, aPartir, de, ate, entrega, resp, unidade };
      },
      salvar: (c) => {
        const quantidades = {};
        [...marcados].forEach((id) => { if (qtd[id] != null) quantidades[id] = qtd[id]; });
        const r = SV.salvarAgenda({ produtoIds: [...marcados], quantidades, inicio: c.inicio.value, hora: c.hora.value, regra: c.repeticao.regra(), termino: c.repeticao.termino(), janelaDe: c.de.value, janelaAte: c.ate.value, entrega: c.entrega.value, responsavelId: c.resp.value, unidadeId: c.unidade ? c.unidade.value : '' }, a, c.aPartir?.value);
        if (r.erro) return r.erro;
        U.avisar('Agendamento salvo.');
      },
    });
  }

  /* =====================================================================
   * Pedidos de produção
   * ===================================================================== */
  let telaP = null;
  function abrirPedidos() {
    if (!telaP) {
      telaP = U.criarTela({ id: 'producao-pedidos', titulo: 'MER - Pedidos de Produção', caminho: M.CAMINHO + 'MER - Pedidos de Produção', icone: 'lista', voltar: M.voltarProducao });
      U.atalho(telaP, 'Pedido extra', 'M12 5v14M5 12h14', () => pedidoExtra(), { criar: true });
      U.topoDoCartao(telaP.view); // cabeçalho e cartão de botões no padrão de referência do Design System (13/12/2026)
      document.addEventListener('cicluz-producao-mudou', () => { if (telaP.view.classList.contains('show')) renderPedidos(); });
    }
    SV.processarAgendas();
    SV.processarEstoquesHorario(); // P-76: o pedido do dia de cada estoque de horário
    SV.lancarEstoque();
    telaP.ativar();
    renderPedidos();
  }

  /** De onde veio o pedido: extra, agendado ou o do estoque de horário (P-76). */
  const origemTxt = (p) => (p.origem === 'extra' ? 'Pedido extra' : p.origem === 'estoque_horario' ? 'Estoque de horário ' + (p.estoqueHorarioNome || '') + (p.responsavelId === 'automatico' ? ' (automático)' : '') : 'Agendado');
  const quemPediu = (p) => (p.responsavelId === 'automatico' ? 'Automático (pedido fixo diário)' : S.responsavel(p.responsavelId));
  /** Pedido manual do estoque de horário depois do horário limite: só avisa (P-76). */
  const avisoLimite = (p) => (SV.passouDoLimite(p) ? 'passou do horário limite (' + p.horarioLimite + ')' : p.origem === 'estoque_horario' && p.status === 'rascunho' && p.horarioLimite ? 'pedir até ' + p.horarioLimite : '');
  const situacaoPedido = (p) => { const [t, tom] = D.SITUACOES_PEDIDO[p.status] || [p.status, 'neutro']; return U.situacao(t, tom); };
  function progresso(p) {
    const ordens = S.producao.dados.ordens.filter((o) => o.pedidoId === p.id && o.status !== 'cancelada');
    const prontas = ordens.filter((o) => D.situacaoOrdem(o) === 'pronta').length;
    return ordens.length ? prontas + ' de ' + ordens.length + ' produto(s) pronto(s)' : '';
  }
  const ordenar = (a, b) => (a.dataEntrega + a.janelaDe).localeCompare(b.dataEntrega + b.janelaDe);

  function renderPedidos() {
    const todos = S.producao.dados.pedidos;
    const faixa = U.faixaDaLista(U.secao('Pedidos'), { botoes: [U.botaoTitulo('Pedido Extra', 'Pedido extra', () => pedidoExtra())] });
    const blocos = [U.infoDaLista(faixa, 'A loja pede para a produção por janela de demanda. Pedido agendado aparece em "Para fazer"; durante o dia, use o "Pedido Extra".', 'producao-pedidos')];
    // Reposição pelo modo da Ficha (P-76): o automático sai sozinho; o semiautomático vira sugestão que espera o aval; o manual não sugere.
    SV.reporAutomatico();
    const sugestoes = SV.sugestoesReposicao();
    if (sugestoes.length) {
      const sec = U.secao('Repor estoque', sugestoes.length);
      const box = el('div', 'compras-lista');
      sugestoes.forEach((x) => box.append(U.linhaLista({
        icone: 'estoque', titulo: S.nomeProduto(x.produtoId) + (x.nivel ? ' · ' + x.nivel : ''),
        detalhe: (x.nivel ? 'Estoque em cascata, nível ' + x.nivel + ': ' : '') + 'Livre ' + CD.numero(x.livre) + ' · mínimo ' + CD.numero(x.minimo) + (x.maximo != null ? ' · máximo ' + CD.numero(x.maximo) : '') + ' · sugerido produzir ' + CD.numero(x.quantidade) + ' ' + un(x.produtoId) + ' · ' + (x.setor ? 'aguarda o aval do responsável de ' + x.setor : 'aguarda o aval (a Ficha não diz o setor responsável)'),
        direita: botao('Aprovar e produzir', () => aprovarReposicao(x), 'btn'),
      })));
      sec.append(box, U.nota('Semiautomático: a sugestão só vira ordem de produção com o aval do responsável do setor do produto. No automático a ordem sai sozinha; no manual não há sugestão (Ficha do Produto).'));
      blocos.push(sec);
    }
    // Bloco D: estoque em cascata. Nível abaixo do mínimo pede a transferência do anterior; quem transfere registra em MER - Estoque em Cascata.
    const transferencias = SV.transferenciasPedidas();
    if (transferencias.length) {
      const sec = U.secao('Transferir entre níveis', transferencias.length);
      const box = el('div', 'compras-lista');
      transferencias.forEach((t) => box.append(U.linhaLista({
        icone: 'estoque', titulo: S.nomeProduto(t.produtoId),
        detalhe: 'Passar ' + CD.numero(t.quantidade) + ' ' + t.unidade + ' do ' + t.de + ' para o ' + t.para + (t.horas ? ' · fica pronto em ' + CD.numero(t.horas) + ' h' : '') + (t.falta > 0 ? ' · faltam ' + CD.numero(t.falta) + ' ' + t.unidade + ' no ' + t.de : ''),
        direita: botao('Registrar', () => U.abrirTelaNova('/novo/estoque-cascata'), 'btn'),
      })));
      sec.append(box, U.nota('Estoque em cascata: abaixo do mínimo, o nível pede a transferência do anterior. Registre a transferência feita em MER - Estoque em Cascata.'));
      blocos.push(sec);
    }
    const grupos = [
      ['Para fazer', todos.filter((p) => p.status === 'rascunho').sort(ordenar), (p) => botao('Fazer o pedido', () => fazerPedido(p), 'btn')],
      ['Na produção', todos.filter((p) => ['enviado', 'pronto', 'conferencia_loja'].includes(p.status)).sort(ordenar), (p) => botao('Ver', () => verPedido(p))],
      ['Recentes', todos.filter((p) => ['abastecido', 'cancelado'].includes(p.status)).sort((a, b) => ordenar(b, a)).slice(0, 15), (p) => botao('Ver', () => verPedido(p))],
    ];
    grupos.forEach(([titulo, lista, acao], gi) => {
      const sec = U.secao(titulo, lista.length);
      const box = el('div', 'compras-lista');
      if (!lista.length) box.append(U.vazio(gi === 0 ? 'Nada para fazer agora.' : 'Nenhum pedido.', gi === 0 ? 'Pedidos agendados aparecem aqui na hora marcada (para testar: Agendamento → próxima data → "Gerar o pedido agora").' : null));
      lista.forEach((p) => box.append(U.linhaLista({
        icone: p.origem === 'extra' ? 'raio' : 'lista',
        titulo: 'Nº ' + p.numero + ' · ' + CD.dataCurta(p.dataEntrega) + ' · janela ' + janelaTxt(p),
        detalhe: [origemTxt(p), p.unidadeId ? S.nomeEmpresa(p.unidadeId) : '', p.itens.length + ' produto(s)', quemPediu(p), progresso(p), avisoLimite(p)].filter(Boolean).join(' · '),
        direita: [situacaoPedido(p), acao(p)],
      })));
      sec.append(box);
      blocos.push(sec);
    });
    telaP.body.replaceChildren(...blocos);
  }

  function fazerPedido(p) {
    const qtd = Object.fromEntries(p.itens.map((i) => [i.produtoId, i.quantidade]));
    U.dialogo({
      titulo: 'Pedido nº ' + p.numero, subtitulo: 'Entrega ' + CD.dataLonga(p.dataEntrega) + ' · janela ' + janelaTxt(p), largo: true,
      montar: (form) => {
        if (SV.passouDoLimite(p)) form.append(el('p', 'profiles-error', 'Passou do horário limite (' + p.horarioLimite + ') para pedir: a produção pode não dar conta. O pedido ainda pode ser enviado.'));
        if (p.observacao) form.append(U.nota(p.observacao));
        const ids = p.itens.map((i) => i.produtoId);
        const unidade = seletorUnidade(p.unidadeId);
        if (unidade) form.append(campo('Unidade que pede *', unidade));
        const motor = painelMotor(ids, qtd, { unidade: () => (unidade ? unidade.value : p.unidadeId || ''), pedidoId: p.id });
        if (unidade) unidade.addEventListener('change', () => motor.atualizar());
        const area = tabelaQuantidades(ids, qtd, { aoMudar: () => motor.atualizar() });
        motor.atualizar();
        form.append(area, motor.box, U.nota('Quantidade vazia ou zero: o produto não vai neste pedido. Ao enviar, cada produto vira uma ordem de produção com a ficha padrão. Produto com a ficha pendente não vai (veja o motivo).'));
        const rod = el('div', 'compras-form-rodape');
        rod.append(botao('Cancelar este pedido', () => { form.closest('dialog').close(); U.confirmar('Cancelar pedido', 'Cancelar o pedido nº ' + p.numero + '?', 'Cancelar pedido', () => { const r = SV.cancelarPedido(p.id); if (r.erro) return r.erro; U.avisar('Pedido cancelado.'); }); }, 'btn secondary perigo-texto'));
        form.append(rod);
        return { unidade };
      },
      rotuloSalvar: 'Enviar à produção',
      salvar: (c) => {
        const r = SV.enviarPedido(p.id, p.itens.map((i) => ({ produtoId: i.produtoId, quantidade: qtd[i.produtoId] ?? null })), undefined, { unidadeId: c.unidade ? c.unidade.value : undefined });
        if (r.erro) return r.erro;
        U.avisar('Pedido enviado à produção.');
      },
    });
  }

  function pedidoExtra() {
    const produzidos = pediveis();
    if (!produzidos.length) return semProdutos();
    const qtd = {};
    U.dialogo({
      titulo: 'Pedido extra', subtitulo: 'Durante o dia, direto para a produção', largo: true,
      montar: (form) => {
        const sec = (t) => { const s = el('fieldset', 'compras-fieldset'); s.append(el('legend', null, t)); form.append(s); return s; };
        const s1 = sec('Para quando');
        const dia = entrada('date', S.hojeIso(), { min: S.hojeIso() });
        const agora = new Date();
        const j = janelaSugerida(agora, 2);
        const de = entrada('time', j.de);
        const ate = entrada('time', j.ate);
        const resp = seletor(S.RESPONSAVEIS.map((u) => [u.id, u.nome]), '', 'Selecione');
        const obs = entrada('text', '');
        obs.dataset.textoLivre = '';
        s1.append(campo('Dia *', dia), campo('Janela de: *', de), campo('Até *', ate), campo('Quem está pedindo *', resp), campo('Observação', obs));
        const unidade = seletorUnidade('');
        if (unidade) s1.append(campo('Unidade que pede *', unidade));
        const s2 = sec('Produtos');
        s2.classList.add('compras-fieldset-lista');
        const box = el('div', 'compras-largo');
        const ids = produzidos.map(({ p }) => p.id);
        const motor = painelMotor(ids, qtd, { unidade: () => (unidade ? unidade.value : '') });
        if (unidade) unidade.addEventListener('change', () => motor.atualizar());
        box.append(tabelaQuantidades(ids, qtd, { aoMudar: () => motor.atualizar() }));
        s2.append(box, motor.box);
        return { dia, de, ate, resp, obs, unidade };
      },
      rotuloSalvar: 'Enviar à produção',
      salvar: (c) => {
        const itens = Object.entries(qtd).filter(([, v]) => v != null).map(([produtoId, quantidade]) => ({ produtoId, quantidade }));
        const r = SV.pedidoExtra({ dataEntrega: c.dia.value, janelaDe: c.de.value, janelaAte: c.ate.value, itens, responsavelId: c.resp.value, observacao: c.obs.value, unidadeId: c.unidade ? c.unidade.value : '' });
        if (r.erro) return r.erro;
        U.avisar('Pedido extra enviado à produção.');
      },
    });
  }

  function verPedido(p) {
    const ordens = S.producao.dados.ordens.filter((o) => o.pedidoId === p.id);
    U.dialogo({
      titulo: 'Pedido nº ' + p.numero, subtitulo: 'Entrega ' + CD.dataLonga(p.dataEntrega) + ' · janela ' + janelaTxt(p), largo: true,
      montar: (form) => {
        const meta = el('p', 'compras-meta');
        // Prazo estimado (P-71 F6): pelo cronograma do dia (etapas em sequência, equipamentos um por vez).
        const cron = ['enviado'].includes(p.status) ? SV.cronogramaDoDia(p.dataEntrega) : null;
        const fimPedido = cron ? Math.max(0, ...ordens.filter((o) => cron.fimPorOrdem[o.id] != null).map((o) => cron.fimPorOrdem[o.id])) : 0;
        const prazo = fimPedido ? D.horaDosMinutos(fimPedido) + (D.minutosDaHora(p.janelaDe) != null && fimPedido > D.minutosDaHora(p.janelaDe) && p.dataEntrega === S.hojeIso() ? ' (depois do início da janela)' : '') : '';
        [['Situação', (D.SITUACOES_PEDIDO[p.status] || [p.status])[0]], ['Origem', origemTxt(p)], ['Pedido por', quemPediu(p)], p.unidadeId ? ['Unidade', S.nomeEmpresa(p.unidadeId)] : null, prazo ? ['Pronto por volta de', prazo] : null, p.observacao ? ['Obs.', p.observacao] : null]
          .filter(Boolean).forEach(([k, v]) => { const s = el('span'); s.append(k + ' ', el('b', null, v)); meta.append(s); });
        form.append(meta, U.tabela([
          ['Produto', (i) => S.nomeProduto(i.produtoId)],
          ['Pedido', (i) => CD.numero(i.quantidade) + ' ' + un(i.produtoId), 'num'],
          ['Do estoque', (i) => (i.doEstoque ? CD.numero(i.doEstoque) : '—'), 'num'],
          ['Produzir', (i) => CD.numero(i.produzir ?? i.quantidade), 'num'],
          ['Cozinha', (i) => (i.localProducaoId ? S.nomeLocalProducao(i.localProducaoId) + (i.tratamento ? ' · ' + D.nomeTratamento(i.tratamento) : '') : '—')],
          ['Ordem', (i) => { const o = ordens.find((x) => x.produtoId === i.produtoId); if (!o) return '—'; const [t, tom] = D.SITUACOES_ORDEM[D.situacaoOrdem(o)]; return U.situacao('Nº ' + o.numero + ' · ' + t, tom); }],
          ['Real', (i) => (i.real != null ? CD.numero(i.real) : '—'), 'num'],
          ['Sobra', (i) => (i.sobra != null ? CD.numero(i.sobra) : '—'), 'num'],
          ['Descarte', (i) => (i.descarte != null ? CD.numero(i.descarte) : '—'), 'num'],
        ], p.itens));
        if ((p.motor || []).length) form.append(U.nota('Massa: ' + p.motor.map((g) => g.nome + ' ' + CD.numero(g.kg) + ' kg' + (g.batidas ? ' em ' + g.batidas + (g.batidas > 1 ? ' batidas' : ' batida') : '')).join(' · ')));
        // Histórico: pedido enviado antes de 02/12/2026 com o antigo "estou ciente" (a liberação não existe mais; o registro fica).
        if (p.ciente) form.append(el('p', 'profiles-note', 'Registro antigo: liberado abaixo do mínimo da máquina por ' + (p.ciente.nome || 'quem enviou') + ': ' + p.ciente.motivo));
        if (p.status === 'enviado') {
          const rod = el('div', 'compras-form-rodape');
          rod.append(botao('Abrir no mapa de produção', () => { form.closest('dialog').close(); M.abrir('mapa', p.dataEntrega); }), botao('Cancelar pedido', () => { form.closest('dialog').close(); U.confirmar('Cancelar pedido', 'Cancelar o pedido nº ' + p.numero + '?', 'Cancelar pedido', () => { const r = SV.cancelarPedido(p.id); if (r.erro) return r.erro; U.avisar('Pedido cancelado.'); }); }, 'btn secondary perigo-texto'));
          form.append(rod);
        }
      },
    });
  }

  function aprovarReposicao(x) {
    const qtd = { [x.produtoId]: x.quantidade };
    U.dialogo({
      titulo: 'Repor ' + S.nomeProduto(x.produtoId), subtitulo: 'Livre ' + CD.numero(x.livre) + ' · mínimo ' + CD.numero(x.minimo), largo: true,
      montar: (form) => {
        const dia = entrada('date', S.hojeIso(), { min: S.hojeIso() });
        const agora = new Date();
        const j = janelaSugerida(agora, 3);
        const de = entrada('time', j.de);
        const ate = entrada('time', j.ate);
        const resp = seletor(S.RESPONSAVEIS.map((u) => [u.id, u.nome]), '', 'Selecione');
        const motor = painelMotor([x.produtoId], qtd);
        const area = tabelaQuantidades([x.produtoId], qtd, { opcional: false, daProducao: true, aoMudar: () => motor.atualizar() });
        form.append(campo('Dia *', dia), campo('Pronto entre: *', de), campo('E *', ate), campo(x.setor ? 'Aval de (responsável de ' + x.setor + ') *' : 'Aval de *', resp), area, motor.box);
        return { dia, de, ate, resp };
      },
      rotuloSalvar: 'Aprovar e produzir',
      salvar: (c) => {
        const r = SV.aprovarReposicao({ produtoId: x.produtoId, quantidade: qtd[x.produtoId], dataEntrega: c.dia.value, janelaDe: c.de.value, janelaAte: c.ate.value, responsavelId: c.resp.value });
        if (r.erro) return r.erro;
        U.avisar('Reposição aprovada: a ordem está no mapa de produção.');
        renderPedidos();
      },
    });
  }

  M.registrar('agendamento', abrirAgendamento);
  M.registrar('pedidos', abrirPedidos);
  window.CicluzProducaoPedidos = { tabelaQuantidades };
})();
