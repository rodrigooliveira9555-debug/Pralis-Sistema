// Gera dist/compras/paises.js (window.CicluzPaises e module.exports) a partir de
// servidor/shared/src/paises.ts, a fonte única das lista de países e nacionalidades (o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-regras-paises.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-paises.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "Países: arquivo gerado para o site igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/paises.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/compras/paises.js", import.meta.url));

export async function gerarRegrasPaises() {
  const r = await build({
    entryPoints: [FONTE],
    // Fixo na raiz do repositório: o comentário com o caminho da fonte não muda com a pasta de onde se roda.
    absWorkingDir: fileURLToPath(new URL("../../", import.meta.url)),
    bundle: true,
    write: false,
    format: "iife",
    globalName: "regras",
    target: "es2020",
    charset: "utf8",
    legalComments: "none",
    logLevel: "silent"
  });
  const codigo = r.outputFiles[0].text.replace(/\r\n/g, "\n").trimEnd();
  return [
    "/*",
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/paises.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-paises.mjs",
    " * Países e nacionalidades: a lista com o Brasil primeiro, o gentílico no gênero da pessoa e a bandeira; usados pelos cadastros do site antigo e pelas telas novas.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzPaises = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasPaises();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[paises] dist/compras/paises.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-paises.mjs");
      process.exit(1);
    }
    console.info("[paises] dist/compras/paises.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[paises] dist/compras/paises.js gerado");
  }
}
