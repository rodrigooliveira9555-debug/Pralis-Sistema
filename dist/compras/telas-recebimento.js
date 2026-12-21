/*
 * Pedidos a receber (S1: /pedidos_finalizados). O recebimento conferido é a entrada de estoque da compra.
 * O estoque por produto e o extrato são a tela nova MER - Grupo Mercadorias (/novo/estoque-mercadorias, migração entrega 13, 21/12/2026).
 */
(function () {
  'use strict';
  const D = window.CicluzComprasDominio;
  const S = window.CicluzComprasDados;
  const U = window.CicluzComprasUI;
  const SV = window.CicluzComprasServico;
  const M = window.CicluzCompras;
  const { el, botao, campo, entrada, seletor } = U;
  const CAMINHO = 'Saídas · Mercadorias / Lançamentos / ';
  const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ORIGEM = { agendamento: 'Agendamento', rapida: 'Pedido urgente' };

  /* =====================================================================
   * Pedidos a receber
   * ===================================================================== */
  let telaP = null;
  let aba = 'caminho';
  let filtroForn = '';
  function abrirPedidos() {
    if (!telaP) { telaP = U.criarTela({ id: 'compras-pedidos', titulo: 'MER - Pedidos a Receber', caminho: CAMINHO + 'MER - Pedidos a Receber', icone: 'caminhao', voltar: M.voltarLancamentos }); U.topoDoCartao(telaP.view); }
    telaP.ativar();
    renderPedidos();
  }
  function renderPedidos() {
    const grupos = {
      caminho: S.dados.pedidos.filter((p) => p.status === 'confirmado' || p.status === 'recebido_parcial'),
      recebidos: S.dados.pedidos.filter((p) => p.status === 'recebido'),
      cancelados: S.dados.pedidos.filter((p) => p.status === 'cancelado'),
    };
    const abas = U.chips([['caminho', 'A caminho (' + grupos.caminho.length + ')'], ['recebidos', 'Recebidos (' + grupos.recebidos.length + ')'], ['cancelados', 'Cancelados (' + grupos.cancelados.length + ')']], aba, (v) => { aba = v; renderPedidos(); });
    abas.classList.add('compras-abas');
    const fornecedores = [...new Set(S.dados.pedidos.map((p) => p.fornecedorId))].map(S.fornecedor).filter(Boolean);
    const sf = seletor(fornecedores.map((f) => [f.id, f.nome]), filtroForn, 'Todos os fornecedores');
    sf.onchange = () => { filtroForn = sf.value; renderPedidos(); };
    const lista = grupos[aba].filter((p) => !filtroForn || p.fornecedorId === filtroForn).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    // As abas no cartão claro sob o cabeçalho; o filtro de fornecedor abre o quadro da lista (padrão do Design System).
    const sec = U.faixaDaLista(U.secao(''), { botoes: [abas], quantidade: lista.length, descricao: lista.length + ' pedido(s) nesta aba' });
    const l = el('div', 'compras-lista');
    const filtro = campo('Fornecedor', sf); filtro.classList.add('compras-corpo-filtros'); l.append(filtro);
    if (!lista.length) l.append(U.vazio(aba === 'caminho' ? 'Nada a caminho.' : 'Nada por aqui.', aba === 'caminho' ? 'O que for comprado na cotação aparece aqui para receber.' : ''));
    lista.forEach((p) => {
      const [txt, tom] = D.SITUACOES_PEDIDO[p.status];
      l.append(U.linhaLista({ icone: 'caminhao', titulo: (S.fornecedor(p.fornecedorId)?.nome || 'Pedido histórico') + ' · nº ' + p.numero, detalhe: p.itens.length + ' item(ns) · ' + (ORIGEM[p.origem] || 'Compra') + ' · comprado em ' + dataHora(p.criadoEm), direita: U.situacao(txt, tom), aoClicar: () => detalhe(p.id) }));
    });
    sec.append(l);
    telaP.body.replaceChildren(U.infoDaLista(sec, 'O que já foi comprado e vai chegar, e o que já chegou. O recebimento é feito aqui.', 'recebimento'));
  }

  function detalhe(id) {
    const p = S.dados.pedidos.find((x) => x.id === id);
    const etapas = [['confirmado', 'Comprado'], ['recebido_parcial', 'Recebido parcialmente'], ['recebido', 'Recebido']];
    const idx = etapas.findIndex((e) => e[0] === p.status);
    const temDev = p.itens.some((i) => i.devolvida > 0);
    U.dialogo({ padrao: true,
      titulo: S.fornecedor(p.fornecedorId)?.nome || 'Pedido',
      subtitulo: 'Pedido nº ' + p.numero + ' · ' + (ORIGEM[p.origem] || 'Compra'),
      largo: true,
      montar: (form) => {
        if (p.status !== 'cancelado') {
          const trilha = el('ol', 'compras-trilha');
          etapas.forEach(([, t], i) => trilha.append(el('li', i < idx ? 'feito' : i === idx ? 'atual' : '', t)));
          form.append(trilha);
        } else form.append(U.situacao('Cancelado', 'negativo'));
        const cols = [
          ['Produto', (i) => S.produto(i.produtoId)?.descricao || '—'],
          ['Custo', (i) => D.moeda(i.custo), 'num'],
          ['Pedido', (i) => D.numero(i.pedida), 'num'],
          ['Recebido', (i) => D.numero(i.recebida), 'num'],
        ];
        if (temDev) cols.push(['Devolvido', (i) => D.numero(i.devolvida), 'num']);
        cols.push(['Falta', (i) => D.numero(i.pendente), 'num']);
        form.append(U.tabela(cols, p.itens));
        const hist = el('section', 'compras-bloco');
        hist.append(el('h4', null, 'Histórico'));
        p.eventos.slice().reverse().forEach((e) => hist.append(el('p', 'compras-meta', dataHora(e.em) + ' · ' + (D.SITUACOES_PEDIDO[e.status]?.[0] || e.status) + ' · ' + e.quem + (e.obs ? ' — ' + e.obs : ''))));
        form.append(hist);
        const acoes = el('div', 'compras-form-rodape');
        if (p.status === 'confirmado' || p.status === 'recebido_parcial') {
          acoes.append(
            botao('Cancelar pedido', () => U.confirmar('Cancelar pedido', 'O pedido sai de "A caminho". O que já foi recebido continua no estoque.', 'Cancelar pedido', () => { const r = SV.cancelarPedido(p.id); if (r.erro) return r.erro; document.querySelectorAll('.compras-dialog[open]').forEach((d) => d.close()); U.avisar('Pedido cancelado.'); renderPedidos(); })),
            botao('Conferir recebimento', () => { form.closest('dialog').close(); conferir(p.id); }, 'btn'),
          );
        }
        form.append(acoes);
      },
    });
  }

  function conferir(id) {
    const p = S.dados.pedidos.find((x) => x.id === id);
    const pend = p.itens.filter((i) => i.pendente > 0);
    const ent = {};
    // Unidade do recebimento (P-43): a do estoque ou uma conversão do produto (ex.: CX = 12 UN); o estoque entra na unidade dele.
    pend.forEach((i) => { ent[i.id] = { recebido: '', devolvido: '', motivo: '', unidade: (S.produto(i.produtoId) || {}).unidade || '' }; });
    const fator = (i) => D.fatorDaUnidade(S.produto(i.produtoId), ent[i.id].unidade) || 1;
    const noEstoque = (i, v) => +((D.lerNumero(v) || 0) * fator(i)).toFixed(3);
    U.dialogo({ padrao: true,
      titulo: 'Conferir recebimento',
      subtitulo: (S.fornecedor(p.fornecedorId)?.nome || '') + ' · pedido nº ' + p.numero,
      largo: true,
      montar: (form) => {
        const resumo = el('p', 'compras-meta');
        const inputs = {};
        const atualiza = () => {
          let entra = 0, dev = 0;
          pend.forEach((i) => {
            entra += noEstoque(i, ent[i.id].recebido); dev += noEstoque(i, ent[i.id].devolvido);
            const prod = S.produto(i.produtoId);
            if (inputs[i.id] && inputs[i.id].conv) inputs[i.id].conv.textContent = fator(i) !== 1 && ent[i.id].recebido ? '= ' + D.numero(noEstoque(i, ent[i.id].recebido)) + ' ' + (prod.unidade || '') + ' no estoque' : '';
          });
          resumo.replaceChildren(U.situacao('+' + D.numero(entra) + ' no estoque', 'positivo'), U.situacao(D.numero(dev) + ' devolvido', dev ? 'atencao' : 'neutro'));
        };
        const atalhos = el('div', 'compras-form-rodape');
        atalhos.append(
          botao('Recebi tudo', () => { pend.forEach((i) => { const un = (S.produto(i.produtoId) || {}).unidade || ''; ent[i.id].unidade = un; if (inputs[i.id].u) inputs[i.id].u.value = un; ent[i.id].recebido = String(i.pendente); ent[i.id].devolvido = ''; inputs[i.id].r.value = String(i.pendente).replace('.', ','); inputs[i.id].d.value = ''; }); atualiza(); }),
          botao('Zerar', () => { pend.forEach((i) => { ent[i.id] = { recebido: '', devolvido: '', motivo: '' }; inputs[i.id].r.value = inputs[i.id].d.value = inputs[i.id].m.value = ''; }); atualiza(); }),
        );
        const tab = U.tabela([
          ['Produto', (i) => { const s = el('span', 'compras-produto-celula'); s.append(el('b', null, S.produto(i.produtoId).descricao), el('small', null, 'Pedido ' + D.textoNaForma(S.produto(i.produtoId), i.pedida, i.compraEm) + ' · já recebido ' + D.numero(i.recebida))); return s; }],
          ['Falta', (i) => D.numero(i.pendente) + ' ' + ((S.produto(i.produtoId) || {}).unidade || ''), 'num'],
          ['Unidade', (i) => {
            const prod = S.produto(i.produtoId) || {};
            const outras = D.unidadesDeRecebimento(prod);
            if (!outras.length) return el('span', null, prod.unidade || '');
            const s = U.seletor([[prod.unidade, prod.unidade + ' (do estoque)'], ...outras.map((u) => [u, u + ' = ' + D.numero(D.fatorDaUnidade(prod, u)) + ' ' + prod.unidade])], ent[i.id].unidade);
            s.setAttribute('aria-label', 'Unidade do recebimento de ' + prod.descricao);
            s.onchange = () => { ent[i.id].unidade = s.value; atualiza(); };
            (inputs[i.id] = inputs[i.id] || {}).u = s;
            return s;
          }],
          ['Recebido', (i) => { const box = el('span', 'compras-recebido'); const x = entrada('text', '', { inputMode: 'decimal', placeholder: '0' }); x.style.maxWidth = '100px'; x.setAttribute('aria-label', 'Recebido de ' + S.produto(i.produtoId).descricao); x.oninput = () => { ent[i.id].recebido = x.value; atualiza(); }; const conv = el('small', 'profiles-note'); (inputs[i.id] = inputs[i.id] || {}).r = x; inputs[i.id].conv = conv; box.append(x, conv); return box; }],
          ['Devolvido', (i) => { const x = entrada('text', '', { inputMode: 'decimal', placeholder: '0' }); x.style.maxWidth = '100px'; x.setAttribute('aria-label', 'Devolvido de ' + S.produto(i.produtoId).descricao); x.oninput = () => { ent[i.id].devolvido = x.value; atualiza(); }; inputs[i.id].d = x; return x; }],
          ['Motivo da devolução', (i) => { const x = entrada('text', '', { placeholder: 'Se devolveu' }); x.dataset.textoLivre = '1'; x.setAttribute('aria-label', 'Motivo da devolução de ' + S.produto(i.produtoId).descricao); x.oninput = () => { ent[i.id].motivo = x.value; }; inputs[i.id].m = x; return x; }],
        ], pend);
        const obs = el('textarea'); obs.rows = 2;
        form.append(atalhos, tab, campo('Observação da conferência', obs), resumo, U.nota('Item com devolução fecha. O que entra vai para o estoque com registro no extrato.'));
        atualiza();
        return { obs };
      },
      rotuloSalvar: 'Confirmar recebimento',
      salvar: (c) => {
        const entrada2 = {};
        // O estoque entra na unidade dele: o que foi digitado em caixa (ou outra conversão) vira unidades do estoque.
        pend.forEach((i) => {
          const un = ent[i.id].unidade; const prod = S.produto(i.produtoId) || {};
          entrada2[i.id] = { recebido: noEstoque(i, ent[i.id].recebido), devolvido: noEstoque(i, ent[i.id].devolvido), motivo: ent[i.id].motivo,
            ...(un && un !== prod.unidade ? { unidade: un, quantidadeNaUnidade: D.lerNumero(ent[i.id].recebido) || 0 } : {}) };
        });
        const r = SV.receberPedido(p.id, entrada2, c.obs.value);
        if (r.erro) return r.erro;
        U.avisar(r.status === 'recebido' ? 'Pedido recebido. Estoque atualizado.' : 'Recebimento parcial registrado.');
        renderPedidos();
      },
    });
  }

  M.registrar('pedidos', abrirPedidos);
})();
