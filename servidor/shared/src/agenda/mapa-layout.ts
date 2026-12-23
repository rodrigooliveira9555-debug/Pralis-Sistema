/**
 * Agenda — posição dos nós do mapa mental (sem tela). Fonte única: a tela React importa daqui e o site (o Organograma Multifuncional) usa
 * dist/agenda/mapa-layout.js, gerado por servidor/scripts/gerar-dominio-agenda.mjs. Testado em tests/agenda-dominio.cjs.
 * Estruturas como as do XMind: mapa (a raiz no meio, os ramos divididos dos dois lados pela altura), logico (tudo para a direita),
 * organograma (de cima para baixo), arvore (em degraus) e linha (os grupos em fila, com os compromissos embaixo de cada um).
 */
export const ESTRUTURAS: readonly (readonly [string, string])[] = [
  ["mapa", "Mapa"],
  ["logico", "Lógico (à direita)"],
  ["organograma", "Organograma"],
  ["arvore", "Árvore"],
  ["linha", "Linha do tempo"],
];

/** Nó já medido (w/h em px). */
export type NoMedido = { id: string; w: number; h: number; filhos?: NoMedido[] };
export type Posicao<T> = { id: string; no: T; x: number; y: number; w: number; h: number; nivel: number; lado: number };
export type Ligacao = { de: string; para: string; tipo: "curva" | "cotovelo-v" | "cotovelo-h" | "reta"; x1: number; y1: number; x2: number; y2: number; eixo?: boolean };
export type Desenho<T> = { nos: Posicao<T>[]; ligacoes: Ligacao[]; por: Map<string, Posicao<T>>; caixa: { x: number; y: number; w: number; h: number } };

const soma = (ns: number[]) => ns.reduce((t, n) => t + n, 0);

