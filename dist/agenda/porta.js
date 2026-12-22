/*
 * Agenda — a porta do site para a Agenda em React (/novo/agenda, 22/12/2026). As telas do site continuam chamando
 * CicluzAgenda.abrir / editar / novo; aqui só se monta o endereço. O que ficou no site: alertas.js (avisos com o site aberto),
 * rotina.js (ícone de agendar, "Hoje nesta tela", ações contadas, escalas, sair por tempo parado) e dados.js.
 */
(function () {
  'use strict';
  function ir(caminho, consulta = {}) {
    const q = new URLSearchParams();
    Object.entries(consulta).forEach(([k, v]) => { if (v) q.set(k, v); });
    // O item do menu "Agenda" grava #/agenda/…: a volta não pode repetir esse clique (abriria a Agenda de novo).
    if (location.hash.startsWith('#/agenda')) history.replaceState(history.state, '', location.pathname + location.search);
    window.CicluzComprasUI.abrirTelaNova('/novo/' + caminho + (q.size ? '?' + q : ''));
  }
  window.CicluzAgenda = {
    /** A Agenda inteira, ou direto numa lista. */
    abrir: (listaId) => ir('agenda', { lista: listaId }),
    conversas: () => ir('agenda', { aba: 'mensagens' }),
    editar: (id) => ir('agenda', { item: id }),
    /** Compromisso novo já preenchido (ex.: a tela ligada, pelo ícone roxo). */
    novo: (c = {}) => ir('agenda', { novo: '1', tela: c.vinculoTela, titulo: c.titulo, data: c.data, hora: c.hora, notas: c.notas }),
    configuracoes: () => ir('agenda-configuracoes'),
  };
})();
