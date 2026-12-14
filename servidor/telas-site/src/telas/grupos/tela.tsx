import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { criarLoja, type Loja } from "../../site/loja.ts";
import { Cadastro } from "./Cadastro.tsx";
import { documento, persistir } from "./dados.ts";
import { montarIcones, pintorDeIcones, type Pintor } from "./icones.ts";
import { Lista } from "./Lista.tsx";
import * as R from "./regras.ts";
import { pecasDosGrupos, type PecasDosGrupos } from "./site.ts";

// As telas dos grupos (antes dist/groups.js): VND - Grupos de Vendas, DES - Grupos de Despesas, MER, RET, CNT (Grupos de Contas segue
// na tela do site), Tipos de Venda, Bandeiras, Operadoras e Computadores. Abrem pelo menu, que chama showTiGroup(chave, título, ícone),
// no #sector-view do site (a mesma moldura do menu), como antes. A lista e o cadastro trocam a raiz React do #sector-content (a antiga
// trocava o conteúdo com box.replaceChildren); o documento é window.financialGroups (dados.ts), gravado inteiro a cada mudança.

type Estado = { query: string; mode: string; manual: boolean; expanded: Set<string>; geracao: number };

/** O que a lista e o cadastro pedem à tela aberta. */
export type Controle = {
  chave: R.Origem;
  cfg: R.Config;
  p: PecasDosGrupos;
  pintor: Pintor;
  loja: Loja<Estado>;
  doc: () => R.Hierarquia;
  formatName: (valor: unknown, filho?: unknown) => string;
  /** Guarda um nó de cima da raiz (o site leva alguns para o cabeçalho; voltam antes de a raiz sair). */
  registrar: (n: HTMLElement | null) => void;
  lista: () => void;
  editar: (item: R.No | null, pai: R.No | null) => void;
  novoAbaixo: (grupo: R.No) => void;
  historico: () => void;
  exibir: (modo: string) => void;
  /** Abre (true) ou fecha todos os grupos, na exibição de grupos. */
  expandir: (abrir: boolean) => void;
  /** Põe o Fixo / Solto no cartão da lista (um só por tela: o do cabeçalho sai). */
  fixoNoCartao: (ponta: HTMLElement) => void;
  /** Volta à ordem de A a Z (sai da ordem arrastada). */
  ordenarAZ: () => void;
  buscar: (texto: string) => void;
  alternar: (id: string) => void;
  aposArrastar: (item: R.No, pai: R.No | null, ids: string[]) => void;
  soltarNoAlvo: (item: R.No, pai: R.No | null, alvoId: string | undefined) => void;
  excluir: (item: R.No, pai: R.No | null) => void;
  abrirOutro: (chave: R.Origem, id: string) => void;
};

type ComMenu = Window & {
  showTiGroup?: (chave: string, titulo: string, icone?: string) => unknown;
  openSection?: (...args: unknown[]) => unknown;
};

/** As ferramentas do cabeçalho que cada tela põe (Expandir/Recolher, A/Z, as do Área / Setor) saem ao trocar de tela. */
const tirarFerramentas = (view: HTMLElement) =>
  view.querySelectorAll(".financial-expand-all,.view-alphabetize,.location-tool").forEach((b) => b.remove());

/**
 * O Fixo / Solto fica no cartão da lista (Lista.tsx); no cadastro, que não tem cartão de etapas, volta para o cabeçalho, como o menu o põe
 * (openSection do dist/index.html). Um só por tela.
 */
function fixoNoPainel(view: HTMLElement) {
  const painel = view.querySelector<HTMLElement>(":scope > .panel");
  const st = (
    window as unknown as { CicluzStepper?: { botaoFixar?: (d: HTMLElement) => HTMLElement & { pintar(): void } } }
  ).CicluzStepper;
  if (!painel || !st?.botaoFixar || painel.querySelector(":scope > .stepper-cartao-fixar")) return;
  const fixar = st.botaoFixar(painel);
  painel.append(fixar);
  fixar.pintar();
}

