// Tema por seção: a cor da seção aberta vira o token --section-accent (e --section-text); telas e janelas herdam. E o ícone do cartão tocado,
// que vai para o cabeçalho da tela que ele abriu.
import { site } from "./site.ts";

const ROXO = "#7c3aed";
/** A cor de texto que se lê bem com cada cor de seção. */
export const SECTION_TEXT: Record<string, string> = {
  "#eab308": "#785600",
  "#f97316": "#9a3412",
  "#ef4444": "#9c1c1c",
  "#22c55e": "#12672e",
  "#2563eb": "#174ca1",
  "#7c3aed": "#5520ad",
};

export function setSectionTheme(cor: string | undefined) {
  if (!cor) return;
  const raiz = document.documentElement.style;
  raiz.setProperty("--section-accent", cor);
  raiz.setProperty("--section-text", SECTION_TEXT[cor] || cor);
}

export function setViewOriginColor(tela: HTMLElement | null, cor: string | undefined) {
  if (!tela || !cor) return;
  site().setSectionTheme(cor);
  tela.dataset["originColor"] = cor;
  for (const el of [tela, tela.querySelector<HTMLElement>(":scope>.panel")])
    if (el) {
      el.style.setProperty("--menu-accent", cor);
      el.style.setProperty("--panel-color", cor);
    }
}

/** O lugar do ícone no cabeçalho da tela aberta; sem ele, cria (depois do voltar do cartão, quando existe). */
function lugarDoIcone(cabecalho: HTMLElement) {
  const existente = cabecalho.querySelector<HTMLElement>(".config-inherit-icon,.origin-icon");
  if (existente) return existente;
  const novo = document.createElement("span");
  novo.className = "origin-icon";
  const voltar = cabecalho.querySelector(":scope>.cabecalho-cartao-botao.voltar");
  if (voltar) voltar.after(novo);
  else cabecalho.prepend(novo);
  return novo;
}

export function applyOriginIcon(origem: Element, desenho?: string) {
  const herdado = desenho || origem.innerHTML;
  const tela = document.querySelector<HTMLElement>(".view.show");
  if (desenho && tela?.id === "sector-view") {
    const alvo = tela.querySelector(".panel>.head .sector-icon");
    if (alvo) alvo.innerHTML = herdado;
  }
  if (!tela || tela.id === "sector-view") return;
  const cabecalho = tela.querySelector<HTMLElement>(".panel>.head");
  if (!cabecalho) return;
  const cor = origem.closest<HTMLElement>(".section-card")?.style.getPropertyValue("--card-color") || ROXO;
  const lugar = lugarDoIcone(cabecalho);
  lugar.innerHTML = herdado;
  lugar.style.background = cor;
  tela.dataset["originIcon"] = herdado;
  site().setViewOriginColor(tela, cor);
}
