import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TACO_OFICIAL, Taco, chaveDoNomeIngrediente, tacoImportadaSchema } from "@cicluz/shared";

// Tabela TACO e ingredientes (shared/src/producao): fonte única; os casos completos da tabela e das regras rodam em
// tests/producao-taco.cjs (raiz), contra as cópias geradas do site. Dados fictícios.

describe("TACO: fonte única", () => {
  it("as cópias do site (dist/producao/taco.js e taco-dados.js) estão iguais à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-taco.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });

  it("a oficial tem os 597 alimentos e a busca acha por código e por pedaços do nome, sem acento", () => {
    const itens = Taco.itensDe(TACO_OFICIAL);
    expect(itens).toHaveLength(597);
    expect(Taco.buscar(itens, "1").map((i) => i.descricao)).toEqual(["Arroz, integral, cozido"]);
    expect(Taco.buscar(itens, "ARROZ integral", 50).every((i) => /arroz/i.test(i.descricao) && /integral/i.test(i.descricao))).toBe(true);
  });

  it("o CSV lido na tela passa na conferência do servidor; o nome do ingrediente compara sem acento e caixa", () => {
    const csv = Taco.modeloCsv(TACO_OFICIAL) + "9001;Alimento novo;Grupo;10;Tr;NA\n";
    const lido = Taco.lerCsv(csv, TACO_OFICIAL.colunas);
    expect(lido.erros).toEqual([]);
    expect(tacoImportadaSchema.safeParse({ nome: "x.csv", ...lido.tabela }).success).toBe(true);
    expect(chaveDoNomeIngrediente("  Farinha   de TRIGÔ ")).toBe("farinha de trigo");
  });
});
