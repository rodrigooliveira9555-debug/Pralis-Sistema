/*
 * Regra de pedido da Ficha do Produto (passo 5, 02/12/2026): a ÚNICA porta entre a Produção do site antigo e /api/fichas/resumo.
 * Mesmo padrão de producao/patrimonio-api.js e compras/produtos-api.js.
 *
 * - O produto fabricado nasce no cadastro de produtos (tela React /novo/produtos, etapa Como se pede). A regra de pedido (mínimo, múltiplos, máximo, utensílio
 *   padrão, quanto cabe nele, ciclos do equipamento, modelo de pedido) e a situação da ficha moram no servidor.
 * - Resumo guardado no aparelho em cicluz-fichas-resumo-v1 (localStorage, NÃO sincronizado): { em, empresaId, regras: [RegraDoResumo] }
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

  // A cópia guarda de qual empresa é: aparelho usado por duas empresas não usa as regras da outra (vale sem internet também).
  const empresaAtual = () => { const p = perfil(); return (p && p.empresa && p.empresa.id) || null; };
  let textoLido = null;
  let empresaLida = null;
  let lista = [];
  let emMemoria = null; // resposta do servidor que o aparelho não conseguiu guardar (armazenamento cheio): vale até recarregar
  function ler() {
    if (emMemoria) return emMemoria;
    let texto = null;
    try { texto = localStorage.getItem(CHAVE); } catch (e) { texto = null; }
    // Relê também quando a sessão carrega (a empresa passa a ser conhecida) ou troca.
    const empresa = empresaAtual();
    if (texto === textoLido && empresa === empresaLida) return lista;
    textoLido = texto;
    empresaLida = empresa;
    try {
      const salvo = JSON.parse(texto || 'null');
      const daOutra = salvo && salvo.empresaId && empresa && salvo.empresaId !== empresa;
      lista = salvo && !daOutra && Array.isArray(salvo.regras) ? salvo.regras.filter((r) => r && typeof r.produtoId === 'string') : [];
    } catch (e) { lista = []; }
    return lista;
  }

  /** Todas as regras do último resumo (cópia rasa da lista). */
  const regras = () => ler().slice();
  /** A regra do produto (vínculo pelo id), ou null se o fabricado ainda não tem o Como se pede. */
  const regra = (produtoId) => (produtoId ? ler().find((r) => r.produtoId === produtoId) || null : null);

  const avisarTelas = () => {
    document.dispatchEvent(new CustomEvent('cicluz-fichas-mudou'));
    document.dispatchEvent(new CustomEvent('cicluz-producao-mudou', { detail: { externo: true } }));
  };

  /** Busca o resumo no servidor (só conectado) e guarda no aparelho. Sem conexão ou com erro, fica o que já estava guardado. */
  let ultimaBusca = 0;
  async function atualizar() {
    if (!conectado()) return regras();
    ultimaBusca = Date.now();
    try {
      const r = await window.CicluzSync.api('/fichas/resumo');
      if (!Array.isArray(r)) return regras();
      const texto = JSON.stringify({ em: new Date().toISOString(), empresaId: empresaAtual(), regras: r });
      const mudou = JSON.stringify(r) !== JSON.stringify(ler());
      try {
        localStorage.setItem(CHAVE, texto);
        emMemoria = null;
        textoLido = null; ler();
      } catch (e) {
        // Não coube no aparelho: a resposta nova vale em memória (antes relia a cópia velha do aparelho).
        emMemoria = r.filter((x) => x && typeof x.produtoId === 'string');
      }
      if (mudou) avisarTelas();
    } catch (e) {
      console.warn('Ficha do Produto: resumo indisponível; segue com o guardado no aparelho', e);
    }
    return regras();
  }

  // Outra aba atualizou o resumo: esta redesenha também.
  // A cópia em memória (aparelho sem espaço) sai quando outra aba grava uma mais nova.
  window.addEventListener('storage', (e) => { if (e.key === CHAVE) { emMemoria = null; textoLido = null; avisarTelas(); } });
  // Ao abrir a página, atualiza uma vez (depois que a sessão e a sincronização carregaram).
  setTimeout(atualizar, 0);
  // Ficha técnica criada ou inativada na Produção muda a situação da ficha no servidor depois que o dado sobe: busca de novo alguns
  // segundos depois de salvar, e ao voltar para a aba (antes só ao recarregar a página: pedia o que não podia, ou não pedia o que podia).
  let espera = null;
  document.addEventListener('cicluz-dado-salvo', () => { clearTimeout(espera); espera = setTimeout(atualizar, 5000); });
  const seVelho = () => { if (document.visibilityState === 'visible' && Date.now() - ultimaBusca > 30000) atualizar(); };
  document.addEventListener('visibilitychange', seVelho);
  window.addEventListener('focus', seVelho);

  window.CicluzFichasApi = { CHAVE, regras, regra, atualizar };
})();
