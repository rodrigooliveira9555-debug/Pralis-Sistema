// Digitalização de documentos — regras puras, sem DOM (18/11/2026). Usadas pelo escâner do site antigo (dist/scanner-documento.js)
// e pelo das telas novas (telas/src/componentes/EscanerDocumento.tsx).
// Trabalham sobre objetos { data: Uint8ClampedArray (RGBA), width, height }, o mesmo formato do ImageData do navegador.
// Tudo acontece neste aparelho: nenhuma imagem sai daqui, não há OCR e o conteúdo do documento nunca é reescrito;
// só recorte/correção de perspectiva escolhidos pelo usuário, giro, tons e contraste.
// O site antigo usa a cópia gerada dist/scanner-nucleo.js (window.CicluzScannerNucleo e module.exports), gerada por
// servidor/scripts/gerar-scanner-nucleo.mjs. Não edite o gerado; edite aqui e gere de novo. Testado em tests/scanner-nucleo.cjs
// (contra a cópia gerada) e em servidor/tests/unidade/scanner-nucleo.test.ts.
//
// Porte de JavaScript para TypeScript (09/12/2026) sem mudar o resultado: mesmas imagens e mesmo PDF, byte a byte, para a mesma entrada.

/** Imagem RGBA no formato do ImageData do navegador. */
export interface Imagem {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
}
/** Ponto em pixels da imagem de origem. */
export interface Ponto {
  x: number;
  y: number;
}
/** Os 4 cantos do recorte, nesta ordem: superior esquerdo, superior direito, inferior direito, inferior esquerdo. */
export type Quadrilatero = readonly [Ponto, Ponto, Ponto, Ponto];
/** Página do PDF: o JPEG pronto e o seu tamanho em pixels. */
export interface PaginaPdf {
  jpeg: Uint8Array;
  largura: number;
  altura: number;
}
export type IdFiltro = "original" | "cinza" | "pb" | "contraste";

/** Leitura de lista de números que sempre tem o índice pedido (imagens e tabelas montadas aqui). */
const em = (lista: ArrayLike<number | undefined>, i: number): number =>
  lista[i] ?? 0;

export const novaImagem = (w: number, h: number): Imagem => ({
  width: w,
  height: h,
  data: new Uint8ClampedArray(w * h * 4),
});
const dist = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Resolve o sistema linear n×n (eliminação de Gauss com pivô); devolve null se for singular. */
export function resolver(
  A: readonly (readonly number[])[],
  b: readonly number[],
): number[] | null {
  const n = b.length;
  const L = n + 1;
  // Matriz aumentada [A | b], linha a linha (Float64Array guarda os mesmos números do JavaScript, sem arredondar).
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
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = em(M, r * L + n);
    for (let k = r + 1; k < n; k++) s -= em(M, r * L + k) * em(x, k);
    x[r] = s / em(M, r * L + r);
  }
  return x;
}

