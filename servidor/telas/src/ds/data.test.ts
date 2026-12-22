import { describe, expect, it } from "vitest";
import { ddmmaaDeIso, isoDeDDMMAA, mascaraData } from "./data";

describe("datas DD/MM/AA das peças do Design System", () => {
  it("a máscara põe as barras e para em 6 números", () => {
    expect(mascaraData("2")).toBe("2");
    expect(mascaraData("2212")).toBe("22/12");
    expect(mascaraData("221226")).toBe("22/12/26");
    expect(mascaraData("22/12/2026")).toBe("22/12/20");
    expect(mascaraData("ab12x")).toBe("12");
  });
  it("converte para AAAA-MM-DD e recusa a data que não existe", () => {
    expect(isoDeDDMMAA("22/12/26")).toBe("2026-12-22");
    expect(isoDeDDMMAA("29/02/28")).toBe("2028-02-29");
    expect(isoDeDDMMAA("29/02/27")).toBeNull();
    expect(isoDeDDMMAA("31/04/27")).toBeNull();
    expect(isoDeDDMMAA("00/01/27")).toBeNull();
    expect(isoDeDDMMAA("22/12")).toBeNull();
  });
  it("volta para DD/MM/AA", () => {
    expect(ddmmaaDeIso("2026-12-05")).toBe("05/12/26");
    expect(ddmmaaDeIso("")).toBe("");
    expect(ddmmaaDeIso(null)).toBe("");
  });
});
