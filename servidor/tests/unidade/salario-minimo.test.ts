import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SalarioMinimo as SM, salarioMinimoEnvioSchema } from "@cicluz/shared";

// Salário Mínimo Vigente (migração para React, 22/12/2026): as regras escritas uma vez no shared; o site antigo usa a cópia gerada (o teste
// de sempre, tests/salario-minimo-dominio.cjs, confere a cópia com os casos que estavam em tests/compras-dominio.cjs).
describe("Salário mínimo: as regras da tela nova e do servidor", () => {
  const lista = [
    { id: "a", valorCentavos: 151800, inicio: "2026-01-01", fim: "2026-12-31", ano: 2026 },
    { id: "b", valorCentavos: 160000, inicio: "2027-01-01", ano: 2027 }
  ];
  it("valida com as mensagens de antes", () => {
    expect(SM.validar({ id: "n", valorCentavos: 0, inicio: "2026-06-01" }, lista)).toBe("Informe o valor do salário mínimo.");
    expect(SM.validar({ id: "n", valorCentavos: 1, inicio: "2026-01-01" }, lista)).toBe("Já existe um valor com esta data de início.");
    expect(SM.validar({ id: "n", valorCentavos: 1, inicio: "2025-01-01", ano: 2026 }, lista)).toBe("Já existe um valor para o ano de 2026.");
    expect(SM.validar({ id: "a", valorCentavos: 151900, inicio: "2026-01-01", ano: 2026 }, lista)).toBe("");
  });
  it("a resposta: do mais novo para o mais antigo, a situação, o vigente e o alerta", () => {
    const r = SM.resposta([...lista, { lixo: true }], "2026-12-22", true);
    expect(r.itens.map((x) => [x.id, x.situacao])).toEqual([["b", "Futuro"], ["a", "Vigente"]]);
    expect(r.vigente?.id).toBe("a");
    expect(r.alerta).toBe("");
    expect(SM.resposta([lista[0]], "2027-01-05", false).alerta).toBe(
      "A vigência do salário mínimo de 2026 terminou em 31/12/2026. Cadastre o novo valor: até lá, o sistema continua usando o anterior."
    );
  });
  it("o envio: centavos inteiros, datas e ano", () => {
    expect(salarioMinimoEnvioSchema.parse({ valorCentavos: 151800, inicio: "2026-01-01", ano: 2026 })).toEqual({
      valorCentavos: 151800,
      inicio: "2026-01-01",
      fim: "",
      ano: 2026
    });
    expect(() => salarioMinimoEnvioSchema.parse({ valorCentavos: 1.5, inicio: "2026-01-01", ano: 2026 })).toThrow();
  });
});

it("Salário Mínimo: arquivo gerado para o site igual à fonte", () => {
  const script = fileURLToPath(new URL("../../scripts/gerar-regras-salario-minimo.mjs", import.meta.url));
  expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
});
