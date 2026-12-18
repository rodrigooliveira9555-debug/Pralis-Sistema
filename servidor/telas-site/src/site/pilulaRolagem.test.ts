import { describe, expect, it } from "vitest";
import { direcaoDaRolagem, proximaVelocidade } from "./pilulaRolagem.ts";

describe("pílula de rolagem", () => {
  it("cada toque acelera: 1X, 2X, 3X e o quarto para", () => {
    expect([1, 2, 3, 4].reduce<number[]>((v) => [...v, proximaVelocidade(v.at(-1) ?? 0)], [])).toEqual([1, 2, 3, 0]);
  });
  it("a bolinha vai para a ponta da direção em que a página rolou", () => {
    expect(direcaoDaRolagem(500, 400, 1)).toBe(-1);
    expect(direcaoDaRolagem(400, 500, -1)).toBe(1);
    expect(direcaoDaRolagem(400, 401, -1)).toBe(-1); // meio pixel não troca
  });
});
