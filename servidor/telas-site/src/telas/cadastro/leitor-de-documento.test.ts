import { describe, expect, it } from "vitest";
import { lerDocumento } from "./leitor-de-documento.ts";

// Textos fictícios, como o leitor de imagem os devolve (antes em tests/identity-reader.cjs).
describe("nome, CPF e nascimento no texto do documento", () => {
  it("lê o valor na linha de baixo do rótulo", () => {
    const texto =
      "REPUBLICA FEDERATIVA DO BRASIL\nNOME\nMARIA APARECIDA DA SILVA\nCPF 529.982.247-25\nDATA NASCIMENTO\n14/03/1990";
    expect(lerDocumento(texto)).toEqual({ cpf: "52998224725", birth: "1990-03-14", name: "Maria Aparecida da Silva" });
  });
  it("lê o valor na mesma linha do rótulo", () => {
    expect(lerDocumento("Nome: JOAO PEREIRA DOS SANTOS\nData de Nasc.: 02/11/1985")).toEqual({
      birth: "1985-11-02",
      name: "Joao Pereira dos Santos",
    });
  });
  it.each([
    ["CPF inválido", "CPF 111.111.111-11"],
    ["nome do pai", "NOME DO PAI\nJOSE SOUZA"],
    ["nome social", "NOME SOCIAL\nANA LIMA"],
    ["data impossível", "DATA NASCIMENTO\n31/02/1990"],
    ["texto vazio", ""],
  ])("não adivinha: %s", (_, texto) => {
    expect(lerDocumento(texto)).toEqual({});
  });
  it("pula o CPF inválido e fica com o que confere", () => {
    expect(lerDocumento("111.111.111-11\n390 533 447 05").cpf).toBe("39053344705");
  });
});
