// Rotas do site: cada tela ganha um endereço próprio (#/setor/item/tela/…). Com isso o Voltar do navegador volta para a tela anterior, o F5
// reabre a mesma tela e dá para mandar o link de uma tela. Era dist/rotas.js.
//
// Não muda como as telas abrem. Grava o caminho dos cliques (menu lateral → item → cartões) e, para reabrir, repete os mesmos cliques nos botões
// reais. Exemplo: Configurações › Senhas › Minha Senha = #/configuracoes/senhas/acessos-senhas.
//
// Fica de fora: endereços que não começam com "#/" (o link de cadastro completo, #cadastro-completo/…, continua com o people.js) e o que muda
// dentro de uma tela sem passar por cartão (abas, filtros).
import { enderecoAtual, lerEndereco, montarEndereco, rotaAtual, slug, slugMenu } from "./enderecos.ts";

type JanelaDasRotas = Window & {
  openSection?: (...args: unknown[]) => unknown;
  rotuloMenu?: (texto: string) => string;
  /** Marcado por sessao/clique-cedo.ts. */
  cicluzCliqueCedo?: boolean;
};

const CARTAO = ".record-grid button[data-target]";
const visivel = (el: Element) => el.getClientRects().length > 0;
const textoBotao = (b: HTMLElement) => (b.dataset["secao"] || b.textContent || "").trim();
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Tira o "esconder a área das telas" que sessao/clique-cedo.ts põe no F5 de uma tela.
const mostrarTela = () => document.documentElement.classList.remove("cicluz-reabrindo");
const mudarEndereco = (como: "pushState" | "replaceState", rota: string[]) =>
  history[como]({ rota }, "", rota.length ? montarEndereco(rota) : location.pathname + location.search);

async function achar(busca: () => HTMLElement | undefined) {
  for (let i = 0; i < 30; i += 1) {
    const el = busca();
    if (el) return el;
    await pausa(50);
  }
  return null;
}

