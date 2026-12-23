// A tela no padrão do site: criar, atalho no cabeçalho e a busca do rodapé. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type AoFazer, COR, COR_TEXTO, type Cores, ICONES, type Relogio, el, svg } from "./basico.ts";
import { entrada } from "./campos.ts";

// globais do site
declare const rotuloMenu: undefined | ((caminho: string) => string);
declare function setViewOriginColor(view: HTMLElement, cor: string): void;
declare function addShortcuts(id: string, voltar: () => void): void;
declare function normalizeHeaderActions(view: HTMLElement): void;
export type Tela = {
  view: HTMLElement;
  head: HTMLElement;
  body: HTMLElement;
  h2: HTMLElement;
  p: HTMLElement;
  voltar(): void;
  ativar(novoTitulo?: string, novoCaminho?: string): void;
  buscaRodape?: { caixa: HTMLElement; i: HTMLInputElement; aoBuscar(texto: string): void };
};
/* ---------- Telas ---------- */

/**
 * Cria (uma vez) uma tela no padrão do S2 e devolve controles para preenchê-la.
 * caminho: texto do subtítulo; voltar: função do botão Voltar.
 */
export function criarTela({
  id,
  titulo,
  caminho,
  icone,
  voltar,
  cor = COR,
  corTexto = COR_TEXTO,
  classe = "",
}: { id: string; titulo: string; caminho: string; icone: string; voltar: () => void; classe?: string } & Cores): Tela {
  // cor/corTexto/classe: outro módulo (ex.: Agenda) reaproveita a tela na cor do próprio menu.
  const view = el("section", "view compras-view" + (classe ? " " + classe : ""));
  view.id = id;
  const panel = el("div", "panel");
  const head = el("div", "head");
  // Mesmo identificador que o header-normalize.js espera; o card que abriu a tela pode sobrescrever.
  const badge = el("span", "sector-icon config-inherit-icon header-origin-icon");
  badge.setAttribute("aria-hidden", "true");
  badge.innerHTML = svg(ICONES[icone] || ICONES["compras"]);
  const heading = el("div");
  const h2 = el("h2", null, titulo);
  // O caminho mostra o nome do submenu como o menu mostra (ex.: "Criar / Lançar" no lugar de "Lançamentos").
  const p = el("p", null, typeof rotuloMenu === "function" ? rotuloMenu(caminho) : caminho);
  heading.append(h2, p);
  head.append(badge, heading);
  const body = el("div", "content profiles-content compras-content");
  panel.append(head, body);
  view.append(panel);
  document.querySelector("main")!.append(view);
  setViewOriginColor(view, cor);
  panel.style.setProperty("--panel-text", corTexto);
  const tela: Tela = { view, head, body, h2, p, voltar, ativar };
  addShortcuts(id, () => tela.voltar());
  function ativar(novoTitulo?: string, novoCaminho?: string) {
    const marca = head.querySelector<HTMLElement>(".sector-icon,.config-inherit-icon");
    if (marca) {
      marca.innerHTML = svg(ICONES[icone] || ICONES["compras"]);
      marca.style.background = "";
    }
    if (novoTitulo) h2.textContent = novoTitulo;
    if (novoCaminho) p.textContent = novoCaminho;
    document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));
    view.classList.add("show");
    const crumb = document.getElementById("crumb");
    if (crumb) crumb.textContent = p.textContent;
    const t = document.getElementById("title");
    if (t) t.textContent = h2.textContent;
    normalizeHeaderActions(view);
    body.scrollTop = 0;
  }
  return tela;
}
/** Botão circular extra no cabeçalho (ex.: "Novo"), no padrão dos atalhos do S2. */
export function atalho(tela: Pick<Tela, "head">, rotulo: string, path: string, acao: AoFazer, { criar = false } = {}) {
  // criar=true marca a ação de criação da tela (header-add-circle): é ela que o "+" fixo do menu rápido aciona.
  const b = el("button", "shortcut-circle compras-atalho" + (criar ? " header-add-circle" : ""));
  b.type = "button";
  b.title = rotulo;
  b.setAttribute("aria-label", rotulo);
  b.innerHTML = svg('<path d="' + path + '"/>');
  b.onclick = acao;
  tela.head.querySelector(".shortcut-actions")!.prepend(b);
  return b;
}
/**
 * Busca da tela pela lupa do rodapé fixo (people-header-pilot.js), como na Ficha de Cargos: o campo fica numa
 * caixa .profiles-search que o rodapé adota, e um botão "Buscar" no cabeçalho (que o rodapé aciona pela lupa)
 * abre e fecha. Fechar limpa a busca. Criada uma vez por tela; devolve a caixa para entrar no corpo a cada desenho.
 */
export function buscaRodape(tela: Tela, rotulo: string, aoBuscar: (texto: string) => void) {
  if (!tela.buscaRodape) {
    const caixa = el("div", "profiles-search");
    caixa.hidden = true;
    const i = entrada("search", "", { placeholder: rotulo });
    i.setAttribute("aria-label", rotulo);
    caixa.append(i);
    const b = { caixa, i, aoBuscar };
    let espera: Relogio;
    i.oninput = () => {
      clearTimeout(espera);
      espera = setTimeout(() => b.aoBuscar(i.value), 180);
    };
    const botaoBusca = atalho(tela, "Buscar", "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM16 16l5 5", () => {
      caixa.hidden = !caixa.hidden;
      if (caixa.hidden) {
        if (i.value) {
          i.value = "";
          b.aoBuscar("");
        }
      } else i.focus();
    });
    botaoBusca.classList.add("header-search-circle");
    tela.buscaRodape = b;
  }
  tela.buscaRodape.aoBuscar = aoBuscar;
  return tela.buscaRodape.caixa;
}
/**
 * Abre um endereço em outra aba (WhatsApp, página do fornecedor) por um link comum. Fonte única do Compras: no index.html o
 * window.open é sombreado pela function open() do script antigo (abre o modal com o endereço como título), então não serve.
 */
export function abrirFora(url: string) {
  const a = el("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.append(a);
  a.click();
  a.remove();
}
/**
 * Abre uma tela nova (React, /novo/...) a partir de um cartão do site. O "Voltar" de lá (?volta=) leva à página de cartões do grupo
 * (#/menu/grupo): quando o cartão é tocado, o endereço do site já é o da própria tela (#/menu/grupo/tela), e voltar para ele abria a
 * tela nova de novo, num vai e volta sem fim (achado em 08/12/2026). Fonte única para Compras e Produção.
 */
export function abrirTelaNova(caminho: string) {
  const partes = location.hash.split("/");
  const hash = partes.length > 3 ? partes.slice(0, 3).join("/") : location.hash;
  const site = location.pathname + location.search + hash;
  // O "voltar" do navegador também cai na página de cartões (replaceState não dispara a troca de tela do site).
  if (hash !== location.hash) history.replaceState(history.state, "", site);
  location.assign(caminho + (caminho.includes("?") ? "&" : "?") + "volta=" + encodeURIComponent(site));
}