export function calcular<T extends NoMedido>(
  raiz: T,
  estrutura = "mapa",
  { recolhidos = new Set<string>(), hgap = 56, vgap = 14 }: { recolhidos?: Set<string>; hgap?: number; vgap?: number } = {},
): Desenho<T> {
  const filhos = (n: T): T[] => (recolhidos.has(n.id) ? [] : ((n.filhos as T[] | undefined) ?? []));
  const nos: Posicao<T>[] = [];
  const ligacoes: Ligacao[] = [];
  const por = new Map<string, Posicao<T>>();
  // Altura e largura de cada subárvore, já com os espaços.
  const alturas = new Map<string, number>();
  const larguras = new Map<string, number>();
  const pos = (n: T, x: number, y: number, nivel: number, lado: number) => {
    const p = { id: n.id, no: n, x, y, w: n.w, h: n.h, nivel, lado };
    nos.push(p);
    por.set(n.id, p);
    return p;
  };
  const total = (medidas: number[], gap: number) => soma(medidas) + gap * Math.max(0, medidas.length - 1);
  function altura(n: T): number {
    const a = Math.max(n.h, total(filhos(n).map(altura), vgap));
    alturas.set(n.id, a);
    return a;
  }
  function largura(n: T, gap: number): number {
    const l = Math.max(
      n.w,
      total(
        filhos(n).map((c) => largura(c, gap)),
        gap,
      ),
    );
    larguras.set(n.id, l);
    return l;
  }
  const a = (n: T) => alturas.get(n.id) ?? n.h;
  const l = (n: T) => larguras.get(n.id) ?? n.w;

  /** Lado direito (1) ou esquerdo (-1): x é a borda de onde o nó começa. */
  function horizontal(n: T, x: number, topo: number, nivel: number, lado: number): Posicao<T> {
    const p = pos(n, lado > 0 ? x : x - n.w, topo + (a(n) - n.h) / 2, nivel, lado);
    const f = filhos(n);
    let y = topo + (a(n) - total(f.map(a), vgap)) / 2;
    for (const c of f) {
      const pc = horizontal(c, lado > 0 ? p.x + p.w + hgap : p.x - hgap, y, nivel + 1, lado);
      ligacoes.push({ de: n.id, para: c.id, tipo: "curva", x1: lado > 0 ? p.x + p.w : p.x, y1: p.y + p.h / 2, x2: lado > 0 ? pc.x : pc.x + pc.w, y2: pc.y + pc.h / 2 });
      y += a(c) + vgap;
    }
    return p;
  }
  function vertical(n: T, esquerda: number, y: number, nivel: number, gap: number, vg: number): Posicao<T> {
    const p = pos(n, esquerda + (l(n) - n.w) / 2, y, nivel, 1);
    const f = filhos(n);
    let x = esquerda + (l(n) - total(f.map(l), gap)) / 2;
    for (const c of f) {
      const pc = vertical(c, x, y + n.h + vg, nivel + 1, gap, vg);
      ligacoes.push({ de: n.id, para: c.id, tipo: "cotovelo-v", x1: p.x + p.w / 2, y1: p.y + p.h, x2: pc.x + pc.w / 2, y2: pc.y });
      x += l(c) + gap;
    }
    return p;
  }
  /** Degraus: devolve o próximo y livre. */
  function degraus(n: T, x: number, y: number, nivel: number, recuo: number): number {
    const p = pos(n, x, y, nivel, 1);
    let prox = y + n.h + vgap;
    for (const c of filhos(n)) {
      const topo = prox;
      prox = degraus(c, x + recuo, prox, nivel + 1, recuo);
      ligacoes.push({ de: n.id, para: c.id, tipo: "cotovelo-h", x1: p.x + Math.min(18, p.w / 2), y1: p.y + p.h, x2: x + recuo, y2: topo + c.h / 2 });
    }
    return prox;
  }

  if (estrutura === "organograma") {
    largura(raiz, 24);
    vertical(raiz, 0, 0, 0, 24, 48);
  } else if (estrutura === "arvore") {
    degraus(raiz, 0, 0, 0, 36);
  } else if (estrutura === "linha") {
    let anterior = pos(raiz, 0, 0, 0, 1);
    let x = anterior.w + hgap;
    const eixo = anterior.h / 2;
    for (const g of filhos(raiz)) {
      const inicio = nos.length;
      degraus(g, x, eixo - g.h / 2, 1, 28);
      const pg = nos[inicio] as Posicao<T>;
      const larguraGrupo = Math.max(...nos.slice(inicio).map((q) => q.x + q.w)) - x;
      ligacoes.push({ de: anterior.id, para: g.id, tipo: "reta", x1: anterior.x + anterior.w, y1: eixo, x2: pg.x, y2: eixo, eixo: true });
      anterior = pg;
      x += Math.max(larguraGrupo, g.w) + hgap;
    }
  } else if (estrutura === "logico") {
    altura(raiz);
    horizontal(raiz, 0, 0, 0, 1);
  } else {
    // Mapa: cada ramo vai para o lado mais baixo até agora (a direita primeiro), na ordem: equilibra sem embaralhar.
    const direita: T[] = [];
    const esquerda: T[] = [];
    let somaD = 0;
    let somaE = 0;
    for (const c of filhos(raiz)) {
      const alto = altura(c) + vgap;
      if (somaD <= somaE) {
        direita.push(c);
        somaD += alto;
      } else {
        esquerda.push(c);
        somaE += alto;
      }
    }
    const pr = pos(raiz, -raiz.w / 2, -raiz.h / 2, 0, 0);
    for (const [ramos, lado] of [
      [direita, 1],
      [esquerda, -1],
    ] as const) {
      let y = -total(ramos.map(a), vgap) / 2;
      for (const c of ramos) {
        const pc = horizontal(c, lado > 0 ? pr.x + pr.w + hgap * 1.4 : pr.x - hgap * 1.4, y, 1, lado);
        ligacoes.push({ de: raiz.id, para: c.id, tipo: "curva", x1: pr.x + pr.w / 2, y1: 0, x2: lado > 0 ? pc.x : pc.x + pc.w, y2: pc.y + pc.h / 2 });
        y += a(c) + vgap;
      }
    }
  }
  const x = Math.min(...nos.map((p) => p.x));
  const y = Math.min(...nos.map((p) => p.y));
  return { nos, ligacoes, por, caixa: { x, y, w: Math.max(...nos.map((p) => p.x + p.w)) - x, h: Math.max(...nos.map((p) => p.y + p.h)) - y } };
}

/** Quebra o texto em até maxLinhas linhas de no máximo `largura` px (medir: texto → px); o que não cabe vira reticências. */
export function quebrar(texto: string, largura: number, medir: (t: string) => number, maxLinhas = 3): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (const p of String(texto || "")
    .split(/\s+/)
    .filter(Boolean)) {
    const teste = atual ? atual + " " + p : p;
    if (medir(teste) <= largura || !atual) atual = teste;
    else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  const cortar = (l: string) => {
    let x = l;
    while (x.length > 1 && medir(x + "…") > largura) x = x.slice(0, -1);
    return x.replace(/\s+$/, "") + "…";
  };
  if (linhas.length > maxLinhas) return [...linhas.slice(0, maxLinhas - 1), cortar(linhas[maxLinhas - 1] ?? "")];
  return linhas.map((l) => (medir(l) <= largura ? l : cortar(l)));
}
