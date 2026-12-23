import { calcular, type Ligacao } from "@cicluz/shared/agenda/mapa-layout.ts";

// Onde cada bloco do organograma fica (sem tela): a arrumação automática (o motor do mapa da Agenda, estrutura "organograma"), a ordem
// arrastada na linha dos irmãos (30/11/2026) e o que foi puxado para fora (29/11/2026). Só o desenho muda, o cadastro não.

/** Quanto cada bloco puxado saiu da arrumação automática; o bloco leva junto tudo o que está embaixo dele. */
export type Posicoes = Record<string, [number, number]>;
/** Bloco de cima › os lugares de baixo, na ordem arrastada. */
export type Ordem = Record<string, string[]>;
type Bloco = { id: string; tipo: string; w: number; h: number; filhos: Bloco[] };
export type Ponto = { x: number; y: number; w: number; h: number };
export type Desenho = {
  /** Os blocos na ordem do desenho. */
  ids: string[];
  onde: Map<string, Ponto>;
  ligacoes: Ligacao[];
  pai: Map<string, string>;
  /** Quanto um bloco solto foi empurrado para não ficar por cima de outro. */
  ajuste: Map<string, [number, number]>;
  caixa: { x: number; y: number; w: number; h: number };
  /** Raio do toque no "+": 24 px na tela mesmo no zoom pequeno. */
  raio: number;
};
const MARGEM = 16;
const FOLGA = 14;

/** Os lugares de cada bloco na ordem arrastada (os que não estavam nela ficam no fim); os grupos continuam antes deles. */
export function naOrdemArrastada<T extends Bloco>(no: T, ordem: Ordem): T {
  const lista = ordem[no.id];
  let filhos = no.filhos.map((f) => naOrdemArrastada(f, ordem));
  if (Array.isArray(lista)) {
    const lugares = filhos.filter((f) => f.tipo === "lugar");
    const peso = new Map(
      lugares.map((f, i) => [f.id, lista.includes(f.id) ? lista.indexOf(f.id) : lista.length + i] as const),
    );
    filhos = [
      ...filhos.filter((f) => f.tipo !== "lugar"),
      ...lugares.sort((a, b) => (peso.get(a.id) ?? 0) - (peso.get(b.id) ?? 0)),
    ];
  }
  return { ...no, filhos };
}

/** O bloco e tudo o que está embaixo dele. */
export function ramoDe(no: Bloco, ids = new Set<string>()): Set<string> {
  ids.add(no.id);
  no.filhos.forEach((f) => ramoDe(f, ids));
  return ids;
}

/** Os deslocamentos a tentar, do mais perto para o mais longe, de 8 em 8. */
const tentativas = (k: number): [number, number][] => {
  const d = k * 8;
  return k
    ? [
        [0, d],
        [d, 0],
        [-d, 0],
        [0, -d],
        [d, d],
        [-d, d],
      ]
    : [[0, 0]];
};

export function posicionar<T extends Bloco>(raiz: T, posicoes: Posicoes, zoom: number): Desenho {
  const automatico = calcular(raiz, "organograma", { recolhidos: new Set(), hgap: 44, vgap: 12 });
  const raio = Math.min(20, Math.max(12, 12 / zoom));
  const pai = new Map<string, string>();
  const nos = new Map<string, Bloco>();
  const profundidade = new Map<string, number>();
  const ver = (n: Bloco, nivel: number) => {
    nos.set(n.id, n);
    profundidade.set(n.id, nivel);
    n.filhos.forEach((f) => {
      pai.set(f.id, n.id);
      ver(f, nivel + 1);
    });
  };
  ver(raiz, 0);
  const arrastado = (id: string): [number, number] => {
    let x = 0;
    let y = 0;
    for (let k: string | undefined = id; k; k = pai.get(k)) {
      const v = posicoes[k];
      if (!Array.isArray(v)) continue;
      x += Number(v[0]) || 0;
      y += Number(v[1]) || 0;
    }
    return [x, y];
  };
  const onde = new Map<string, Ponto>();
  for (const p of automatico.nos) {
    const [x, y] = arrastado(p.id);
    onde.set(p.id, { x: p.x + x, y: p.y + y, w: p.w, h: p.h });
  }
  // Ramo solto nunca fica por cima (30/11/2026): cada bloco puxado, do mais alto para o mais baixo, é empurrado com o que tem embaixo para o
  // lugar livre mais perto. Vale a cada desenho: se outro ramo crescer, ele sai da frente de novo.
  const ajuste = new Map<string, [number, number]>();
  const soltos = Object.keys(posicoes)
    .filter((id) => onde.has(id))
    .sort((a, b) => (profundidade.get(a) ?? 0) - (profundidade.get(b) ?? 0));
  for (const id of soltos) {
    const ramo = ramoDe(nos.get(id)!);
    const outros: Ponto[] = [];
    const meus: Ponto[] = [];
    onde.forEach((o, k) => (ramo.has(k) ? meus : outros).push(o));
    const x0 = Math.min(...meus.map((o) => o.x));
    const y0 = Math.min(...meus.map((o) => o.y));
    const x1 = Math.max(...meus.map((o) => o.x + o.w));
    const y1 = Math.max(...meus.map((o) => o.y + o.h));
    const livre = ([dx, dy]: [number, number]) =>
      outros.every(
        (o) =>
          x1 + dx <= o.x - FOLGA ||
          x0 + dx >= o.x + o.w + FOLGA ||
          y1 + dy <= o.y - FOLGA ||
          y0 + dy >= o.y + o.h + FOLGA + raio,
      );
    let achou: [number, number] | undefined;
    for (let k = 0; k <= 400 && !achou; k++) achou = tentativas(k).find(livre);
    if (!achou || (!achou[0] && !achou[1])) continue;
    ajuste.set(id, achou);
    for (const o of meus) {
      o.x += achou[0];
      o.y += achou[1];
    }
  }
  const todos = [...onde.values()];
  const x = Math.min(...todos.map((o) => o.x)) - MARGEM;
  const y = Math.min(...todos.map((o) => o.y)) - MARGEM;
  return {
    ids: automatico.nos.map((p) => p.id),
    onde,
    ligacoes: automatico.ligacoes,
    pai,
    ajuste,
    raio,
    caixa: {
      x,
      y,
      w: Math.max(...todos.map((o) => o.x + o.w)) + MARGEM - x,
      h: Math.max(...todos.map((o) => o.y + o.h + 2 * raio)) + MARGEM - y,
    },
  };
}

/** A linha entre dois blocos, em cotovelo; durante o arrasto, cada ponta com o seu deslocamento. */
export function caminhoDaLigacao(
  a: Ponto,
  b: Ponto,
  [ax, ay]: [number, number] = [0, 0],
  [bx, by]: [number, number] = [0, 0],
): string {
  const y = a.y + ay + a.h;
  const yb = b.y + by;
  return `M${a.x + ax + a.w / 2} ${y}V${(y + yb) / 2}H${b.x + bx + b.w / 2}V${yb}`;
}
