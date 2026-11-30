/*
 * Configurações → Diversos → Leitura por IA (30/11/2026, Washington, P-66): o LUGAR das informações da leitura por foto, já pronto e desligado.
 * Pedido: "deixe essas opções já preparadas, em configurações; quando tiver definido, basta inserir as informações".
 * Os campos existem (provedor, modelo, limite de custo, chave) e estão travados: ainda não há onde guardar. A chave NUNCA vai para o
 * aparelho (localStorage); ela é segredo do servidor e precisa de uma rota e de um lugar no banco (migration), que dependem da
 * decisão de provedor, contrato e custo. Hoje a leitura da folha e dos relatórios das maquininhas é simulada no Caixa.
 */
(function () {
  'use strict';
  const A = window.CicluzAcessos; const U = window.CicluzComprasUI;
  if (!A || !U || !window.CicluzTransferencias) return;
  const { el, entrada } = U;
  let tela = null;

  function travado(placeholder) {
    const campo = entrada('text', '', { placeholder, autocomplete: 'off', readOnly: true });
    campo.disabled = true;
    return campo;
  }

  function montar() {
    const { linha, linhaDe, quadro, secao } = window.CicluzTransferencias.pecas;
    const valor = (texto) => el('span', 'transferencia-linha-valor', texto);
    const corpo = el('div', 'transferencia-tela transferencia-corpo');
    corpo.append(
      secao('Situação', quadro(linha('Leitura por IA', U.situacao('Desligada', 'neutro'))),
        U.nota('Os campos abaixo estão prontos, mas travados: falta definir o provedor, a chave e o custo. Quando isso estiver decidido, é só preenchê-los aqui.')),
      secao('Provedor', quadro(linhaDe('Provedor', travado('A definir')), linhaDe('Modelo', travado('A definir')), linhaDe('Chave de acesso', travado('Guardada só no servidor'))),
        U.nota('A chave não é guardada neste aparelho. Ela fica no servidor, e a tela só mostra se está cadastrada, nunca o valor.')),
      secao('Custo', quadro(linhaDe('Limite de custo por mês (R$)', travado('A definir')), linhaDe('Aviso ao chegar em (%)', travado('A definir')))),
      secao('Onde a IA lê', quadro(
        linha('Relatório de fechamento do PDV', valor('Etapa 1 do Fechamento')),
        linha('Relatório de cada maquininha', valor('Etapa 2 do Fechamento')),
      ), U.nota('Hoje essas duas leituras são simuladas no Caixa. Com a IA ligada, elas leem a foto ao anexar e os valores lidos continuam travados.')),
    );
    tela.body.replaceChildren(corpo);
  }

  function abrir() {
    if (!tela) tela = A.criarTela({ id: 'acessos-ia-leitura', titulo: 'Leitura por IA', tela: 'ia-leitura' });
    tela.ativar();
    montar();
  }
  A.registrar('ia-leitura', abrir);
})();
