import { describe, expect, it } from "vitest";
import { Qr } from "@cicluz/shared";

// Gerador de QR local (shared/src/qr.ts): estrutura e determinismo. A leitura por decodificador externo foi conferida à parte (35 casos,
// versões 1 a 6). Dados fictícios.

const lado = (texto: string) => Qr.matriz(texto).length;

describe("gerador de QR", () => {
  it("SVG começa com <svg, é sempre o mesmo para o mesmo texto e muda quando o texto muda", () => {
    const a = Qr.svg("PAT-000001");
    expect(a).toMatch(/^<svg /);
    expect(a).toMatch(/viewBox="0 0 /);
    expect(a).toMatch(/aria-label="QR Code"/);
    expect(Qr.svg("PAT-000001")).toBe(a);
    expect(Qr.svg("PAT-000002")).not.toBe(a);
  });

  it("a matriz é determinística", () => {
    expect(Qr.matriz("PAT-000001")).toEqual(Qr.matriz("PAT-000001"));
    expect(Qr.matriz("PAT-000001")).not.toEqual(Qr.matriz("PAT-000002"));
  });

  it.each([
    ["A", 21],
    ["x".repeat(14), 21],
    ["x".repeat(15), 25],
    ["x".repeat(26), 25],
    ["x".repeat(27), 29],
    ["x".repeat(106), 41]
  ])("tamanho de %s: %i", (texto, esperado) => {
    expect(lado(texto)).toBe(esperado);
  });

  it("conta em UTF-8 e recusa mais de 106 bytes", () => {
    expect(Qr.montar("é").versao).toBe(1);
    expect(Qr.MAX_BYTES).toBe(106);
    expect(() => Qr.matriz("x".repeat(107))).toThrow(/longo demais/);
  });

  it("localizadores nos três cantos, temporização e módulo escuro fixo", () => {
    const m = Qr.matriz("bem-teste");
    const n = m.length;
    const localizador = (x0: number, y0: number) => {
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < 7; x++) {
          const borda = x === 0 || y === 0 || x === 6 || y === 6;
          const miolo = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          expect(m[y0 + y]?.[x0 + x]).toBe(borda || miolo);
        }
    };
    localizador(0, 0);
    localizador(n - 7, 0);
    localizador(0, n - 7);
    for (let i = 8; i < n - 8; i++) {
      expect(m[6]?.[i]).toBe(i % 2 === 0);
      expect(m[i]?.[6]).toBe(i % 2 === 0);
    }
    expect(m[n - 8]?.[8]).toBe(true);
  });
});
