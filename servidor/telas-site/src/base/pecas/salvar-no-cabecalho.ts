// O ✓ do cabeçalho: aperta o "Salvar…" que a tela ou a janela já tem, com a conferência dela. Era dist/header-save.js (23/12/2026).
type Salvar = HTMLButtonElement | HTMLInputElement;

export function ligarSalvarNoCabecalho() {
  const entries = new Map<HTMLElement, { source: Salvar; button: HTMLButtonElement }>();
  let queued = false;
  function sync() {
    const surfaces = [...document.querySelectorAll<HTMLElement>(".view.show,dialog[open],.modal.show>.dialog")];
    for (const [surface, entry] of entries) {
      if (
        !surface.isConnected ||
        !surfaces.includes(surface) ||
        !entry.source.isConnected ||
        entry.source.hidden ||
        !/^Salvar(?:\s|$)/i.test(entry.source.textContent?.trim() || entry.source.value || "")
      ) {
        entry.button.remove();
        entries.delete(surface);
      }
    }
    for (const surface of surfaces) {
      // O texto primeiro (Rodrigo, 21/12/2026): medir cada botão da tela forçava o layout a cada mudança.
      const source = [...surface.querySelectorAll<Salvar>("button:not(.header-save-circle),input[type=submit]")].find(
        (el) =>
          /^Salvar(?:\s|$)/i.test(el.textContent?.trim() || el.value || "") &&
          !el.hidden &&
          !el.closest<HTMLElement>(".head,.location-dialog-header,.people-bottom-header") &&
          !el.closest<HTMLElement>("[hidden]") &&
          el.getClientRects().length > 0,
      );
      let head = surface.querySelector<HTMLElement>(".head,.location-dialog-header");
      if (!head && source && surface.matches("dialog,.dialog")) {
        const title = surface.querySelector<HTMLElement>(":scope>h2,:scope>h3");
        if (title) {
          head = document.createElement("div");
          head.className = "location-dialog-header";
          title.before(head);
          head.append(title);
          const tools = document.createElement("div");
          tools.className = "location-dialog-tools";
          head.append(tools);
        }
      }
      if (!source || !head) continue;
      let tools = head.querySelector<HTMLElement>(".shortcut-actions,.location-dialog-tools");
      if (!tools) tools = head;
      let entry = entries.get(surface);
      if (entry && entry.source !== source) {
        entry.button.remove();
        entries.delete(surface);
        entry = undefined;
      }
      if (!entry) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "shortcut-circle header-save-circle";
        button.title = "Salvar";
        button.setAttribute("aria-label", "Salvar pelo cabeçalho");
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
        button.onclick = () => {
          if (source.isConnected && !source.disabled) source.click();
        };
        tools.append(button);
        entry = { source, button };
        entries.set(surface, entry);
      }
      if (entry.button.disabled !== source.disabled) entry.button.disabled = source.disabled;
    }
  }
  // Uma rodada por quadro, logo antes do desenho (Rodrigo, 21/12/2026): por mudança, a abertura de uma folha rodava a varredura várias vezes.
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class", "open", "hidden", "disabled"],
  });
  sync();
}
