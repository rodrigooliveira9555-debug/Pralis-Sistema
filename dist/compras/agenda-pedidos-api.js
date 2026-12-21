/*
 * MER - Agenda de Pedidos no servidor (migração, entrega 14, 21/12/2026): os agendamentos, as datas e o agendador moram em
 * /api/compras/agendas-pedidos (tela nova /novo/agenda-pedidos; regras em servidor/shared/src/compras/agenda-pedidos.ts). Aqui só a
 * porta que a tela antiga de MER - Pedido de Compra usa ao abrir: as datas que chegaram viram pedido NO SERVIDOR (com a tarefa na Agenda
 * do responsável), no lugar do agendador que rodava no aparelho. Se nasceu pedido, o documento do Compras deste aparelho ficou velho: sem
 * nada esperando para subir, a página passa pela entrada (que traz os documentos novos) e volta para a mesma tela; com algo esperando,
 * só avisa (o aviso "Há dados novos" do site cuida do resto, sem perder o que foi digitado).
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-compras-v1';

  /** O agendador do servidor. Devolve quantos pedidos nasceram (0 sem servidor, sem permissão ou sem nada vencido). */
  async function processar() {
    const Sync = window.CicluzSync;
    if (!Sync) return 0;
    try {
      const r = await Sync.api('/compras/agendas-pedidos/processar', { metodo: 'POST', automatico: true });
      return (r && Number(r.criados)) || 0;
    } catch (e) {
      return 0;
    }
  }

  /** Roda o agendador e, se nasceu pedido, traz o documento novo. Devolve true quando a página vai recarregar. */
  async function processarERecarregar() {
    const n = await processar();
    if (!n) return false;
    const Sync = window.CicluzSync;
    const pend = Sync.pendentes && Sync.pendentes();
    if (pend && pend.itens && pend.itens[CHAVE]) {
      if (window.CicluzComprasUI) window.CicluzComprasUI.avisar(n + ' pedido(s) agendado(s) chegaram. Toque em Atualizar quando o aviso aparecer.');
      return false;
    }
    Sync.irParaEntrada();
    return true;
  }

  window.CicluzAgendaPedidosApi = { processar, processarERecarregar };
})();
