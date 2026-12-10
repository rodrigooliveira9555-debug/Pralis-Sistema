import { describe, expect, it } from "vitest";
import { ScannerNucleo as N } from "@cicluz/shared";

// Regras do escâner de documento (shared/src/scanner-nucleo.ts): recorte, perspectiva, giro, filtros e PDF. Só regras puras; a câmera e a
// tela são testadas no navegador. Desde a parte 6 da migração (09/12/2026) o site não tem mais a cópia gerada (dist/scanner-nucleo.js,
// usada só pelo escâner antigo): os casos de tests/scanner-nucleo.cjs vieram para cá, sobre a fonte. Dados fictícios.

type Img = ReturnType<typeof N.novaImagem>;
const img = (
  w: number,
  h: number,
  f: (x: number, y: number) => number[],
): Img => {
  const i = N.novaImagem(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r = 0, g = 0, b = 0] = f(x, y);
      const o = (y * w + x) * 4;
      i.data[o] = r;
      i.data[o + 1] = g;
      i.data[o + 2] = b;
      i.data[o + 3] = 255;
    }
  return i;
};
const px = (i: Img, x: number, y: number) =>
  Array.from(i.data.slice((y * i.width + x) * 4, (y * i.width + x) * 4 + 3));
const recorte = (
  a: Img,
  q: { x: number; y: number }[],
  maxLado?: number,
): Img => {
  const r =
    maxLado === undefined ? N.recortar(a, q) : N.recortar(a, q, maxLado);
  if (!r) throw new Error("recorte vazio");
  return r;
};
const QUADRADO = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

