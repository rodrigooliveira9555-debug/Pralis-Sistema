/*
 * Carregado no <head>, antes das telas. Marca se a pessoa clicou no menu ou num cartão enquanto a página
 * ainda carregava: o rotas.js (último script) só passa a gravar o endereço depois, e sem esta marca o fim
 * do carregamento reabria por cima a tela do endereço antigo, desfazendo o clique.
 */
(function () {
  function marcar(e) {
    if (document.readyState === 'complete') { removeEventListener('click', marcar, true); return; }
    if (e.target instanceof Element && e.target.closest('.nav-tree, .record-grid')) window.cicluzCliqueCedo = true;
  }
  addEventListener('click', marcar, true);

  // F5 (ou link) numa tela "#/…": a área das telas fica escondida até o rotas.js reabrir a tela do endereço.
  // Sem isso a Visão Geral aparecia primeiro e a tela certa só vinha depois. O menu continua visível.
  if (/^#\//.test(location.hash)) {
    const raiz = document.documentElement;
    const estilo = document.createElement('style');
    estilo.textContent = 'html.cicluz-reabrindo main.main{visibility:hidden}';
    document.head.append(estilo);
    raiz.classList.add('cicluz-reabrindo');
    // Nunca deixa a tela escondida, mesmo se algo falhar no caminho.
    setTimeout(() => raiz.classList.remove('cicluz-reabrindo'), 6000);
  }
})();
