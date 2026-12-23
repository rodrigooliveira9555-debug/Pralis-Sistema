// Roda no <head>, antes das telas. Era dist/rotas-cedo.js.

type JanelaDoClique = Window & { cicluzCliqueCedo?: boolean };

/**
 * Marca se a pessoa clicou no menu ou num cartão enquanto a página ainda carregava: os endereços (base/enderecos.ts, último script) só passam
 * a gravar depois, e sem esta marca o fim do carregamento reabria por cima a tela do endereço antigo, desfazendo o clique.
 */
export function marcarCliqueCedo() {
  function marcar(e: MouseEvent) {
    if (document.readyState === "complete") {
      removeEventListener("click", marcar, true);
      return;
    }
    if (e.target instanceof Element && e.target.closest(".nav-tree, .record-grid"))
      (window as JanelaDoClique).cicluzCliqueCedo = true;
  }
  addEventListener("click", marcar, true);
}

/**
 * F5 (ou link) numa tela "#/…": a área das telas fica escondida (navigation-layout.css) até a tela do endereço reabrir. Sem isso a Visão Geral
 * aparecia primeiro e a tela certa só vinha depois. O menu continua visível.
 */
export function esconderAteReabrir() {
  if (!/^#\//.test(location.hash)) return;
  const raiz = document.documentElement;
  raiz.classList.add("cicluz-reabrindo");
  // Nunca deixa a tela escondida, mesmo se algo falhar no caminho.
  setTimeout(() => raiz.classList.remove("cicluz-reabrindo"), 6000);
}
