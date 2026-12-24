import { describe, expect, it } from "vitest";
import * as dates from "./regras-de-data.ts";

// As provas de tests/date-fields.cjs (saiu em 23/12/2026, com o dist/date-fields.js), com os mesmos valores.
describe("datas dos campos do site", () => {
  it("põe a máscara DD/MM/AA", () => {
    expect(dates.mask("021126")).toBe("02/11/26");
    expect(dates.mask("02/11/26")).toBe("02/11/26");
    expect(dates.mask("")).toBe("");
  });
  it("lê a data digitada e recusa a que não existe", () => {
    expect(dates.parse("02/11/26")).toBe("2026-11-02");
    expect(dates.parse("29/02/24")).toBe("2024-02-29");
    for (const v of ["29/02/23", "31/04/26", "01/13/26", "00/11/26", "02/11/2"]) expect(dates.parse(v), v).toBe("");
    expect(dates.parse("01/01/49")).toBe("2049-01-01");
    expect(dates.parse("01/01/50")).toBe("1950-01-01");
  });
  it("não troca o século da data já guardada", () => {
    for (const iso of ["1930-11-02", "2030-11-02", "1900-01-01", "2000-02-29", "0001-01-01", "2099-12-31"])
      expect(dates.parse(dates.display(iso), iso), iso).toBe(iso);
    expect(dates.parse("29/02/00", "1900-01-01")).toBe("");
  });
  it("mês e ano: MM/AAAA na tela, AAAA-MM no dado", () => {
    expect(dates.monthMask("031990")).toBe("03/1990");
    expect(dates.monthMask("0")).toBe("0");
    expect(dates.monthMask("03/19905")).toBe("03/1990");
    expect(dates.monthParse("03/1990")).toBe("1990-03");
    for (const v of ["13/1990", "00/1990", "03/90", "03/1899"]) expect(dates.monthParse(v), v).toBe("");
    expect(dates.monthDisplay("1990-03")).toBe("03/1990");
    expect(dates.monthDisplay("1990-03-15")).toBe("03/1990");
    expect(dates.monthDisplay("texto")).toBe("");
    expect(dates.monthValid("2000-12")).toBe(true);
    expect(dates.monthValid("2000-13")).toBe(false);
    expect(dates.monthValid("2000-12-01")).toBe(false);
  });
  it("ano com 4 dígitos no campo de 2 (Rodrigo, 19/12/2026)", () => {
    expect(dates.mask("12111984")).toBe("12/11/84");
    expect(dates.mask("1211198")).toBe("12/11/198");
    expect(dates.mask("12111984", true)).toBe("12/11/1984");
    expect(dates.fullYear("12/11/1984")).toBe("1984-11-12");
    expect(dates.fullYear("12111930")).toBe("1930-11-12");
    expect(dates.fullYear("121184")).toBe("");
    expect(dates.fullYear("31021984")).toBe("");
    expect(dates.parse(dates.mask("12111930"), dates.fullYear("12111930"))).toBe("1930-11-12");
  });
});
