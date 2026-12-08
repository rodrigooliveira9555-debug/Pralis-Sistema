/*
 * Parâmetros de custo (migração para React, entrega 1, 08/12/2026): a ÚNICA porta entre a Produção do site antigo e
 * /api/producao/parametros-custo (tabela 0049). Mesmo padrão de producao/fichas-api.js.
 *
 * - A tela é a nova (React, /novo/parametros-custo). Aqui é só leitura: o custo da ficha técnica (servico.custoDaFicha) usa estes números.
 * - Cópia guardada no aparelho em cicluz-parametros-custo-v1 (localStorage, NÃO sincronizado): { em, empresaId, parametros }.
 *   Sem internet, vale a última cópia; sem cópia nenhuma, valem os números do documento antigo (os mesmos que o servidor copiou).
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-parametros-custo-v1';
  const CAMPOS = ['horasMes', 'encargosPct', 'precoKwh', 'precoGasKg'];

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };

  /** Os quatro números da última cópia desta empresa, ou null se o aparelho ainda não tem cópia. */
  function guardados() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      const empresa = empresaAtual();
      if (!salvo || !salvo.parametros || (salvo.empresaId && empresa && salvo.empresaId !== empresa)) return null;
      return Object.fromEntries(CAMPOS.map((k) => [k, typeof salvo.parametros[k] === 'number' ? salvo.parametros[k] : null]));
    } catch (e) { return null; }
  }

  const avisarTelas = () => document.dispatchEvent(new CustomEvent('cicluz-producao-mudou', { detail: { externo: true } }));

  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return guardados();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/producao/parametros-custo');
      const parametros = Object.fromEntries(CAMPOS.map((k) => [k, typeof r[k] === 'number' ? r[k] : null]));
      const mudou = JSON.stringify(parametros) !== JSON.stringify(guardados());
      try { localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), parametros })); } catch (e) { /* sem espaço: segue com a anterior */ }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Parâmetros de custo: servidor indisponível; segue com a cópia do aparelho', e);
    }
    return guardados();
  }

  window.addEventListener('storage', (e) => { if (e.key === CHAVE) avisarTelas(); });
  setTimeout(atualizar, 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzParametrosCustoApi = { CHAVE, CAMPOS, guardados, atualizar };
})();
