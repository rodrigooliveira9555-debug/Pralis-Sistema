// Era dist/header-normalize.js (23/12/2026).
// Cabeçalho no padrão do cadastro de cliente (.cabecalho-cartao, compras/ui.js > topoDoCartao; Rodrigo, 11/12/2026): os círculos de Voltar e Mais atalhos ficam no topo, e o ícone da origem logo depois do Voltar.

// Do script do dist/index.html (icons: "const", nome global fora do window) e de dist/financial-components.js.
declare const icons: Record<string, string>;
declare const showSalaryUpdate: () => void;
declare const createAlphabetizeButton: (ordenar: () => void) => HTMLButtonElement;
declare const normalizeHeaderActions: (view: HTMLElement) => void;

/** A setinha que recolhe o título; refreshTitleState acerta o rótulo e o que o leitor de tela lê. */
type BotaoDoTitulo = HTMLButtonElement & { refreshTitleState?: () => void };

export function padronizarCabecalhos() {
  let queued = false;
  const viewStates = new WeakMap<Element, { visible: boolean; signature: string }>();
  const plus = '<path d="M12 5v14M5 12h14"/>',
    documentIcon = '<path d="M14 2H5v20h14V7zM14 2v5h5M8 12h8M8 16h8"/>';
  function normalize() {
    document.querySelectorAll<HTMLElement>(".view>.panel>.head").forEach((head) => {
      const title = head.querySelector("h2");
      if (!title) return;
      let tools = head.querySelector<HTMLElement>(":scope>.shortcut-actions");
      if (!tools) {
        tools = document.createElement("div");
        tools.className = "shortcut-actions";
        head.append(tools);
      }
      let icon = head.querySelector<HTMLElement>(".sector-icon,.config-inherit-icon");
      if (icon && icon.parentElement !== head) head.prepend(icon);
      if (!icon) {
        icon = document.createElement("span");
        icon.className = "sector-icon config-inherit-icon header-origin-icon";
        icon.setAttribute("aria-hidden", "true");
        const view = head.closest<HTMLElement>(".view");
        const path =
          typeof icons !== "undefined"
            ? icons[view?.id as string] || icons["records"] || icons["settings"]
            : documentIcon;
        icon.innerHTML = '<svg viewBox="0 0 24 24">' + path + "</svg>";
        head.prepend(icon);
      }
      const voltarNovo = head.querySelector<HTMLElement>(":scope>.cabecalho-cartao-botao.voltar");
      if (icon && voltarNovo && voltarNovo.nextElementSibling !== icon) voltarNovo.after(icon);
      for (const button of [
        ...head.querySelectorAll<HTMLButtonElement>(
          ":scope>button:not(.header-identity-toggle,.cabecalho-cartao-botao),:scope>.shortcut-actions>.btn",
        ),
      ]) {
        const label = button.getAttribute("aria-label") || button.title || button.textContent.trim();
        button.title = label;
        button.setAttribute("aria-label", label);
        button.classList.remove("btn");
        button.classList.add("shortcut-circle");
        button.style.setProperty("border-radius", "50%", "important");
        button.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true">' +
          (/^(?:\+|Novo|Nova|Adicionar)/i.test(label) ? plus : documentIcon) +
          "</svg>";
        tools.append(button);
      }
      const identity = ([...head.children] as HTMLElement[]).find((el) => el !== tools && el.contains(title));
      if (identity) {
        identity.classList.add("header-identity");
        identity.style.minWidth = "0";
      }
      head.dataset["headerStandard"] = "yes";
      title.title = title.textContent!;
      const view = head.closest<HTMLElement>(".view")!,
        visible = view.classList.contains("show"),
        signature = title.textContent + "|" + (identity?.querySelector("p")?.textContent || "");
      const previous = viewStates.get(view);
      if (visible && (!previous?.visible || previous.signature !== signature))
        head.classList.remove("header-identity-collapsed");
      viewStates.set(view, { visible, signature });
      let toggle = head.querySelector<BotaoDoTitulo>(":scope>.header-identity-toggle");
      if (!toggle) {
        const novo: BotaoDoTitulo = document.createElement("button");
        toggle = novo;
        toggle.type = "button";
        toggle.className = "header-identity-toggle";
        toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>';
        const identityId = "header-identity-" + head.closest<HTMLElement>(".view")!.id;
        if (identity) {
          identity.id = identity.id || identityId;
          toggle.setAttribute("aria-controls", identity.id);
        }
        const update = () => {
          const collapsed = head.classList.contains("header-identity-collapsed");
          novo.setAttribute("aria-expanded", String(!collapsed));
          novo.setAttribute("aria-label", collapsed ? "Expandir título" : "Recolher título");
          novo.title = collapsed ? "Expandir título" : "Recolher título";
          if (identity) identity.inert = collapsed;
        };
        toggle.onclick = () => {
          head.classList.toggle("header-identity-collapsed");
          update();
        };
        head.append(toggle);
        toggle.refreshTitleState = update;
      }
      toggle.refreshTitleState?.();
    });
  }
  window.addEventListener("DOMContentLoaded", () => {
    normalize();
    new MutationObserver((records) => {
      if (records.some((r) => (r.target as Partial<Element>).matches?.(".view"))) normalize();
    }).observe(document.querySelector("main")!, { attributes: true, subtree: true, attributeFilter: ["class"] });
    document.addEventListener("cicluz-menu-visibility", () => {
      if (document.body.classList.contains("mobile-menu-visible")) return;
      document.querySelectorAll<HTMLElement>(".view.show>.panel>.head").forEach((head) => {
        head.classList.remove("header-identity-collapsed");
        head.querySelector<BotaoDoTitulo>(".header-identity-toggle")?.refreshTitleState?.();
      });
    });
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        normalize();
      });
    }).observe(document.body, { childList: true, subtree: true });
  });
}