describe("escâner de documento: regras puras", () => {
  it("resolve o sistema linear e recusa o singular", () => {
    expect(
      N.resolver(
        [
          [2, 1],
          [1, 3],
        ],
        [5, 10],
      )?.map((v) => Math.round(v * 1e6) / 1e6),
    ).toEqual([1, 3]);
    expect(
      N.resolver(
        [
          [1, 2],
          [2, 4],
        ],
        [1, 2],
      ),
    ).toBeNull();
  });

  it("quadrilátero válido: convexo, com 4 pontos diferentes", () => {
    const [a, b, c, d] = QUADRADO as [
      (typeof QUADRADO)[0],
      (typeof QUADRADO)[0],
      (typeof QUADRADO)[0],
      (typeof QUADRADO)[0],
    ];
    expect(N.quadValido(QUADRADO)).toBe(true);
    expect(N.quadValido([a, c, b, d])).toBe(false); // cruzado
    expect(N.quadValido(QUADRADO.slice(0, 3))).toBe(false);
    expect(N.quadValido([a, a, c, d])).toBe(false);
  });

  it("recorte retangular = cópia exata da área", () => {
    const a = img(40, 30, (x, y) => [x * 6, y * 8, 7]);
    const r = recorte(a, [
      { x: 10, y: 5 },
      { x: 30, y: 5 },
      { x: 30, y: 25 },
      { x: 10, y: 25 },
    ]);
    expect([r.width, r.height]).toEqual([20, 20]);
    expect(px(r, 0, 0)).toEqual(px(a, 10, 5));
    expect(px(r, 19, 19)).toEqual(px(a, 29, 24));
    expect(px(r, 7, 3)).toEqual(px(a, 17, 8));
  });

  it("perspectiva: o trapézio vira retângulo, e o quadrado vermelho continua vermelho", () => {
    const a = img(100, 100, (x, y) =>
      x >= 20 && x < 80 && y >= 20 && y < 80 ? [255, 0, 0] : [0, 0, 255],
    );
    const r = recorte(a, [
      { x: 20, y: 20 },
      { x: 79, y: 20 },
      { x: 79, y: 79 },
      { x: 20, y: 79 },
    ]);
    expect(r.width >= 58 && r.height >= 58).toBe(true);
    expect(px(r, Math.floor(r.width / 2), Math.floor(r.height / 2))).toEqual([
      255, 0, 0,
    ]);
    const t = recorte(
      img(120, 100, (x, y) => [x * 2, y * 2, 0]),
      [
        { x: 20, y: 10 },
        { x: 100, y: 10 },
        { x: 119, y: 90 },
        { x: 0, y: 90 },
      ],
    );
    expect(t.width > 80 && t.height >= 80 && t.height <= 84).toBe(true);
  });

  it("limite de tamanho da saída e cantos que não formam área", () => {
    const r = recorte(
      img(300, 100, () => [1, 2, 3]),
      [
        { x: 0, y: 0 },
        { x: 299, y: 0 },
        { x: 299, y: 99 },
        { x: 0, y: 99 },
      ],
      150,
    );
    expect(r.width).toBe(150);
    expect(r.height <= 51).toBe(true);
    expect(
      N.recortar(
        img(10, 10, () => [0, 0, 0]),
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 0, y: 1 },
        ],
      ),
    ).toBeNull();
  });

  it("giro: 4 giros voltam ao original; horário leva o canto superior esquerdo ao superior direito", () => {
    const a = img(5, 3, (x, y) => [x * 10, y * 20, 1]);
    const h = N.girar(a, 1);
    expect([h.width, h.height]).toEqual([3, 5]);
    expect(px(h, 2, 0)).toEqual(px(a, 0, 0));
    expect(px(h, 0, 0)).toEqual(px(a, 0, 2));
    let r = a;
    for (let i = 0; i < 4; i++) r = N.girar(r, 1);
    expect(Array.from(r.data)).toEqual(Array.from(a.data));
    expect(Array.from(N.girar(N.girar(a, 1), -1).data)).toEqual(
      Array.from(a.data),
    );
  });

  it("filtros: cinza, original (cópia) e contraste", () => {
    const a = img(40, 40, (x) => [200 - x, 120, 60]);
    const c = N.filtro(a, "cinza");
    for (let i = 0; i < 40 * 40; i++) {
      expect(c.data[i * 4]).toBe(c.data[i * 4 + 1]);
      expect(c.data[i * 4]).toBe(c.data[i * 4 + 2]);
    }
    expect(Array.from(N.filtro(a, "original").data)).toEqual(
      Array.from(a.data),
    );
    expect(N.filtro(a, "original").data).not.toBe(a.data);
    const fraca = img(40, 40, (x) => [100 + x, 100 + x, 100 + x]);
    const faixa = (i: Img) => {
      let lo = 255;
      let hi = 0;
      for (let k = 0; k < 1600; k++) {
        lo = Math.min(lo, i.data[k * 4] ?? 0);
        hi = Math.max(hi, i.data[k * 4] ?? 0);
      }
      return hi - lo;
    };
    expect(faixa(N.filtro(fraca, "contraste")) > faixa(fraca) * 2).toBe(true);
  });

  it("preto e branco com sombra: o texto escuro continua preto e o papel fica branco", () => {
    const a = img(120, 80, (x, y) => {
      const fundo = 235 - x * 0.6;
      const traco = y >= 38 && y <= 42 && x >= 20 && x <= 100;
      return traco
        ? [fundo * 0.25, fundo * 0.25, fundo * 0.25]
        : [fundo, fundo, fundo];
    });
    const b = N.filtro(a, "pb");
    for (let i = 0; i < 120 * 80; i++)
      expect([0, 255]).toContain(b.data[i * 4]);
    expect(px(b, 60, 40)[0]).toBe(0);
    expect(px(b, 60, 10)[0]).toBe(255);
    expect(px(b, 110, 70)[0]).toBe(255);
    expect(px(b, 5, 70)[0]).toBe(255);
  });

  it("PDF: estrutura, xref com os deslocamentos certos, uma página por imagem e o JPEG intacto", () => {
    const fakeJpeg = (n: number) => {
      const u = new Uint8Array(n);
      u[0] = 0xff;
      u[1] = 0xd8;
      u[n - 2] = 0xff;
      u[n - 1] = 0xd9;
      for (let i = 2; i < n - 2; i++) u[i] = 0x41 + (i % 26);
      return u;
    };
    const pdf = N.gerarPdf([
      { jpeg: fakeJpeg(500), largura: 800, altura: 1000 },
      { jpeg: fakeJpeg(300), largura: 1200, altura: 600 },
    ]);
    const t = Buffer.from(pdf).toString("latin1");
    expect(t.startsWith("%PDF-1.4")).toBe(true);
    expect(t.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(t).toMatch(/\/Count 2/);
    expect((t.match(/\/Type \/Page /g) ?? []).length).toBe(2);
    expect(t).toMatch(/\/MediaBox \[0 0 595 842\]/);
    expect(t).toMatch(/\/MediaBox \[0 0 842 595\]/);
    expect(t).toMatch(/\/Filter \/DCTDecode \/Length 500/);
    const sx = Number(/startxref\n(\d+)/.exec(t)?.[1]);
    expect(t.slice(sx, sx + 4)).toBe("xref");
    const linhas = t.slice(sx).split("\n");
    const total = Number(/^0 (\d+)$/.exec(linhas[1] ?? "")?.[1]);
    expect(total).toBe(1 + 2 + 2 * 3);
    for (let k = 1; k < total; k++) {
      const off = Number((linhas[2 + k] ?? "").slice(0, 10));
      expect(t.slice(off, off + String(k).length + 6)).toBe(k + " 0 obj");
    }
    const ini = t.indexOf("stream\n", t.indexOf("/Length 500")) + 7;
    expect(Array.from(pdf.slice(ini, ini + 500))).toEqual(
      Array.from(fakeJpeg(500)),
    );
    expect(() => N.gerarPdf([])).toThrow(/Sem páginas/);
  });
});
