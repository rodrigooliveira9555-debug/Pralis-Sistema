/*
 * Locais de produção, regra por vínculo e equipe (migração para React, entrega 2, 08/12/2026): a ÚNICA porta entre a Produção do site
 * antigo e /api/producao/locais (tabelas da 0053). Mesmo padrão de producao/parametros-custo-api.js.
 *
 * - A tela é a nova (React, /novo/locais-producao). Aqui é só leitura: o motor de pedidos (qual cozinha atende a unidade e com que
 *   regra), a lista de pedidos (nome da cozinha) e o cronograma do Mapa (equipe) usam estes dados.
 * - Cópia no aparelho em cicluz-locais-producao-v1 (localStorage, NÃO sincronizado): { em, empresaId, locais, regras, equipe }.
 *   Sem internet, vale a última cópia; sem cópia nenhuma, valem os do documento antigo (os mesmos que o servidor copiou).
 * - O local vem no formato de antes (empresaId = a unidade dona), para o resto da Produção não mudar.
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-locais-producao-v1';

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };

  /** A última cópia desta empresa ({ locais, regras, equipe }), ou null se o aparelho ainda não tem cópia. */
  function guardados() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      const empresa = empresaAtual();
      if (!salvo || !Array.isArray(salvo.locais) || (salvo.empresaId && empresa && salvo.empresaId !== empresa)) return null;
      return { locais: salvo.locais, regras: salvo.regras || {}, equipe: salvo.equipe || {} };
    } catch (e) { return null; }
  }
  const doServidor = (l) => ({ id: l.id, nome: l.nome, localId: l.localId, empresaId: l.unidadeId || '', modelo: l.modelo, atende: Array.isArray(l.atende) ? l.atende : [], ativo: l.ativo !== false });

  const avisarTelas = () => document.dispatchEvent(new CustomEvent('cicluz-producao-mudou', { detail: { externo: true } }));

  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return guardados();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/producao/locais');
      const novo = { locais: (r.locais || []).map(doServidor), regras: r.regras || {}, equipe: r.equipe || {} };
      const mudou = JSON.stringify(novo) !== JSON.stringify(guardados());
      try { localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), ...novo })); } catch (e) { /* sem espaço: segue com a anterior */ }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Locais de produção: servidor indisponível; segue com a cópia do aparelho', e);
    }
    return guardados();
  }

  window.addEventListener('storage', (e) => { if (e.key === CHAVE) avisarTelas(); });
  setTimeout(atualizar, 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzLocaisProducaoApi = { CHAVE, guardados, atualizar };
})();
