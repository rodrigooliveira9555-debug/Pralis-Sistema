import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PatrimonioDominio as P } from "@cicluz/shared";

// Regras puras do cadastro de patrimônio (shared/src/patrimonio-dominio.ts). Os casos completos rodam em tests/patrimonio-dominio.cjs
// (raiz), contra a cópia gerada dist/producao/patrimonio-dominio.js. Aqui: a cópia está igual à fonte e a mesma regra vale no TypeScript.
// Dados fictícios.

describe("regras do patrimônio", () => {
  it("arquivo gerado dist/producao/patrimonio-dominio.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-patrimonio.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });

  it("próximo número de patrimônio: depois do maior e sem repetir", () => {
    expect(P.proximoNumero([])).toBe("PAT-000001");
    expect(P.proximoNumero([{ numeroPatrimonio: "PAT-000007" }, { numeroPatrimonio: "PAT-000002" }, { numeroPatrimonio: "OUTRO-9" }])).toBe("PAT-000008");
  });

  it("validar: bem mínimo em ordem; sem nome ou sem categoria avisa na etapa 1", () => {
    const ctx = { bens: [], hoje: "2026-11-17" };
    expect(P.validar(P.normalizar({ id: "b1", nome: "Masseira", categoria: "MAC" }), ctx)).toEqual(["", "", "", "", "", ""]);
    expect(P.validar(P.normalizar({ id: "b1", categoria: "MAC" }), ctx)[0]).toBe("Informe o nome simplificado.");
    expect(P.validar(P.normalizar({ id: "b1", nome: "Masseira" }), ctx)[0]).toBe("Escolha a categoria.");
    expect(P.validar(P.normalizar({ id: "b1", nome: "Masseira" }), { ...ctx, categoriaObrigatoria: false })[0]).toBe("");
  });

  it("normalizar mantém exatamente uma imagem principal", () => {
    const nenhuma = P.normalizar({ imagens: [{ id: "i1" }, { id: "i2" }] });
    expect(nenhuma.imagens.map((i) => i.principal)).toEqual([true, false]);
    const duas = P.normalizar({ imagens: [{ id: "i1" }, { id: "i2", principal: true }, { id: "i3", principal: true }, { name: "sem id" }] });
    expect(duas.imagens.map((i) => [i.id, i.principal])).toEqual([["i1", false], ["i2", true], ["i3", false]]);
  });

  it("valor total de aquisição em centavos exatos (descontos abatem)", () => {
    expect(P.valorTotalAquisicao({ valorAquisicao: 0.1, frete: 0.2, instalacao: 10, custosAdicionais: 5.05, descontos: 1.15 })).toBe(14.2);
    expect(P.valorTotalAquisicao(null)).toBe(0);
  });
});
