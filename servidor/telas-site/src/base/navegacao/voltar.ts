// O Voltar e o Fechar do cabeçalho das telas.
import { menuBack, MENU_PESSOAS } from "./secoes.ts";
import { porId, site } from "./site.ts";

/** Põe os círculos Voltar e Fechar no cabeçalho da tela. O Fechar aciona o Voltar, que outras telas trocam. */
export function addShortcuts(idDaTela: string, voltar: () => void) {
  const cabecalho = porId(idDaTela).querySelector(".head")!;
  const acoes = document.createElement("div");
  acoes.className = "shortcut-actions";
  const botao = (rotulo: string, desenho: string, acao: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "shortcut-circle";
    b.title = rotulo;
    b.setAttribute("aria-label", rotulo);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + desenho + '"/></svg>';
    b.onclick = acao;
    acoes.append(b);
  };
  botao("Voltar", "M15 5 8 12l7 7", voltar);
  botao("Fechar", "M6 6l12 12M18 6 6 18", () => acoes.querySelector<HTMLElement>('[aria-label="Voltar"]')?.click());
  cabecalho.append(acoes);
}

export function returnToNavigation() {
  document.dispatchEvent(new Event("cicluz-open-menu"));
}

/** Troca o que o Voltar da tela dos cartões faz. */
export function setSectorBack(voltar: () => void) {
  const b = document.querySelector<HTMLElement>("#sector-view .shortcut-circle");
  if (b) b.onclick = voltar;
}

export function ligarVoltar() {
  const paraColaboradores = () => menuBack(MENU_PESSOAS, "Colaboradores")();
  porId("back-simple").onclick = paraColaboradores;
  porId("back-forms").onclick = paraColaboradores;
  addShortcuts("sector-view", () => site().returnToNavigation());
  addShortcuts("cadastro-completo", () => porId("back-forms").click());
  addShortcuts("cadastro-simples", () => porId("back-simple").click());
}