/** Homografia que leva o retângulo de saída (0,0)(W,0)(W,H)(0,H) aos 4 cantos de origem [tl, tr, br, bl]. */
export function homografia(
  W: number,
  H: number,
  quad: Quadrilatero,
): number[] | null {
  const pares: readonly (readonly [number, number, Ponto])[] = [
    [0, 0, quad[0]],
    [W, 0, quad[1]],
    [W, H, quad[2]],
    [0, H, quad[3]],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  for (const [x, y, { x: u, y: v }] of pares) {
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return resolver(A, b);
}

const ehPonto = (p: unknown): p is Ponto =>
  typeof p === "object" &&
  p !== null &&
  Number.isFinite((p as { x?: unknown }).x) &&
  Number.isFinite((p as { y?: unknown }).y);

/** Quadrilátero válido: 4 pontos, convexo e com área; evita recortes impossíveis. */
export function quadValido(q: unknown): q is Quadrilatero {
  if (!Array.isArray(q) || q.length !== 4 || q.some((p) => !ehPonto(p)))
    return false;
  const pts = q as Ponto[];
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

/**
 * Recorta o quadrilátero [tl, tr, br, bl] (em pixels da origem) e o endireita num retângulo: recorte comum
 * quando os 4 cantos formam um retângulo, correção de perspectiva quando não. maxLado limita o tamanho da saída.
 */
export function recortar(
  img: Imagem,
  quad: readonly Ponto[],
  maxLado = 2200,
): Imagem | null {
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
        const g = (xx: number, yy: number): number =>
          em(
            s,
            (Math.min(sh - 1, Math.max(0, yy)) * sw +
              Math.min(sw - 1, Math.max(0, xx))) *
              4 +
              c,
          );
        out.data[o + c] =
          (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) +
          (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
      }
    }
  }
  return out;
}

/** Gira em 90°: sentido 1 = horário, -1 = anti-horário. */
export function girar(img: Imagem, sentido: number): Imagem {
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

/* ---------- Ajustes de imagem ---------- */
export const FILTROS: readonly (readonly [IdFiltro, string])[] = [
  ["original", "Original"],
  ["cinza", "Tons de cinza"],
  ["pb", "Preto e branco"],
  ["contraste", "Mais contraste"],
];
const luma = (d: Uint8ClampedArray, i: number): number =>
  0.299 * em(d, i) + 0.587 * em(d, i + 1) + 0.114 * em(d, i + 2);
/** Limites (percentis 1% e 99%) do brilho, para esticar o contraste sem estourar. */
function limites(img: Imagem): readonly [number, number] {
  const hist = new Array<number>(256).fill(0);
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
/** Aplica um dos FILTROS numa cópia da imagem (a original não muda). Filtro desconhecido ou "original": cópia igual. */
export function filtro(img: Imagem, id: string): Imagem {
  const out: Imagem = {
    width: img.width,
    height: img.height,
    data: new Uint8ClampedArray(img.data),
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
    // Limiar local (média da vizinhança), que aguenta sombra e iluminação desigual de uma foto de papel.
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
        const soma =
          em(I, y1 * (w + 1) + x1) -
          em(I, y0 * (w + 1) + x1) -
          em(I, y1 * (w + 1) + x0) +
          em(I, y0 * (w + 1) + x0);
        const media = soma / ((x1 - x0) * (y1 - y0));
        const v = luma(img.data, (y * w + x) * 4) > media * 0.9 ? 255 : 0;
        const o = (y * w + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
      }
  }
  return out;
}

/* ---------- PDF ---------- */
const A4 = [595, 842] as const;
const enc = (s: string): Uint8Array => {
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
  return u;
};
const num = (n: number): string => String(Math.round(n * 100) / 100);
/**
 * Monta um PDF só com as imagens, uma por página (A4 em pé ou deitado, conforme a imagem), sem recompressão:
 * paginas = [{ jpeg: Uint8Array, largura, altura }]. Devolve Uint8Array.
 */
export function gerarPdf(
  paginas: readonly PaginaPdf[],
): Uint8Array<ArrayBuffer> {
  if (!Array.isArray(paginas) || !paginas.length)
    throw new Error("Sem páginas para gerar o PDF.");
  const partes: Uint8Array[] = [];
  const offs: number[] = [];
  let pos = 0;
  const put = (x: string | Uint8Array): void => {
    const u = typeof x === "string" ? enc(x) : x;
    partes.push(u);
    pos += u.length;
  };
  const obj = (n: number, corpo: string): void => {
    offs[n] = pos;
    put(n + " 0 obj\n");
    put(corpo);
    put("\nendobj\n");
  };
  put("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const total = 2 + paginas.length * 3;
  const kids: string[] = [];
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  paginas.forEach((_p, i) => {
    kids.push(3 + i * 3 + " 0 R");
  });
  obj(
    2,
    "<< /Type /Pages /Kids [" +
      kids.join(" ") +
      "] /Count " +
      paginas.length +
      " >>",
  );
  paginas.forEach((p, i) => {
    const pg = 3 + i * 3;
    const ct = pg + 1;
    const im = pg + 2;
    const [pw, ph]: readonly [number, number] =
      p.largura > p.altura ? [A4[1], A4[0]] : A4;
    const k = Math.min(pw / p.largura, ph / p.altura);
    const w = p.largura * k;
    const h = p.altura * k;
    const x = (pw - w) / 2;
    const y = (ph - h) / 2;
    obj(
      pg,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
        pw +
        " " +
        ph +
        "] /Resources << /XObject << /Im0 " +
        im +
        " 0 R >> >> /Contents " +
        ct +
        " 0 R >>",
    );
    const fluxo =
      "q " +
      num(w) +
      " 0 0 " +
      num(h) +
      " " +
      num(x) +
      " " +
      num(y) +
      " cm /Im0 Do Q";
    obj(
      ct,
      "<< /Length " + fluxo.length + " >>\nstream\n" + fluxo + "\nendstream",
    );
    offs[im] = pos;
    put(im + " 0 obj\n");
    put(
      "<< /Type /XObject /Subtype /Image /Width " +
        p.largura +
        " /Height " +
        p.altura +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
        p.jpeg.length +
        " >>\nstream\n",
    );
    put(p.jpeg);
    put("\nendstream\nendobj\n");
  });
  const xref = pos;
  let t = "xref\n0 " + (total + 1) + "\n0000000000 65535 f \n";
  for (let n = 1; n <= total; n++)
    t += String(offs[n]).padStart(10, "0") + " 00000 n \n";
  put(
    t +
      "trailer\n<< /Size " +
      (total + 1) +
      " /Root 1 0 R >>\nstartxref\n" +
      xref +
      "\n%%EOF\n",
  );
  const saida = new Uint8Array(pos);
  let o = 0;
  partes.forEach((u) => {
    saida.set(u, o);
    o += u.length;
  });
  return saida;
}
