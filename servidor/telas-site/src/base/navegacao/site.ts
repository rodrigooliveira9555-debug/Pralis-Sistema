// O que o menu usa do resto do site, sempre por window e na hora do uso: os módulos carregam depois deste arquivo, e alguns embrulham as
// funções daqui (openSection, showTiGroup, showConfig).
import type { MenuDoSite } from "./tipos.ts";

export type { Cartao } from "./tipos.ts";

export const site = () => window as unknown as MenuDoSite;

/** Um elemento fixo do dist/index.html. */
export const porId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Tira da frente a tela aberta (e qualquer outra). */
export const esconderTelas = () => document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));

/** Troca a tela aberta pela tela `id` e a devolve. */
export function mostrarTela(id: string) {
  esconderTelas();
  const tela = porId(id);
  tela.classList.add("show");
  return tela;
}

export const svg = (desenho: string | undefined) => '<svg viewBox="0 0 24 24">' + desenho + "</svg>";
