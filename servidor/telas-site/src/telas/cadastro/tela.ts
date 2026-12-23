import { createRoot } from "react-dom/client";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import { ListaDeEntrada, type DefLista, type EstadoDaLista } from "./Lista.tsx";

// O que as telas DES - Simples Colaborador e DES - Completo Colaborador C/Dependente têm em comum: a view é do dist/index.html (o cabeçalho, o
// Voltar e o corpo) e abre numa LISTA ou no FORMULÁRIO. Pelo menu, abre na lista; por outra tela ou por um link, direto no formulário.
// data-entrada diz como o formulário abriu: "form-lista" (pela lista: o Voltar traz a lista de volta) ou "form" (o Voltar sai da tela).

declare const menuCrumb: ((menu: number, grupo: string, tela: string) => string) | undefined;

type Cfg = {
  viewId: string;
  voltarId: string;
  titulo: string;
  def: DefLista;
  /** Voltar do formulário para a lista: a tela limpa o que for dela (e pode perguntar antes) e chama seguir. */
  aoVoltarParaLista: (seguir: () => void) => void;
  /** A tela acabou de aparecer. */
  aoAbrir?: () => void;
};

export function criarTelaDeEntrada(cfg: Cfg) {
  const vista = document.getElementById(cfg.viewId)!;
  const corpo = vista.querySelector<HTMLElement>(".content")!;
  const voltar = document.getElementById(cfg.voltarId)!;
  // O formulário (tudo o que já estava no corpo, menos o Voltar) e, ao lado, a lista: uma classe da view mostra um ou outro.
  const formulario = document.createElement("div");
  formulario.className = "gp-form";
  formulario.append(...[...corpo.children].filter((n) => n !== voltar));
  const entrada = document.createElement("div");
  entrada.className = "gp-entrada";
  corpo.append(formulario, entrada);

  const loja = criarLoja<EstadoDaLista>({ versao: 0 });
  createRoot(entrada).render(createElement(ListaDeEntrada, { def: cfg.def, loja }));
  const desenharLista = () => flushSync(() => loja.mudar({ versao: loja.ler().versao + 1 }));
  const mostrarLista = () => {
    delete vista.dataset["entrada"];
    vista.classList.add("gp-lista");
    desenharLista();
  };
  const mostrarFormulario = (como: "form" | "form-lista") => {
    vista.dataset["entrada"] = como;
    vista.classList.remove("gp-lista");
  };

  const sairDaTela = voltar.onclick;
  voltar.onclick = (e) => {
    if (vista.dataset["entrada"] === "form-lista") cfg.aoVoltarParaLista(mostrarLista);
    else sairDaTela?.call(voltar, e);
  };
  let aberta = false;
  new MutationObserver(() => {
    const aparece = vista.classList.contains("show");
    if (aparece === aberta) return;
    aberta = aparece;
    if (!aparece) {
      delete vista.dataset["entrada"];
      return;
    }
    if (vista.dataset["entrada"]) vista.classList.remove("gp-lista");
    else mostrarLista();
    cfg.aoAbrir?.();
  }).observe(vista, { attributes: true, attributeFilter: ["class"] });

  return {
    vista,
    formulario,
    /** Refaz a lista depois de gravar (se ela já apareceu). */
    refazerLista: () => {
      if (loja.ler().versao) desenharLista();
    },
    naLista: () => !vista.dataset["entrada"],
    /** Abre o formulário a partir da lista, do começo dele. */
    abrirDaLista: (preparar: () => void) => {
      mostrarFormulario("form-lista");
      preparar();
      corpo.scrollTo({ top: 0 });
    },
    /** Abre a tela direto no formulário (de outra tela ou de um link). */
    abrirNoFormulario: () => {
      mostrarFormulario("form");
      for (const v of document.querySelectorAll(".view")) v.classList.remove("show");
      vista.classList.add("show");
      const caminho = document.getElementById("crumb");
      if (caminho && typeof menuCrumb === "function")
        caminho.textContent = menuCrumb(2, "Cadastros Geral Colaboradores", cfg.titulo);
    },
  };
}
export type TelaDeEntrada = ReturnType<typeof criarTelaDeEntrada>;
