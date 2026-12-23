// Luz que percorre a marca, a faixa colorida e o símbolo. Motor único: o menu principal (menu/) e a tela de entrada (entrada/) usam o mesmo
// perfil, a mesma espessura, o mesmo relógio e a mesma velocidade em pixels. Era dist/marca-luz.js.
export const svgNS = "http://www.w3.org/2000/svg";
export const ARTE = "cicluz-gestao-padaria-logo.png";

/** Eixo da fita do símbolo, nas coordenadas da arte cicluz-gestao-padaria-logo.png (177,6 × 64). */
export const FITA =
  "M 25.7 16 C 25.7 6.8 37.2 6.8 37.2 16 L 37.2 19 C 44 13.6 49.7 15.1 49.3 22.2 C 49 25.2 46.4 27 43 28.8 L 20 41 C 13.4 44.5 9.2 37.4 15.2 32.1 L 18.3 29.2 C 8.2 23.4 12.3 12.9 19.3 16.3 L 43 29.1 C 52.7 34.5 49.3 44 42.5 41.6 L 37.2 39 C 37.2 50.7 25.7 50.7 25.7 41 L 25.7 16 Z";

// Comprimento, opacidade e espessura de cada camada do feixe, da mais larga e apagada à mais curta e clara.
const CAMADAS = [
  [42, 0.08, 5.4],
  [34, 0.16, 5.7],
  [26, 0.28, 6],
  [18, 0.48, 6.3],
  [12, 0.88, 6.6],
] as const;

export type Trilha = {
  layers: { path: SVGPathElement; size: number }[];
  length: number;
};
const trilhas: Trilha[] = [];

/** Põe a luz num SVG, percorrendo o caminho `d` (dentro da máscara, se houver). */
export function addBeam(svg: Element, d: string, mask?: string): Trilha {
  const grupo = document.createElementNS(svgNS, "g");
  if (mask) grupo.setAttribute("mask", mask);
  svg.append(grupo);
  const layers = CAMADAS.map(([size, opacidade, espessura]) => {
    const path = document.createElementNS(svgNS, "path");
    const atributos = {
      d,
      fill: "none",
      stroke: "#fff",
      "stroke-width": espessura,
      "stroke-opacity": opacidade,
      "stroke-linecap": "butt",
    };
    for (const [nome, valor] of Object.entries(atributos)) path.setAttribute(nome, String(valor));
    grupo.append(path);
    return { path, size };
  });
  const trilha = { layers, length: layers[0]!.path.getTotalLength() };
  trilhas.push(trilha);
  return trilha;
}

/** Linha reta que acompanha a largura de `caixa` (a faixa da entrada e o risco do topo do menu). */
export function faixaDeLuz(svg: SVGElement, caixa: HTMLElement) {
  const trilha = addBeam(svg, "M 0 1.5 H 100");
  const ajustar = () => {
    const largura = caixa.clientWidth;
    if (!largura) return;
    svg.setAttribute("viewBox", "0 0 " + largura + " 3");
    for (const { path } of trilha.layers) path.setAttribute("d", "M 0 1.5 H " + largura);
    trilha.length = largura;
  };
  new ResizeObserver(ajustar).observe(caixa);
  ajustar();
}

/** Máscara com o desenho da marca (só a fita recebe a luz). */
export const mascaraDaMarca = (id: string, largura = "177.6") =>
  `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${largura}" height="64" style="mask-type:alpha"><image href="${ARTE}" width="177.6" height="64" preserveAspectRatio="none"/></mask></defs>`;

export function imagemDaMarca() {
  const arte = document.createElementNS(svgNS, "image");
  arte.setAttribute("href", ARTE);
  arte.setAttribute("width", "177.6");
  arte.setAttribute("height", "64");
  arte.setAttribute("preserveAspectRatio", "none");
  return arte;
}

/** Liga o relógio da luz (um só por página). */
export function acenderLuz() {
  const semMovimento = matchMedia("(prefers-reduced-motion:reduce)");
  const inicio = performance.now();
  let ultimo = 0;
  function quadro(agora: number) {
    if (agora - ultimo > 30) {
      ultimo = agora;
      for (const trilha of trilhas) {
        const distancia = (((agora - inicio) / 1000) * 24) % Math.max(1, trilha.length);
        for (const { path, size } of trilha.layers) {
          path.style.display = semMovimento.matches ? "none" : "";
          const comprimento = Math.min(size, trilha.length * 0.8);
          path.setAttribute("stroke-dasharray", comprimento + " " + Math.max(0, trilha.length - comprimento));
          path.setAttribute("stroke-dashoffset", String(-distancia + comprimento / 2));
        }
      }
    }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);
}
