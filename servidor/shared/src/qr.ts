// Gerador de QR Code local (sem biblioteca e sem rede), 17/11/2026. Modo bytes (UTF-8), correção de erro M, versões 1 a 6
// (até 106 bytes). Serve à etiqueta patrimonial: o conteúdo é só um identificador interno.
// Uso: matriz(texto) → matriz de booleanos (true = módulo escuro); svg(texto) → texto SVG.
// O site antigo usa a cópia gerada dist/qr.js (window.CicluzQR e module.exports), gerada por servidor/scripts/gerar-qr.mjs.
// Não edite o gerado; edite aqui e gere de novo. Testado em tests/qr.cjs (contra a cópia gerada, com a leitura por decodificador
// independente conferida à parte) e em servidor/tests/unidade/qr.test.ts.
//
// Porte de JavaScript para TypeScript (09/12/2026) sem mudar o resultado: mesma matriz e mesmo SVG, byte a byte, para o mesmo texto.

/** Por versão, correção M: palavras de dados no total, palavras de correção por bloco, blocos, posições dos alinhamentos. */
interface Versao { dados: number; ec: number; blocos: number; alinha: readonly number[] }

/** Resultado completo: a matriz, a versão (1 a 6) e a máscara escolhida (0 a 7). */
export interface QrMontado { matriz: boolean[][]; versao: number; mascara: number }
/** Opções do SVG: cor dos módulos escuros e tamanho de cada módulo. */
export interface OpcoesSvg { cor?: string | undefined; modulo?: number | undefined }

const VERSOES: readonly Versao[] = [
  { dados: 16, ec: 10, blocos: 1, alinha: [] },
  { dados: 28, ec: 16, blocos: 1, alinha: [6, 18] },
  { dados: 44, ec: 26, blocos: 1, alinha: [6, 22] },
  { dados: 64, ec: 18, blocos: 2, alinha: [6, 26] },
  { dados: 86, ec: 24, blocos: 2, alinha: [6, 30] },
  { dados: 108, ec: 16, blocos: 4, alinha: [6, 34] },
];
function versao(v: number): Versao {
  const V = VERSOES[v - 1];
  if (!V) throw new Error("Versão de QR fora do intervalo: " + v);
  return V;
}
const maxBytes = (v: number): number => versao(v).dados - 2; // 4 bits do modo + 8 do tamanho + terminador cabem em 2 palavras

/** Leitura de lista de números que sempre tem o índice pedido (tabelas e blocos montados aqui). */
const em = (lista: readonly number[], i: number): number => lista[i] ?? 0;
/** Leitura e escrita na matriz (linha y, coluna x). */
const ler = (g: readonly (readonly boolean[])[], x: number, y: number): boolean => g[y]?.[x] === true;
const gravar = (g: boolean[][], x: number, y: number, valor: boolean): void => { const linha = g[y]; if (linha) linha[x] = valor; };

/* ---- Corpo de Galois GF(256), polinômio 0x11D ---- */
const EXP: number[] = [];
const LOG: number[] = [];
(function () {
  let x = 1;
  for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = em(EXP, i - 255);
})();
const mul = (a: number, b: number): number => (a === 0 || b === 0 ? 0 : em(EXP, em(LOG, a) + em(LOG, b)));
function divisor(grau: number): number[] {
  const r: number[] = new Array<number>(grau).fill(0); r[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i++) {
    for (let j = 0; j < grau; j++) { r[j] = mul(em(r, j), raiz); if (j + 1 < grau) r[j] = em(r, j) ^ em(r, j + 1); }
    raiz = mul(raiz, 2);
  }
  return r;
}
function resto(dados: readonly number[], div: readonly number[]): number[] {
  const r: number[] = new Array<number>(div.length).fill(0);
  for (const b of dados) { const f = b ^ (r.shift() ?? 0); r.push(0); div.forEach((c, i) => { r[i] = em(r, i) ^ mul(c, f); }); }
  return r;
}

/* ---- Bytes do texto em UTF-8 ---- */
function bytesDe(texto: string): number[] {
  return Array.from(new TextEncoder().encode(texto));
}

/* ---- Palavras de código: dados + correção, intercaladas ---- */
function palavras(bytes: readonly number[], v: number): number[] {
  const V = versao(v);
  const bits: number[] = [];
  const poe = (valor: number, n: number): void => { for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1); };
  poe(4, 4); poe(bytes.length, 8); bytes.forEach((b) => poe(b, 8));
  const capacidade = V.dados * 8;
  poe(0, Math.min(4, capacidade - bits.length));
  while (bits.length % 8) bits.push(0);
  const dados: number[] = [];
  for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; dados.length < V.dados; pad ^= 0xec ^ 0x11) dados.push(pad);
  const por = V.dados / V.blocos; // todas as versões usadas têm blocos do mesmo tamanho
  const div = divisor(V.ec);
  const blocosD: number[][] = []; const blocosE: number[][] = [];
  for (let b = 0; b < V.blocos; b++) { const d = dados.slice(b * por, (b + 1) * por); blocosD.push(d); blocosE.push(resto(d, div)); }
  const saida: number[] = [];
  for (let i = 0; i < por; i++) blocosD.forEach((d) => saida.push(em(d, i)));
  for (let i = 0; i < V.ec; i++) blocosE.forEach((e) => saida.push(em(e, i)));
  return saida;
}

