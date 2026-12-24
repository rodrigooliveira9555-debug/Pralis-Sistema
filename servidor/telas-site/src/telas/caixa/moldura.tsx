import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { COR, COR_TEXTO } from "@cicluz/shared/caixa/motor.ts";
import { molduraDoSite, siteDoCaixa } from "../../site/globais-vendas-caixa.ts";
import { caixa } from "./ponte.ts";

// Caixa — a tela no padrão do site (view > panel > head + content), na cor de Vendas, e a janela de edição (CicluzComprasUI.dialogo) com o
// corpo em React. Mesmo HTML de dist/caixa/caixa-ui.js (criarTela e dialogo), de onde vieram na migração de 22/12/2026.

export type TelaDoCaixa = { view: HTMLElement; body: HTMLElement; ativar(): void };

const novo = (tag: string, classe: string, texto?: string) => {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  if (texto !== undefined) n.textContent = texto;
  return n;
};

export function criarTela(o: { id: string; titulo: string; caminho: string; voltar?: () => void }): TelaDoCaixa {
  const view = novo("section", "view compras-view padrao-piloto caixa-view"); // no escopo do padrão do Novo cliente (24/12/2026)
  view.id = o.id;
  const panel = novo("div", "panel");
  const head = novo("div", "head");
  const badge = novo("span", "sector-icon config-inherit-icon header-origin-icon");
  badge.setAttribute("aria-hidden", "true");
  const heading = novo("div", "");
  heading.append(novo("h2", "", o.titulo), novo("p", "", o.caminho));
  head.append(badge, heading);
  const body = novo("div", "content profiles-content compras-content caixa-content");
  panel.append(head, body);
  // O nome dentro do campo, como nas janelas do padrão (24/12/2026); os valores que o React põe sem digitação se repintam ao ativar.
  const pintarRotulos = siteDoCaixa().CicluzComprasUI?.rotuloNoCampo?.(body);
  view.append(panel);
  document.querySelector("main")!.append(view);
  const site = molduraDoSite();
  site.setViewOriginColor?.(view, COR);
  panel.style.setProperty("--panel-text", COR_TEXTO);
  site.addShortcuts?.(o.id, o.voltar || caixa().voltar);
  return {
    view,
    body,
    ativar() {
      badge.innerHTML = caixa().icone();
      badge.style.background = "";
      document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));
      view.classList.add("show");
      const crumb = document.getElementById("crumb");
      if (crumb) crumb.textContent = o.caminho;
      const t = document.getElementById("title");
      if (t) t.textContent = o.titulo;
      site.normalizeHeaderActions?.(view);
      body.scrollTop = 0;
      setTimeout(() => pintarRotulos?.());
    },
  };
}

/**
 * Janela do Caixa. O corpo é desenhado uma vez no próprio <form> da janela: depois o site move as linhas para o quadro, então o corpo só
 * pode mudar dentro de nós que ficam. salvar devolve o erro (a janela continua aberta) ou nada (fecha).
 */
export function dialogo(o: {
  titulo: string;
  subtitulo?: string;
  rotuloSalvar?: string;
  largo?: boolean;
  /** Janela no padrão novo (o do Novo cliente e dos Grupos; antes a "linha por linha", Rodrigo 24/12/2026). */
  padrao?: boolean;
  classe?: string;
  corpo: ReactNode;
  salvar?: () => string | null | undefined | void;
  aoFechar?: () => void;
}) {
  const U = siteDoCaixa().CicluzComprasUI;
  if (!U?.dialogo) return null;
  const { corpo, salvar, classe, ...resto } = o;
  const d = U.dialogo({
    ...resto,
    classe: o.padrao ? ((classe || "") + " compras-form-padrao lancamento-tela").trim() : classe || "",
    montar: (form) => {
      flushSync(() => createRoot(form).render(corpo));
      return {};
    },
    ...(salvar ? { salvar: () => salvar() } : {}),
  });
  d.style.setProperty("--menu-accent", COR);
  d.style.setProperty("--dialog-accent", COR);
  d.classList.add("caixa-dialog");
  return d;
}
export const avisar = (texto: string) => siteDoCaixa().CicluzComprasUI?.avisar?.(texto);
