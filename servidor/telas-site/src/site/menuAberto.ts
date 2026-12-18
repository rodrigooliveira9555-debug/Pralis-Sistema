// Bloco aberto à vista no menu principal (Rodrigo, 18/12/2026): ao tocar num bloco do menu (Gestão › Entradas, Sistema › Desenvolvimento…)
// e ele se abrir, o menu rola até a borda de baixo do bloco aberto ficar a 12 da linha de cima da barra de baixo. Só rola quando o fim do
// bloco ficaria escondido, e nunca a ponto de esconder a cabeça do bloco tocado. Só vale para o toque da pessoa: o menu que se abre sozinho
// (ao carregar, ao ir para uma tela) não rola.

/** Espaço entre o fim do bloco aberto e a barra de baixo. */
export const AFASTAMENTO = 12;
/** Tempo entre o toque na cabeça do bloco e o "abriu" que ainda conta como do toque. */
const DO_TOQUE_MS = 600;

/**
 * Quanto rolar para baixo: o que falta para o fim do bloco ficar a `AFASTAMENTO` do limite, sem passar do que leva a cabeça do bloco
 * ao topo da área do menu. 0 quando já está à vista.
 */
export function quantoRolar(fimDoBloco: number, limite: number, cabecaDoBloco: number, topoDaArea: number): number {
  const falta = fimDoBloco - (limite - AFASTAMENTO);
  if (falta <= 0) return 0;
  return Math.max(0, Math.min(falta, cabecaDoBloco - topoDaArea));
}

export function ligarMenuAberto(): void {
  let tocadoEm = 0;
  let tocado: HTMLDetailsElement | null = null;
  document.addEventListener(
    "click",
    (e) => {
      const cabeca = e.target instanceof Element ? e.target.closest(".side .nav summary") : null;
      if (!cabeca) return;
      tocado = cabeca.parentElement instanceof HTMLDetailsElement ? cabeca.parentElement : null;
      tocadoEm = Date.now();
    },
    true,
  );
  document.addEventListener(
    "toggle",
    (e) => {
      const bloco = e.target;
      if (!(bloco instanceof HTMLDetailsElement) || !bloco.open || bloco !== tocado) return;
      if (Date.now() - tocadoEm > DO_TOQUE_MS) return;
      tocado = null;
      // Dois quadros: o menu desenha os filhos depois do "abriu".
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const area = bloco.closest<HTMLElement>(".side .nav");
          const barra = document.querySelector<HTMLElement>(".side .sidebar-footer > .side-controls");
          if (!area) return;
          const a = area.getBoundingClientRect();
          const limite = Math.min(a.bottom, barra && barra.offsetParent ? barra.getBoundingClientRect().top : a.bottom);
          const cabeca = bloco.querySelector(":scope > summary") ?? bloco;
          const rolar = quantoRolar(
            bloco.getBoundingClientRect().bottom,
            limite,
            cabeca.getBoundingClientRect().top,
            a.top,
          );
          if (rolar > 0)
            area.scrollBy({
              top: rolar,
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            });
        }),
      );
    },
    true,
  );
}
