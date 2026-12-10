import { describe, expect, it } from "vitest";
import { cssDaSombra } from "./estilo";

describe("cssDaSombra", () => {
  const css = [
    ":root {\n  --fundo: #fff;\n}",
    ':root[data-tema="sombra"] {\n  --fundo: #000;\n}',
    "html,\nbody {\n  margin: 0;\n}",
    "body {\n  overflow-x: hidden;\n}",
    ".botao {\n  color: red;\n}",
  ].join("\n\n");

  it("troca :root, html e body pela caixa da tela", () => {
    const saida = cssDaSombra(css);
    expect(saida).not.toMatch(/:root|(^|\n)html|(^|\n)body/);
    expect(saida).toContain('.embutida[data-tema="sombra"] {');
    expect(saida.match(/\.embutida \{/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("mantém as outras regras e deixa o fundo para a moldura do S2", () => {
    const saida = cssDaSombra(css);
    expect(saida).toContain(".botao {\n  color: red;\n}");
    expect(saida).toContain("background: transparent");
  });
});
