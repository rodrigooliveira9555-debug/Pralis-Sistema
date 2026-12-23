import { site } from "../site/globais.ts";
import { ajudaPara } from "./registro.ts";
import { abrirJanelaAjuda } from "./JanelaAjuda.tsx";

// O "?" no cabeçalho de toda tela com ajuda no registro, as em React e as antigas em JavaScript: uma peça só, que olha a tela
// aberta (a <section class="view show">) e põe ou tira o botão no cabeçalho padrão dela (.head, de base/pecas/cabecalho-padrao.ts).
// O botão fica num <span> próprio, fora de .shortcut-actions: os botões de lá viram atalhos da barra de baixo
// (people-header-pilot.js) e um <button> solto no .head seria levado para lá pelo cabecalho-padrao.ts.
// O "Ajuda" de Mais atalhos (people-header-pilot.js) chama CicluzAjudaTela.abrir: o mesmo painel, sem segundo caminho.

// O mesmo desenho do "Ajuda" de Mais atalhos.
const SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/></svg>';

const cabecalhoDe = (view: Element) => view.querySelector<HTMLElement>(":scope > .panel > .head");
const tituloDe = (head: HTMLElement) => head.querySelector("h2")?.textContent ?? "";
const telaAberta = () => document.querySelector(".view.show");

function ajudaDaView(view: Element | null | undefined) {
  const head = view ? cabecalhoDe(view) : null;
  return view && head ? ajudaPara(view.id, tituloDe(head)) : null;
}

function abrir(view: Element | null | undefined = telaAberta()): boolean {
  const ajuda = ajudaDaView(view);
  if (!ajuda || !view) return false;
  const botao = cabecalhoDe(view)?.querySelector<HTMLElement>(".ajuda-tela-botao") ?? null;
  return abrirJanelaAjuda(ajuda, botao);
}

/** Põe, atualiza ou tira o "?" do cabeçalho da tela. Só mexe no DOM quando muda algo (o observador não entra em ciclo). */
function acertar(view: Element) {
  const head = cabecalhoDe(view);
  if (!head) return;
  const ajuda = ajudaPara(view.id, tituloDe(head));
  let caixa = head.querySelector<HTMLElement>(":scope > .ajuda-tela");
  if (!ajuda) {
    caixa?.remove();
    return;
  }
  if (!caixa) {
    caixa = document.createElement("span");
    caixa.className = "ajuda-tela";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ajuda-tela-botao";
    b.setAttribute("aria-haspopup", "dialog");
    b.innerHTML = SVG;
    b.addEventListener("click", () => abrir(view));
    caixa.append(b);
    head.append(caixa);
  }
  const b = caixa.firstElementChild as HTMLElement;
  const nome = "Ajuda: para que serve e como usar " + ajuda.nome;
  if (b.getAttribute("aria-label") !== nome) {
    b.setAttribute("aria-label", nome);
    b.title = "Ajuda desta tela";
  }
}

/** Liga o "?" em todas as telas e publica CicluzAjudaTela. Chamado uma vez, pelo main.tsx. */
export function ligarAjudaDasTelas() {
  site().CicluzAjudaTela = { abrir, tem: (view = telaAberta()) => ajudaDaView(view) !== null };
  const main = document.querySelector("main");
  if (!main) return;
  let pendente = false;
  const conferir = () => {
    pendente = false;
    document.querySelectorAll(".view.show").forEach(acertar);
  };
  new MutationObserver(() => {
    if (pendente) return;
    pendente = true;
    requestAnimationFrame(conferir);
  }).observe(main, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class"],
  });
  conferir();
}
