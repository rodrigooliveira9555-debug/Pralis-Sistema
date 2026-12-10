import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Qr } from "@cicluz/shared";

// Gerador de QR local (shared/src/qr.ts). Os casos completos rodam em tests/qr.cjs (raiz), contra a cópia gerada dist/qr.js.
// Aqui: a cópia está igual à fonte e o TypeScript gera o mesmo tipo de saída. Dados fictícios.

describe("gerador de QR", () => {
  it("arquivo gerado dist/qr.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-qr.mjs", import.meta.url));
    expect(() =>
      execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" }),
    ).not.toThrow();
  });

  it("SVG começa com <svg, é sempre o mesmo para o mesmo texto e muda quando o texto muda", () => {
    const a = Qr.svg("PAT-000001");
    expect(a.startsWith("<svg ")).toBe(true);
    expect(Qr.svg("PAT-000001")).toBe(a);
    expect(Qr.svg("PAT-000002")).not.toBe(a);
  });

  it("tamanho: versão 1 para texto curto, 106 bytes no máximo", () => {
    expect(Qr.montar("é").versao).toBe(1);
    expect(Qr.matriz("x".repeat(106)).length).toBe(41);
    expect(() => Qr.matriz("x".repeat(Qr.MAX_BYTES + 1))).toThrow(/longo demais/);
  });
});
