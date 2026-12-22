/*
 * Compras — entrada do módulo no menu do S2.
 * Lugar no menu (vídeo do Rodrigo, 06/11/2026; revisto pelo Zé em 23/11/2026): Saídas · Mercadorias → Lançamentos recebe
 * o agendamento e os cards de rotina (agenda → pede → cota → recebe); Cadastros Geral recebe MER - Fornecedores,
 * MER - Produtos, Unidades de Medida e MER - Catálogo e Preço-Base; Estoques recebe MER - Grupo Mercadorias e
 * MER - Contagem de Estoque. O agendamento saiu do menu Agenda (um caminho só).
 * Cada tela se registra com CicluzCompras.registrar(nome, abrir).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const telas = {};

  const CARDS = [
    ['agendamento', 'MER - Agenda de Pedidos', 'Pedidos de compra que se repetem', 'agenda'],
    ['solicitacao', 'MER - Pedido de Compra', 'Fazer o pedido e enviar aos fornecedores', 'lista'],
    ['cotacao', 'MER - Cotação por Fornecedor', 'Produtos em cotação e decisões', 'cotacao'],
    ['pedidos', 'MER - Pedidos a Receber', 'O que foi comprado e o recebimento', 'caminhao'],
  ];
  const ESTOQUES = [
    ['estoque', 'MER - Grupo Mercadorias', '', 'estoque'],
    ['conferencias', 'MER - Contagem de Estoque', 'Contagem cega, recontagem e aprovação', 'conferencia'],
  ];
  const CADASTROS = [
    ['fornecedores', 'MER - Fornecedores', 'Quem vende para a loja', 'fornecedor'],
    ['produtos', 'MER - Produtos', 'Cadastro, como se compra e estoque mínimo', 'produto'],
    ['unidades', 'Unidades de Medida', 'Siglas de embalagem, medida de compra e conversões', 'lista'],
    ['cadastro', 'MER - Catálogo e Preço-Base', 'Quem vende o quê, histórico de compras e preço-base', 'cadastro'],
  ];
  const icone = (target) => {
    const nome = target.replace(/^compras:/, '');
    const item = [...CARDS, ...CADASTROS, ...ESTOQUES].find((c) => c[0] === nome);
    return U.svg(U.ICONES[item ? item[3] : 'compras']);
  };

  const voltarLancamentos = () => menuBack(3, 'Lançamentos')();
  const voltarCadastros = () => menuBack(3, 'Cadastros Geral')();
  const voltarEstoques = () => menuBack(3, 'Estoques')();

  function registrar(nome, abrir) { telas[nome] = abrir; }
  function abrir(nome) {
    // MER e DES - Fornecedores: o mesmo cadastro, tela nova em React (/novo/fornecedores; 22/12/2026), na cor de onde foi aberto.
    if (nome === 'fornecedores') return U.abrirTelaNova('/novo/fornecedores');
    if (nome === 'fornecedores-des') return U.abrirTelaNova('/novo/fornecedores-servico');
    // VND - Clientes (Entradas · Vendas): cadastro próprio, na cor de Entradas.
    if (nome === 'clientes-vnd') return window.CicluzComprasClientes.abrir();
    // VND - Horário de Funcionamento (Entradas · Vendas · Cadastros Geral).
    if (nome === 'horario-funcionamento') return window.CicluzHorarioFuncionamento.abrir();
    // DES - Organograma Multifuncional (Gestão de Pessoas › Cadastros) — ambiente de teste, 27/11/2026.
    if (nome === 'organograma-multifuncional') return window.CicluzOrganogramaMultifuncional.abrir();
    // MER - Produtos: tela nova (React, /novo/produtos, 03/12/2026); o Voltar de lá volta aos cartões do grupo.
    if (nome === 'produtos') return U.abrirTelaNova('/novo/produtos');
    // Unidades de Medida: tela nova (React, /novo/unidades-medida; migração, entrega 11, 21/12/2026).
    if (nome === 'unidades') return U.abrirTelaNova('/novo/unidades-medida');
    // MER - Catálogo e Preço-Base: tela nova (React, /novo/catalogo-preco-base; migração, entrega 12, 21/12/2026).
    if (nome === 'cadastro') return U.abrirTelaNova('/novo/catalogo-preco-base');
    // MER - Contagem de Estoque e MER - Grupo Mercadorias (o estoque e o extrato): telas novas (React; migração, entrega 13, 21/12/2026).
    if (nome === 'conferencias') return U.abrirTelaNova('/novo/contagem-estoque');
    if (nome === 'estoque') return U.abrirTelaNova('/novo/estoque-mercadorias');
    // MER - Agenda de Pedidos: tela nova (React, /novo/agenda-pedidos; migração, entrega 14, 21/12/2026).
    if (nome === 'agendamento') return U.abrirTelaNova('/novo/agenda-pedidos');
    // MER - Pedido de Compra: tela nova em React (migração, entrega 15, parte 1, 21/12/2026).
    if (nome === 'solicitacao') return U.abrirTelaNova('/novo/pedido-compra');
    // MER - Cotação por Fornecedor e Pedido Urgente: tela nova em React (/novo/cotacao; 22/12/2026); a página do fornecedor é /novo/cotacao-fornecedor.
    if (nome === 'cotacao') return U.abrirTelaNova('/novo/cotacao');
    // MER - Pedidos a Receber: tela nova em React (migração, entrega 16, 21/12/2026).
    if (nome === 'pedidos') return U.abrirTelaNova('/novo/pedidos-receber');
    const t = telas[nome];
    if (t) return t();
    console.warn('Compras: tela não encontrada', nome);
  }

  window.CicluzCompras = {
    cards: () => CARDS.map(([id, t, d]) => [t, d, 'compras:' + id]),
    estoqueCards: () => ESTOQUES.map(([id, t, d]) => [t, d, 'compras:' + id]),
    cadastroCards: () => CADASTROS.map(([id, t, d]) => [t, d, 'compras:' + id]),
    icone, abrir, registrar, voltarLancamentos, voltarCadastros, voltarEstoques,
  };
})();
