/*
 * Estoque em cascata (Bloco D da Ficha do Produto, 0073): a ÚNICA porta entre a Produção do site antigo e /api/estoque-cascata.
 * Mesmo padrão de producao/fichas-api.js.
 *
 * - Os níveis de cada produto base (congelado → resfriado…) são cadastrados no Como se pede do produto (tela React /novo/produtos) e o
 *   saldo de cada nível de cima mora no servidor (movimentos). O último nível é o estoque de sempre (o saldo do Compras).
 * - Cópia guardada no aparelho em cicluz-estoque-cascata-v1 (localStorage, NÃO sincronizado): { em, empresaId, produtos: [CascataDoProduto] }
 *   (tipo em servidor/shared/src/estoque-cascata.ts). Sem internet, a Produção usa a última cópia.
 * - Grava só a entrada da produção no nível 1 (entrar). Transferência e contagem são feitas na tela MER - Estoque em Cascata.
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-estoque-cascata-v1';

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };

  let textoLido = null;
  let empresaLida = null;
  let lista = [];
  let emMemoria = null;
  function ler() {
    if (emMemoria) return emMemoria;
    let texto = null;
    try { texto = localStorage.getItem(CHAVE); } catch (e) { texto = null; }
    const empresa = empresaAtual();
    if (texto === textoLido && empresa === empresaLida) return lista;
    textoLido = texto;
    empresaLida = empresa;
    try {
      const salvo = JSON.parse(texto || 'null');
      const daOutra = salvo && salvo.empresaId && empresa && salvo.empresaId !== empresa;
      lista = salvo && !daOutra && Array.isArray(salvo.produtos) ? salvo.produtos.filter((p) => p && typeof p.produtoId === 'string' && Array.isArray(p.niveis) && p.niveis.length >= 2) : [];
    } catch (e) { lista = []; }
    return lista;
  }

  /** Os produtos com cascata (cópia rasa da lista). */
  const produtos = () => ler().slice();
  /** A cascata do produto (vínculo pelo id), ou null se ele não tem. */
  const doProduto = (produtoId) => (produtoId ? ler().find((p) => p.produtoId === produtoId) || null : null);

  const avisarTelas = () => document.dispatchEvent(new CustomEvent('cicluz-producao-mudou', { detail: { externo: true } }));

  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return produtos();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/estoque-cascata');
      if (!r || !Array.isArray(r.produtos)) return produtos();
      const mudou = JSON.stringify(r.produtos) !== JSON.stringify(ler());
      try {
        localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), produtos: r.produtos }));
        emMemoria = null;
        textoLido = null; ler();
      } catch (e) {
        emMemoria = r.produtos.filter((p) => p && typeof p.produtoId === 'string');
      }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Estoque em cascata: indisponível; segue com o guardado no aparelho', e);
    }
    return produtos();
  }

  /** A ordem pronta da base entrou no estoque: entra no nível 1 no servidor. Devolve true se o servidor recebeu (ou já tinha). */
  async function entrar(produtoId, quantidade, origemId) {
    if (!conectado()) return false;
    await window.CicluzSync.api('/estoque-cascata/entradas', { metodo: 'POST', corpo: { produtoId, quantidade, origemId } });
    return true;
  }

  window.addEventListener('storage', (e) => { if (e.key === CHAVE) { emMemoria = null; textoLido = null; avisarTelas(); } });
  setTimeout(atualizar, 0);
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzEstoqueCascataApi = { CHAVE, produtos, doProduto, atualizar, entrar };
})();
