// A busca do menu principal (a lupa da barra de baixo): filtra grupos e itens sem acento nem maiúscula. É passageira: não sobrevive a sair do menu.
import { attachOutline } from "./feixe.ts";

const LUPA =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';

export const semAcento = (texto: unknown) =>
  String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();

type Antes = { hidden: boolean; open: boolean; sectionHidden: boolean };

export function ligarBusca() {
  const lateral = document.querySelector<HTMLElement>(".side");
  const arvore = lateral?.querySelector<HTMLElement>(".nav-tree");
  const controles = lateral?.querySelector<HTMLElement>(".side-controls");
  if (!arvore || !controles) return;

  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "tree-control menu-search-toggle";
  botao.innerHTML = LUPA;
  const caixa = document.createElement("div");
  caixa.className = "menu-search-box";
  caixa.id = "main-menu-search";
  caixa.hidden = true;
  const campo = document.createElement("input");
  campo.type = "search";
  campo.className = "shared-header-search";
  campo.placeholder = "Buscar…";
  campo.setAttribute("aria-label", "Buscar opções do menu");
  campo.autocomplete = "off";
  const situacao = document.createElement("p");
  situacao.className = "menu-search-status";
  situacao.setAttribute("role", "status");
  situacao.hidden = true;
  caixa.append(campo, situacao);
  controles.append(botao);
  controles.prepend(caixa);
  // Busca no vidro de baixo, como a das telas: campo de 48, canto 24, brilho da CICLUZ no contorno (Rodrigo, 17/12/2026).
  attachOutline(caixa);
  botao.setAttribute("aria-controls", caixa.id);

  function rotular(aberta: boolean) {
    const verbo = aberta ? "Recolher busca" : "Abrir busca";
    botao.setAttribute("aria-expanded", String(aberta));
    botao.setAttribute("aria-pressed", String(aberta));
    botao.setAttribute("aria-label", verbo + " no menu");
    botao.title = aberta ? "Recolher busca no menu" : "Buscar no menu";
  }
  rotular(false);

  let antes: Map<HTMLElement, Antes> | null = null;
  function restaurar() {
    if (!antes) return;
    for (const [el, estado] of antes) {
      el.hidden = estado.hidden;
      if (el instanceof HTMLDetailsElement) el.open = estado.open;
      el.classList.toggle("sidebar-section-hidden", estado.sectionHidden);
    }
    antes = null;
    situacao.hidden = true;
    situacao.textContent = "";
  }

  /** Mostra só o que combina dentro do grupo; devolve quantas opções ficaram. */
  function filtrarGrupo(grupo: HTMLDetailsElement, procura: string) {
    const doGrupo = semAcento(
      grupo.querySelector("summary .menu-name")?.textContent || grupo.dataset["menuName"],
    ).includes(procura);
    let achados = 0;
    for (const item of grupo.querySelectorAll<HTMLElement>(":scope>.children>button")) {
      const mostrar = doGrupo || semAcento(item.textContent).includes(procura);
      item.hidden = !mostrar;
      if (mostrar) achados++;
    }
    grupo.hidden = !doGrupo && !achados;
    if (grupo.hidden) return 0;
    grupo.open = true;
    return achados || 1;
  }

  function filtrar() {
    const procura = semAcento(campo.value);
    if (!procura) return restaurar();
    const quadros = [...arvore!.querySelectorAll<HTMLElement>(":scope>.menu-quadro")];
    const raizes = quadros.flatMap((q) => [...q.children] as HTMLElement[]);
    const itens = [...arvore!.querySelectorAll<HTMLElement>(".children>button")];
    antes ??= new Map(
      [...quadros, ...raizes, ...itens].map((el) => [
        el,
        {
          hidden: el.hidden,
          open: el instanceof HTMLDetailsElement && el.open,
          sectionHidden: el.classList.contains("sidebar-section-hidden"),
        },
      ]),
    );
    let achados = 0;
    for (const raiz of raizes) {
      if (raiz.classList.contains("sidebar-section-toggle")) continue;
      raiz.classList.remove("sidebar-section-hidden");
      if (raiz instanceof HTMLDetailsElement) achados += filtrarGrupo(raiz, procura);
      else {
        raiz.hidden = !semAcento(raiz.textContent).includes(procura);
        if (!raiz.hidden) achados++;
      }
    }
    for (const q of quadros)
      q.hidden = !([...q.children] as HTMLElement[]).some(
        (el) => !el.classList.contains("sidebar-section-toggle") && !el.hidden,
      );
    situacao.hidden = achados > 0;
    situacao.textContent = achados ? "" : "Nenhuma opção encontrada.";
  }

  function fechar() {
    restaurar();
    campo.value = "";
    caixa.hidden = true;
    rotular(false);
  }
  botao.onclick = () => {
    if (!caixa.hidden) return fechar();
    caixa.hidden = false;
    rotular(true);
    campo.focus();
  };
  campo.addEventListener("input", filtrar);
  campo.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    fechar();
    botao.focus();
  });
  document.addEventListener("cicluz-menu-visibility", fechar);
}
