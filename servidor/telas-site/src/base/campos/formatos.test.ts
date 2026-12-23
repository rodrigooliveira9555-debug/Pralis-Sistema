import { describe, expect, it } from "vitest";
import { formatarCep, formatCPF, formatPhone } from "./formatos.ts";

describe("formatos ao digitar", () => {
  it.each([
    ["", ""],
    ["123", "123"],
    ["1234", "123.4"],
    ["1234567", "123.456.7"],
    ["1234567890", "123.456.789-0"],
    ["12345678901", "123.456.789-01"],
    ["123.456.789-0199", "123.456.789-01"],
    ["a1b2c3", "123"],
  ])("CPF %j vira %j", (de, para) => expect(formatCPF(de)).toBe(para));

  it.each([
    ["", ""],
    ["1", "(1"],
    ["11", "(11"],
    ["119", "(11) 9"],
    ["119999", "(11) 9999"],
    ["1133334444", "(11) 3333-4444"],
    ["11933334444", "(11) 93333-4444"],
    ["(11) 93333-44445", "(11) 93333-4444"],
  ])("telefone %j vira %j", (de, para) => expect(formatPhone(de)).toBe(para));

  it.each([
    ["12345", "12345"],
    ["123456", "12345-6"],
    ["12345-6789", "12345-678"],
  ])("CEP %j vira %j", (de, para) => expect(formatarCep(de)).toBe(para));
});
