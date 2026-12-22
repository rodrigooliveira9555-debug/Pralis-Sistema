import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { pecasDoSite } from "../../site/globais.ts";
import { TelaCargos } from "./Cargos.tsx";
import { criarControle } from "./controle.ts";
import { janela, pecasDosCargos } from "./site.ts";
import { MENU_PESSOAS } from "../../site/vista.ts";

// Gestão de Pessoas › Cadastros › DES - Cargos C/Salários (antes o showJobs/renderJobs do script do dist/index.html). A moldura da tela
// (#jobs-view, com o cabeçalho) continua no dist/index.html, como as outras telas do menu; o React desenha o corpo dela. O cadastro do
// cargo (#job-edit, editJob) e os cargos em si continuam no script do site; a lista o abre e é aberta de volta por ele (showJobs).

const GRUPO = "Cadastros";
const TITULO = "DES - Cargos C/Salários";

export function montarCargos() {
  const view = document.getElementById("jobs-view");
  const corpo = view?.querySelector<HTMLElement>(".content");
  const camada = document.querySelector("main");
  const pecas = pecasDoSite();
  const p = pecasDosCargos();
  if (!view || !corpo || !camada || !pecas || !p) return;
  const ctl = criarControle(p);
  const raiz = createRoot(corpo);
  flushSync(() => raiz.render(<TelaCargos ctl={ctl} p={p} camada={camada} />));
  pecas.addShortcuts("jobs-view", () => pecas.menuBack(MENU_PESSOAS, GRUPO)());
  // Tocar fora de uma linha fecha as ações abertas.
  document.addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest?.(".job-item")) return;
    document.querySelectorAll<HTMLElement>("#jobs-list .account-row-actions").forEach((x) => {
      x.hidden = true;
      x.parentElement?.querySelector(".account-action-toggle")?.setAttribute("aria-expanded", "false");
    });
  });
  janela().showJobs = () => {
    document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));
    view.classList.add("show");
    const caminho = pecas.menuCrumb(MENU_PESSOAS, GRUPO, TITULO);
    document.getElementById("crumb")!.textContent = janela().rotuloMenu?.(caminho) ?? caminho;
    ctl.desenhar();
    void ctl.carregarVagas();
  };
}
