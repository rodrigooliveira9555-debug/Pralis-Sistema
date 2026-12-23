// Botões no padrão do site. Era dist/ui-standards.js (23/12/2026).

/** Salvar e Cancelar de qualquer formulário ganham a classe do padrão (standard-form-action). */
export function marcarSalvarECancelar() {
  function standardize(root: Document | Element = document) {
    const buttons = [
      ...((root as Partial<Element>).matches?.("button") ? [root as HTMLButtonElement] : []),
      ...root.querySelectorAll("button"),
    ];
    for (const button of buttons)
      if (
        !button.classList.contains("acao-do-quadro") &&
        !button.closest<HTMLElement>(".people-bottom-header") &&
        /^(salvar(?:\s+.*)?|cancelar)$/i.test(button.textContent.trim())
      )
        button.classList.add("standard-form-action");
  }
  standardize();
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") {
        const b = r.target.parentElement?.closest("button");
        if (b) standardize(b);
      } else for (const node of r.addedNodes) if (node.nodeType === 1) standardize(node as Element);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

/** Os botões "Expandir…" e "Recolher…" do cabeçalho e do menu viram um só, de setas duplas. */
export function unirExpandirERecolher() {
  function unify() {
    document.querySelectorAll<HTMLElement>(".shortcut-actions,.side-controls").forEach((host) => {
      const buttons = ([...host.children] as HTMLElement[]).filter(
        (e) =>
          e.tagName === "BUTTON" &&
          e.id !== "toggleMenu" &&
          !e.classList.contains("menu-layout-toggle") &&
          e.dataset["navigationControl"] !== "menu" &&
          !e.matches(".menu-search-toggle,.local-search-toggle,.header-search-circle,.unified-expand-toggle"),
      );
      const expand = buttons.find((b) => /^Expandir /i.test(b.getAttribute("aria-label") || b.title || ""));
      const collapse = buttons.find((b) => /^Recolher /i.test(b.getAttribute("aria-label") || b.title || ""));
      if (!expand || !collapse) return;
      let expanded = false;
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = expand.className + " unified-expand-toggle";
      const cicloMenu = () => [
          ...document.querySelectorAll<HTMLElement>(".nav-tree>.menu-quadro>.sidebar-section-toggle"),
        ],
        palavra = (b: HTMLElement) => b.querySelector(".menu-quadro-palavra")?.textContent || "",
        etapaMenu = () => {
          const ps = cicloMenu().map(palavra);
          return ps.includes("Expandir") ? "Expandir" : ps.includes("Expandir tudo") ? "Expandir tudo" : "Recolher";
        };
      function update() {
        if (host.classList.contains("side-controls") && cicloMenu().length) {
          const e = etapaMenu(),
            label =
              e === "Expandir" ? "Expandir os quadros" : e === "Expandir tudo" ? "Expandir tudo" : "Recolher tudo";
          toggle.title = label;
          toggle.setAttribute("aria-label", label);
          toggle.setAttribute("aria-expanded", String(e === "Recolher"));
          toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 10 7-7 7 7M5 14l7 7 7-7"/></svg>';
          return;
        }
        const label = expanded
          ? collapse!.getAttribute("aria-label") || collapse!.title
          : expand!.getAttribute("aria-label") || expand!.title;
        toggle.title = label;
        toggle.setAttribute("aria-label", label);
        toggle.setAttribute("aria-expanded", String(expanded));
        toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 10 7-7 7 7M5 14l7 7 7-7"/></svg>';
      }
      toggle.onclick = (e) => {
        e.preventDefault();
        if (host.classList.contains("side-controls")) {
          // Ciclo do menu (Rodrigo, 17/12/2026): o mesmo ciclo dos quadros, em todos juntos e aos poucos: abre os quadros fechados, depois
          // os submenus, depois recolhe tudo.
          const e = etapaMenu();
          cicloMenu()
            .filter((b) => palavra(b) === e)
            .forEach((b) => b.click());
          update();
          return;
        }
        if (expanded) collapse.click();
        else expand.click();
        expanded = !expanded;
        update();
      };
      expand.before(toggle);
      expand.remove();
      collapse.remove();
      update();
      if (host.classList.contains("side-controls")) {
        document.addEventListener(
          "click",
          (ev) => {
            const alvo = ev.target as Partial<Element>;
            if (alvo.closest && alvo.closest(".sidebar-section-toggle")) setTimeout(update);
          },
          true,
        );
        document.addEventListener("toggle", () => update(), true);
        setTimeout(update);
      }
    });
  }
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      unify();
    });
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  unify();
}