export function ligarRotas() {
  const nav = document.querySelector<HTMLElement>(".nav-tree");
  if (!nav) return;
  const janela = window as JanelaDasRotas;
  const TITULO = document.title;
  const menus = () => [...nav.querySelectorAll<HTMLDetailsElement>("details[data-menu-name]")];
  const nomeDoMenu = (menu: HTMLDetailsElement) => menu.dataset["menuName"];

  let rota: string[] = []; // tela aberta agora
  let reabrindo = false; // repetindo cliques: não grava
  let emClique = false; // o openSection chamado dentro de um clique já gravado não grava de novo

  const textoDaSecao = (r: string[]) => {
    const b = [...document.querySelectorAll<HTMLElement>(".children > button")].find(
      (x) => slug(textoBotao(x)) === r.at(-1),
    );
    return b ? textoBotao(b) : "";
  };
  function nomeDaTela() {
    if (!rota.length) return "";
    if (rota[0] === "visao-geral") return "Visão Geral";
    if (typeof janela.rotuloMenu === "function" && rota.length >= 2 && /^lancamentos/.test(rota.at(-1)!))
      return janela.rotuloMenu(textoDaSecao(rota));
    return (document.getElementById("crumb")?.textContent?.trim() || "").split(" / ").pop();
  }
  function titulo() {
    const nome = nomeDaTela();
    document.title = nome ? nome + " · " + TITULO : TITULO;
  }
  // Cada grade de cartões guarda a rota em que apareceu: um cartão clicado nela soma a partir dali, mesmo que a pessoa tenha voltado para a
  // grade sem passar pelo menu.
  function marcarGrades() {
    for (const g of document.querySelectorAll<HTMLElement>(".record-grid"))
      if (visivel(g) && g.dataset["rota"] === undefined) g.dataset["rota"] = rota.join("/");
  }
  // Avisa quem precisa saber da tela aberta (a Agenda: ícone de agendar e aviso de tarefa da tela, P-53).
  function depois() {
    setTimeout(() => {
      marcarGrades();
      titulo();
      document.dispatchEvent(new Event("cicluz-rota-mudou"));
    }, 0);
  }

  function gravar(nova: string[]) {
    if (reabrindo || nova.join("/") === rota.join("/")) return;
    rota = nova;
    mudarEndereco("pushState", rota);
    depois();
  }

  function rotaDoClique(alvo: Element): string[] | null {
    const item = alvo.closest<HTMLElement>(".nav-tree .children > button");
    if (item) {
      const menu = item.closest<HTMLDetailsElement>("details[data-menu-name]");
      return menu ? [slugMenu(nomeDoMenu(menu)), slug(textoBotao(item))] : null;
    }
    if (alvo.closest(".nav-tree .overview-link")) return ["visao-geral"];
    // Itens diretos do menu, sem submenu (Entrevistas).
    const direto = alvo.closest(".nav-tree details[data-menu-name] > summary");
    if (direto) {
      const menu = direto.parentElement as HTMLDetailsElement;
      return menu.querySelector(".children") ? null : [slugMenu(nomeDoMenu(menu))];
    }
    const cartao = alvo.closest<HTMLElement>(CARTAO);
    if (!cartao) return null;
    const daGrade = cartao.closest<HTMLElement>(".record-grid")!.dataset["rota"];
    const base = daGrade !== undefined ? daGrade.split("/").filter(Boolean) : rota;
    return base.length >= 2 ? [...base, slug(cartao.dataset["target"])] : null;
  }

  // Na janela, em captura: roda antes dos ouvintes do document que param o clique (telas/documentos/cartoes.ts).
  window.addEventListener(
    "click",
    (e) => {
      if (reabrindo || !(e.target instanceof Element)) return;
      const nova = rotaDoClique(e.target);
      if (!nova) return;
      emClique = true;
      setTimeout(() => {
        emClique = false;
      }, 0);
      gravar(nova);
    },
    true,
  );

  // Voltar de dentro de uma tela (seta do cabeçalho) chama openSection sem clique no menu.
  const abrirSecao = janela.openSection;
  if (typeof abrirSecao === "function")
    janela.openSection = function (this: unknown, pai: unknown, secao: unknown, ...resto: unknown[]) {
      const volta = abrirSecao.call(this, pai, secao, ...resto);
      if (!emClique && !reabrindo) {
        const menu = menus().find((d) => nomeDoMenu(d) === pai);
        const existe =
          menu &&
          [...menu.querySelectorAll<HTMLElement>(".children > button")].some(
            (b) => slug(textoBotao(b)) === slug(secao),
          );
        if (existe) gravar([slugMenu(pai), slug(secao)]);
        else if (rota.length > 2) gravar(rota.slice(0, -1)); // subgrade (ex.: Grupos): volta um nível
      }
      return volta;
    };

  /** Repete os cliques do caminho; devolve até onde chegou. */
  async function repetirCliques(caminho: string[]): Promise<string[]> {
    const [m, i, ...cartoes] = caminho;
    if (m === "visao-geral") {
      nav!.querySelector<HTMLElement>(".overview-link")?.click();
      return [m];
    }
    const menu = menus().find((d) => slugMenu(nomeDoMenu(d)) === m);
    if (!m || !menu) return [];
    const filhos = menu.querySelector(".children");
    if (!filhos) {
      menu.querySelector("summary")?.click();
      return [m];
    }
    const botao = [...filhos.querySelectorAll<HTMLElement>(":scope > button")].find((b) => slug(textoBotao(b)) === i);
    if (!i || !botao) return [];
    menu.open = true;
    botao.click();
    const feito = [m, i];
    for (const alvo of cartoes) {
      const c = await achar(() =>
        [...document.querySelectorAll<HTMLElement>(CARTAO)].find(
          (x) => visivel(x) && slug(x.dataset["target"]) === alvo,
        ),
      );
      if (!c) break;
      c.click();
      feito.push(alvo);
      await pausa(0);
    }
    return feito;
  }

  async function reabrir(pedido: string[]) {
    const caminho = rotaAtual(pedido);
    // Endereço antigo: o da barra vira o novo, sem deixar o velho no histórico.
    if (caminho !== pedido) mudarEndereco("replaceState", caminho);
    reabrindo = true;
    let feito: string[] = [];
    try {
      feito = await repetirCliques(caminho);
    } finally {
      reabrindo = false;
      rota = feito;
      // Endereço que não leva a lugar nenhum (tela removida, link errado) fica só com o que abriu.
      if (feito.join("/") !== caminho.join("/")) mudarEndereco("replaceState", feito);
      if (feito.length) document.dispatchEvent(new Event("cicluz-close-menu"));
      mostrarTela();
      depois();
    }
  }

  window.addEventListener("popstate", () => {
    const caminho = lerEndereco(location.hash);
    if (caminho) {
      if (caminho.join("/") !== rota.join("/")) void reabrir(caminho);
      return;
    }
    if (!location.hash) {
      rota = [];
      titulo();
      document.dispatchEvent(new Event("cicluz-open-menu"));
    }
  });
  // F5 numa tela: reabre assim que a página monta (DOMContentLoaded). Antes esperava o "load" (imagens, fontes e ícones de fora), e a Visão
  // Geral ficava na frente até lá. Se a pessoa já clicou em outra tela enquanto a página carregava, o endereço já é o dela: não reabre por cima.
  function aoMontar() {
    setTimeout(() => {
      const caminho = lerEndereco(location.hash);
      if (!caminho || caminho.join("/") === rota.join("/")) return mostrarTela();
      // Clique antes deste script carregar: a tela aberta é a do clique, não a do endereço. Tira o endereço velho para o F5 não voltar a ela.
      if (janela.cicluzCliqueCedo && !rota.length) {
        history.replaceState(null, "", location.pathname + location.search);
        return mostrarTela();
      }
      void reabrir(caminho);
    }, 0);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aoMontar, { once: true });
  else aoMontar();

  /** Abre a tela de um endereço ("#/…" ou as partes dele), repetindo os cliques do menu. */
  function abrir(destino: string | string[]) {
    const caminho = rotaAtual(Array.isArray(destino) ? destino : lerEndereco(destino) || []);
    if (caminho.join("/") !== rota.join("/")) history.pushState({ rota: caminho }, "", montarEndereco(caminho));
    return reabrir(caminho);
  }

  Object.assign(window, {
    CicluzRotas: {
      slug,
      slugMenu,
      lerEndereco,
      montarEndereco,
      enderecoAtual,
      atual: () => [...rota],
      abrir,
    },
  });
}
