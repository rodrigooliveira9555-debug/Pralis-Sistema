import { describe, expect, it } from "vitest";
import { idDoCaminho, rotaDoCaminho, voltaSegura } from "./navegacao";

describe("idDoCaminho", () => {
  it("pega o id depois da tela", () => {
    expect(idDoCaminho("/novo/fichas/p-123")).toBe("p-123");
    expect(idDoCaminho("/novo/fichas/")).toBe("");
    expect(idDoCaminho("/novo/fichas")).toBe("");
  });
});

describe("rotaDoCaminho", () => {
  it("a raiz de /novo/ é a página inicial", () => {
    expect(rotaDoCaminho("/novo/")).toBe("");
  });
  it("tira a base e a barra do fim", () => {
    expect(rotaDoCaminho("/novo/tipos-processo")).toBe("tipos-processo");
    expect(rotaDoCaminho("/novo/tipos-processo/")).toBe("tipos-processo");
  });
  it("fora de /novo/ não é rota das telas novas", () => {
    expect(rotaDoCaminho("/app/lancamentos")).toBe("");
  });
});

describe("voltaSegura", () => {
  it("aceita caminho do próprio site", () => {
    expect(voltaSegura("/#/mercadorias/produtos")).toBe("/#/mercadorias/produtos");
  });
  it("recusa outro domínio e cai no início do sistema", () => {
    expect(voltaSegura("https://exemplo.com")).toBe("/index.html");
    expect(voltaSegura("//exemplo.com")).toBe("/index.html");
    expect(voltaSegura("/\\exemplo.com")).toBe("/index.html");
    expect(voltaSegura(null)).toBe("/index.html");
  });
});
