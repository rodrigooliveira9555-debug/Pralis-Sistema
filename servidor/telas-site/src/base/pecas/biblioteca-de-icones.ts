// A biblioteca de ícones do site: importar um SVG, buscar nas coleções da internet, remover e restaurar opções, e os "Mais usados".
// Fica neste aparelho (cicluz-icon-library-v1). Era dist/icon-library-manager.js (23/12/2026). Publica window.CicluzIconLibrary.
import { canonical, sanitize, svg } from "./svg-de-icone.ts";

type Icone = { id: string; label: string; path: string };
type Uso = { count: number; time: number };
type Biblioteca = { custom: Icone[]; hidden: string[]; deleted: string[]; used: Record<string, Uso> };
type Ponto = { x: number; y: number };
/** O <details> de ícones de um cadastro; a tela pode receber o ícone importado e dizer onde pôr a busca (fora do quadro). */
type Galeria = HTMLDetailsElement & { cicluzImport?: (item: Icone) => void; cicluzForaDoQuadro?: HTMLElement };
/** Um desenho da Iconify (api.iconify.design). */
type Desenho = {
  body: string;
  width?: number;
  height?: number;
  rotate?: number;
  hFlip?: boolean;
  vFlip?: boolean;
};
/** A resposta da Iconify para uma coleção: os desenhos e os apelidos deles. */
type Colecao = {
  icons?: Record<string, Desenho>;
  aliases?: Record<string, Partial<Desenho> & { parent: string }>;
  width?: number;
  height?: number;
};
type Site = {
  CicluzIconLibrary: {
    custom: Icone[];
    svg: typeof svg;
    sanitize: typeof sanitize;
    isHidden(b: HTMLElement): boolean;
    /** [vezes usado, última vez] do ícone do botão. */
    uso(b: HTMLElement): [number, number];
    /** A busca de ícones na internet (peça única: o painel de importar e o Identificador usam esta). */
    buscar(q: string, estilo?: string): Promise<{ label: string; path: string }[]>;
    /** Importa um desenho para a biblioteca; devolve o ícone novo ou null se não passou ou não salvou. */
    adicionar(path: string, label?: string): Icone | null;
  };
  CicluzBakeryIcons?: Icone[];
  CicluzIconSearch?: { queries(q: string): string[] };
  CicluzComprasUI?: { chipsDoSelect?(select: HTMLSelectElement): void; iconarLinhas(raiz: HTMLElement): void };
};
/** Os ícones dos cargos: "const" do script do dist/index.html (nome global, fora do window). */
declare const jobIcons: Record<string, string>;

