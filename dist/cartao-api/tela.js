/*
 * Entradas › API › VND - API Transações de Cartão (30/11/2026, Washington, P-66): o CAMINHO da API de cartão, já criado e ainda sem ligação.
 * O Washington disse onde ela mora (Entradas › API) e pediu o caminho pronto. Não há fonte definida, contrato nem chave: a tela mostra a situação
 * "Ainda não ligada" e o que a leitura precisa trazer, sem inventar dado. Quando a fonte existir, a leitura entra nesta mesma tela.
 * O Fechamento do caixa não depende dela: hoje soma os relatórios das maquininhas (leitura simulada).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const A = window.CicluzTransferencias && window.CicluzTransferencias.pecas;
  if (!U || !A) return;
  const { el } = U;
  const COR = '#eab308';
  const COR_TEXTO = '#785600';
  U.ICONES.cartaoApi = '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>';
  let tela = null;

  const valor = (texto) => el('span', 'transferencia-linha-valor', texto);

  function montar() {
    const { linha, quadro, secao } = A;
    const corpo = el('div', 'transferencia-tela transferencia-corpo');
    corpo.append(
      secao('Situação', quadro(linha('Ligação', U.situacao('Ainda não ligada', 'atencao')), linha('Fonte', valor('A definir')), linha('Dados lidos', valor('Nenhum'))),
        U.nota('O caminho da API de cartão está criado. Falta definir a fonte dos dados, o contrato e a chave de acesso; até lá esta tela não lê nada.')),
      secao('O que a leitura precisa trazer', quadro(
        linha('NSU de cada transação', valor('Obrigatório')),
        linha('Maquininha de cada PDV', valor('Obrigatório')),
        linha('Valor e forma de pagamento', valor('Crédito, débito, Pix e voucher')),
        linha('Data e hora', valor('HH:MM:SS')),
      ), U.nota('O CREARE não traz o NSU nem diz qual maquininha está em qual PDV, e o Extrato TNP é de conta bancária (P-52). Por isso a fonte ainda está em aberto.')),
      secao('Enquanto isso', quadro(linha('Conferência do cartão no Fechamento', valor('Relatórios das maquininhas')), linha('Leitura dos relatórios', valor('Simulada, sem IA')))),
    );
    tela.body.replaceChildren(corpo);
  }

  function abrir() {
    if (!tela) {
      tela = U.criarTela({
        id: 'cartao-api-view', titulo: 'VND - API Transações de Cartão', caminho: 'Entradas · Vendas / Faturamento / API / VND - API Transações de Cartão',
        icone: 'cartaoApi', voltar: () => openSection(sections[0][0], 'API', 'tree', COR), cor: COR, corTexto: COR_TEXTO,
      });
    }
    tela.ativar();
    montar();
  }

  const CARDS = [['VND - API Transações de Cartão', 'Transações das maquininhas, por PDV (ainda não ligada)', 'cartao-api:transacoes']];
  window.CicluzCartaoApi = {
    cards: () => CARDS.map((c) => [...c]),
    abrir: (id) => { if (id === 'transacoes') abrir(); },
  };
})();
