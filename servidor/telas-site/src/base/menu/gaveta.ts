// O menu principal como gaveta por cima do conteúdo, em toda largura de tela, com o botão "Menu inicial" no cabeçalho. Era dist/mobile-menu.js
// (o caminho do menu fixo ao lado, que nenhuma largura usava, saiu na conversão de 23/12/2026).
const CASA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-8h6v8"/></svg>';
const seta = (aberto: boolean) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${aberto ? "m14 6-6 6 6 6" : "m10 6 6 6-6 6"}"/></svg>`;

export function ligarGaveta() {
  const lateral = document.querySelector<HTMLElement>(".side");
  const conteudo = document.querySelector<HTMLElement>(".main");
  const recolher = document.getElementById("toggleMenu");
  if (!lateral || !conteudo || !recolher) return;
  const app = document.querySelector<HTMLElement>(".app")!;

  const abrir = document.createElement("button");
  abrir.type = "button";
  abrir.className = "mobile-menu-open";
  abrir.innerHTML = CASA;
  abrir.setAttribute("aria-label", "Menu inicial");
  abrir.title = "Menu inicial";
  abrir.setAttribute("aria-expanded", "false");
  lateral.id = lateral.id || "app-navigation";
  abrir.setAttribute("aria-controls", lateral.id);
  document.querySelector(".top>div")!.prepend(abrir);

  // O fundo fica dentro de .app (mesmo empilhamento do site), abaixo do menu.
  const fundo = document.createElement("div");
  fundo.className = "mobile-menu-backdrop";
  fundo.hidden = true;
  fundo.setAttribute("aria-hidden", "true");
  app.append(fundo);

  let aberto = false;
  let rolagem = 0;

  function mudar(abrirMenu: boolean, devolverFoco = true) {
    aberto = abrirMenu;
    if (abrirMenu) {
      rolagem = window.scrollY;
      document.body.style.setProperty("--menu-scroll-top", -rolagem + "px");
    }
    document.body.classList.toggle("mobile-menu-visible", abrirMenu);
    document.dispatchEvent(new Event("cicluz-menu-visibility"));
    fundo.hidden = !abrirMenu;
    conteudo!.inert = abrirMenu;
    lateral!.inert = false;
    lateral!.classList.toggle("collapsed", !abrirMenu);
    abrir.setAttribute("aria-expanded", String(abrirMenu));
    lateral!.removeAttribute("aria-hidden");
    recolher!.innerHTML = seta(abrirMenu);
    recolher!.title = abrirMenu ? "Recolher menu principal" : "Expandir menu principal";
    recolher!.dataset["navigationControl"] = "menu";
    recolher!.setAttribute("aria-label", abrirMenu ? "Recolher menu" : "Expandir menu");
    if (abrirMenu) {
      lateral!.setAttribute("role", "dialog");
      lateral!.setAttribute("aria-modal", "true");
      lateral!.setAttribute("aria-label", "Menu principal");
      recolher!.focus();
    } else {
      lateral!.removeAttribute("role");
      lateral!.removeAttribute("aria-modal");
      document.body.style.removeProperty("--menu-scroll-top");
      window.scrollTo(0, rolagem);
      if (devolverFoco) abrir.focus();
    }
  }

  recolher.onclick = () => mudar(!aberto);
  abrir.onclick = () => mudar(!aberto);
  fundo.onclick = () => mudar(false);
  lateral.addEventListener(
    "click",
    (e) => {
      if ((e.target as Element).closest(".nav summary") && lateral.classList.contains("collapsed")) mudar(true, false);
    },
    true,
  );
  lateral.addEventListener("click", (e) => {
    const alvo = (e.target as Element).closest(".nav button,.nav a");
    if (!aberto || !alvo || alvo.matches(".sidebar-section-toggle") || alvo.closest("summary")) return;
    mudar(false);
  });
  document.addEventListener("keydown", (e) => {
    if (!aberto) return;
    if (e.key === "Escape") {
      e.preventDefault();
      mudar(false);
    }
    if (e.key === "Tab") {
      const focaveis = [
        ...lateral.querySelectorAll<HTMLElement>('button,a[href],summary,input,select,[tabindex="0"]'),
      ].filter((x) => !(x as HTMLButtonElement).disabled && x.getClientRects().length);
      const primeiro = focaveis[0];
      const ultimo = focaveis.at(-1);
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo?.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro?.focus();
      }
    }
  });
  document.addEventListener("cicluz-close-menu", () => mudar(false, false));
  document.addEventListener("cicluz-open-menu", () => mudar(true));

  app.classList.remove("collapsed");
  mudar(true, false);
}
