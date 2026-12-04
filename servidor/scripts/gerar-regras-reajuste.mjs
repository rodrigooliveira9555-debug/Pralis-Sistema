// Gera dist/dp/reajuste-regras.js (window.CicluzReajusteRegras e module.exports) a partir de
// servidor/shared/src/dp/reajuste.ts, a fonte única das regras do reajuste coletivo (a tela do site usa a cópia gerada).
//   node servidor/scripts/gerar-regras-reajuste.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-reajuste.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "regras do reajuste: arquivo gerado igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/dp/reajuste.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/dp/reajuste-regras.js", import.meta.url));

export async function gerarRegrasReajuste() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/reajuste.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-reajuste.mjs",
    " * Regras do reajuste coletivo (data repetida, retroativa, redução bloqueada, centavos), escritas uma vez.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzReajusteRegras = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasReajuste();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[reajuste] dist/dp/reajuste-regras.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-reajuste.mjs");
      process.exit(1);
    }
    console.info("[reajuste] dist/dp/reajuste-regras.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[reajuste] dist/dp/reajuste-regras.js gerado");
  }
}