export function ligarBibliotecaDeIcones() {
  const site = window as unknown as Site;
  const key = "cicluz-icon-library-v1";
  let saved: Biblioteca = { custom: [], hidden: [], deleted: [], used: {} };
  try {
    const v = JSON.parse(localStorage.getItem(key) || "{}");
    saved = {
      custom: Array.isArray(v.custom) ? v.custom : [],
      hidden: Array.isArray(v.hidden) ? v.hidden : [],
      deleted: Array.isArray(v.deleted) ? v.deleted : [],
      used: v.used && typeof v.used === "object" ? v.used : {},
    };
  } catch {
    /* biblioteca guardada ilegível: começa vazia */
  }
  const compact = (s: unknown) =>
    String(s || "")
      .trim()
      .slice(0, 80);
  // O desenho guardado passa de novo pela conferência antes de chegar a um seletor.
  saved.custom = saved.custom.flatMap((item) => {
    try {
      if (!/^custom-[\w-]+$/.test(item.id)) return [];
      return [{ id: item.id, label: compact(item.label), path: sanitize(svg(item.path)) }];
    } catch {
      return [];
    }
  });
  const persist = () => {
    localStorage.setItem(key, JSON.stringify(saved));
  };
  const markupKey = (el: Element) =>
    [...el.querySelectorAll<HTMLElement>("path,circle,ellipse,rect,line,polyline,polygon,g")]
      .map(
        (n) =>
          n.localName +
          ":" +
          [...n.attributes]
            .filter(
              (a) =>
                ![
                  "xmlns",
                  "fill",
                  "stroke",
                  "stroke-width",
                  "stroke-linecap",
                  "stroke-linejoin",
                  "class",
                  "style",
                ].includes(a.name),
            )
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((a) => a.name + "=" + a.value)
            .join(","),
      )
      .join(";");
  const pathKey = (path: string) => {
    const box = document.createElement("span");
    box.innerHTML = svg(path);
    return markupKey(box);
  };
  const fingerprint = (b: HTMLElement) => {
    const customId = [b.dataset["icon"], b.dataset["libraryIcon"], b.dataset["index"]].find((id) =>
      id?.startsWith("custom-"),
    );
    if (customId) return customId;
    return b.querySelector("svg")
      ? "svg:" + markupKey(b)
      : "img:" + (b.querySelector("img")?.getAttribute("src") || b.title || "");
  };
  saved.deleted = [...new Set(saved.deleted.map(canonical))];
  saved.hidden = [...new Set(saved.hidden.map(canonical))].filter((id) => !saved.deleted.includes(id));
  const unavailable = (id: string) => saved.hidden.includes(id) || saved.deleted.includes(id);
  saved.used = Object.fromEntries(Object.entries(saved.used).map(([id, v]) => [canonical(id), v]));
  site.CicluzIconLibrary = {
    custom: saved.custom,
    svg,
    sanitize,
    isHidden: (b) => unavailable(fingerprint(b)),
    uso: (b) => {
      const u = saved.used[fingerprint(b)];
      return u ? [u.count || 0, u.time || 0] : [0, 0];
    },
    // buscar: a busca de ícones na internet (peça única: o painel de importar e o Identificador usam esta)
    buscar: (q, estilo) => buscarNaInternet(q, estilo),
    adicionar: (path, label) => {
      const item: Icone = {
        id:
          "custom-" +
          (crypto.randomUUID?.() ||
            Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("")),
        label: compact(label || "Ícone"),
        path: sanitize(path),
      };
      if (!item.path) return null;
      saved.custom.push(item);
      try {
        persist();
      } catch {
        saved.custom.pop();
        return null;
      }
      window.dispatchEvent(new CustomEvent("cicluz-icon-added", { detail: item }));
      return item;
    },
  };
  function applyHidden() {
    document.querySelectorAll<HTMLElement>(".icon-choice,.account-icon-dot").forEach((b) => {
      if (b.closest<HTMLElement>(".job-removed-icons,.job-online-icons")) return;
      const hidden = unavailable(fingerprint(b));
      const was = b.dataset["libraryHidden"] === "true";
      b.dataset["libraryHidden"] = String(hidden);
      if (hidden) b.hidden = true;
      else if (was) b.hidden = false;
    });
  }
  function manager() {
    const dialog = document.createElement("dialog");
    dialog.className = "location-dialog icon-manager";
    const heading = document.createElement("h3");
    heading.textContent = "Biblioteca de ícones";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "shortcut-circle";
    close.textContent = "×";
    close.setAttribute("aria-label", "Fechar biblioteca");
    close.onclick = () => dialog.close();
    const head = document.createElement("div");
    head.className = "location-dialog-header";
    head.append(heading, close);
    const hint = document.createElement("p");
    hint.textContent =
      "Importações e exclusões ficam disponíveis nos cadastros deste navegador. Excluir retira das opções e preserva os registros que já usam o ícone.";
    const web = document.createElement("a");
    web.href = "https://lucide.dev/icons";
    web.target = "_blank";
    web.rel = "noopener noreferrer";
    web.className = "btn secondary";
    web.textContent = "Buscar mais ícones na internet";
    const form = document.createElement("form");
    form.className = "form-fields";
    const nameLabel = document.createElement("label");
    nameLabel.textContent = "Nome do ícone";
    const name = document.createElement("input");
    name.maxLength = 80;
    name.required = true;
    nameLabel.append(name);
    const sourceLabel = document.createElement("label");
    sourceLabel.textContent = "Cole o SVG";
    const source = document.createElement("textarea");
    source.rows = 4;
    sourceLabel.append(source);
    const fileLabel = document.createElement("label");
    fileLabel.textContent = "Ou importe um arquivo SVG";
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".svg,image/svg+xml";
    fileLabel.append(file);
    const preview = document.createElement("span");
    preview.className = "icon-live-badge";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    let path = "";
    const validate = () => {
      try {
        path = sanitize(source.value);
        preview.innerHTML = svg(path);
        status.textContent = "Prévia pronta.";
      } catch (e) {
        path = "";
        preview.replaceChildren();
        status.textContent = (e as Error).message;
      }
    };
    source.oninput = validate;
    file.onchange = async () => {
      const escolhido = file.files![0];
      if (!escolhido) return;
      source.value = await escolhido.text();
      if (!name.value) name.value = escolhido.name.replace(/\.svg$/i, "");
      validate();
    };
    const add = document.createElement("button");
    add.type = "submit";
    add.className = "btn";
    add.textContent = "Importar para todos os seletores";
    form.append(nameLabel, sourceLabel, fileLabel, preview, status, add);
    form.onsubmit = (e) => {
      e.preventDefault();
      validate();
      if (!path || !name.value.trim()) return;
      const item = {
        id:
          "custom-" +
          (crypto.randomUUID?.() ||
            Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("")),
        label: compact(name.value),
        path,
      };
      saved.custom.push(item);
      try {
        persist();
      } catch {
        saved.custom.pop();
        status.textContent = "Não foi possível salvar a biblioteca.";
        return;
      }
      window.dispatchEvent(new CustomEvent("cicluz-icon-added", { detail: item }));
      status.textContent = "Ícone importado para todos os seletores. Reabra o cadastro para visualizar a nova opção.";
      source.value = "";
      name.value = "";
      path = "";
      render();
    };
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Buscar ícone para excluir ou restaurar";
    search.setAttribute("aria-label", "Buscar na gestão da biblioteca");
    const list = document.createElement("div");
    list.className = "icon-manager-list";
    const entries = new Map<string, { id: string; label: string; html: string }>();
    document.querySelectorAll<HTMLElement>(".icon-choice,.account-icon-dot").forEach((b) => {
      const id = fingerprint(b);
      if (!entries.has(id))
        entries.set(id, {
          id,
          label: b.title || b.getAttribute("aria-label") || "Ícone",
          html: b.querySelector("svg")?.outerHTML || b.querySelector("img")?.outerHTML || "",
        });
    });
    function render() {
      for (const item of site.CicluzBakeryIcons || []) {
        const id = item.label + "|" + pathKey(item.path);
        if (!entries.has(id)) entries.set(id, { id, label: item.label, html: svg(item.path) });
      }
      for (const item of saved.custom) {
        const id = item.id;
        if (!entries.has(id)) entries.set(id, { id, label: item.label, html: svg(item.path) });
      }
      list.replaceChildren();
      for (const entry of entries.values()) {
        if (saved.deleted.includes(canonical(entry.id))) continue;
        if (!entry.label.toLocaleLowerCase("pt-BR").includes(search.value.toLocaleLowerCase("pt-BR"))) continue;
        const row = document.createElement("div");
        row.className = "icon-manager-row";
        const badge = document.createElement("span");
        badge.className = "icon-live-badge";
        badge.innerHTML = entry.html;
        const title = document.createElement("span");
        title.textContent = entry.label;
        const hidden = saved.hidden.includes(entry.id);
        const action = document.createElement("button");
        action.type = "button";
        action.className = "btn secondary";
        action.textContent = hidden ? "Restaurar" : "Excluir";
        action.style.color = hidden ? "" : "#ef4444";
        action.setAttribute("aria-label", action.textContent + " " + entry.label);
        action.onclick = () => {
          if (hidden) {
            saved.hidden = saved.hidden.filter((x) => x !== entry.id);
            persist();
            document.querySelectorAll<HTMLElement>(".icon-choice,.account-icon-dot").forEach((b) => {
              if (fingerprint(b) === entry.id) {
                b.hidden = false;
                b.dataset["libraryHidden"] = "false";
              }
            });
            render();
            return;
          }
          action.hidden = true;
          const confirm = document.createElement("button");
          confirm.type = "button";
          confirm.className = "btn";
          confirm.textContent = "Confirmar exclusão";
          confirm.onclick = () => {
            saved.hidden.push(entry.id);
            try {
              persist();
            } catch {
              saved.hidden.pop();
              status.textContent = "Não foi possível salvar a exclusão.";
              return;
            }
            applyHidden();
            render();
          };
          const cancel = document.createElement("button");
          cancel.type = "button";
          cancel.className = "btn secondary";
          cancel.textContent = "Cancelar";
          cancel.onclick = render;
          row.append(confirm, cancel);
        };
        row.append(badge, title, action);
        list.append(row);
      }
    }
    search.oninput = render;
    render();
    dialog.append(head, hint, web, form, search, list);
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  }
  // Os ícones do piloto dos Cargos, de antes de a biblioteca valer para todos os cadastros.
  const jobKey = "cicluz-job-icon-pilot-v1";
  let jobState: Pick<Biblioteca, "custom" | "hidden"> = { custom: [], hidden: [] };
  try {
    const v = JSON.parse(localStorage.getItem(jobKey) || "{}");
    jobState = { custom: Array.isArray(v.custom) ? v.custom : [], hidden: Array.isArray(v.hidden) ? v.hidden : [] };
  } catch {
    /* piloto ilegível: nada a trazer */
  }
  jobState.custom = jobState.custom.flatMap((i) => {
    try {
      return /^custom-job-[\w-]+$/.test(i.id)
        ? [{ id: i.id, label: compact(i.label), path: sanitize(svg(i.path)) }]
        : [];
    } catch {
      return [];
    }
  });
  // Traz o piloto para a biblioteca sem trocar os ids que os Cargos já usam.
  if (!localStorage.getItem("cicluz-icon-pilot-migrated-v1")) {
    for (const item of jobState.custom) if (!saved.custom.some((x) => x.id === item.id)) saved.custom.push(item);
    saved.hidden = [...new Set([...saved.hidden, ...jobState.hidden.map(canonical)])];
    persist();
    localStorage.setItem("cicluz-icon-pilot-migrated-v1", "yes");
  }
  jobState = { custom: saved.custom, hidden: saved.hidden };
  const saveJobs = () => {
    saved.custom = jobState.custom;
    saved.hidden = jobState.hidden;
    site.CicluzIconLibrary.custom = saved.custom;
    persist();
    applyHidden();
  };
  function mountJobIcon(item: Icone) {
    const select = document.getElementById("job-icon") as HTMLSelectElement | null;
    if (!select || [...select.options].some((o) => o.value === item.id)) return;
    jobIcons[item.id] = svg(item.path);
    select.add(new Option(item.label, item.id));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon-choice";
    b.dataset["icon"] = item.id;
    b.title = item.label;
    b.setAttribute("aria-label", item.label);
    b.innerHTML = svg(item.path);
    b.onclick = () => {
      select.value = item.id;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    document.querySelector("#job-edit .extra-library")!.append(b);
  }
  const onlineResponses = new Map<string, Promise<unknown>>(),
    onlineIconPaths = new Map<string, string>();
  async function onlineJSON<T>(url: string): Promise<T> {
    if (onlineResponses.has(url)) return onlineResponses.get(url) as Promise<T>;
    const promise = fetch(url, { signal: AbortSignal.timeout(12000) })
      .then(async (r) => {
        if (!r.ok) throw Error("HTTP " + r.status);
        return r.json() as Promise<T>;
      })
      .catch((e) => {
        onlineResponses.delete(url);
        throw e;
      });
    onlineResponses.set(url, promise);
    return promise;
  }
  /** Busca ícones na internet (Iconify): os de traço (line) ou de todas as coleções (all). Devolve [{label, path}] ([] sem achados); falha sem conexão.
   *  Peça única: a Biblioteca de ícones e a busca na própria tela (Identificador, Rodrigo 20/12/2026) usam esta. */
  async function buscarNaInternet(q: string, estilo = "line") {
    const queries = site.CicluzIconSearch?.queries(q) || [q];
    const prefixes = estilo === "all" ? "lucide,tabler,iconoir,ph,material-symbols" : "lucide,tabler,iconoir";
    const responses = await Promise.allSettled(
      queries.map(async (term) => {
        const data = await onlineJSON<{ icons?: string[] }>(
          "https://api.iconify.design/search?prefixes=" + prefixes + "&limit=64&query=" + encodeURIComponent(term),
        );
        if (!Array.isArray(data.icons)) throw Error("Resposta inválida");
        return data.icons;
      }),
    );
    const successful = responses.filter((r) => r.status === "fulfilled");
    if (!successful.length) throw Error("Conexão");
    const allowed = prefixes.split(",");
    const byCollection = allowed.map((prefix) =>
      [...new Set(successful.flatMap((r) => r.value))].filter(
        (id) =>
          id.startsWith(prefix + ":") &&
          /^[a-z0-9-]+:[a-z0-9-]+$/.test(id) &&
          !(estilo === "line" && /-(?:filled|solid|fill|duotone|bold)$/.test(id)),
      ),
    );
    const ids: string[] = [];
    for (let i = 0; ids.length < 32 && byCollection.some((a) => i < a.length); i++)
      for (const list of byCollection) if (list[i] && ids.length < 32) ids.push(list[i]!);
    if (!ids.length) return [];
    const icons = await loadIconBatch(ids);
    if (!icons.length) throw Error("Imagens");
    return icons;
  }
  async function loadIconBatch(ids: string[]) {
    const groups = new Map<string, string[]>();
    for (const id of ids)
      if (!onlineIconPaths.has(id)) {
        const [prefix, name] = id.split(":") as [string, string];
        if (!groups.has(prefix)) groups.set(prefix, []);
        groups.get(prefix)!.push(name);
      }
    await Promise.allSettled(
      [...groups].map(async ([prefix, names]) => {
        const data = await onlineJSON<Colecao>(
          "https://api.iconify.design/" + prefix + ".json?icons=" + names.sort().join(","),
        );
        function resolve(name: string, seen = new Set<string>()): Desenho | null {
          if (seen.has(name)) return null;
          seen.add(name);
          if (data.icons?.[name]) return data.icons[name];
          const alias = data.aliases?.[name];
          if (!alias) return null;
          const parent = resolve(alias.parent, seen);
          if (!parent) return null;
          return {
            ...parent,
            ...alias,
            body: parent.body,
            rotate: ((parent.rotate || 0) + (alias.rotate || 0)) % 4,
            hFlip: !!parent.hFlip !== !!alias.hFlip,
            vFlip: !!parent.vFlip !== !!alias.vFlip,
          };
        }
        for (const name of names) {
          const icon = resolve(name);
          if (!icon?.body) continue;
          let w = icon.width || data.width || 16,
            h = icon.height || data.height || 16;
          let body = icon.body;
          if (icon.hFlip) body = '<g transform="translate(' + w + ' 0) scale(-1 1)">' + body + "</g>";
          if (icon.vFlip) body = '<g transform="translate(0 ' + h + ') scale(1 -1)">' + body + "</g>";
          const rotation = (((icon.rotate || 0) % 4) + 4) % 4;
          if (rotation === 1) {
            body = '<g transform="translate(' + h + ' 0) rotate(90)">' + body + "</g>";
            [w, h] = [h, w];
          } else if (rotation === 2)
            body = '<g transform="translate(' + w + " " + h + ') rotate(180)">' + body + "</g>";
          else if (rotation === 3) {
            body = '<g transform="translate(0 ' + w + ') rotate(-90)">' + body + "</g>";
            [w, h] = [h, w];
          }
          try {
            const path = sanitize(
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
                w +
                " " +
                h +
                '" fill="currentColor" stroke="none">' +
                body +
                "</svg>",
            );
            onlineIconPaths.set(prefix + ":" + name, path);
          } catch {
            /* desenho que não passa na conferência fica de fora */
          }
        }
      }),
    );
    return ids
      .filter((id) => onlineIconPaths.has(id))
      .map((id) => ({
        label: id.split(":")[1]!.replace(/-/g, " ") + " · " + id.split(":")[0],
        path: onlineIconPaths.get(id)!,
      }));
  }
  function jobInline(details: Galeria) {
    const scope = details.closest<HTMLElement>(".identity-pick,.location-sigla-field") || details.parentElement!,
      gallery = details.querySelector<HTMLElement>(".extra-library,.account-icon-options,.icon-library"),
      isJob = !!details.closest<HTMLElement>("#job-edit");
    details.querySelectorAll<HTMLElement>("input[type=search]").forEach((e) => e.remove());
    details.hidden = false;
    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text) e.textContent = text;
      return e;
    };
    const btn = (text: string, fn: () => void, cls = "btn secondary") => {
      const b = make("button", cls, text);
      b.type = "button";
      b.onclick = fn;
      return b;
    };
    const tools = make("div", "job-inline-tools"),
      toggle = btn("Buscar mais opções", () => {
        tools.hidden = !tools.hidden;
        toggle.setAttribute("aria-expanded", String(!tools.hidden));
        if (!tools.hidden && !matchMedia("(max-width:1024px)").matches) query.focus({ preventScroll: true });
      });
    toggle.classList.add("job-more-options");
    toggle.setAttribute("aria-expanded", "false");
    tools.hidden = true;
    const row = make("div", "job-inline-search"),
      query = make("input");
    query.type = "search";
    query.placeholder = "Buscar na internet…";
    query.setAttribute("aria-label", "Buscar mais ícones na web");
    const search = btn("", searchWeb, "shortcut-circle");
    search.innerHTML = svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>');
    search.title = "Buscar na web";
    search.setAttribute("aria-label", search.title);
    const file = make("input");
    file.type = "file";
    file.accept = ".svg,image/svg+xml";
    file.hidden = true;
    const upload = btn("", () => file.click(), "shortcut-circle");
    upload.innerHTML = svg('<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>');
    upload.title = "Importar arquivo SVG";
    upload.setAttribute("aria-label", upload.title);
    row.append(query, search, upload, file);
    const status = make("p", "job-inline-status");
    status.setAttribute("role", "status");
    const results = make("div", "icon-library job-online-icons"),
      removed = make("div", "icon-library job-removed-icons");
    removed.hidden = true;
    const restoreToggle = btn("Ver removidos", () => {
      removed.hidden = !removed.hidden;
      restoreToggle.textContent = removed.hidden ? "Ver removidos" : "Fechar removidos";
      restoreToggle.setAttribute("aria-expanded", String(!removed.hidden));
      renderRemoved();
    });
    restoreToggle.classList.add("library-action");
    restoreToggle.setAttribute("aria-expanded", "false");
    const empty = btn(
      "Esvaziar removidos",
      () => {
        closeQuick();
        const count = jobState.hidden.length;
        if (!count) return;
        const dialog = make("dialog", "location-dialog icon-empty-confirm");
        const title = make("h3", "", "Esvaziar removidos?");
        title.id = "icon-empty-title";
        dialog.setAttribute("aria-labelledby", title.id);
        const explanation = make(
          "p",
          "",
          "Excluir definitivamente " +
            count +
            " ícone(s) das opções da biblioteca compartilhada? Não será possível restaurá-los. Cadastros que já usam esses ícones serão preservados.",
        );
        const actions = make("div", "icon-empty-actions");
        const cancel = btn("Cancelar", () => dialog.close());
        const confirm = btn(
          "Esvaziar definitivamente",
          () => {
            const previous = { hidden: [...jobState.hidden], deleted: [...saved.deleted], used: { ...saved.used } };
            const ids = [...jobState.hidden];
            saved.deleted = [...new Set([...saved.deleted, ...ids])];
            jobState.hidden = [];
            ids.forEach((id) => delete saved.used[id]);
            try {
              saveJobs();
            } catch {
              jobState.hidden = previous.hidden;
              saved.hidden = previous.hidden;
              saved.deleted = previous.deleted;
              saved.used = previous.used;
              explanation.textContent = "Não foi possível esvaziar. Tente novamente.";
              return;
            }
            window.dispatchEvent(new Event("cicluz-library-changed"));
            status.textContent = "Itens removidos eliminados das opções da biblioteca compartilhada.";
            dialog.close();
          },
          "btn danger",
        );
        actions.append(cancel, confirm);
        dialog.append(title, explanation, actions);
        const accent = getComputedStyle(scope).getPropertyValue("--menu-accent");
        dialog.style.setProperty("--menu-accent", accent);
        document.body.append(dialog);
        dialog.onclose = () => {
          dialog.remove();
          empty.focus();
        };
        dialog.showModal();
        cancel.focus();
      },
      "btn danger library-empty",
    );
    empty.hidden = true;
    const styles = make("select");
    styles.setAttribute("aria-label", "Estilo dos ícones");
    styles.add(new Option("Traço simples", "line"));
    styles.add(new Option("Mais estilos", "all"));
    styles.className = "job-icon-style";
    /* Estilo dos ícones numa LINHA do padrão (Rodrigo, 28/11/2026): ícone à esquerda, nome e a escolha na coluna do valor, fio em cima e embaixo, largura toda. */
    const linhaEstilo = make("div", "compras-campo job-icon-style-linha");
    linhaEstilo.setAttribute("role", "group");
    linhaEstilo.setAttribute("aria-label", "Estilo dos ícones");
    linhaEstilo.dataset["iconeDe"] = "Cor";
    linhaEstilo.append(make("span", "compras-rotulo", "Estilo"), styles);
    if (site.CicluzComprasUI?.chipsDoSelect) site.CicluzComprasUI.chipsDoSelect(styles);
    if (site.CicluzComprasUI)
      site.CicluzComprasUI.iconarLinhas(
        linhaEstilo.parentElement ||
          (() => {
            const x = make("div");
            x.append(linhaEstilo);
            return x;
          })(),
      );
    /* Linha com seta (Rodrigo, 29/11/2026): o botão que abre e fecha uma parte ganha a setinha na ponta direita da linha, como "Mais ícones";
    tocar na seta faz o mesmo que o botão, e ela gira quando a parte está aberta (lê o aria-expanded do botão, pelo CSS). */
    const comSeta = (b: HTMLElement) => {
      const l = make("div", "linha-com-seta"),
        s = make("button", "linha-seta");
      s.type = "button";
      s.tabIndex = -1;
      s.setAttribute("aria-hidden", "true");
      s.innerHTML = '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
      s.onclick = () => b.click();
      l.append(b, s);
      return l;
    };
    const linhaRestore = comSeta(restoreToggle);
    tools.append(row, linhaEstilo, status, results, linhaRestore, removed, empty);
    const fora = details.cicluzForaDoQuadro;
    if (fora) {
      /* "Buscar mais opções", a busca, o Estilo, "Ver removidos" e "Esvaziar removidos" ficam juntos na caixa que a tela pede (details.cicluzForaDoQuadro);
     a tela põe essa caixa nas últimas linhas do quadro do Identificador (Rodrigo, 29/11/2026 — supera "fora do quadro", de 28/11). Tudo aparece e some junto com "Buscar mais opções". */
      tools.classList.add("job-inline-tools-quadro");
      removed.classList.add("job-removed-quadro");
      const extra = make("div", "job-inline-extra");
      extra.hidden = true;
      extra.append(linhaRestore, removed, empty);
      toggle.addEventListener("click", () => {
        extra.hidden = tools.hidden;
      });
      fora.append(comSeta(toggle), tools, extra);
    } else details.append(comSeta(toggle), tools);
    let sequence = 0,
      popup: HTMLElement | null = null,
      timer = 0,
      start: Ponto | null = null,
      blockUntil = 0;
    window.addEventListener("cicluz-library-changed", () => {
      if (details.isConnected) renderRemoved();
    });
    const idFor = (b: HTMLElement) => fingerprint(b),
      select = isJob ? (document.getElementById("job-icon") as HTMLSelectElement) : null;
    function closeQuick() {
      popup?.remove();
      popup = null;
    }
    function renderRemoved() {
      removed.replaceChildren();
      empty.hidden = removed.hidden;
      empty.disabled = !jobState.hidden.length;
      const unique = new Set<string>();
      const catalog = new Map<string, HTMLElement>();
      document
        .querySelectorAll<HTMLElement>(":is(.icon-choice,.account-icon-dot):not([data-used-clone])")
        .forEach((b) => {
          if (!b.closest<HTMLElement>(".job-online-icons,.job-removed-icons")) catalog.set(idFor(b), b);
        });
      for (const item of saved.custom)
        if (!catalog.has(item.id)) {
          const b = make("button");
          b.dataset["libraryIcon"] = item.id;
          b.title = item.label;
          b.innerHTML = svg(item.path);
          catalog.set(item.id, b);
        }
      catalog.forEach((b) => {
        const id = idFor(b);
        if (!jobState.hidden.includes(id) || unique.has(id)) return;
        unique.add(id);
        const restore = btn(
          "",
          () => {
            removed.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === restore)));
          },
          "icon-choice",
        );
        restore.innerHTML = b.innerHTML;
        restore.dataset["libraryIcon"] = id;
        restore.title = b.title;
        restore.setAttribute("aria-label", "Removido: " + b.title);
        restore.setAttribute("aria-pressed", "false");
        function revealRestore() {
          closeQuick();
          const r = restore.getBoundingClientRect();
          popup = make("div", "job-icon-quick-delete");
          popup.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 80)) + "px";
          popup.style.top = Math.min(r.bottom + 5, window.innerHeight - 70) + "px";
          popup.style.setProperty(
            "--menu-accent",
            getComputedStyle(scope).getPropertyValue("--menu-accent") || "#7c3aed",
          );
          const action = btn(
            "",
            () => {
              const previous = [...jobState.hidden];
              jobState.hidden = jobState.hidden.filter((x) => x !== id);
              try {
                saveJobs();
              } catch {
                jobState.hidden = previous;
                status.textContent = "Não foi possível restaurar.";
                return;
              }
              applyHidden();
              closeQuick();
              window.dispatchEvent(new Event("cicluz-library-changed"));
              renderRemoved();
              status.textContent = "Ícone restaurado na biblioteca compartilhada.";
            },
            "job-icon-restore",
          );
          action.innerHTML = svg('<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>');
          action.title = "Restaurar " + b.title;
          action.setAttribute("aria-label", action.title);
          popup.append(action);
          document.body.append(popup);
          action.focus();
        }
        restore.ondblclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          revealRestore();
        };
        let held = 0,
          origin: Ponto | null = null;
        restore.onpointerdown = (e) => {
          origin = { x: e.clientX, y: e.clientY };
          held = window.setTimeout(revealRestore, 550);
        };
        const cancel = () => {
          clearTimeout(held);
          origin = null;
        };
        restore.onpointerup = cancel;
        restore.onpointercancel = cancel;
        restore.onpointermove = (e) => {
          if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 8) cancel();
        };
        restore.oncontextmenu = (e) => {
          e.preventDefault();
          cancel();
          revealRestore();
        };
        restore.onkeydown = (e) => {
          if (e.key === "Enter" || (e.shiftKey && e.key === "F10")) {
            e.preventDefault();
            revealRestore();
          }
        };
        removed.append(restore);
      });
      if (!unique.size) removed.append(make("small", "", "Nenhum ícone removido."));
    }

    function quickDelete(b: HTMLElement) {
      closeQuick();
      const id = idFor(b),
        r = b.getBoundingClientRect();
      popup = make("div", "job-icon-quick-delete");
      popup.setAttribute("role", "group");
      popup.setAttribute("aria-label", "Ações do ícone " + (b.title || ""));
      popup.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 270)) + "px";
      popup.style.top = Math.min(r.bottom + 5, window.innerHeight - 100) + "px";
      const trash = btn(
        "",
        () => {
          popup!.replaceChildren(
            make("span", "", "Remover este ícone das opções?"),
            btn(
              "Confirmar",
              () => {
                if (!jobState.hidden.includes(id)) jobState.hidden.push(id);
                try {
                  saveJobs();
                } catch {
                  jobState.hidden = jobState.hidden.filter((x) => x !== id);
                  closeQuick();
                  return;
                }
                applyHidden();
                document.querySelectorAll<HTMLElement>(".icon-choice,.account-icon-dot").forEach((c) => {
                  if (idFor(c) === id) c.hidden = true;
                });
                closeQuick();
                window.dispatchEvent(new Event("cicluz-library-changed"));
                renderRemoved();
              },
              "btn danger",
            ),
            btn("Cancelar", closeQuick),
          );
        },
        "job-icon-trash",
      );
      trash.innerHTML = svg('<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>');
      trash.title = "Remover " + b.title;
      trash.setAttribute("aria-label", trash.title);
      popup.append(trash);
      document.body.append(popup);
      trash.focus();
    }
    scope.addEventListener("dblclick", (e) => {
      const b = (e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot");
      if (b && !b.closest<HTMLElement>(".job-online-icons,.job-removed-icons")) {
        e.preventDefault();
        quickDelete(b);
      }
    });
    scope.addEventListener("keydown", (e) => {
      const b = (e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot");
      if (b && (e.key === "Delete" || (e.shiftKey && e.key === "F10"))) {
        e.preventDefault();
        quickDelete(b);
      }
    });
    scope.addEventListener("pointerdown", (e) => {
      const b = (e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot");
      if (!b || b.closest<HTMLElement>(".job-online-icons,.job-removed-icons")) return;
      start = { x: e.clientX, y: e.clientY };
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        b.click();
        quickDelete(b);
        blockUntil = Date.now() + 700;
      }, 550);
    });
    const cancelHold = () => {
      clearTimeout(timer);
      start = null;
    };
    scope.addEventListener("pointerup", cancelHold);
    scope.addEventListener("pointercancel", cancelHold);
    scope.addEventListener("pointermove", (e) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) cancelHold();
    });
    scope.addEventListener("contextmenu", (e) => {
      const b = (e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot");
      if (b) {
        e.preventDefault();
        cancelHold();
        quickDelete(b);
      }
    });
    scope.addEventListener(
      "click",
      (e) => {
        if (Date.now() < blockUntil && (e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot")) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true,
    );
    document.addEventListener("pointerdown", (e) => {
      if (popup && !popup.contains(e.target as Node)) closeQuick();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeQuick();
    });
    (
      details.closest<HTMLElement>(".view")?.querySelector<HTMLElement>(".content") || details.closest("dialog")
    )?.addEventListener("wheel", closeQuick, { passive: true });
    function addAndUse(path: string, label: string) {
      const item = {
        id:
          "custom-job-" +
          (crypto.randomUUID?.() ||
            Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("")),
        label: compact(label),
        path,
      };
      jobState.custom.push(item);
      try {
        saveJobs();
      } catch {
        jobState.custom.pop();
        status.textContent = "Não foi possível importar o ícone.";
        return;
      }
      window.dispatchEvent(new CustomEvent("cicluz-icon-added", { detail: item }));
      if (isJob) {
        mountJobIcon(item);
        select!.value = item.id;
        select!.dispatchEvent(new Event("change", { bubbles: true }));
      } else {
        const b = btn(
          "",
          () => {
            details.cicluzImport!(item);
            scope
              .querySelectorAll<HTMLElement>(".icon-choice,.account-icon-dot")
              .forEach((c) => c.setAttribute("aria-pressed", String(c === b)));
          },
          "account-icon-dot",
        );
        b.dataset["libraryIcon"] = item.id;
        b.dataset["icon"] = item.id;
        b.dataset["index"] = item.id;
        b.title = item.label;
        b.setAttribute("aria-label", item.label);
        b.innerHTML = "<span>" + svg(item.path) + "</span>";
        gallery!.append(b);
        b.click();
      }
      details.open = true;
      status.textContent = "Ícone importado e selecionado.";
    }
    async function searchWeb() {
      const q = query.value.trim();
      if (!q) {
        status.textContent = "Digite o que procura e use Enter ou a lupa.";
        query.focus();
        return;
      }
      const seq = ++sequence;
      search.disabled = true;
      status.textContent = "Buscando ícones na internet…";
      results.replaceChildren();
      try {
        const icons = await buscarNaInternet(q, styles.value);
        if (seq !== sequence) return;
        if (!icons.length) {
          status.textContent =
            "Nenhum ícone encontrado nas coleções online para “" + q + "”. Tente outro termo ou importe um SVG.";
          return;
        }
        for (const icon of icons) {
          const b = btn("", () => addAndUse(icon.path, icon.label), "icon-choice");
          b.innerHTML = svg(icon.path);
          b.title = "Importar e usar: " + icon.label;
          b.setAttribute("aria-label", b.title);
          results.append(b);
        }
        status.textContent =
          icons.length + " ícones encontrados nas coleções online. Toque em um para importar e usar.";
      } catch {
        if (seq === sequence)
          status.textContent =
            "Não foi possível conectar à biblioteca de ícones na internet. Tente novamente ou importe um arquivo SVG.";
      } finally {
        if (seq === sequence) search.disabled = false;
      }
    }
    styles.onchange = () => {
      sequence++;
      search.disabled = false;
      results.replaceChildren();
      if (query.value.trim()) searchWeb();
    };
    query.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        searchWeb();
      }
    };
    query.oninput = () => {
      sequence++;
      search.disabled = false;
      status.textContent = "";
      results.replaceChildren();
    };
    file.onchange = async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        if (f.size > 100000) throw Error("O SVG deve ter até 100 KB.");
        const path = sanitize(await f.text());
        results.replaceChildren();
        const b = btn("", () => addAndUse(path, f.name.replace(/\.svg$/i, "")), "icon-choice");
        b.innerHTML = svg(path);
        b.title = "Importar e usar: " + f.name;
        b.setAttribute("aria-label", b.title);
        results.append(b);
        status.textContent = "Confira a prévia e toque no ícone para importar e usar.";
      } catch (e) {
        status.textContent = (e as Error).message;
      }
      file.value = "";
    };
  }

  function selectOneIcon(scope: HTMLElement | null | undefined, key: string, preferred?: HTMLElement) {
    if (!scope) return;
    const choices = [...scope.querySelectorAll<HTMLElement>(".icon-choice,.account-icon-dot")].filter(
      (b) => !b.closest<HTMLElement>(".job-online-icons,.job-removed-icons"),
    );
    scope.dataset["selectedIconKey"] = key;
    if (preferred?.isConnected) scope.dataset["selectedIconOrigin"] = preferred.dataset["usedClone"] ? "used" : "main";
    const candidates = choices.filter((b) => fingerprint(b) === key && !b.hidden);
    const selected =
      preferred?.isConnected && candidates.includes(preferred)
        ? preferred
        : candidates.find((b) => (scope.dataset["selectedIconOrigin"] === "used") === !!b.dataset["usedClone"]) ||
          candidates[0];
    for (const b of choices) {
      const active = b === selected;
      if (b.getAttribute("aria-pressed") !== String(active)) b.setAttribute("aria-pressed", String(active));
      b.classList.toggle("selected", active);
    }
  }
  document.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot");
    if (!b || b.closest<HTMLElement>(".job-online-icons,.job-removed-icons,.icon-manager")) return;
    const scope = b.closest<HTMLElement>(".identity-pick,.location-sigla-field,.account-field-group");
    selectOneIcon(scope, fingerprint(b), b);
  });
  document.addEventListener("change", (e) => {
    const campo = e.target as HTMLSelectElement;
    if (campo.id !== "job-icon") return;
    const scope =
      campo.closest(".job-identity")?.querySelector<HTMLElement>(".identity-pick") ||
      document.querySelector<HTMLElement>("#job-edit .identity-pick");
    const chosen = scope?.querySelector<HTMLElement>(
      '[data-icon="' + CSS.escape(campo.value) + '"]:not([data-used-clone])',
    );
    if (chosen) selectOneIcon(scope, fingerprint(chosen), chosen);
  });
  let usedPaintUntil = 0,
    usedPaintTimer = 0;
  document.addEventListener(
    "pointerdown",
    (e) => {
      if ((e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot"))
        usedPaintUntil = Date.now() + 700;
    },
    true,
  );
  function renderMostUsed(details: HTMLElement) {
    if (document.querySelector<HTMLElement>(".job-icon-quick-delete")) return;
    if (Date.now() < usedPaintUntil) {
      clearTimeout(usedPaintTimer);
      usedPaintTimer = window.setTimeout(
        () => document.querySelectorAll<HTMLElement>(".identity-advanced").forEach(renderMostUsed),
        Math.max(0, usedPaintUntil - Date.now()) + 20,
      );
      return;
    }
    let bar = details.previousElementSibling as HTMLElement | null;
    if (!bar?.classList.contains("most-used-icons")) {
      bar = document.createElement("div");
      bar.className = "most-used-icons";
      details.before(bar);
    }
    const scope = details.closest<HTMLElement>(".identity-pick,.location-sigla-field") || details.parentElement!;
    const choices = [...scope.querySelectorAll<HTMLElement>(".icon-choice,.account-icon-dot")].filter(
      (b) =>
        !b.dataset["usedClone"] &&
        saved.used[fingerprint(b)] &&
        !unavailable(fingerprint(b)) &&
        (!details.closest<HTMLElement>("#job-edit") || !jobState.hidden.includes(fingerprint(b))),
    );
    const unique = new Map<string, HTMLElement>();
    for (const b of choices) if (!unique.has(fingerprint(b))) unique.set(fingerprint(b), b);
    const ranked = [...unique.values()]
      .sort(
        (a, b) =>
          saved.used[fingerprint(b)]!.count - saved.used[fingerprint(a)]!.count ||
          saved.used[fingerprint(b)]!.time - saved.used[fingerprint(a)]!.time,
      )
      .slice(0, 6);
    const signature = ranked.map((b) => fingerprint(b) + ":" + saved.used[fingerprint(b)]!.count).join(";");
    if (bar.dataset["signature"] === signature) return;
    bar.dataset["signature"] = signature;
    bar.replaceChildren();
    if (!ranked.length) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const title = document.createElement("small");
    title.textContent = "Mais usados";
    const gallery = document.createElement("div");
    gallery.className = "icon-library";
    for (const original of ranked) {
      const clone = original.cloneNode(true) as HTMLElement;
      clone.dataset["usedClone"] = "yes";
      clone.hidden = false;
      clone.onclick = (e) => {
        e.stopPropagation();
        original.click();
        selectOneIcon(scope, fingerprint(original), clone);
      };
      gallery.append(clone);
    }
    bar.append(title, gallery);
    if (scope.dataset["selectedIconKey"]) selectOneIcon(scope, scope.dataset["selectedIconKey"]);
  }
  document.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>(".icon-choice,.account-icon-dot");
    if (!b || b.dataset["usedClone"] || b.closest<HTMLElement>(".icon-manager,.job-online-icons,.job-removed-icons"))
      return;
    const id = fingerprint(b);
    const old = saved.used[id];
    saved.used[id] = { count: (old?.count || 0) + 1, time: Date.now() };
    try {
      persist();
    } catch {
      /* sem espaço no aparelho: o uso não é contado */
    }
    document.querySelectorAll<HTMLElement>(".identity-advanced").forEach(renderMostUsed);
  });
  window.addEventListener("storage", (e) => {
    if (e.key !== key || !e.newValue) return;
    try {
      const next: Partial<Biblioteca> = JSON.parse(e.newValue),
        known = new Set(saved.custom.map((i) => i.id));
      const incoming = (next.custom || []).flatMap((i) => {
        try {
          return /^custom-[\w-]+$/.test(i.id)
            ? [{ id: i.id, label: compact(i.label), path: sanitize(svg(i.path)) }]
            : [];
        } catch {
          return [];
        }
      });
      saved.custom.splice(0, saved.custom.length, ...incoming);
      saved.deleted = (next.deleted || []).map(canonical);
      saved.hidden = (next.hidden || []).map(canonical).filter((id) => !saved.deleted.includes(id));
      saved.used = next.used || {};
      jobState = { custom: saved.custom, hidden: saved.hidden };
      for (const item of incoming)
        if (!known.has(item.id)) window.dispatchEvent(new CustomEvent("cicluz-icon-added", { detail: item }));
      applyHidden();
      window.dispatchEvent(new Event("cicluz-library-changed"));
      document.querySelectorAll<HTMLElement>(".identity-advanced").forEach(renderMostUsed);
    } catch {
      /* gravação de outra aba ilegível: fica como está */
    }
  });
  window.addEventListener("DOMContentLoaded", () => {
    function enhance() {
      document.querySelectorAll<Galeria>(".identity-advanced").forEach((details) => {
        if (details.dataset["libraryManager"]) return;
        details.dataset["libraryManager"] = "yes";
        if (details.closest<HTMLElement>("#job-edit")) jobState.custom.forEach(mountJobIcon);
        if (details.closest<HTMLElement>("#job-edit") || details.cicluzImport) {
          jobInline(details);
          return;
        }
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn secondary";
        b.textContent = "Buscar, importar ou excluir ícones";
        b.onclick = manager;
        details.append(b);
      });
      applyHidden();
      document.querySelectorAll<HTMLElement>(".identity-advanced").forEach(renderMostUsed);
    }
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        enhance();
      });
    }).observe(document.body, { childList: true, subtree: true });
    enhance();
  });
}
