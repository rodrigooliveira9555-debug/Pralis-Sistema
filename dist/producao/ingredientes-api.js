/*
 * Ingredientes e Tabela TACO (migração para React, entrega 5, 10/12/2026): a ÚNICA porta entre a Produção do site antigo e
 * /api/producao/ingredientes (tabelas da 0062). Mesmo padrão de producao/locais-api.js.
 *
 * - A tela é a nova (React, /novo/ingredientes). Aqui é só leitura: a Ficha Técnica usa os ingredientes (qual ingrediente é cada
 *   produto) e a tabela TACO em uso para a estimativa nutricional (producao/servico.js › tacoEmUso, ingredienteDoProduto).
 * - Cópia no aparelho em cicluz-ingredientes-v1 (localStorage, NÃO sincronizado): { em, empresaId, ingredientes, tacoImportada }.
 *   Sem internet, vale a última cópia; sem cópia nenhuma, valem os do documento antigo (os mesmos que o servidor copiou).
 * - A TACO oficial continua vindo no site (producao/taco-dados.js, gerado da mesma fonte que o servidor usa).
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-ingredientes-v1';

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };

  /** A última cópia desta empresa ({ ingredientes, tacoImportada }), ou null se o aparelho ainda não tem cópia. */
  function guardados() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      const empresa = empresaAtual();
      if (!salvo || !Array.isArray(salvo.ingredientes) || (salvo.empresaId && empresa && salvo.empresaId !== empresa)) return null;
      return { ingredientes: salvo.ingredientes, tacoImportada: salvo.tacoImportada || null };
    } catch (e) { return null; }
  }
  // O ingrediente no formato de antes (o que a Produção já lia no documento).
  const doServidor = (i) => ({ id: i.id, nome: i.nome, tacoCodigo: i.tacoCodigo, ativo: i.ativo !== false, produtoIds: Array.isArray(i.produtoIds) ? i.produtoIds : [], produtoPrincipalId: i.produtoPrincipalId || '' });

  const avisarTelas = () => document.dispatchEvent(new CustomEvent('cicluz-producao-mudou', { detail: { externo: true } }));

  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return guardados();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/producao/ingredientes');
      const novo = { ingredientes: (r.ingredientes || []).map(doServidor), tacoImportada: r.tacoImportada || null };
      const mudou = JSON.stringify(novo) !== JSON.stringify(guardados());
      try { localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), ...novo })); } catch (e) { /* sem espaço: segue com a anterior */ }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Ingredientes: servidor indisponível; segue com a cópia do aparelho', e);
    }
    return guardados();
  }

  window.addEventListener('storage', (e) => { if (e.key === CHAVE) avisarTelas(); });
  setTimeout(atualizar, 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzIngredientesApi = { CHAVE, guardados, atualizar };
})();
