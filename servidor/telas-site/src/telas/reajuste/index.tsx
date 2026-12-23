import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { pecasDoSite } from "../../site/globais.ts";
import { criarControle, temCargos } from "./controle.ts";
import { TelaReajuste } from "./Tela.tsx";

// Cadastros Geral Colaboradores › DES - Atualização Salários Dissídio Coletivo. A moldura (#salary-view, com o cabeçalho) continua no
// dist/index.html, como as outras telas do menu; o React desenha o corpo. A busca, a ordem A-Z e o atualizar do cabeçalho são de
// base/pecas/cabecalho-padrao.ts e trabalham sobre #salary-list.

const GRUPO = "Cadastros Geral Colaboradores";
declare const dollar: string;

export function montarReajuste() {
  const view = document.getElementById("salary-view");
  const corpo = view?.querySelector<HTMLElement>(".content");
  const pecas = pecasDoSite();
  if (!view || !corpo || !pecas || !temCargos()) return;
  const w = window as Window & { showSalaryUpdate?: () => void; rotuloMenu?: (texto: string) => string };
  const voltar = () => pecas.menuBack(2, GRUPO)();
  const ctl = criarControle();
  flushSync(() => createRoot(corpo).render(<TelaReajuste ctl={ctl} voltar={voltar} />));
  // O calendário do site escreve a data por fora do React.
  const inicio = document.getElementById("salary-start")!;
  for (const evento of ["input", "change"]) inicio.addEventListener(evento, ctl.reler);
  pecas.addShortcuts("salary-view", voltar);
  w.showSalaryUpdate = () => {
    document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));
    view.classList.add("show");
    const icone = view.querySelector<HTMLElement>(".config-inherit-icon");
    if (icone) {
      icone.innerHTML = '<svg viewBox="0 0 24 24">' + dollar + "</svg>";
      icone.style.background = "#7c3aed";
    }
    const caminho = pecas.menuCrumb(2, GRUPO, "DES - Atualização Salários Dissídio Coletivo");
    document.getElementById("crumb")!.textContent = w.rotuloMenu?.(caminho) ?? caminho;
    ctl.desenhar();
  };
}
