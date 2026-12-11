/*
 * Ficha Técnica (Bloco C, C2, 11/12/2026): a ÚNICA porta entre a Produção do site antigo e /api/producao/fichas-tecnicas (tabelas da
 * 0072). Mesmo padrão de producao/ingredientes-api.js.
 *
 * - A tela é a nova (React, na Ficha do Produto: /novo/fichas/<produto>). Aqui é só leitura: o motor da Produção (ordens, cronograma, motor
 *   de ciclo, reposição) usa a ficha técnica padrão de cada produto, no formato de antes, por CicluzFichaTecnica.fichaParaMotor (regras
 *   geradas da mesma fonte que o servidor usa: producao/ficha-tecnica.js).
 * - Cópia no aparelho em cicluz-fichas-tecnicas-v1 (localStorage, NÃO sincronizado): { em, empresaId, fichas } no formato do servidor.
 *   Sem internet, vale a última cópia; sem cópia nenhuma, valem as do documento antigo (as mesmas que o servidor copiou na primeira leitura).
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-fichas-tecnicas-v1';

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };

  let lido = null; // { texto, fichas }: a conversão para o motor só refaz quando a cópia muda
  /** As fichas da última cópia desta empresa, já no formato do motor; null se o aparelho ainda não tem cópia. */
  function guardadas() {
    try {
      const texto = localStorage.getItem(CHAVE);
      if (lido && lido.texto === texto) return lido.fichas;
      const salvo = JSON.parse(texto || 'null');
      const empresa = empresaAtual();
      const FT = window.CicluzFichaTecnica;
      if (!salvo || !Array.isArray(salvo.fichas) || !FT || (salvo.empresaId && empresa && salvo.empresaId !== empresa)) return null;
      const fichas = salvo.fichas.map((f) => FT.fichaParaMotor(f));
      lido = { texto, fichas };
      return fichas;
    } catch (e) { return null; }
  }

  const avisarTelas = () => document.dispatchEvent(new CustomEvent('cicluz-producao-mudou', { detail: { externo: true } }));

  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return guardadas();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/producao/fichas-tecnicas');
      const fichas = Array.isArray(r.fichas) ? r.fichas : [];
      const antes = localStorage.getItem(CHAVE);
      const antigas = antes ? (JSON.parse(antes).fichas || null) : null;
      const mudou = JSON.stringify(fichas) !== JSON.stringify(antigas);
      try { localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), fichas })); } catch (e) { /* sem espaço: segue com a anterior */ }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Fichas técnicas: servidor indisponível; segue com a cópia do aparelho', e);
    }
    return guardadas();
  }

  window.addEventListener('storage', (e) => { if (e.key === CHAVE) avisarTelas(); });
  setTimeout(atualizar, 0);
  // Quem volta da tela nova (ou de outra aba) vê o que foi salvo lá.
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzFichasTecnicasApi = { CHAVE, guardadas, atualizar };
})();
