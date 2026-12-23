// Luz da marca na tela de entrada: logomarca, faixa colorida e símbolo do rodapé, com o mesmo motor do menu principal. Sem SVG, a tela
// continua legível com as imagens. Era dist/entrar-luz.js.
import { acenderLuz, addBeam, faixaDeLuz, FITA, imagemDaMarca, mascaraDaMarca, svgNS } from "../marca/luz.ts";

function criar(viewBox: string, miolo = "") {
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "entrada-luz");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  if (miolo) svg.innerHTML = miolo;
  return svg;
}

export function ligarLuzDaEntrada() {
  acenderLuz();
  const logo = document.querySelector(".entrada-logo");
  if (logo) {
    const svg = criar("0 0 177.6 64", mascaraDaMarca("entrada-logo-alfa"));
    logo.append(svg);
    addBeam(svg, FITA, "url(#entrada-logo-alfa)");
  }
  const faixa = document.querySelector<HTMLElement>(".entrada-faixa");
  if (faixa) {
    const svg = criar("0 0 100 3");
    faixa.append(svg);
    faixaDeLuz(svg, faixa);
  }
  const simbolo = document.querySelector(".entrada-simbolo");
  if (simbolo) {
    const svg = criar("10 6 42 44", mascaraDaMarca("entrada-simbolo-alfa"));
    svg.append(imagemDaMarca());
    simbolo.replaceChildren(svg);
    addBeam(svg, FITA, "url(#entrada-simbolo-alfa)");
  }
}
