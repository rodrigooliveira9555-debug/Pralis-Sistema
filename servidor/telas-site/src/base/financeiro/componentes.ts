// Componentes comuns dos cadastros do site (era dist/financial-components.js; migração para TypeScript, 23/12/2026): o nome como o
// sistema mostra, a setinha com Editar e Excluir, o botão A/Z, a ordem dos botões do cabeçalho e o arrastar para reordenar. Publica as
// mesmas funções soltas de antes: o index.html, o DP e as outras telas as chamam pelo nome.
import { formatarNomeSistema } from "@cicluz/shared/nome-sistema.ts";

/** Nome no padrão do sistema. Valor vazio (nulo, 0, falso) vira texto vazio, como sempre foi no site. */
export const nomeDoSistema = (valor: unknown) => formatarNomeSistema(valor || "");

const parar = (e: Event) => {
  e.preventDefault();
  e.stopPropagation();
};
function botaoComDesenho(classe: string, desenho: string, nome: string, titulo = "") {
  const b = document.createElement("button");
  b.type = "button";
  if (classe) b.className = classe;
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + desenho + '"/></svg>';
  if (titulo) b.title = titulo;
  b.setAttribute("aria-label", nome);
  return b;
}

type Acoes = { label: string; container: ParentNode; onEdit: () => void; onDelete: () => void };
/** Ações compartilhadas por Contas e todos os grupos financeiros. */
function criarAcoes({ label, container, onEdit, onDelete }: Acoes) {
  const arrow = botaoComDesenho("account-action-toggle", "m9 5 7 7-7 7", "Ações de " + label);
  arrow.setAttribute("aria-expanded", "false");
  const actions = document.createElement("div");
  actions.className = "account-row-actions";
  actions.hidden = true;
  const editar = botaoComDesenho("", "m4 20 4-.8L19 8l-3-3L5 16zM14.5 6.5l3 3", "Editar " + label, "Editar");
  editar.onclick = (e) => {
    parar(e);
    onEdit();
  };
  const excluir = botaoComDesenho(
    "",
    "M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 10v7M14 10v7",
    "Excluir " + label,
    "Excluir",
  );
  excluir.onclick = (e) => {
    parar(e);
    onDelete();
  };
  actions.append(excluir, editar);
  arrow.onclick = (e) => {
    parar(e);
    const abrindo = actions.hidden;
    container.querySelectorAll<HTMLElement>(".account-row-actions").forEach((x) => (x.hidden = true));
    container.querySelectorAll(".account-action-toggle").forEach((x) => x.setAttribute("aria-expanded", "false"));
    actions.hidden = !abrindo;
    arrow.setAttribute("aria-expanded", String(abrindo));
  };
  return { arrow, actions };
}

function criarBotaoAZ(aoOrdenar: () => void) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "shortcut-circle sort-az";
  b.textContent = "A/Z";
  b.title = "Organizar de A a Z";
  b.setAttribute("aria-label", "Organizar de A a Z");
  b.onclick = (e) => {
    parar(e);
    aoOrdenar();
  };
  return b;
}

function montarBotaoAZ(tela: HTMLElement, botao: HTMLElement) {
  tela.querySelectorAll(".view-alphabetize").forEach((b) => b.remove());
  const head = tela.querySelector(".head");
  if (!head) return;
  let atalhos = head.querySelector(".shortcut-actions");
  if (!atalhos) {
    atalhos = document.createElement("div");
    atalhos.className = "shortcut-actions";
    head.append(atalhos);
  }
  botao.classList.add("view-alphabetize");
  atalhos.append(botao);
  arrumarCabecalho(tela);
}

/** Tira os botões repetidos do cabeçalho (fica o último) e põe na ordem: Voltar, Fechar, A/Z, Expandir, Recolher e o resto. */
function arrumarCabecalho(tela: ParentNode) {
  const nome = (b: HTMLElement) => b.getAttribute("aria-label") || b.title || "";
  for (const atalhos of tela.querySelectorAll(".head .shortcut-actions")) {
    const botoes = () => [...atalhos.children] as HTMLElement[];
    const vistos = new Set<string>();
    for (const b of botoes().reverse()) {
      const tipo = nome(b).startsWith("Expandir")
        ? "expandir"
        : nome(b).startsWith("Recolher")
          ? "recolher"
          : b.classList.contains("sort-az")
            ? "az"
            : null;
      if (!tipo) continue;
      if (vistos.has(tipo)) b.remove();
      else vistos.add(tipo);
    }
    const lugar = (b: HTMLElement) => {
      const n = nome(b);
      if (n === "Voltar") return 0;
      if (n === "Fechar") return 1;
      if (b.classList.contains("sort-az")) return 2;
      if (n.startsWith("Expandir")) return 3;
      return n.startsWith("Recolher") ? 4 : 5;
    };
    const atual = botoes();
    const certa = [...atual].sort((a, b) => lugar(a) - lugar(b));
    if (certa.some((b, i) => b !== atual[i])) certa.forEach((b) => atalhos.append(b));
  }
}

