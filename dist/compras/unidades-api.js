/*
 * Unidades de Medida (migração para React, entrega 11, 21/12/2026): a ÚNICA porta entre o Compras do site antigo e /api/compras/unidades
 * (tabela compras_unidades_medida, 0092). Mesmo padrão de producao/patrimonio-tipos-api.js.
 *
 * - A tela é a nova (React, /novo/unidades-medida). Aqui é só leitura: CicluzComprasDados.unidades() devolve as siglas ativas daqui.
 * - Cópia no aparelho em cicluz-unidades-medida-v1 (localStorage, NÃO sincronizado): { em, empresaId, unidades }.
 *   Sem internet, vale a última cópia; sem cópia nenhuma, valem as do documento antigo (cicluz-compras-v1 › unidades, as mesmas que o
 *   servidor copiou na primeira leitura).
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-unidades-medida-v1';

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };

  /** As unidades desta empresa ([{ id, sigla, nome, ativa }]), ou null se o aparelho ainda não tem cópia. */
  function guardadas() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      const empresa = empresaAtual();
      if (!salvo || !Array.isArray(salvo.unidades) || (salvo.empresaId && empresa && salvo.empresaId !== empresa)) return null;
      return salvo.unidades;
    } catch (e) { return null; }
  }
  /** As siglas ativas (a ordem da lista: pela sigla), ou null sem cópia. */
  function siglas() {
    const u = guardadas();
    return u ? u.filter((x) => x.ativa !== false).map((x) => x.sigla).sort((a, b) => a.localeCompare(b, 'pt-BR')) : null;
  }
  const doServidor = (u) => ({ id: u.id, sigla: u.sigla, nome: u.nome, ativa: u.ativa !== false });

  const avisarTelas = () => document.dispatchEvent(new CustomEvent('cicluz-compras-mudou', { detail: { externo: true } }));

  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return guardadas();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/compras/unidades');
      const unidades = (r.unidades || []).map(doServidor);
      const mudou = JSON.stringify(unidades) !== JSON.stringify(guardadas());
      try { localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), unidades })); } catch (e) { /* sem espaço: segue com a anterior */ }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Unidades de medida: servidor indisponível; segue com a cópia do aparelho', e);
    }
    return guardadas();
  }

  window.addEventListener('storage', (e) => { if (e.key === CHAVE) avisarTelas(); });
  setTimeout(atualizar, 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzUnidadesApi = { CHAVE, guardadas, siglas, atualizar };
})();
