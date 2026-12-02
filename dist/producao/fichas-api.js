/*
 * Regra de pedido da Ficha do Produto (passo 5, 02/12/2026): a ÚNICA porta entre a Produção do site antigo e /api/fichas/resumo.
 * Mesmo padrão de producao/patrimonio-api.js e compras/produtos-api.js.
 *
 * - O produto fabricado nasce na Ficha do Produto (tela React /novo/fichas). A regra de pedido (mínimo, múltiplos, máximo, utensílio
 *   padrão, quanto cabe nele, ciclos do equipamento, modelo de pedido) e a situação da ficha moram no servidor.
 * - Resumo guardado no aparelho em cicluz-fichas-resumo-v1 (localStorage, NÃO sincronizado): { em, regras: [RegraDoResumo] }
 *   (tipo em servidor/shared/src/ficha.ts). Sem internet, a Produção usa o último resumo guardado.
 * - Só leitura: a Produção não grava regra; quem muda a regra é a Ficha.
 * - A leitura confere o texto guardado a cada chamada (barato) e só refaz o JSON quando ele muda: assim outra aba, a demonstração
 *   (tests/demo-producao.js) e os testes que gravam a chave valem na hora, sem recarregar a página.
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-fichas-resumo-v1';

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };

  let textoLido = null;
  let lista = [];
  function ler() {
    let texto = null;
    try { texto = localStorage.getItem(CHAVE); } catch (e) { texto = null; }
    if (texto === textoLido) return lista;
    textoLido = texto;
    try {
      const salvo = JSON.parse(texto || 'null');
      lista = salvo && Array.isArray(salvo.regras) ? salvo.regras.filter((r) => r && typeof r.produtoId === 'string') : [];
    } catch (e) { lista = []; }
    return lista;
  }

  /** Todas as regras do último resumo (cópia rasa da lista). */
  const regras = () => ler().slice();
  /** A regra do produto (vínculo pelo id), ou null se o fabricado ainda não tem a Etapa 1. */
  const regra = (produtoId) => (produtoId ? ler().find((r) => r.produtoId === produtoId) || null : null);

  const avisarTelas = () => {
    document.dispatchEvent(new CustomEvent('cicluz-fichas-mudou'));
    document.dispatchEvent(new CustomEvent('cicluz-producao-mudou', { detail: { externo: true } }));
  };

  /** Busca o resumo no servidor (só conectado) e guarda no aparelho. Sem conexão ou com erro, fica o que já estava guardado. */
  async function atualizar() {
    if (!conectado()) return regras();
    try {
      const r = await window.CicluzSync.api('/fichas/resumo');
      if (!Array.isArray(r)) return regras();
      const texto = JSON.stringify({ em: new Date().toISOString(), regras: r });
      const mudou = JSON.stringify(r) !== JSON.stringify(ler());
      try { localStorage.setItem(CHAVE, texto); } catch (e) { /* segue em memória */ }
      textoLido = null; ler();
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Ficha do Produto: resumo indisponível; segue com o guardado no aparelho', e);
    }
    return regras();
  }

  // Outra aba atualizou o resumo: esta redesenha também.
  window.addEventListener('storage', (e) => { if (e.key === CHAVE) { textoLido = null; avisarTelas(); } });
  // Ao abrir a página, atualiza uma vez (depois que a sessão e a sincronização carregaram).
  setTimeout(atualizar, 0);

  window.CicluzFichasApi = { CHAVE, regras, regra, atualizar };
})();
