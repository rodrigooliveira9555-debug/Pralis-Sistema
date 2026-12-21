/*
 * MER - Pedido de Compra (S1: /solicitacao_compra). A MER - Agenda de Pedidos saiu para a tela nova /novo/agenda-pedidos (React; migração,
 * entrega 14, 21/12/2026): os agendamentos, as datas e o agendador moram no servidor (/api/compras/agendas-pedidos). Ao abrir, esta tela
 * pede ao servidor as datas que chegaram (dist/compras/agenda-pedidos-api.js) em vez de rodar o agendador no aparelho.
 */
(function () {
  'use strict';
  const D = window.CicluzComprasDominio;
  const S = window.CicluzComprasDados;
  const U = window.CicluzComprasUI;
  const SV = window.CicluzComprasServico;
  const M = window.CicluzCompras;
  const { el, botao, entrada } = U;
  const CAMINHO = 'Saídas · Mercadorias / Lançamentos / ';

  /* =====================================================================
   * Solicitação de compra
   * ===================================================================== */
  let telaS = null;
  function abrirSolicitacao() {
    if (!telaS) { telaS = U.criarTela({ id: 'compras-solicitacao', titulo: 'MER - Pedido de Compra', caminho: CAMINHO + 'MER - Pedido de Compra', icone: 'lista', voltar: M.voltarLancamentos }); U.topoDoCartao(telaS.view); }
    telaS.ativar();
    renderSolicitacao();
    // O agendador é do servidor: as datas que chegaram viram pedido lá; se nasceu algum, a página traz o documento novo.
    window.CicluzAgendaPedidosApi.processarERecarregar();
  }

  function renderSolicitacao() {
    const pend = S.dados.ocorrencias.filter((o) => o.situacao === 'aguardando_conferencia').sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
    const agendas = S.dados.agendas.filter((a) => a.status === 'ativa' && !pend.some((o) => o.agendaId === a.id));
    const s1 = U.faixaDaLista(U.secao('Para enviar'), { quantidade: pend.length, descricao: pend.length + ' pedido(s) para enviar' });
    const l1 = el('div', 'compras-lista');
    if (!pend.length) l1.append(U.vazio('Nada esperando você agora.', 'Para testar, gere um pedido em Lançamentos → MER - Agenda de Pedidos → próxima data → "Gerar o pedido agora".'));
    pend.forEach((o) => {
      const a = S.dados.agendas.find((x) => x.id === o.agendaId);
      l1.append(U.linhaLista({ icone: 'compras', titulo: S.nomeGrupo(a.grupoId, a.subgrupoId), detalhe: 'Pedido de ' + D.dataCurta(o.data) + ' ' + o.hora + ' · ' + a.produtoIds.length + ' produto(s) · ' + S.responsavel(a.responsavelId), direita: botao('Fazer o pedido', () => fazerPedido(o), 'btn') }));
    });
    s1.append(l1);
    const s2 = U.secao('Agendados', agendas.length);
    const l2 = el('div', 'compras-lista');
    if (!agendas.length) l2.append(U.vazio('Nenhum agendamento sem pedido pendente.'));
    agendas.forEach((a) => {
      const prox = SV.proximasDatas(a, 1)[0];
      l2.append(U.linhaLista({ icone: 'agenda', titulo: S.nomeGrupo(a.grupoId, a.subgrupoId), detalhe: a.produtoIds.length + ' produto(s) · ' + D.resumoRegra(a.regra, a.inicio) + ' · ' + S.responsavel(a.responsavelId), direita: el('small', 'profiles-note', prox ? 'Próximo ' + D.dataCurta(prox.data) + ' ' + prox.hora : 'Sem próximas datas') }));
    });
    s2.append(l2);
    telaS.body.replaceChildren(U.infoDaLista(s1, 'Os pedidos agendados que você executa. Na data, faça o pedido: ponha as quantidades e envie aos fornecedores.', 'pedido-compra'), s2);
  }

  function fazerPedido(o) {
    const a = S.dados.agendas.find((x) => x.id === o.agendaId);
    const b = S.bolinhas();
    const produtos = a.produtoIds.map(S.produto).filter((p) => p && p.liberadoCompra && p.status === 'ativo');
    const qtd = {};
    const escolha = {};
    const forma = {}; // referência de compra escolhida por produto ("Comprar em")
    let busca = '';
    const noEstoque = (p) => { const f = D.formasDePedir(p).find((x) => x.unidade === forma[p.id]); return +((D.lerNumero(qtd[p.id]) || 0) * (f ? f.fator : 1)).toFixed(3); };
    U.dialogo({ padrao: true,
      titulo: S.nomeGrupo(a.grupoId, a.subgrupoId),
      largo: true,
      montar: (form) => {
        const meta = el('p', 'compras-meta');
        [['Pedido de', D.dataCurta(o.data) + ' ' + o.hora], ['Resposta em', a.prazoHoras + ' h'], ['Variação aceita', a.margemPct + '%'], a.recebimentoInicio ? ['Recebemos das', a.recebimentoInicio + ' às ' + a.recebimentoFim] : null].filter(Boolean)
          .forEach(([k, v]) => { const s = el('span'); s.append(k + ' ', el('b', null, v)); meta.append(s); });
        const topo = el('div', 'compras-linha-info');
        topo.append(U.busca('Buscar produto', (v) => { busca = v; desenha(); }), U.legendaBolinhas());
        const box = el('div');
        // DP bloco 13.6: produto com componente restrito no PGR só gera aviso (âmbar); o pedido segue.
        const restritos = window.CicluzComprasRestritos.caixa((id) => (S.produto(id) || {}).descricao || 'Produto');
        const avisarRestritos = () => restritos.mostrar(produtos.filter((p) => String(qtd[p.id] ?? '').trim()).map((p) => p.id));
        form.append(meta, topo, box, restritos.box, U.nota('Quantidade vazia: o produto não vai neste pedido. Cada fornecedor recebe só os produtos dele.'));
        function desenha() {
          const lista = produtos.filter((p) => U.dobrar(p.descricao).includes(U.dobrar(busca)));
          box.replaceChildren(U.tabela([
            ['Produto', (p) => { const s = el('span', 'compras-produto-celula'); s.append(el('b', null, p.descricao), U.bolinhasDe(p.id, b), el('small', null, 'Estoque ' + D.numero(p.saldo) + ' · máx. ' + (p.estoqueMax ?? '—') + ' ' + (p.unidade || ''))); return s; }],
            // 09/12/2026 (Zé): o pedido escolhe a referência de compra ("Comprar em"); a quantidade é digitada nela e vira unidade de estoque.
            ['Quantidade', (p) => {
              const box = el('span', 'compras-recebido');
              const i = entrada('text', qtd[p.id] ?? '', { inputMode: 'decimal', placeholder: '—' }); i.style.maxWidth = '110px'; i.setAttribute('aria-label', 'Quantidade de ' + p.descricao);
              const formas = D.formasDePedir(p);
              if (!(p.id in forma)) forma[p.id] = D.formaPadraoDePedir(p);
              const conv = el('small', null, '');
              const mostra = () => { const f = formas.find((x) => x.unidade === forma[p.id]); const q = D.lerNumero(qtd[p.id]); conv.textContent = f && f.fator !== 1 && q > 0 ? '= ' + D.numero(q * f.fator) + ' ' + (p.unidade || '') + ' no estoque' : ''; };
              i.oninput = () => { qtd[p.id] = i.value; mostra(); avisarRestritos(); };
              box.append(i);
              if (formas.length > 1) {
                const s = U.seletor(formas.map((f) => [f.unidade, f.unidade]), forma[p.id]);
                s.setAttribute('aria-label', 'Comprar em: ' + p.descricao);
                s.onchange = () => { forma[p.id] = s.value; mostra(); };
                box.append(s);
              } else box.append(el('span', null, p.unidade || ''));
              box.append(conv);
              mostra();
              return box;
            }],
            ['Vai para', (p) => {
              const fs = SV.fornecedoresConvidaveis(p.id);
              if (fs.length) return el('span', 'compras-vai-para', fs.map((f) => f.nome).join(', '));
              const indisponiveis = S.fornecedoresDoProduto(p.id).filter((f) => !D.podeConvidar(f));
              const s = el('select');
              s.add(new Option('Escolha o fornecedor', ''));
              S.dados.fornecedores.slice().sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')).forEach((f) => { const op = new Option(f.nome + (D.podeConvidar(f) ? '' : ' — ' + D.motivoNaoConvidavel(f)), f.id); op.disabled = !D.podeConvidar(f); s.add(op); });
              s.value = escolha[p.id] || '';
              s.onchange = () => { escolha[p.id] = s.value; };
              const w = el('span', 'compras-produto-celula');
              w.append(s);
              if (indisponiveis.length) w.append(el('small', null, 'Indisponível: ' + indisponiveis.map((f) => f.nome + ' (' + D.motivoNaoConvidavel(f) + ')').join(', ')));
              return w;
            }],
          ], lista, { vazioTexto: 'Nenhum produto.' }));
        }
        desenha();
      },
      rotuloSalvar: 'Enviar aos fornecedores',
      salvar: () => {
        const itens = produtos.filter((p) => String(qtd[p.id] ?? '').trim()).map((p) => ({ produtoId: p.id, quantidade: noEstoque(p), fornecedorId: escolha[p.id] || '', compraEm: forma[p.id] || '' }));
        const r = SV.enviarSolicitacao(o.id, itens);
        if (r.erro) return r.erro;
        renderSolicitacao();
        setTimeout(() => window.CicluzComprasCotacao.mostrarConvites(r.rodadaId), 50);
      },
    });
  }

  M.registrar('solicitacao', abrirSolicitacao);
})();
