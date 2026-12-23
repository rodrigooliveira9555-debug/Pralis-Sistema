// A luz da marca que as telas pedem por window.CicluzBeam: o contorno colorido dos campos de busca e o símbolo do botão do meio da barra.
import { addBeam, FITA, imagemDaMarca, mascaraDaMarca, svgNS } from "../marca/luz.ts";

// As seis cores da fita, em faixas com passagem curta entre elas.
const CORES = [
  ["0%", "#ff0000"],
  ["13.043%", "#ff0000"],
  ["17.391%", "#ff8000"],
  ["30.435%", "#ff8000"],
  ["34.783%", "#f2d000"],
  ["47.826%", "#f2d000"],
  ["52.174%", "#00e833"],
  ["65.217%", "#00e833"],
  ["69.565%", "#0055ff"],
  ["82.609%", "#0055ff"],
  ["86.957%", "#8000ff"],
  ["100%", "#8000ff"],
];
let contornos = 0;

/** Retângulo de cantos redondos por dentro da borda de 1px. O canto vem do CSS (busca em pílula no padrão, Rodrigo 13/12/2026). */
export function caminhoDoContorno(largura: number, altura: number, raio: number) {
  const r = Math.min(raio, altura / 2 - 1, largura / 2 - 1);
  const x = largura - 1;
  const y = altura - 1;
  const canto = (ax: number, ay: number) => `A ${r} ${r} 0 0 1 ${ax} ${ay}`;
  return `M ${1 + r} 1 H ${x - r} ${canto(x, 1 + r)} V ${y - r} ${canto(x - r, y)} H ${1 + r} ${canto(1, y - r)} V ${1 + r} ${canto(1 + r, 1)} Z`;
}

/** Contorno colorido com a luz correndo, em volta de `host` (acompanha o tamanho dele). */
export function attachOutline(host: HTMLElement) {
  const svg = document.createElementNS(svgNS, "svg");
  const id = "cicluz-search-outline-" + ++contornos;
  svg.setAttribute("class", "people-search-outline");
  svg.setAttribute("aria-hidden", "true");
  const paradas = CORES.map(([onde, cor]) => `<stop offset="${onde}" stop-color="${cor}"/>`).join("");
  svg.innerHTML =
    `<defs><linearGradient id="${id}">${paradas}</linearGradient><mask id="${id}-mask" style="mask-type:alpha"><path fill="none" stroke="white" stroke-width="2"/></mask></defs>` +
    `<path class="outline-color" fill="none" stroke="url(#${id})" stroke-width="2"/>`;
  host.append(svg);
  const trilha = addBeam(svg, "M 0 0 H 1", `url(#${id}-mask)`);
  const ajustar = () => {
    const largura = host.clientWidth;
    const altura = host.clientHeight;
    if (!largura || !altura) return;
    const raio = parseFloat(getComputedStyle(host).getPropertyValue("--contorno-raio")) || 8;
    const d = caminhoDoContorno(largura, altura, raio);
    svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
    for (const p of svg.querySelectorAll("path")) p.setAttribute("d", d);
    trilha.length = trilha.layers[0]!.path.getTotalLength();
  };
  new ResizeObserver(ajustar).observe(host);
  ajustar();
}

/** O símbolo da CICLUZ com a luz, no botão do meio das barras. Só com a logomarca do menu na página. */
export function attachSymbol(host: HTMLElement, maskId = "footer-logo-alpha") {
  if (!document.querySelector(".side .brand .brand-logo-wrap .logo-color-light")) return;
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "people-footer-symbol");
  // Símbolo no centro, com 36 de altura no botão de 36 (Rodrigo, 12/12/2026); era 10 6 42 44, que deixava o desenho 1 acima e à esquerda.
  svg.setAttribute("viewBox", "10.96 8.23 41.68 41.68");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = mascaraDaMarca(maskId, "220");
  svg.append(imagemDaMarca());
  host.append(svg);
  addBeam(svg, FITA, `url(#${maskId})`);
}