/** Atualização de Salários: a busca, a ordem A-Z e o botão de atualizar no cabeçalho. */
export function montarFerramentasDeSalarios() {
  window.addEventListener("DOMContentLoaded", () => {
    const content = document.querySelector<HTMLElement>("#salary-view .content");
    if (!content || document.getElementById("salary-search")) return;
    const toolbar = document.createElement("div");
    toolbar.className = "jobs-toolbar";
    const input = document.createElement("input");
    input.type = "search";
    input.id = "salary-search";
    input.placeholder = "Buscar cargo";
    input.setAttribute("aria-label", "Buscar cargo nos salários");
    const filter = () => {
      const query = input.value.trim().toLocaleLowerCase("pt-BR");
      document
        .querySelectorAll<HTMLElement>("#salary-list .salary-row")
        .forEach(
          (row) =>
            (row.hidden =
              !!query &&
              !row
                .querySelector<HTMLElement>(".salary-job-identity")
                ?.textContent!.toLocaleLowerCase("pt-BR")
                .includes(query)),
        );
    };
    input.oninput = filter;
    toolbar.append(input);
    const view = document.getElementById("salary-view")!,
      head = view.querySelector<HTMLElement>(".head")!;
    let dock = head.querySelector<HTMLElement>(".fixed-header-tools");
    if (!dock) {
      dock = document.createElement("div");
      dock.className = "fixed-header-tools";
      head.append(dock);
    }
    dock.append(toolbar);
    input.hidden = true;
    dock.hidden = true;
    const actions = head.querySelector<HTMLElement>(".shortcut-actions")!;
    const sort = createAlphabetizeButton(() => {
      const list = document.getElementById("salary-list")!;
      [...list.children]
        .sort((a, b) =>
          a
            .querySelector(".job-copy b")!
            .textContent!.localeCompare(b.querySelector(".job-copy b")!.textContent!, "pt-BR", {
              sensitivity: "base",
              numeric: true,
            }),
        )
        .forEach((row) => list.append(row));
    });
    actions.append(sort);
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "shortcut-circle salary-refresh";
    refresh.title = "Atualizar lista de cargos";
    refresh.setAttribute("aria-label", refresh.title);
    refresh.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/></svg>';
    refresh.onclick = () => {
      const values = new Map(
        [...document.querySelectorAll<HTMLInputElement>("#salary-list input")].map((el) => [
          el.dataset["key"],
          el.value,
        ]),
      );
      showSalaryUpdate();
      document.querySelectorAll<HTMLInputElement>("#salary-list input").forEach((el) => {
        el.value = values.get(el.dataset["key"]) || "";
        // A tela precisa saber do valor devolvido: a prévia e o percentual olham o que está digitado.
        if (el.value) el.dispatchEvent(new Event("input", { bubbles: true }));
      });
      filter();
    };
    actions.append(refresh);
    normalizeHeaderActions(view);
    new MutationObserver(filter).observe(document.getElementById("salary-list")!, { childList: true });
  });
}
