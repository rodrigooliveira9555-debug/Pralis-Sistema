import type { PecasDoSite } from "./globais.ts";

// A moldura de uma tela do site: <section class="view"> com o painel, o cabeçalho (título + migalha) e o corpo, criada do mesmo
// jeito que as telas em JavaScript criam (como o antigo dist/dp/checklist-tela.js, que saiu na migração). O cabeçalho, os atalhos, a barra de baixo e
// o menu continuam sendo do site (addShortcuts, header-normalize.js, people-header-pilot.js): o React só desenha DENTRO do corpo.

export const ACCENT = "var(--section-accent,#ef4444)";
/** Posição de "Gestão de Pessoas" no menu do site (MENU_PESSOAS do dist/index.html): todas as telas do DP daqui ficam nele. */
export const MENU_PESSOAS = 8;

export type Vista = {
  view: HTMLElement;
  /** <div class="content uniforms-content">: onde o React monta. */
  corpo: HTMLElement;
  /** Migalha: "Gestão de Pessoas / Lançamentos / DES - …". */
  caminho: string;
  /** O título e o caminho do cabeçalho (a ficha individual troca os dois, como a tela antiga). */
  titulo: HTMLElement;
  subtitulo: HTMLElement;
  /** Esconde as outras telas, mostra esta e acerta a migalha e o título do topo. */
  mostrar(): void;
  visivel(): boolean;
};

export function criarVista(
  pecas: PecasDoSite,
  /** tituloCurto: o título do topo; sem ele, o topo fica como estava (o relatório de exames antigo não o trocava). */
  /** classePainel / classeCorpo: as classes da moldura quando a tela antiga usava outras (a Ficha de Cargos: "panel" e "content profiles-content"). */
  cfg: {
    viewId: string;
    titulo: string;
    tituloCurto?: string;
    grupo: string;
    voltar?: () => void;
    classePainel?: string;
    classeCorpo?: string;
  },
): Vista {
  const el = (tag: string, cls?: string, texto?: string) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto !== undefined) n.textContent = texto;
    return n;
  };
  const caminho = pecas.menuCrumb(MENU_PESSOAS, cfg.grupo, cfg.titulo);
  const view = el("section", "view");
  view.id = cfg.viewId;
  view.style.setProperty("--menu-accent", ACCENT);
  const panel = el("div", cfg.classePainel ?? "panel form-demo uniforms-panel");
  panel.style.setProperty("--panel-color", ACCENT);
  panel.style.setProperty("--panel-text", "var(--section-text,#9c1c1c)");
  const head = el("div", "head");
  const heading = el("div");
  const titulo = el("h2", undefined, cfg.titulo),
    subtitulo = el("p", undefined, caminho);
  heading.append(titulo, subtitulo);
  head.append(heading);
  const corpo = el("div", cfg.classeCorpo ?? "content uniforms-content");
  panel.append(head, corpo);
  view.append(panel);
  document.querySelector("main")!.append(view);
  pecas.addShortcuts(view.id, cfg.voltar ?? (() => pecas.menuBack(MENU_PESSOAS, cfg.grupo)()));
  return {
    view,
    corpo,
    caminho,
    titulo,
    subtitulo,
    mostrar() {
      document.querySelectorAll(".view").forEach((v) => v.classList.remove("show"));
      view.classList.add("show");
      document.getElementById("crumb")!.textContent = caminho;
      const t = document.getElementById("title");
      if (t && cfg.tituloCurto !== undefined) t.textContent = cfg.tituloCurto;
    },
    visivel: () => view.classList.contains("show"),
  };
}
