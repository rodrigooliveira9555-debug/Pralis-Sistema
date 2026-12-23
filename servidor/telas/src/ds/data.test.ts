import { describe, expect, it } from "vitest";
import { ddmmaaDeIso, horaValida, isoDeDDMMAA, mascaraData, mascaraHora } from "./data";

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
  it("o século segue a regra do site: 00 a 49 é 20AA, 50 a 99 é 19AA, e a data que já existe fica com o dela", () => {
    expect(isoDeDDMMAA("01/02/49")).toBe("2049-02-01");
    expect(isoDeDDMMAA("01/02/50")).toBe("1950-02-01");
    expect(isoDeDDMMAA("01/03/48", "1948-02-01")).toBe("1948-03-01");
    expect(isoDeDDMMAA("01/03/47", "1948-02-01")).toBe("2047-03-01");
  });
  it("volta para DD/MM/AA", () => {
    expect(ddmmaaDeIso("2026-12-05")).toBe("05/12/26");
    expect(ddmmaaDeIso("")).toBe("");
    expect(ddmmaaDeIso(null)).toBe("");
  });
  it("hora HH:MM: os dois-pontos entram sozinhos e a hora que não existe é recusada", () => {
    expect(mascaraHora("0930")).toBe("09:30");
    expect(mascaraHora("9")).toBe("9");
    expect(mascaraHora("12:345")).toBe("12:34");
    expect(horaValida("23:59")).toBe("23:59");
    expect(horaValida("24:00")).toBeNull();
    expect(horaValida("09:60")).toBeNull();
    expect(horaValida("9:30")).toBeNull();
  });
});
