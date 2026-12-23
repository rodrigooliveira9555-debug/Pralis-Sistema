// Ao abrir um grupo do menu, rola o menu para mostrar o grupo recém-aberto. Era dist/menu-reveal.js.
export function ligarRevelar() {
  const lateral = document.querySelector<HTMLElement>(".side");
  const nav = lateral?.querySelector<HTMLElement>(".nav");
  if (!lateral || !nav) return;
  const semMovimento = matchMedia("(prefers-reduced-motion:reduce)");

  function revelar(titulo: Element | null | undefined, regiao: Element) {
    if (!titulo?.isConnected || !regiao.getClientRects().length) return;
    const area = nav!.getBoundingClientRect();
    const t = titulo.getBoundingClientRect();
    const conteudo = regiao.getBoundingClientRect();
    const baixo = Math.min(area.bottom, window.innerHeight) - 12;
    const cima = area.top + 8;
    if (conteudo.bottom <= baixo && t.top >= cima) return;
    // O título escolhido e o começo dos filhos ficam juntos na tela.
    const andar = t.top < cima ? t.top - cima : Math.min(conteudo.bottom - baixo, t.top - cima);
    if (Math.abs(andar) > 1)
      nav!.scrollTo({
        top: Math.max(0, nav!.scrollTop + andar),
        behavior: semMovimento.matches ? "instant" : "smooth",
      });
  }

  lateral.addEventListener(
    "click",
    (e) => {
      const origem = e.target as Element;
      const alvo = origem.closest("summary,.sidebar-section-toggle,.unified-expand-toggle,.tree-control");
      if (!alvo || origem.closest(".menu-item-move")) return;
      const grupo = alvo.tagName === "SUMMARY" ? (alvo.parentElement as HTMLDetailsElement) : null;
      const estavaAberto = grupo?.open;
      const expandido = alvo.getAttribute("aria-expanded");
      const antes = new Set(nav.querySelectorAll("details[open]"));
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (grupo) {
            if (!estavaAberto && grupo.open) revelar(alvo, grupo);
            return;
          }
          if (alvo.classList.contains("sidebar-section-toggle")) {
            if (expandido !== "true" && alvo.getAttribute("aria-expanded") === "true" && alvo.nextElementSibling)
              revelar(alvo, alvo.nextElementSibling);
            return;
          }
          const novos = [...nav.querySelectorAll("details[open]")].filter(
            (el) => !antes.has(el) && el.getClientRects().length,
          );
          const area = nav.getBoundingClientRect();
          const perto = novos.find((el) => {
            const r = el.querySelector("summary")?.getBoundingClientRect();
            return r && r.bottom >= area.top && r.top < area.bottom;
          });
          const mostrar = perto ?? novos[0];
          if (mostrar) revelar(mostrar.querySelector("summary"), mostrar);
        }),
      );
    },
    true,
  );
}
