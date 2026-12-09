// Gera dist/scanner-nucleo.js (window.CicluzScannerNucleo e module.exports) a partir de servidor/shared/src/scanner-nucleo.ts, a fonte
// única das regras do escâner de documento (o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-scanner-nucleo.mjs            → grava o arquivo
//   node servidor/scripts/gerar-scanner-nucleo.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "arquivo gerado dist/scanner-nucleo.js igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/scanner-nucleo.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/scanner-nucleo.js", import.meta.url));

export async function gerarScannerNucleo() {
  const r = await build({
    entryPoints: [FONTE],
    // Fixo na raiz do repositório: o comentário com o caminho da fonte não muda com a pasta de onde se roda.
    absWorkingDir: fileURLToPath(new URL("../../", import.meta.url)),
    bundle: true,
    write: false,
    format: "iife",
    globalName: "scannerNucleo",
    target: "es2020",
    charset: "utf8",
    legalComments: "none",
    logLevel: "silent"
  });
  const codigo = r.outputFiles[0].text.replace(/\r\n/g, "\n").trimEnd();
  return [
    "/*",
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/scanner-nucleo.ts",
    " * Gerar de novo: node servidor/scripts/gerar-scanner-nucleo.mjs",
    " * Digitalização de documentos — regras puras, sem DOM: recorte com correção de perspectiva, giro, filtros e PDF (só imagens).",
    " * Tudo acontece neste aparelho: nenhuma imagem sai daqui e não há OCR. Usado por scanner-documento.js.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = scannerNucleo;",
    "  root.CicluzScannerNucleo = scannerNucleo;",
    "})(typeof self !== 'undefined' ? self : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarScannerNucleo();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[scanner-nucleo] dist/scanner-nucleo.js está diferente da fonte. Rode: node servidor/scripts/gerar-scanner-nucleo.mjs");
      process.exit(1);
    }
    console.info("[scanner-nucleo] dist/scanner-nucleo.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[scanner-nucleo] dist/scanner-nucleo.js gerado");
  }
}
