import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ScannerNucleo } from "@cicluz/shared";

// Regras do escâner de documento (shared/src/scanner-nucleo.ts). Os casos completos rodam em tests/scanner-nucleo.cjs (raiz), contra a
// cópia gerada dist/scanner-nucleo.js. Aqui: a cópia está igual à fonte e o TypeScript dá o mesmo tipo de resultado. Dados fictícios.

describe("escâner de documento: regras puras", () => {
  it("arquivo gerado dist/scanner-nucleo.js igual à fonte", () => {
    const script = fileURLToPath(
      new URL("../../scripts/gerar-scanner-nucleo.mjs", import.meta.url),
    );
    expect(() =>
      execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" }),
    ).not.toThrow();
  });

  it("recorte retangular copia a área; cantos cruzados não recortam; giro horário e anti-horário se desfazem", () => {
    const img = ScannerNucleo.novaImagem(20, 10);
    for (let i = 0; i < img.data.length; i++) img.data[i] = (i * 13) & 255;
    const q = [
      { x: 2, y: 1 },
      { x: 14, y: 1 },
      { x: 14, y: 9 },
      { x: 2, y: 9 },
    ];
    const r = ScannerNucleo.recortar(img, q);
    expect(r && [r.width, r.height]).toEqual([12, 8]);
    expect(Array.from(r?.data.slice(0, 4) ?? [])).toEqual(
      Array.from(img.data.slice((1 * 20 + 2) * 4, (1 * 20 + 2) * 4 + 4)),
    );
    const [a, b, c, d] = q;
    expect(
      a && b && c && d && ScannerNucleo.recortar(img, [a, c, b, d]),
    ).toBeNull();
    expect(
      Array.from(ScannerNucleo.girar(ScannerNucleo.girar(img, 1), -1).data),
    ).toEqual(Array.from(img.data));
  });

  it("PDF: uma página A4 por imagem, o JPEG entra intacto e sem página dá erro", () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const pdf = ScannerNucleo.gerarPdf([
      { jpeg, largura: 100, altura: 200 },
      { jpeg, largura: 300, altura: 100 },
    ]);
    const texto = Buffer.from(pdf).toString("latin1");
    expect(texto.startsWith("%PDF-1.4")).toBe(true);
    expect(texto).toContain("/Count 2");
    expect(texto).toContain("/MediaBox [0 0 595 842]");
    expect(texto).toContain("/MediaBox [0 0 842 595]");
    expect(texto).toContain("\xff\xd8\x01\x02\x03\xff\xd9");
    expect(() => ScannerNucleo.gerarPdf([])).toThrow(/Sem páginas/);
  });
});
