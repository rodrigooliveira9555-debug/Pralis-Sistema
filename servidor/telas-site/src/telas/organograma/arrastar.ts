import type { No } from "./arvore.ts";
import { guardarNaLinha, guardarSolto, redesenhar, selecionar } from "./estado.ts";
import { caminhoDaLigacao, ramoDe, type Desenho, type Posicoes } from "./posicoes.ts";

// Segurar e arrastar um bloco (29 e 30/11/2026): o mouse arrasta depois de 6 px; no dedo, segurar 0,35 s sem mexer e então arrastar (mexer antes
// disso rola o quadro). Perto da linha dos irmãos ele corre na linha e troca de ordem (uma barrinha mostra onde entra); puxado para fora vira um
// ramo solto. Durante o arrasto os blocos andam direto no SVG, sem passar pelo React; ao soltar, a tela é desenhada de novo.

export type Quadro = {
  area: HTMLElement;
  svg: SVGSVGElement;
  desenho: Desenho;
  todos: Map<string, No>;
  posicoes: Posicoes;
  zoom: number;
  /** O clique que vem depois de arrastar ou rolar não é um toque. */
  aoArrastar(): void;
};
type Modo = "esperando" | "pronto" | "rolando" | "arrastando";

/** O que rola a página embaixo do quadro. */
function quemRola(area: HTMLElement): Element | null {
  for (let n = area.parentElement; n; n = n.parentElement) {
    const { overflowY } = getComputedStyle(n);
    if ((overflowY === "auto" || overflowY === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement;
}

export function pegar(e: PointerEvent, t: No, g: SVGGElement, q: Quadro) {
  const { area, svg, desenho, todos, posicoes, zoom } = q;
  const { onde, pai } = desenho;
  const o = onde.get(t.id);
  const [camadaLinhas, camadaBlocos] = svg.querySelectorAll<SVGGElement>(":scope > g");
  if (e.button !== 0 || !o || !camadaLinhas || !camadaBlocos) return;
  e.stopPropagation();
  const inicio = { x: e.clientX, y: e.clientY, rolagem: area.scrollLeft };
  const pagina = quemRola(area);
  let ultimoY = e.clientY;
  let modo: Modo = e.pointerType === "touch" ? "esperando" : "pronto";
  let dx = 0;
  let dy = 0;
  const timer =
    modo === "esperando"
      ? setTimeout(() => {
          if (modo !== "esperando") return;
          modo = "pronto";
          g.classList.add("segurado");
        }, 350)
      : undefined;

  const ramo = ramoDe(t);
  const blocos = [...camadaBlocos.children].filter(
    (x): x is SVGGElement => x instanceof SVGGElement && ramo.has(x.dataset["id"] ?? ""),
  );
  const linhas = [...camadaLinhas.children].flatMap((linha, i) => {
    const l = desenho.ligacoes[i];
    return l && (ramo.has(l.de) || ramo.has(l.para)) ? [{ linha, l }] : [];
  });
  const extra = (id: string): [number, number] => (ramo.has(id) ? [dx, dy] : [0, 0]);

  const meu = posicoes[t.id] ?? [0, 0];
  const empurrao = desenho.ajuste.get(t.id) ?? [0, 0];
  const linhaY = o.y - (Number(meu[1]) || 0) - empurrao[1];
  const paiId = pai.get(t.id);
  const todosIrmaos =
    t.tipo === "lugar" && paiId
      ? (todos.get(paiId)?.filhos ?? []).filter((f) => f.tipo === "lugar" && f.id !== t.id)
      : [];
  /** Os que estão na linha (os soltos não contam para a ordem que se vê). */
  const irmaos = todosIrmaos.flatMap((f) => {
    const lugar = onde.get(f.id);
    return lugar && !posicoes[f.id] ? [{ id: f.id, ...lugar }] : [];
  });
  let naLinha = false;
  let entra = 0;
  const marca = document.createElementNS(svg.namespaceURI, "rect") as SVGRectElement;
  for (const [k, v] of Object.entries({ class: "org-mapa-encaixe", width: 4, height: o.h, rx: 2, y: linhaY }))
    marca.setAttribute(k, String(v));

  const encaixar = () => {
    dy = linhaY - o.y;
    const centro = o.x + dx + o.w / 2;
    entra = irmaos.filter((f) => f.x + f.w / 2 < centro).length;
    const antes = irmaos[entra - 1];
    const depois = irmaos[entra];
    const x =
      antes && depois
        ? (antes.x + antes.w + depois.x) / 2
        : antes
          ? antes.x + antes.w + 10
          : (depois?.x ?? o.x) - 10;
    marca.setAttribute("x", String(x - 2));
    if (!marca.parentNode) camadaLinhas.append(marca);
  };
  const mover = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return;
    const mx = ev.clientX - inicio.x;
    const my = ev.clientY - inicio.y;
    const distancia = Math.hypot(mx, my);
    if (modo === "esperando") {
      if (distancia <= 8) return;
      modo = "rolando";
      clearTimeout(timer);
    }
    if (modo === "rolando") {
      area.scrollLeft = inicio.rolagem - mx;
      if (pagina) pagina.scrollTop -= ev.clientY - ultimoY;
      ultimoY = ev.clientY;
      return;
    }
    if (modo === "pronto") {
      if (distancia < 6) return;
      modo = "arrastando";
      area.classList.add("arrastando-topico");
      camadaBlocos.append(...blocos); // por cima dos outros
    }
    ev.preventDefault();
    dx = Math.round(mx / zoom);
    dy = Math.round(my / zoom);
    naLinha = irmaos.length > 0 && Math.abs(o.y + dy - linhaY) < o.h * 0.8;
    if (naLinha) encaixar();
    else marca.remove();
    for (const x of blocos) {
      const p = onde.get(x.dataset["id"] ?? "");
      if (p) x.setAttribute("transform", `translate(${p.x + dx} ${p.y + dy})`);
    }
    for (const { linha, l } of linhas)
      linha.setAttribute("d", caminhoDaLigacao(onde.get(l.de)!, onde.get(l.para)!, extra(l.de), extra(l.para)));
  };
  const soltar = (ev: PointerEvent) => {
    if (ev.pointerId !== e.pointerId) return;
    clearTimeout(timer);
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("pointerup", soltar);
    window.removeEventListener("pointercancel", soltar);
    g.classList.remove("segurado");
    area.classList.remove("arrastando-topico");
    marca.remove();
    if (modo === "rolando") return q.aoArrastar();
    if (modo !== "arrastando") return;
    if (ev.type === "pointercancel") return redesenhar();
    q.aoArrastar();
    if (naLinha && paiId) {
      const lista = todosIrmaos.map((f) => f.id);
      const vizinho = irmaos[entra];
      lista.splice(vizinho ? lista.indexOf(vizinho.id) : lista.length, 0, t.id);
      guardarNaLinha(t.id, paiId, lista);
    } else
      guardarSolto(t.id, [
        (Number(meu[0]) || 0) + empurrao[0] + dx,
        (Number(meu[1]) || 0) + empurrao[1] + dy,
      ]);
    selecionar(t.id);
    redesenhar(true);
  };
  window.addEventListener("pointermove", mover, { passive: false });
  window.addEventListener("pointerup", soltar);
  window.addEventListener("pointercancel", soltar);
}
