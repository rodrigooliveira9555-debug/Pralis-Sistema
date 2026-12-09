/*
 * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/scanner-nucleo.ts
 * Gerar de novo: node servidor/scripts/gerar-scanner-nucleo.mjs
 * Digitalização de documentos — regras puras, sem DOM: recorte com correção de perspectiva, giro, filtros e PDF (só imagens).
 * Tudo acontece neste aparelho: nenhuma imagem sai daqui e não há OCR. Usado por scanner-documento.js.
 */
(function (root) {
  'use strict';
"use strict";
var scannerNucleo = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // servidor/shared/src/scanner-nucleo.ts
  var scanner_nucleo_exports = {};
  __export(scanner_nucleo_exports, {
    FILTROS: () => FILTROS,
    filtro: () => filtro,
    gerarPdf: () => gerarPdf,
    girar: () => girar,
    homografia: () => homografia,
    novaImagem: () => novaImagem,
    quadValido: () => quadValido,
    recortar: () => recortar,
    resolver: () => resolver
  });
  var em = (lista, i) => lista[i] ?? 0;
  var novaImagem = (w, h) => ({
    width: w,
    height: h,
    data: new Uint8ClampedArray(w * h * 4)
  });
  var dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function resolver(A, b) {
    const n = b.length;
    const L = n + 1;
    const M = new Float64Array(n * L);
    for (let i = 0; i < n; i++) {
      const linha = A[i] ?? [];
      for (let k = 0; k < n; k++) M[i * L + k] = em(linha, k);
      M[i * L + n] = em(b, i);
    }
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++)
        if (Math.abs(em(M, r * L + c)) > Math.abs(em(M, p * L + c))) p = r;
      if (Math.abs(em(M, p * L + c)) < 1e-12) return null;
      for (let k = 0; k <= n; k++) {
        const t = em(M, c * L + k);
        M[c * L + k] = em(M, p * L + k);
        M[p * L + k] = t;
      }
      for (let r = c + 1; r < n; r++) {
        const f = em(M, r * L + c) / em(M, c * L + c);
        for (let k = c; k <= n; k++)
          M[r * L + k] = em(M, r * L + k) - f * em(M, c * L + k);
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let s = em(M, r * L + n);
      for (let k = r + 1; k < n; k++) s -= em(M, r * L + k) * em(x, k);
      x[r] = s / em(M, r * L + r);
    }
    return x;
  }
  function homografia(W, H, quad) {
    const pares = [
      [0, 0, quad[0]],
      [W, 0, quad[1]],
      [W, H, quad[2]],
      [0, H, quad[3]]
    ];
    const A = [];
    const b = [];
    for (const [x, y, { x: u, y: v }] of pares) {
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
      b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
      b.push(v);
    }
    return resolver(A, b);
  }
  var ehPonto = (p) => typeof p === "object" && p !== null && Number.isFinite(p.x) && Number.isFinite(p.y);
  function quadValido(q) {
    if (!Array.isArray(q) || q.length !== 4 || q.some((p) => !ehPonto(p)))
      return false;
    const pts = q;
    let sinal = 0;
    for (let i = 0; i < 4; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 4];
      const c = pts[(i + 2) % 4];
      if (!a || !b || !c) return false;
      const z = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      if (Math.abs(z) < 1e-6) return false;
      if (sinal === 0) sinal = Math.sign(z);
      else if (Math.sign(z) !== sinal) return false;
    }
    return true;
  }
  function recortar(img, quad, maxLado = 2200) {
    if (!quadValido(quad)) return null;
    let W = Math.round((dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2);
    let H = Math.round((dist(quad[0], quad[3]) + dist(quad[1], quad[2])) / 2);
    if (W < 8 || H < 8) return null;
    const k = Math.min(1, maxLado / Math.max(W, H));
    W = Math.max(8, Math.round(W * k));
    H = Math.max(8, Math.round(H * k));
    const h = homografia(W, H, quad);
    if (!h) return null;
    const [h0 = 0, h1 = 0, h2 = 0, h3 = 0, h4 = 0, h5 = 0, h6 = 0, h7 = 0] = h;
    const out = novaImagem(W, H);
    const s = img.data;
    const sw = img.width;
    const sh = img.height;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const d = h6 * px + h7 * py + 1;
        const u = (h0 * px + h1 * py + h2) / d - 0.5;
        const v = (h3 * px + h4 * py + h5) / d - 0.5;
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);
        const fx = u - x0;
        const fy = v - y0;
        const o = (y * W + x) * 4;
        for (let c = 0; c < 4; c++) {
          const g = (xx, yy) => em(
            s,
            (Math.min(sh - 1, Math.max(0, yy)) * sw + Math.min(sw - 1, Math.max(0, xx))) * 4 + c
          );
          out.data[o + c] = (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
        }
      }
    }
    return out;
  }
  function girar(img, sentido) {
    const { width: w, height: h } = img;
    const out = novaImagem(h, w);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const nx = sentido > 0 ? h - 1 - y : y;
        const ny = sentido > 0 ? x : w - 1 - x;
        const a = (y * w + x) * 4;
        const b = (ny * h + nx) * 4;
        out.data[b] = em(img.data, a);
        out.data[b + 1] = em(img.data, a + 1);
        out.data[b + 2] = em(img.data, a + 2);
        out.data[b + 3] = em(img.data, a + 3);
      }
    return out;
  }
  var FILTROS = [
    ["original", "Original"],
    ["cinza", "Tons de cinza"],
    ["pb", "Preto e branco"],
    ["contraste", "Mais contraste"]
  ];
  var luma = (d, i) => 0.299 * em(d, i) + 0.587 * em(d, i + 1) + 0.114 * em(d, i + 2);
  function limites(img) {
    const hist = new Array(256).fill(0);
    const n = img.width * img.height;
    for (let i = 0; i < n; i++) {
      const v = Math.round(luma(img.data, i * 4));
      hist[v] = em(hist, v) + 1;
    }
    let ac = 0;
    let lo = 0;
    let hi = 255;
    for (let v = 0; v < 256; v++) {
      ac += em(hist, v);
      if (ac >= n * 0.01) {
        lo = v;
        break;
      }
    }
    ac = 0;
    for (let v = 255; v >= 0; v--) {
      ac += em(hist, v);
      if (ac >= n * 0.01) {
        hi = v;
        break;
      }
    }
    return hi - lo < 16 ? [0, 255] : [lo, hi];
  }
  function filtro(img, id) {
    const out = {
      width: img.width,
      height: img.height,
      data: new Uint8ClampedArray(img.data)
    };
    const d = out.data;
    const n = img.width * img.height;
    if (id === "cinza") {
      for (let i = 0; i < n; i++) {
        const y = luma(d, i * 4);
        d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = y;
      }
    } else if (id === "contraste") {
      const [lo, hi] = limites(img);
      const f = 255 / (hi - lo);
      for (let i = 0; i < n; i++)
        for (let c = 0; c < 3; c++) d[i * 4 + c] = (em(d, i * 4 + c) - lo) * f;
    } else if (id === "pb") {
      const w = img.width;
      const h = img.height;
      const I = new Float64Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) {
        let lin = 0;
        for (let x = 0; x < w; x++) {
          lin += luma(img.data, (y * w + x) * 4);
          I[(y + 1) * (w + 1) + x + 1] = em(I, y * (w + 1) + x + 1) + lin;
        }
      }
      const r = Math.max(8, Math.round(Math.min(w, h) / 24));
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const x0 = Math.max(0, x - r);
          const x1 = Math.min(w, x + r + 1);
          const y0 = Math.max(0, y - r);
          const y1 = Math.min(h, y + r + 1);
          const soma = em(I, y1 * (w + 1) + x1) - em(I, y0 * (w + 1) + x1) - em(I, y1 * (w + 1) + x0) + em(I, y0 * (w + 1) + x0);
          const media = soma / ((x1 - x0) * (y1 - y0));
          const v = luma(img.data, (y * w + x) * 4) > media * 0.9 ? 255 : 0;
          const o = (y * w + x) * 4;
          d[o] = d[o + 1] = d[o + 2] = v;
        }
    }
    return out;
  }
  var A4 = [595, 842];
  var enc = (s) => {
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
    return u;
  };
  var num = (n) => String(Math.round(n * 100) / 100);
  function gerarPdf(paginas) {
    if (!Array.isArray(paginas) || !paginas.length)
      throw new Error("Sem páginas para gerar o PDF.");
    const partes = [];
    const offs = [];
    let pos = 0;
    const put = (x) => {
      const u = typeof x === "string" ? enc(x) : x;
      partes.push(u);
      pos += u.length;
    };
    const obj = (n, corpo) => {
      offs[n] = pos;
      put(n + " 0 obj\n");
      put(corpo);
      put("\nendobj\n");
    };
    put("%PDF-1.4\n%âãÏÓ\n");
    const total = 2 + paginas.length * 3;
    const kids = [];
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    paginas.forEach((_p, i) => {
      kids.push(3 + i * 3 + " 0 R");
    });
    obj(
      2,
      "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + paginas.length + " >>"
    );
    paginas.forEach((p, i) => {
      const pg = 3 + i * 3;
      const ct = pg + 1;
      const im = pg + 2;
      const [pw, ph] = p.largura > p.altura ? [A4[1], A4[0]] : A4;
      const k = Math.min(pw / p.largura, ph / p.altura);
      const w = p.largura * k;
      const h = p.altura * k;
      const x = (pw - w) / 2;
      const y = (ph - h) / 2;
      obj(
        pg,
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw + " " + ph + "] /Resources << /XObject << /Im0 " + im + " 0 R >> >> /Contents " + ct + " 0 R >>"
      );
      const fluxo = "q " + num(w) + " 0 0 " + num(h) + " " + num(x) + " " + num(y) + " cm /Im0 Do Q";
      obj(
        ct,
        "<< /Length " + fluxo.length + " >>\nstream\n" + fluxo + "\nendstream"
      );
      offs[im] = pos;
      put(im + " 0 obj\n");
      put(
        "<< /Type /XObject /Subtype /Image /Width " + p.largura + " /Height " + p.altura + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.jpeg.length + " >>\nstream\n"
      );
      put(p.jpeg);
      put("\nendstream\nendobj\n");
    });
    const xref = pos;
    let t = "xref\n0 " + (total + 1) + "\n0000000000 65535 f \n";
    for (let n = 1; n <= total; n++)
      t += String(offs[n]).padStart(10, "0") + " 00000 n \n";
    put(
      t + "trailer\n<< /Size " + (total + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n"
    );
    const saida = new Uint8Array(pos);
    let o = 0;
    partes.forEach((u) => {
      saida.set(u, o);
      o += u.length;
    });
    return saida;
  }
  return __toCommonJS(scanner_nucleo_exports);
})();
  if (typeof module !== 'undefined' && module.exports) module.exports = scannerNucleo;
  root.CicluzScannerNucleo = scannerNucleo;
})(typeof self !== 'undefined' ? self : globalThis);
