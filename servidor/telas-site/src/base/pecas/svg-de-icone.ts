// O SVG dos ícones importados na biblioteca: só entra desenho simples de traço, sem imagem, link nem script. Usado por
// biblioteca-de-icones.ts (era dist/icon-library-manager.js; 23/12/2026).

/** O desenho (só o miolo) dentro do <svg> padrão dos seletores. */
export const svg = (path: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  path +
  "</svg>";

/** Confere e limpa um SVG colado ou importado; devolve o miolo, já na escala 24 x 24. Lança o aviso para mostrar na tela. */
export function sanitize(text: string): string {
  if (text.length > 100000) throw Error("O SVG deve ter até 100 KB.");
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  if (doc.querySelector("parsererror") || doc.documentElement.localName !== "svg")
    throw Error("Informe um arquivo SVG válido.");
  const allowed = new Set([
    "svg",
    "g",
    "path",
    "circle",
    "ellipse",
    "rect",
    "line",
    "polyline",
    "polygon",
    "title",
    "desc",
  ]);
  const attrs = new Set([
    "d",
    "points",
    "x",
    "y",
    "x1",
    "x2",
    "y1",
    "y2",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "width",
    "height",
    "transform",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "fill-rule",
    "clip-rule",
    "opacity",
  ]);
  const clean = (el: Element): string => {
    if (!allowed.has(el.localName)) throw Error("Use um SVG simples de traços, sem imagens, links ou scripts.");
    if (["title", "desc"].includes(el.localName)) return "";
    const out = document.createElementNS("http://www.w3.org/2000/svg", el.localName === "svg" ? "g" : el.localName);
    for (const a of el.attributes) {
      if (attrs.has(a.name)) {
        if (/url|javascript|[<>"']/i.test(a.value)) throw Error("Atributo SVG não permitido.");
        if (["fill", "stroke"].includes(a.name) && !["none", "currentColor"].includes(a.value)) {
          out.setAttribute(a.name, "currentColor");
        } else out.setAttribute(a.name, a.value);
      }
    }
    if (
      el.localName === "svg" &&
      el.getAttribute("fill") &&
      el.getAttribute("fill") !== "none" &&
      !el.hasAttribute("stroke")
    )
      out.setAttribute("stroke", "none");
    for (const child of el.children) {
      const html = clean(child);
      if (html) {
        const tmp = new DOMParser().parseFromString(
          '<svg xmlns="http://www.w3.org/2000/svg">' + html + "</svg>",
          "image/svg+xml",
        );
        out.append(document.importNode(tmp.documentElement.firstElementChild!, true));
      }
    }
    return new XMLSerializer().serializeToString(out);
  };
  const view = (doc.documentElement.getAttribute("viewBox") || "0 0 24 24").trim().split(/[ ,]+/).map(Number);
  if (view.length !== 4 || view.some((n) => !Number.isFinite(n)) || view[2]! <= 0 || view[3]! <= 0)
    throw Error("ViewBox inválido.");
  const scale = 24 / Math.max(view[2]!, view[3]!);
  const tx = (24 - view[2]! * scale) / 2 - view[0]! * scale,
    ty = (24 - view[3]! * scale) / 2 - view[1]! * scale;
  return '<g transform="translate(' + tx + " " + ty + ") scale(" + scale + ')">' + clean(doc.documentElement) + "</g>";
}

/** O id de um ícone guardado: tira o rótulo que os ids antigos levavam ("rótulo|desenho"). */
export const canonical = (id: string) => {
  if (id.startsWith("custom-") || id.startsWith("svg:") || id.startsWith("img:")) return id;
  const i = id.indexOf("|");
  if (i < 0) return id;
  const geometry = id.slice(i + 1);
  return /^(?:path|circle|ellipse|rect|line|polyline|polygon|g):/.test(geometry)
    ? "svg:" + geometry
    : "img:" + geometry;
};
