// Gera dist/dp/cargos-regras.js (window.CicluzCargosRegras e module.exports) a partir de
// servidor/shared/src/dp/cargos.ts, a fonte única das regras do cadastro de cargos (a tela do site usa a cópia gerada).
//   node servidor/scripts/gerar-regras-cargos.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-cargos.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "arquivo gerado dist/dp/cargos-regras.js igual à fonte" (dp-cargos.test.ts) roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/dp/cargos.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/dp/cargos-regras.js", import.meta.url));

export async function gerarRegrasCargos() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/dp/cargos.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-cargos.mjs",
    " * Regras do cadastro de cargos (novo no fim, desativar sem mudar a posição, nome repetido), escritas uma vez.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzCargosRegras = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasCargos();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[cargos] dist/dp/cargos-regras.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-cargos.mjs");
      process.exit(1);
    }
    console.info("[cargos] dist/dp/cargos-regras.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[cargos] dist/dp/cargos-regras.js gerado");
  }
}
