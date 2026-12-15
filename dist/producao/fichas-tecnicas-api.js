/*
 * Ficha Técnica (Bloco C, C2, 11/12/2026): a ÚNICA porta entre a Produção do site antigo e /api/producao/fichas-tecnicas (tabelas da
 * 0072). Mesmo padrão de producao/locais-api.js.
 *
 * - A tela é a nova (React, na Ficha do Produto: /novo/fichas/<produto>). Aqui é só leitura: o motor da Produção (ordens, cronograma, motor
 *   de ciclo, reposição) usa a ficha técnica padrão de cada produto, no formato de antes, por CicluzFichaTecnica.fichaParaMotor (regras
 *   geradas da mesma fonte que o servidor usa: producao/ficha-tecnica.js).
 * - Cópia no aparelho em cicluz-fichas-tecnicas-v1 (localStorage, NÃO sincronizado): { em, empresaId, fichas, cargosPorProduto, marcas } no
 *   formato do servidor (cargosPorProduto: Bloco E2, 13/12/2026; marcas: P-97, entrega 1, 15/12/2026 — a marca de cada nome comum pela compra
 *   recente mais barata: a ordem de produção guarda essa marca e baixa o estoque dela). A cópia de antes não tem e vale {} até a próxima busca
 *   (a linha fica com a marca gravada nela), sem perder nada.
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
      // Bloco E2: quem pode fazer cada etapa sai dos cargos ligados ao produto (cópia de antes, sem eles: ninguém listado até a próxima busca).
      const ligados = salvo.cargosPorProduto && typeof salvo.cargosPorProduto === 'object' ? salvo.cargosPorProduto : {};
      const marcaDe = FT.marcaDaLinha(salvo.marcas && typeof salvo.marcas === 'object' ? salvo.marcas : {});
      const fichas = salvo.fichas.map((f) => FT.fichaParaMotor(f, { cargosLigados: Array.isArray(ligados[f.produtoId]) ? ligados[f.produtoId] : [], marcaDe }));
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
      const cargosPorProduto = r.cargosPorProduto && typeof r.cargosPorProduto === 'object' ? r.cargosPorProduto : {};
      const marcas = r.marcas && typeof r.marcas === 'object' ? r.marcas : {};
      const anterior = antes ? JSON.parse(antes) : null;
      const mudou = JSON.stringify([fichas, cargosPorProduto, marcas]) !== JSON.stringify([anterior ? anterior.fichas || null : null, anterior ? anterior.cargosPorProduto || {} : {}, anterior ? anterior.marcas || {} : {}]);
      try { localStorage.setItem(CHAVE, JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), fichas, cargosPorProduto, marcas })); } catch (e) { /* sem espaço: segue com a anterior */ }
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
