import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { pecasDoSite } from "../../site/globais.ts";
import { AreaSetor, type Topo } from "./AreaSetor.tsx";
import { criarControle } from "./controle.ts";
import { pecasDaArea } from "./site.ts";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Gestão de Pessoas › Cadastros › DES - Área / Setor (antes a tela dentro de dist/location-tree.js). Abre pelo cartão do menu, que
// chama showConfig('area', seção), no #sector-view do site (a mesma moldura do menu), como antes. A árvore, a janela de cadastro do
// lugar e as funções que as outras telas usam continuam em dist/location-tree.js (CicluzLocationTree).

type ComConfig = Window & { showConfig?: (tipo: string, origem: string) => void };

export function montarAreaSetor() {
  const w = window as ComConfig;
  const pecas = pecasDoSite();
  const p = pecasDaArea();
  const anterior = w.showConfig;
  if (!pecas || !p || typeof anterior !== "function") return;
  const ctl = criarControle(p);
  let raiz: Root | null = null;
  const topo: Topo = { barra: null, busca: null, painel: null, lista: null };

  function abrir(origem: string) {
    const view = document.getElementById("sector-view");
    const box = document.getElementById("sector-content");
    const painel = view?.querySelector<HTMLElement>(".panel");
    if (!view || !box || !painel) return;
    view.classList.remove("financial-groups", "account-orange");
    view.style.setProperty("--menu-accent", "var(--section-accent,#ef4444)");
    painel.style.setProperty("--panel-color", "var(--section-accent,#ef4444)");
    painel.style.setProperty("--panel-text", "var(--section-text,#9c1c1c)");
    document.getElementById("sector-title")!.textContent = "DES - Área / Setor";
    document.getElementById("sector-path")!.textContent = pecas!.menuCrumb(MENU_PESSOAS, origem, "DES - Área / Setor");
    view.querySelectorAll(".view-alphabetize,.financial-expand-all,.location-tool").forEach((el) => el.remove());
    p!.setSectorBack(() => pecas!.menuBack(MENU_PESSOAS, "Cadastros")());
    // A abertura anterior: o site levou a barra e a busca para fora do conteúdo; voltam antes de o React tirá-las.
    if (raiz) {
      box.replaceChildren(...[topo.barra, topo.busca, topo.painel, topo.lista].filter((n): n is HTMLElement => !!n));
      raiz.unmount();
    }
    box.replaceChildren();
    ctl.reiniciar();
    raiz = createRoot(box);
    const r = raiz;
    flushSync(() => r.render(<AreaSetor ctl={ctl} p={p!} topo={topo} />));
    const ordenar = p!.createAlphabetizeButton(ctl.ordenarAZ);
    ordenar.classList.add("location-tool");
    p!.mountAlphabetizeButton(view, ordenar);
    for (const [rotulo, caminho, tudo] of [
      ["Expandir todos", "m5 9 7 7 7-7", true],
      ["Recolher todos", "m5 15 7-7 7 7", false],
    ] as const) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shortcut-circle location-tool";
      b.onclick = () => ctl.expandirTudo(tudo);
      b.title = rotulo;
      b.setAttribute("aria-label", rotulo);
      b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + caminho + '"/></svg>';
      view.querySelector(".shortcut-actions")?.append(b);
    }
    pecas!.normalizeHeaderActions(view);
  }

  w.showConfig = function (tipo, origem) {
    if (tipo !== "area") return anterior(tipo, origem);
    abrir(origem);
  };
}
