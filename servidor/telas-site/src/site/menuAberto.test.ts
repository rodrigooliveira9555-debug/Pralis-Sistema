import { describe, expect, it } from "vitest";
import { quantoRolar } from "./menuAberto.ts";

describe("bloco aberto à vista no menu", () => {
  it("rola até o fim do bloco ficar a 12 da barra de baixo", () => {
    // fim do bloco em 1000, barra em 940: precisa ficar em 928 → rola 72
    expect(quantoRolar(1000, 940, 500, 80)).toBe(72);
  });
  it("não rola quando o bloco já está à vista", () => {
    expect(quantoRolar(900, 940, 500, 80)).toBe(0);
  });
  it("não esconde a cabeça do bloco tocado", () => {
    expect(quantoRolar(2000, 940, 300, 80)).toBe(220);
  });
});
