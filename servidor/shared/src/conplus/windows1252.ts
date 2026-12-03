// O arquivo do Questor vai em Windows-1252 (ANSI). Caractere fora dele é erro, nunca um "?" calado.

/** Marca de ordem de bytes (BOM) no início de um texto UTF-8. */
export const BOM = new RegExp("^" + String.fromCharCode(0xfeff));
/** Acentos soltos depois do normalize("NFD"), para comparar texto sem acento. */
export const ACENTOS = new RegExp("[" + String.fromCharCode(0x300) + "-" + String.fromCharCode(0x36f) + "]", "g");
// 0x80–0x9F do Windows-1252 (o resto de 0x00–0xFF é igual ao Unicode). 0x81, 0x8D, 0x8F, 0x90 e 0x9D não existem.
const ALTOS: Record<number, number> = {
  0x80: 0x20ac,
  0x82: 0x201a,
  0x83: 0x0192,
  0x84: 0x201e,
  0x85: 0x2026,
  0x86: 0x2020,
  0x87: 0x2021,
  0x88: 0x02c6,
  0x89: 0x2030,
  0x8a: 0x0160,
  0x8b: 0x2039,
  0x8c: 0x0152,
  0x8e: 0x017d,
  0x91: 0x2018,
  0x92: 0x2019,
  0x93: 0x201c,
  0x94: 0x201d,
  0x95: 0x2022,
  0x96: 0x2013,
  0x97: 0x2014,
  0x98: 0x02dc,
  0x99: 0x2122,
  0x9a: 0x0161,
  0x9b: 0x203a,
  0x9c: 0x0153,
  0x9e: 0x017e,
  0x9f: 0x0178,
};
const PARA_BYTE = new Map(Object.entries(ALTOS).map(([b, u]) => [u, Number(b)]));

const cabeDireto = (u: number) => u <= 0x7f || (u >= 0xa0 && u <= 0xff);

/** Caracteres do texto que não existem no Windows-1252 (cada um uma vez). */
export function foraDo1252(texto: string): string[] {
  const fora = new Set<string>();
  for (const ch of texto) {
    const u = ch.codePointAt(0) ?? 0;
    if (!cabeDireto(u) && !PARA_BYTE.has(u)) fora.add(ch);
  }
  return [...fora];
}

/** Texto → bytes Windows-1252. Lança erro se houver caractere fora dele (a conferência avisa antes). */
export function paraWindows1252(texto: string): Uint8Array {
  const out: number[] = [];
  for (const ch of texto) {
    const u = ch.codePointAt(0) ?? 0;
    if (cabeDireto(u)) out.push(u);
    else {
      const b = PARA_BYTE.get(u);
      if (b === undefined) throw new Error("Caractere fora do Windows-1252: " + ch);
      out.push(b);
    }
  }
  return Uint8Array.from(out);
}

export type TextoLido = {
  texto: string;
  codificacao: "UTF-8" | "Windows-1252" | "ASCII";
};

/** Bytes → texto. UTF-8 válido com acento é lido como UTF-8 (a tela avisa: o Questor espera Windows-1252); senão, Windows-1252. */
export function lerBytes(bytes: Uint8Array): TextoLido {
  const alto = bytes.some((x) => x > 0x7f);
  if (alto) {
    try {
      return {
        texto: new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(BOM, ""),
        codificacao: "UTF-8",
      };
    } catch {
      // não é UTF-8: segue como Windows-1252
    }
  }
  let texto = "";
  for (const x of bytes) texto += String.fromCharCode(ALTOS[x] ?? x);
  return { texto, codificacao: alto ? "Windows-1252" : "ASCII" };
}
