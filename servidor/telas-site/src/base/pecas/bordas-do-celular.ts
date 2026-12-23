// As faixas de cima e de baixo no celular (entalhe e barra do sistema) e a cor do navegador acompanham o cabeçalho da tela aberta.
// Era dist/mobile-edge-colors.js (23/12/2026).
export function ligarBordasDoCelular() {
  const root = document.documentElement,
    mobile = matchMedia("(max-width:760px), (hover:none) and (pointer:coarse)");
  const top = document.createElement("div"),
    bottom = document.createElement("div");
  top.className = "mobile-top-edge-fill";
  bottom.className = "mobile-bottom-edge-fill";
  top.setAttribute("aria-hidden", "true");
  bottom.setAttribute("aria-hidden", "true");
  document.body.append(top, bottom);
  let theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!theme) {
    theme = document.createElement("meta");
    theme.name = "theme-color";
    document.head.prepend(theme);
  }
  function hex(value: string) {
    const match = value.match(/^rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/);
    return match
      ? "#" +
          match
            .slice(1, 4)
            .map((n) => Number(n).toString(16).padStart(2, "0"))
            .join("")
      : value;
  }
  function colour(element: Element) {
    for (let current: Element | null = element; current; current = current.parentElement) {
      const value = getComputedStyle(current).backgroundColor;
      if (value && value !== "transparent" && value !== "rgba(0, 0, 0, 0)") return hex(value);
    }
    return "#ffffff";
  }
  function update() {
    const menu = document.body.classList.contains("mobile-menu-visible");
    const scheme = document.body.classList.contains("dark-theme") ? "dark" : "light";
    if (root.style.colorScheme !== scheme) root.style.colorScheme = scheme;
    const view = document.querySelector<HTMLElement>(".view.show"),
      head = view?.querySelector<HTMLElement>(":scope>.panel>.head");
    let value = document.body.classList.contains("dark-theme") ? "#222128" : "#ffffff";
    const topHidden =
      view?.classList.contains("people-top-hidden") ||
      head?.hidden ||
      (head && getComputedStyle(head).display === "none");
    if (!menu && head && !topHidden) {
      value = colour(head);
    }
    if (root.style.getPropertyValue("--mobile-top-fill") !== value) root.style.setProperty("--mobile-top-fill", value);
    document.querySelectorAll<HTMLElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.removeAttribute("media");
      if (meta.getAttribute("content") !== value) meta.setAttribute("content", value);
    });
    // Com uma janela de tela cheia aberta (dialog.shell-dialog), o fundo da página que aparece por fresta (borda, barra de rolagem) é o do painel da janela, não a cor do cabeçalho de trás: assim não surge faixa colorida na lateral.
    const janela = document.querySelector<HTMLElement>("dialog.shell-dialog[open]"),
      fundo = janela ? colour(janela.querySelector<HTMLElement>(":scope>.panel") || janela) : value;
    if (mobile.matches && root.style.getPropertyValue("background-color") !== fundo)
      root.style.setProperty("background-color", fundo, "important");
  }
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      update();
    });
  }
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class", "style", "hidden", "open"],
  });
  new MutationObserver(schedule).observe(document.head, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["content", "media"],
  });
  mobile.addEventListener("change", schedule);
  window.addEventListener("resize", schedule);
  window.addEventListener("pageshow", schedule);
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("cicluz-menu-visibility", schedule);
  document.addEventListener("transitionend", schedule, true);
  update();
}
