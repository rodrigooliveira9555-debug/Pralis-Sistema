/*
 * RET - Tipos de Patrimônio (migração para React, entrega 3, 09/12/2026): a ÚNICA porta entre o Patrimônio do site antigo e
 * /api/patrimonio/tipos (tabela da 0056). Mesmo padrão de producao/locais-api.js.
 *
 * - A tela é a nova (React, /novo/tipos-patrimonio). Aqui é só leitura: o cadastro do bem (RET - Patrimônios) escolhe o grupo e o tipo
 *   daquele grupo por estes dados.
 * - Cópia no aparelho em cicluz-patrimonio-tipos-v1 (localStorage, NÃO sincronizado): { em, empresaId, tipos }.
 *   Sem internet, vale a última cópia; sem cópia nenhuma, valem os do documento antigo (cicluz-patrimonio-v1 › tipos, os mesmos que
 *   o servidor copiou).
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-patrimonio-tipos-v1';

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };

  /** Os tipos desta empresa ([{ id, nome, grupoId, ativo }]), ou null se o aparelho ainda não tem cópia. */
  function guardados() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      const empresa = empresaAtual();
      if (!salvo || !Array.isArray(salvo.tipos) || (salvo.empresaId && empresa && salvo.empresaId !== empresa)) return null;
      return salvo.tipos;
    } catch (e) { return null; }
  }
  const doServidor = (t) => ({ id: t.id, nome: t.nome, grupoId: t.grupoId || '', ativo: t.ativo !== false });

  const avisarTelas = () => document.dispatchEvent(new CustomEvent('cicluz-patrimonio-mudou', { detail: { externo: true } }));

  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return guardados();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/patrimonio/tipos');
      const tipos = (r.tipos || []).map(doServidor);
      const mudou = JSON.stringify(tipos) !== JSON.stringify(guardados());
      try { localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), tipos })); } catch (e) { /* sem espaço: segue com a anterior */ }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Tipos de patrimônio: servidor indisponível; segue com a cópia do aparelho', e);
    }
    return guardados();
  }

  window.addEventListener('storage', (e) => { if (e.key === CHAVE) avisarTelas(); });
  setTimeout(atualizar, 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzPatrimonioTiposApi = { CHAVE, guardados, atualizar };
})();
