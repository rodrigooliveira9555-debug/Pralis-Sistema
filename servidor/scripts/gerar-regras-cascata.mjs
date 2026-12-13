// Gera dist/producao/estoque-cascata-regras.js (window.CicluzEstoqueCascata e module.exports) a partir de
// servidor/shared/src/estoque-cascata-regras.ts, a fonte única das regras puras do estoque em cascata (Bloco D) (o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-regras-cascata.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-cascata.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "regras da cascata: arquivo gerado para o site igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/estoque-cascata-regras.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/producao/estoque-cascata-regras.js", import.meta.url));

export async function gerarRegrasCascata() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/estoque-cascata-regras.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-cascata.mjs",
    " * Regras puras do estoque em cascata (saldo por nível, transferência, ordem do nível 1, capacidade), escritas uma vez.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzEstoqueCascata = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasCascata();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[cascata] dist/producao/estoque-cascata-regras.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-cascata.mjs");
      process.exit(1);
    }
    console.info("[cascata] dist/producao/estoque-cascata-regras.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[cascata] dist/producao/estoque-cascata-regras.js gerado");
  }
}