/* ---- Máscaras (0 a 7): true = inverte o módulo ---- */
function inverte(mascara: number, x: number, y: number): boolean {
  switch (mascara) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return ((((x * y) % 2) + ((x * y) % 3)) % 2) === 0;
    case 7: return ((((x + y) % 2) + ((x * y) % 3)) % 2) === 0;
    default: throw new Error("Máscara de QR fora do intervalo: " + mascara);
  }
}

/* ---- Matriz ---- */
export function montar(texto: unknown): QrMontado {
  const bytes = bytesDe(String(texto));
  let v = 1;
  while (v <= 6 && bytes.length > maxBytes(v)) v++;
  if (v > 6) throw new Error("Texto longo demais para o QR local (máximo " + maxBytes(6) + " bytes).");
  const n = 17 + 4 * v;
  const m: boolean[][] = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const fn: boolean[][] = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const poe = (x: number, y: number, escuro: boolean): void => {
    if (x >= 0 && x < n && y >= 0 && y < n) { gravar(m, x, y, escuro); gravar(fn, x, y, true); }
  };
  // Temporização
  for (let i = 0; i < n; i++) { poe(6, i, i % 2 === 0); poe(i, 6, i % 2 === 0); }
  // Localizadores com separador
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]] as const) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); poe(cx + dx, cy + dy, d !== 2 && d !== 4); }
  }
  // Alinhamentos
  const A = versao(v).alinha;
  for (let i = 0; i < A.length; i++) for (let j = 0; j < A.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === A.length - 1) || (i === A.length - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poe(em(A, i) + dx, em(A, j) + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Reserva a área dos bits de formato e o módulo escuro (os bits entram depois, com a máscara escolhida)
  const formato = (mascara: number): void => {
    const dado = (0 << 3) | mascara; // correção M = 00
    let r = dado; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const bits = ((dado << 10) | r) ^ 0x5412;
    const b = (i: number): boolean => ((bits >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) poe(8, i, b(i));
    poe(8, 7, b(6)); poe(8, 8, b(7)); poe(7, 8, b(8));
    for (let i = 9; i < 15; i++) poe(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) poe(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) poe(8, n - 15 + i, b(i));
    poe(8, n - 8, true);
  };
  formato(0);
  // Palavras de código no zigue-zague
  const cod = palavras(bytes, v);
  let k = 0;
  for (let dir = n - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    for (let vert = 0; vert < n; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = dir - j; const sobe = ((dir + 1) & 2) === 0; const y = sobe ? n - 1 - vert : vert;
        if (!ler(fn, x, y) && k < cod.length * 8) { gravar(m, x, y, ((em(cod, k >>> 3) >>> (7 - (k & 7))) & 1) !== 0); k++; }
      }
    }
  }
  // Máscaras: escolhe a de menor penalidade
  const aplica = (mascara: number): void => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!ler(fn, x, y) && inverte(mascara, x, y)) gravar(m, x, y, !ler(m, x, y));
  };
  const penalidade = (): number => {
    let p = 0;
    for (let t = 0; t < 2; t++) {
      for (let a = 0; a < n; a++) {
        let corrida = 1; let seq = "";
        for (let b = 0; b < n; b++) {
          const c = t === 0 ? ler(m, b, a) : ler(m, a, b);
          seq += c ? "1" : "0";
          if (b > 0) { const ant = t === 0 ? ler(m, b - 1, a) : ler(m, a, b - 1); if (c === ant) { corrida++; if (corrida === 5) p += 3; else if (corrida > 5) p++; } else corrida = 1; }
        }
        for (const padrao of ["00001011101", "10111010000"]) { let i = seq.indexOf(padrao); while (i >= 0) { p += 40; i = seq.indexOf(padrao, i + 1); } }
      }
    }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
      const c = ler(m, x, y); if (c === ler(m, x + 1, y) && c === ler(m, x, y + 1) && c === ler(m, x + 1, y + 1)) p += 3;
    }
    let escuros = 0; for (const l of m) for (const c of l) if (c) escuros++;
    p += 10 * Math.floor(Math.abs(escuros * 20 - n * n * 10) / (n * n));
    return p;
  };
  let melhor = 0; let menor = Infinity;
  for (let mk = 0; mk < 8; mk++) { aplica(mk); formato(mk); const p = penalidade(); if (p < menor) { menor = p; melhor = mk; } formato(mk); aplica(mk); }
  aplica(melhor); formato(melhor);
  return { matriz: m, versao: v, mascara: melhor };
}

export const matriz = (texto: unknown): boolean[][] => montar(texto).matriz;

/** SVG com a zona de silêncio de 4 módulos; escuro = a cor passada (preto se nada for passado). */
export function svg(texto: unknown, { cor = "#000", modulo = 1 }: OpcoesSvg = {}): string {
  const m = matriz(texto); const n = m.length; const q = 4;
  let d = "";
  m.forEach((l, y) => l.forEach((c, x) => { if (c) d += "M" + (x + q) + " " + (y + q) + "h1v1h-1z"; }));
  const t = (n + 2 * q) * modulo;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 2 * q) + " " + (n + 2 * q) + '" width="' + t + '" height="' + t +
    '" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="100%" height="100%" fill="#fff"/><path d="' + d +
    '" fill="' + cor + '"/></svg>';
}

/** Maior texto aceito, em bytes UTF-8 (versão 6). */
export const MAX_BYTES = maxBytes(6);