type Arraste = { item: HTMLElement | (() => HTMLElement | null); items: () => HTMLElement[]; onCommit: () => void };
/** Arrastar pela alça para reordenar, com rolagem nas bordas. O ponteiro é seguido no documento: o item muda de lugar durante o arraste. */
function arrastarParaReordenar(alca: HTMLElement, { item, items, onCommit }: Arraste) {
  if (alca.dataset["continuousDrag"]) return;
  alca.dataset["continuousDrag"] = "1";
  alca.style.touchAction = "none";
  const segurar = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  alca.addEventListener("pointerdown", comecar, true);
  alca.addEventListener("click", segurar, true);

  function comecar(evento: PointerEvent) {
    if (evento.button !== 0) return;
    segurar(evento);
    const movendo = typeof item === "function" ? item() : item;
    const original = items();
    const pai = movendo?.parentElement;
    if (!movendo || !pai || original.length < 2) return;
    let ponto = { x: evento.clientX, y: evento.clientY };
    let ativo = true;
    let mudou = false;
    let quadro = 0;
    const ponteiro = evento.pointerId;
    let rola: Element | null = pai;
    while (rola && rola !== document.body) {
      if (/auto|scroll/.test(getComputedStyle(rola).overflowY) && rola.scrollHeight > rola.clientHeight) break;
      rola = rola.parentElement;
    }
    const daPagina = document.scrollingElement!;
    const rolagem = !rola || rola === document.body ? daPagina : rola;
    const pagina = rolagem === daPagina;
    movendo.classList.add("continuous-moving");
    document.body.classList.add("continuous-dragging");

    const reordenar = () => {
      const outros = items().filter((n) => n !== movendo && n.parentElement === pai);
      if (!outros.length) return;
      const caixas = outros.map((no) => ({ no, r: no.getBoundingClientRect() }));
      const emGrade = caixas.some((a, i) => caixas.some((b, j) => i !== j && Math.abs(a.r.top - b.r.top) < 5));
      const antes = caixas.find(({ r }) =>
        emGrade
          ? ponto.y < r.top || (ponto.y <= r.bottom && ponto.x < r.left + r.width / 2)
          : ponto.y < r.top + r.height / 2,
      )?.no;
      if (antes) {
        if (movendo.nextElementSibling === antes) return;
        pai.insertBefore(movendo, antes);
      } else {
        const ultimo = outros[outros.length - 1]!;
        if (ultimo.nextElementSibling === movendo) return;
        pai.insertBefore(movendo, ultimo.nextSibling);
      }
      mudou = true;
    };
    const passo = () => {
      if (!ativo) return;
      const r = pagina ? { top: 0, bottom: innerHeight } : rolagem.getBoundingClientRect();
      const topo = Math.max(0, r.top);
      const fundo = Math.min(innerHeight, r.bottom);
      const borda = Math.min(64, (fundo - topo) / 4);
      let rapidez = 0;
      if (ponto.y < topo + borda) rapidez = -Math.min(20, Math.max(2, (topo + borda - ponto.y) / 3));
      else if (ponto.y > fundo - borda) rapidez = Math.min(20, Math.max(2, (ponto.y - fundo + borda) / 3));
      if (rapidez) {
        rolagem.scrollTop += rapidez;
        reordenar();
      }
      quadro = requestAnimationFrame(passo);
    };
    const mover = (e: PointerEvent) => {
      if (e.pointerId !== ponteiro) return;
      segurar(e);
      ponto = { x: e.clientX, y: e.clientY };
      reordenar();
    };
    const acabar = (desfazer: boolean) => {
      ativo = false;
      cancelAnimationFrame(quadro);
      document.removeEventListener("pointermove", mover, true);
      document.removeEventListener("pointerup", soltar, true);
      document.removeEventListener("pointercancel", soltar, true);
      window.removeEventListener("blur", cancelar);
      document.removeEventListener("visibilitychange", aoEsconder);
      movendo.classList.remove("continuous-moving");
      document.body.classList.remove("continuous-dragging");
      if (desfazer) {
        const ancora = original[original.length - 1]?.nextSibling;
        original.forEach((n) => pai.insertBefore(n, ancora && ancora.parentElement === pai ? ancora : null));
      } else if (mudou) onCommit();
    };
    const soltar = (e: PointerEvent) => {
      if (e.pointerId !== ponteiro) return;
      segurar(e);
      acabar(e.type === "pointercancel");
    };
    const cancelar = () => acabar(true);
    const aoEsconder = () => {
      if (document.hidden) cancelar();
    };
    window.addEventListener("blur", cancelar);
    document.addEventListener("visibilitychange", aoEsconder);
    document.addEventListener("pointermove", mover, { capture: true, passive: false });
    document.addEventListener("pointerup", soltar, true);
    document.addEventListener("pointercancel", soltar, true);
    quadro = requestAnimationFrame(passo);
  }
}

/** Recolhe as ações abertas das listas (toque fora ou Esc), sem abrir nenhum registro. */
function recolherAcoes(menosALinha: Element | null = null) {
  document.querySelectorAll<HTMLElement>(".account-row-actions:not([hidden])").forEach((acoes) => {
    const linha = acoes.parentElement;
    if (linha === menosALinha) return;
    acoes.hidden = true;
    linha?.querySelector(".account-action-toggle")?.setAttribute("aria-expanded", "false");
  });
}

export function ligarComponentes() {
  Object.assign(window, {
    formatSystemName: nomeDoSistema,
    formatFinancialName: nomeDoSistema,
    createFinancialActions: criarAcoes,
    createAlphabetizeButton: criarBotaoAZ,
    mountAlphabetizeButton: montarBotaoAZ,
    normalizeHeaderActions: arrumarCabecalho,
    enableContinuousReorder: arrastarParaReordenar,
  });
  document.addEventListener("click", (e) => {
    if (e.target instanceof Element) recolherAcoes(e.target.closest(".account-list-row,.location-row"));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") recolherAcoes();
  });
}
