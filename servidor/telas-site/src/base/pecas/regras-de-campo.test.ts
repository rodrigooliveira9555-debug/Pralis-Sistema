import { describe, expect, it } from "vitest";
import * as r from "./regras-de-campo.ts";

// As provas de tests/field-validation.cjs (saiu em 23/12/2026, com o dist/field-validation.js), com os mesmos valores.
describe("regras dos campos do site", () => {
  it("dinheiro", () => {
    const casos: [string, string][] = [
      ["1", "R$ 0,01"],
      ["1234", "R$ 12,34"],
      ["123456", "R$ 1.234,56"],
      ["", ""],
      ["0", "R$ 0,00"],
      ["R$ 12,34", "R$ 12,34"],
    ];
    for (const [digitado, naTela] of casos) expect(r.moneyMask(digitado), digitado).toBe(naTela);
    expect(r.moneyNumber("R$ 1.234,56")).toBe(1234.56);
  });
  it("CPF e CNPJ (números de exemplo)", () => {
    expect(r.cpfMask("123456789012345")).toBe("123.456.789-01");
    expect(r.cpfValid("111.111.111-11")).toBe(false);
    expect(r.cpfValid("529.982.247-25")).toBe(true);
    expect(r.cpfValid("529.982.247-24")).toBe(false);
    expect(r.cnpjMask("112223330001819999")).toBe("11.222.333/0001-81");
    expect(r.cnpjValid("11.222.333/0001-81")).toBe(true);
    expect(r.cnpjValid("11.222.333/0001-80")).toBe(false);
    expect(r.cnpjValid("00.000.000/0000-00")).toBe(false);
    expect(r.cnpjValid("529.982.247-25")).toBe(false);
  });
  it("data que existe", () => {
    for (const v of ["2024-02-29", "2000-02-29", "0001-01-01", "9999-12-31"]) expect(r.dateValid(v), v).toBe(true);
    for (const v of ["2023-02-29", "1900-02-29", "2026-04-31", "0000-01-01", "12345-01-01", "2026-13-01"])
      expect(r.dateValid(v), v).toBe(false);
  });
});
