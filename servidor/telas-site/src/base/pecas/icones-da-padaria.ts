// Os ícones da padaria e das pessoas, a busca na galeria de ícones e a conta de 3 letras dos identificadores.
// Era dist/bakery-icons.js (23/12/2026). Publica window.CicluzBakeryIcons e window.CicluzIdentity.
export type Icone = { id: string; label: string; path: string };

export const ICONES_DA_PADARIA: Icone[] = [
  {
    id: "padaria-pao",
    label: "Pão francês",
    path: '<path d="M3 15c-3-5 8-13 15-10 7 5-7 16-12 14Z M7 9l3 3m1-6 3 3m1-4 3 3"/>',
  },
  {
    id: "padaria-forma",
    label: "Pão de forma",
    path: '<path d="M5 10a4 4 0 0 1 0-8h14a4 4 0 0 1 0 8v11H5Z M8 12v6m4-6v6m4-6v6"/>',
  },
  {
    id: "padaria-baguete",
    label: "Baguete",
    path: '<path d="M3 19C-2 13 14-2 20 4s-11 20-17 15Z M6 13l4 3m0-8 4 3m0-7 4 3"/>',
  },
  {
    id: "padaria-croissant",
    label: "Croissant",
    path: '<path d="M3 17 2 9l5 2 3-6h4l3 6 5-2-1 8-5 2-4-4-4 4Z M7 11l1 8m9-8-1 8"/>',
  },
  {
    id: "padaria-rosca",
    label: "Rosca e donut",
    path: '<path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M6 8l2 1m8-2 1 2m0 7 2-1m-12 1 1 2"/>',
  },
  {
    id: "padaria-trigo",
    label: "Trigo e farinha",
    path: '<path d="M6 22 18 2M9 17c-6 0-6-5-6-5 5-1 7 1 6 5Zm4-5c-6 0-6-5-6-5 5-1 7 1 6 5Zm1-2c0-6 5-6 5-6 1 5-1 7-5 6Z"/>',
  },
  {
    id: "padaria-saco",
    label: "Saco de farinha",
    path: '<path d="M8 3h8l-2 5c5 4 7 7 5 12H5c-2-5 0-8 5-12Z M8 8h8m-7 6h6m-3-3v7"/>',
  },
  {
    id: "padaria-bolo",
    label: "Bolo confeitado",
    path: '<path d="M3 12h18v9H3Z M5 12V7h14v5M8 7V4m4 3V2m4 5V4M3 16c3-4 5 4 9 0s6 4 9 0"/>',
  },
  {
    id: "padaria-cupcake",
    label: "Cupcake",
    path: '<path d="M6 12h12l-2 9H8Z M5 12a3 3 0 0 1 1-6 6 6 0 0 1 12 0 3 3 0 0 1 1 6Z M10 15v3m4-3v3"/>',
  },
  {
    id: "padaria-biscoito",
    label: "Biscoito e cookie",
    path: '<path d="M21 12a9 9 0 1 1-9-9 5 5 0 0 0 9 9Z M8 7v1m-2 5h1m4-2v1m-1 5h1m5-2v1"/>',
  },
  { id: "padaria-chocolate", label: "Chocolate", path: '<path d="M5 3h14v18H5Z M5 9h14M5 15h14M12 3v18"/>' },
  { id: "padaria-torta", label: "Torta e fatia", path: '<path d="M3 18 16 4l5 14Z M3 18v4h18v-4M9 13l11 1"/>' },
  {
    id: "padaria-saco-confeitar",
    label: "Saco de confeitar",
    path: '<path d="M4 3h16l-7 13h-2Z M11 16v4l-2 2m4-6v4M6 6h12"/>',
  },
  {
    id: "padaria-coxinha",
    label: "Coxinha e salgados",
    path: '<path d="M12 2c0 7-8 8-8 14a8 6 0 0 0 16 0c0-6-8-7-8-14Z"/>',
  },
  {
    id: "padaria-pastel",
    label: "Pastel",
    path: '<path d="M3 5h18v14H3Z M6 8h12v8H6Z M3 10h3m12 0h3M3 14h3m12 0h3"/>',
  },
  {
    id: "padaria-empada",
    label: "Empada",
    path: '<path d="M4 10h16l-3 11H7Z M3 10c0-9 18-9 18 0M8 13l1 5m3-5v5m4-5-1 5"/>',
  },
  {
    id: "padaria-pizza",
    label: "Pizza",
    path: '<path d="M3 4c6-3 12-3 18 0l-9 18Z M5 7c5-2 9-2 14 0M10 10h1m3 3h1m-4 3h1"/>',
  },
  {
    id: "padaria-sanduiche",
    label: "Sanduíche",
    path: '<path d="M3 9c0-9 18-9 18 0Z M2 12h20M3 15l5 2 5-2 5 2 3-2M3 19h18v3H3Z"/>',
  },
  {
    id: "padaria-queijo",
    label: "Queijo e frios",
    path: '<path d="M3 10 18 3l3 7v11H3Z M3 10h18M7 14h1m6 3h1m3-4h1"/>',
  },
  {
    id: "padaria-leite",
    label: "Leite e laticínios",
    path: '<path d="M7 2h8l3 5v15H6V7Z M6 7h12M7 2l3 5v15M12 11h3v6h-3Z"/>',
  },
  {
    id: "padaria-ovos",
    label: "Ovos",
    path: '<path d="M12 2c-4 0-8 9-8 13a8 7 0 0 0 16 0c0-4-4-13-8-13Z M8 13c-2 4 0 5 2 5"/>',
  },
  {
    id: "padaria-mercearia",
    label: "Mercearia e prateleira",
    path: '<path d="M3 3v19m18-19v19M3 10h18M3 20h18M6 4h4v6H6Zm8 0h4v6h-4ZM6 13h4v7H6Zm8 0h4v7h-4Z"/>',
  },
  {
    id: "padaria-cafe",
    label: "Café",
    path: '<path d="M3 8h14v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM17 10h3a3 3 0 0 1 0 6h-3M7 2v3m5-3v3"/>',
  },
  { id: "padaria-suco", label: "Suco e bebidas", path: '<path d="M6 6h12l-2 16H8ZM7 11h10M12 6l3-5h5"/>' },
  {
    id: "padaria-forno",
    label: "Forno de panificação",
    path: '<path d="M3 3h18v19H3Z M6 10h12v9H6ZM6 6h1m4 0h1m4 0h1"/>',
  },
  {
    id: "padaria-chapa",
    label: "Chapa e grelha",
    path: '<path d="M3 6h18v12H3Z M6 9v6m4-6v6m4-6v6m4-6v6M5 18v4m14-4v4"/>',
  },
  {
    id: "padaria-fogo",
    label: "Cocção e fogo",
    path: '<path d="M13 2c2 8 8 7 8 13a9 7 0 0 1-18 0c0-4 3-6 5-8 0 4 2 5 3 5 2-3 2-6 2-10Z"/>',
  },
  {
    id: "padaria-panela",
    label: "Panela e cozimento",
    path: '<path d="M5 9h14v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3ZM2 11h3m14 0h3M4 6h16M10 3h4"/>',
  },
  { id: "padaria-frigideira", label: "Frigideira", path: '<path d="M16 13a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 8l7-6"/>' },
  { id: "padaria-colher", label: "Colher", path: '<path d="M15 8c0 8-8 8-8 0s8-8 8 0ZM11 14v8"/>' },
  { id: "padaria-espatula", label: "Espátula", path: '<path d="M7 2h10v9l-4 3v8h-2v-8l-4-3Z M10 5v5m4-5v5"/>' },
  {
    id: "padaria-fouet",
    label: "Batedor de arame",
    path: '<path d="M12 2c-10 0-10 13 0 13S22 2 12 2ZM12 2c-4 4-4 10 0 13m0-13c4 4 4 10 0 13m0 0v7"/>',
  },
  { id: "padaria-rolo", label: "Rolo de massa", path: '<path d="M5 7h14v10H5Z M2 10h3m14 0h3M2 10v4m20-4v4"/>' },
  {
    id: "padaria-batedeira",
    label: "Batedeira e masseira",
    path: '<path d="M4 4h12a4 4 0 0 1 4 4v13H4M4 4v5h12M10 9v4M4 13h12v3a6 5 0 0 1-12 0Z"/>',
  },
  { id: "padaria-balanca", label: "Balança", path: '<path d="M4 10h16v12H4Z M6 10V3h12v7M9 6h6M8 15h8M8 18h8"/>' },
  { id: "padaria-geladeira", label: "Geladeira e freezer", path: '<path d="M5 2h14v20H5Z M5 10h14M8 5v2m0 7v4"/>' },
  {
    id: "padaria-termometro",
    label: "Temperatura",
    path: '<path d="M10 15V4a2 2 0 0 1 4 0v11a4 4 0 1 1-4 0ZM12 8v10m5-13h3m-3 5h3"/>',
  },
  {
    id: "padaria-touca",
    label: "Touca e higiene",
    path: '<path d="M6 12a5 5 0 0 1-1-10 6 6 0 0 1 14 0 5 5 0 0 1-1 10v9H6ZM6 16h12"/>',
  },
  {
    id: "padaria-limpeza",
    label: "Limpeza e sanitização",
    path: '<path d="M12 2v12M7 14h10l4 8H3Z M9 17l-2 5m5-5v5m3-5 2 5"/>',
  },
  {
    id: "padaria-estoque",
    label: "Estoque e caixas",
    path: '<path d="M3 6l9-4 9 4v14l-9 3-9-3Z M3 6l9 4 9-4M12 10v13"/>',
  },
  {
    id: "padaria-entrega",
    label: "Entrega e logística",
    path: '<path d="M2 5h12v13H2ZM14 10h4l4 4v4h-8M7 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm14 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"/>',
  },
  {
    id: "padaria-loja",
    label: "Loja e atendimento",
    path: '<path d="M3 9h18L19 2H5ZM4 9v13h16V9M9 22v-8h6v8M3 9c0 4 6 4 6 0 0 4 6 4 6 0 0 4 6 4 6 0"/>',
  },
  { id: "padaria-compras", label: "Compras e carrinho", path: '<path d="M2 3h3l3 13h12l2-10H6M10 21h1m6 0h1"/>' },
  {
    id: "padaria-equipe",
    label: "Equipe e colaboradores",
    path: '<path d="M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 22v-5c0-7 16-7 16 0v5"/>',
  },
  {
    id: "padaria-agenda",
    label: "Agenda e turnos",
    path: '<path d="M3 5h18v17H3ZM7 2v6m10-6v6M3 10h18M7 14h3m4 0h3m-10 4h3"/>',
  },
  {
    id: "padaria-qualidade",
    label: "Qualidade e checklist",
    path: '<path d="M5 3h14v19H5ZM8 8l2 2 5-5M8 15l2 2 5-5"/>',
  },
  {
    id: "padaria-vendas",
    label: "Vendas e caixa",
    path: '<path d="M3 11h18v11H3ZM6 11V2h12v9M9 5h6M3 16h18M9 19h6"/>',
  },
  {
    id: "padaria-grafico",
    label: "Gestão e resultados",
    path: '<path d="M3 2v20h19M7 18v-6h3v6m3 0V8h3v10m3 0V4h3v14"/>',
  },
];
/** Os de pessoa, no fim da mesma lista. */
export const ICONES_DE_PESSOA: Icone[] = [
  {
    id: "pessoas-pessoa",
    label: "Pessoa individual",
    path: '<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  },
  {
    id: "pessoas-dupla",
    label: "Dupla de pessoas",
    path: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M17 3a4 4 0 0 1 0 8M22 21v-2a6 6 0 0 0-4-6"/>',
  },
  {
    id: "pessoas-grupo",
    label: "Grupo de pessoas",
    path: '<circle cx="12" cy="7" r="3"/><path d="M6 21v-2a6 6 0 0 1 12 0v2M5 5a3 3 0 0 0 0 6M2 19v-2a5 5 0 0 1 3-5M19 5a3 3 0 0 1 0 6M22 19v-2a5 5 0 0 0-3-5"/>',
  },
];

function ligarBuscaNaGaleria() {
  const fold = (s: string) =>
    s
      .toLocaleLowerCase("pt-BR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  function enhance() {
    document.querySelectorAll<HTMLElement>(".account-icon-options").forEach((gallery) => {
      if (
        gallery.closest<HTMLElement>(".identity-advanced")?.dataset["libraryManager"] ||
        gallery.dataset["searchReady"] ||
        gallery.querySelectorAll<HTMLElement>(":scope > button").length < 10
      )
        return;
      gallery.dataset["searchReady"] = "yes";
      const input = document.createElement("input");
      input.type = "search";
      input.placeholder = "Buscar ícone: pão, forno, colher…";
      input.setAttribute("aria-label", "Buscar na biblioteca de ícones");
      input.style.cssText = "width:100%;flex-basis:100%";
      input.oninput = () =>
        gallery.querySelectorAll<HTMLElement>(":scope > button").forEach((b) => {
          b.hidden = b.dataset["libraryHidden"] === "true" || !fold(b.title).includes(fold(input.value));
        });
      gallery.prepend(input);
    });
  }
  new MutationObserver(enhance).observe(document.body, { childList: true, subtree: true });
  enhance();
}

type Identificador = { identityMode?: string; sigla?: string };
const identidade = {
  compact: (value: unknown): string =>
    Array.from(
      new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(String(value || "").trim()),
      (x) => x.segment,
    )
      .slice(0, 3)
      .join(""),
  controls(
    parent: Element,
    data: Identificador,
    onchange?: () => void,
    opts: { suggest?: () => string | null | undefined } = {},
  ) {
    const wrap = document.createElement("div");
    wrap.className = "identity-mode-fields";
    const label = document.createElement("label");
    label.textContent = "Identificador";
    const mode = document.createElement("select");
    mode.add(new Option("Ícone", "icon"));
    mode.add(new Option("3 caracteres", "text"));
    mode.value = data.identityMode || "icon";
    label.append(mode);
    const codeLabel = document.createElement("label");
    codeLabel.textContent = "Até 3 caracteres";
    const code = document.createElement("input");
    code.value = this.compact(data.sigla || "").toLocaleUpperCase("pt-BR");
    code.maxLength = 3;
    code.autocomplete = "off";
    code.setAttribute("aria-label", "Até 3 caracteres");
    codeLabel.append(code);
    wrap.append(label, codeLabel);
    parent.prepend(wrap);
    const up = (v: unknown) => this.compact(v).toLocaleUpperCase("pt-BR"),
      sugerido = () => up(String(opts.suggest?.() ?? "").replace(/\s+/g, ""));
    let manual = !!code.value && code.value !== sugerido();
    const refresh = () => {
      code.value = up(code.value);
      codeLabel.hidden = mode.value !== "text";
      code.required = mode.value === "text";
      onchange?.();
    };
    mode.onchange = refresh;
    code.oninput = () => {
      manual = code.value.trim() !== "";
      if (!manual) code.value = sugerido();
      refresh();
    };
    return {
      mode,
      code,
      refresh,
      suggest: () => {
        if (!manual) {
          code.value = sugerido();
          refresh();
        }
      },
      value: () => ({ identityMode: mode.value, sigla: up(code.value) }),
    };
  },
};

export function ligarIconesDaPadaria() {
  const site = window as unknown as { CicluzBakeryIcons: Icone[]; CicluzIdentity: typeof identidade };
  site.CicluzBakeryIcons = [...ICONES_DA_PADARIA, ...ICONES_DE_PESSOA];
  window.addEventListener("DOMContentLoaded", ligarBuscaNaGaleria);
  site.CicluzIdentity = identidade;
}
