import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Feriados as F, feriadoEnvioSchema } from "@cicluz/shared";

// Feriados (migração para React, entrega 21): as regras escritas uma vez no shared; o site antigo usa a cópia gerada (o teste de sempre,
// tests/feriados-dominio.cjs, confere a cópia).
describe("Feriados: as regras da tela nova e do servidor", () => {
  const lista = [
    { id: "a", date: "2027-01-01", name: "Confraternização Teste" },
    { id: "b", date: "2026-12-25", name: "Natal Teste" },
    { id: "c", date: "2026-11-02", name: "Cancelado Teste", cancelledAt: "2026-12-01" }
  ];
  it("valida com as mensagens de antes", () => {
    expect(F.validar({ date: "2026-02-29", name: "X Teste" }, lista)).toBe("Informe a data do feriado (DD/MM/AA).");
    expect(F.validar({ date: "2026-12-24", name: " a " }, lista)).toBe("Informe o nome do feriado.");
    expect(F.validar({ date: "2026-12-24", name: "x".repeat(61) }, lista)).toBe("O nome do feriado tem no máximo 60 letras.");
    expect(F.validar({ date: "2026-12-25", name: "Outro Teste" }, lista)).toBe("Já existe um feriado nesta data: Natal Teste.");
    expect(F.validar({ date: "2026-12-25", name: "Natal Teste" }, lista, "b")).toBe("");
    expect(F.validar({ date: "2026-11-02", name: "Finados Teste" }, lista)).toBe("");
  });
  it("por ano, do mais antigo para o mais novo, sem os cancelados; o contador", () => {
    expect(F.porAno(lista).map(([ano, xs]) => [ano, xs.map((x) => x.id)])).toEqual([["2026", ["b"]], ["2027", ["a"]]]);
    expect([F.contador(1, "2026"), F.contador(3)]).toEqual(["1 feriado em 2026", "3 feriados cadastrados"]);
    expect(F.noDia(lista, "2026-11-02")).toBeNull();
  });
  it("o envio é só data e nome", () => {
    expect(feriadoEnvioSchema.parse({ date: "2026-12-25", name: " Natal " })).toEqual({ date: "2026-12-25", name: "Natal" });
  });
});

it("Feriados: arquivo gerado para o site igual à fonte", () => {
  const script = fileURLToPath(new URL("../../scripts/gerar-regras-feriados.mjs", import.meta.url));
  expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
});