export function montarTelasDosGrupos() {
  const w = window as ComMenu;
  const p = pecasDosGrupos();
  if (!p) return;
  montarIcones(p.icons);
  const menuTi = p.showTiGroup;
  const secaoBase = p.openSection;
  let raiz: Root | null = null;
  let topo: HTMLElement[] = [];

  /** Troca o conteúdo do #sector-content: os nós que o site levou para fora voltam, a raiz anterior sai e a nova desenha. */
  function trocar(box: HTMLElement, desenho: React.ReactNode) {
    if (raiz) {
      box.replaceChildren(...topo);
      raiz.unmount();
    }
    box.replaceChildren();
    topo = [];
    raiz = createRoot(box);
    const r = raiz;
    flushSync(() => r.render(desenho));
  }

  function abrirOrigem(chave: R.Origem, iconeDaOrigem?: string, editId?: string) {
    const cfg = R.GROUP_CONFIG[chave];
    const view = document.getElementById("sector-view")!;
    const box = document.getElementById("sector-content")!;
    const formatName = (valor: unknown, filho?: unknown) => R.formatName(chave, valor, filho, p!.formatFinancialName);
    const subWord = chave === "computadores" ? "computador" : "subgrupo";
    tirarFerramentas(view);
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("show"));
    view.classList.add("show", "financial-groups");
    view.classList.toggle("financial-hierarchy", !cfg.flat);
    view.classList.remove("account-orange");
    p!.setViewOriginColor(view, cfg.color);
    const panel = view.querySelector<HTMLElement>(".panel")!;
    panel.style.setProperty("--panel-color", cfg.color);
    panel.style.setProperty(
      "--panel-text",
      chave === "vendas" || chave === "computadores" || cfg.flat
        ? "#785600"
        : chave === "mercadorias"
          ? "#12672e"
          : chave === "retiradas"
            ? "#174ca1"
            : "#9c1c1c",
    );
    const nivel = p!.tiOrigem[chave]!;
    document.getElementById("sector-path")!.textContent = p!.menuCrumb(nivel, "Cadastros Geral", cfg.title);
    document.getElementById("crumb")!.textContent = p!.menuCrumb(nivel, "Cadastros Geral", cfg.title);
    const iconePadrao =
      iconeDaOrigem || p!.moneyMark(chave === "vendas" || chave === "computadores" || cfg.flat ? 0 : 2);
    view.querySelector(".sector-icon")!.innerHTML = iconePadrao;
    const voltarAoMenu = () => p!.menuBack(nivel, "Cadastros Geral")();
    const ordemManual = () => localStorage.getItem("cicluz-" + chave + "-sort") === "manual";
    const loja = criarLoja<Estado>({
      query: "",
      mode: cfg.flat ? "complete" : "grouped",
      manual: ordemManual(),
      expanded: new Set(),
      geracao: 0,
    });
    /** Muda o estado e refaz a grade inteira (o render() da antiga). */
    const refazer = (parcial: Partial<Estado> = {}) =>
      flushSync(() => loja.mudar({ ...parcial, geracao: loja.ler().geracao + 1 }));
    const pool = (pai: R.No | null) => (pai ? pai.children! : R.lista(documento(), chave));
    const emManual = () => {
      localStorage.setItem("cicluz-" + chave + "-sort", "manual");
      refazer({ manual: true });
    };

    function lista() {
      p!.setViewOriginColor(view, cfg.color);
      p!.setSectorBack(voltarAoMenu);
      document.getElementById("sector-title")!.textContent = cfg.title;
      tirarFerramentas(view);
      // Padrão de referência (VND - Clientes): o cabeçalho da janela e o cartão de cima com os botões da lista (Lista.tsx).
      trocar(box, <Lista ctl={ctl} />);
      p!.ux()?.topoDoCartao(box);
    }

    function editar(item: R.No | null, pai: R.No | null, inicial = "") {
      p!.setViewOriginColor(view, R.itemColor(item || pai, cfg.color));
      tirarFerramentas(view);
      p!.setSectorBack(lista);
      document.getElementById("sector-title")!.textContent = cfg.flat
        ? "Cadastro de " + cfg.singular
        : pai
          ? "Cadastro do " + subWord
          : "Cadastro do grupo";
      trocar(box, <Cadastro ctl={ctl} item={item} pai={pai} inicial={inicial} />);
      // A operadora tem o cartão de etapas, que traz o Fixo; os outros cadastros o têm no cabeçalho.
      if (chave === "operadoras") view.querySelector(":scope > .panel > .stepper-cartao-fixar")?.remove();
      else fixoNoPainel(view);
    }

    const ctl: Controle = {
      chave,
      cfg,
      p: p!,
      pintor: pintorDeIcones(p!, chave, iconePadrao),
      loja,
      doc: documento,
      formatName,
      registrar: (n) => {
        if (n && !topo.includes(n)) topo.push(n);
      },
      lista,
      editar: (item, pai) => editar(item, pai),
      novoAbaixo: (grupo) => {
        loja.ler().expanded.add(grupo.id);
        editar(null, grupo);
      },
      historico: () =>
        p!.preservacao.history(
          ((documento()["_transferHistory"] as { module?: string }[]) || []).filter((r) => r.module === chave),
        ),
      exibir: (modo) => {
        localStorage.setItem("cicluz-" + chave + "-display", modo);
        refazer({ mode: modo });
      },
      buscar: (texto) => refazer({ query: texto }),
      expandir: (abrir) => {
        const expanded = new Set(loja.ler().expanded);
        if (abrir) R.lista(documento(), chave).forEach((g) => expanded.add(g.id));
        else expanded.clear();
        refazer({ mode: "grouped", expanded });
      },
      fixoNoCartao: (ponta) => {
        const st = p!.stepper();
        if (!st?.botaoFixar || ponta.querySelector(".stepper-cartao-fixar")) return;
        view.querySelector(":scope > .panel > .stepper-cartao-fixar")?.remove();
        const fixar = st.botaoFixar(ponta);
        ponta.prepend(fixar);
        requestAnimationFrame(fixar.pintar);
      },
      ordenarAZ: () => {
        localStorage.setItem("cicluz-" + chave + "-sort", "name");
        refazer({ manual: false });
      },
      alternar: (id) => {
        const expanded = new Set(loja.ler().expanded);
        if (expanded.has(id)) expanded.delete(id);
        else expanded.add(id);
        refazer({ expanded });
      },
      aposArrastar: (_item, pai, ids) => {
        const nivel = pool(pai);
        const antes = [...nivel];
        nivel.splice(0, nivel.length, ...R.reordenarPorPosicoes(nivel, ids));
        if (!persistir()) nivel.splice(0, nivel.length, ...antes);
        emManual();
      },
      soltarNoAlvo: (item, pai, alvoId) => {
        const nivel = pool(pai);
        const next = R.reordenarPorAlvo(nivel, item, alvoId, loja.ler().manual);
        if (!next) return;
        const antes = [...nivel];
        nivel.splice(0, nivel.length, ...next);
        if (!persistir()) {
          nivel.splice(0, nivel.length, ...antes);
          return;
        }
        emManual();
      },
      excluir: (item, pai) => {
        if (cfg.flat) {
          alert("Este cadastro possui vínculos próprios. Use a opção Inativo para preservar o histórico.");
          return;
        }
        p!.preservacao.choose({
          name: item.name,
          candidates: R.destinosDaTransferencia(R.lista(documento(), chave), item, pai),
          onCommit: (dest) => {
            const doc = documento();
            const snapshot = structuredClone(doc);
            const registro = p!.preservacao.record(item, dest.node, { module: chave, parentId: pai?.id || null });
            if (!pai) loja.ler().expanded.add(dest.node.id);
            R.transferir(doc, chave, item, pai, dest.node, registro);
            if (!persistir()) {
              (window as unknown as { financialGroups: R.Hierarquia }).financialGroups = snapshot;
              return false;
            }
            refazer();
            return true;
          },
        });
      },
      abrirOutro: (outra, id) => abrirOrigem(outra, undefined, id),
    };

    const escolhido = editId && (R.lista(documento(), chave) || []).find((t) => t.id === editId);
    if (escolhido) editar(escolhido, null);
    else lista();
  }

  // O menu abre as origens dos grupos por showTiGroup; Grupos de Contas e as outras seguem na tela do site.
  w.showTiGroup = function (chave, titulo, icone) {
    const view = document.getElementById("sector-view")!;
    tirarFerramentas(view);
    view.classList.remove("financial-groups");
    view.style.removeProperty("--menu-accent");
    if (chave === "contas") return menuTi(chave, R.GROUP_CONFIG.contas.title, icone as string);
    if (!R.ehOrigem(chave)) return menuTi(chave, titulo, icone as string);
    abrirOrigem(chave, icone);
  };
  // Outra seção do menu: as ferramentas e as cores dos grupos saem do cabeçalho.
  w.openSection = function (...args: unknown[]) {
    const view = document.getElementById("sector-view")!;
    tirarFerramentas(view);
    view.classList.remove("financial-groups");
    view.style.removeProperty("--menu-accent");
    view.style.removeProperty("--panel-color");
    return secaoBase(...args);
  };
}
