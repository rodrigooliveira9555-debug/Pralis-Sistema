// Medidas usadas pelas regras da conferência: o que está à vista, altura, largura e o nome de um elemento para o relatório.
export const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const visivel = (x: Element | null | undefined) => {
  if (!x || !x.isConnected) return false;
  const r = x.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== "hidden";
};
export const px = (x: Element) => Math.round(x.getBoundingClientRect().height);
export const lg = (x: Element) => Math.round(x.getBoundingClientRect().width);
export const nome = (x: Element) =>
  (
    x.getAttribute("aria-label") ||
    (x as HTMLElement).title ||
    x.textContent ||
    (x as HTMLInputElement).placeholder ||
    x.className ||
    x.tagName
  )
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40);
export const todos = (raiz: ParentNode, sel: string) => [...raiz.querySelectorAll<HTMLElement>(sel)].filter(visivel);
