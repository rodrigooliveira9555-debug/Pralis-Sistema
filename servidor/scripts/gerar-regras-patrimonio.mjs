// Gera dist/producao/patrimonio-dominio.js (window.CicluzPatrimonioDominio e module.exports) a partir de
// servidor/shared/src/patrimonio-dominio.ts, a fonte única das regras puras do cadastro de patrimônio (o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-regras-patrimonio.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-patrimonio.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "arquivo gerado dist/producao/patrimonio-dominio.js igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/patrimonio-dominio.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/producao/patrimonio-dominio.js", import.meta.url));

export async function gerarRegrasPatrimonio() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/patrimonio-dominio.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-patrimonio.mjs",
    " * RET - Patrimônios: regras puras do cadastro (listas, normalização, validação por etapa, ciclos de produção), escritas uma vez.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzPatrimonioDominio = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasPatrimonio();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[patrimonio] dist/producao/patrimonio-dominio.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-patrimonio.mjs");
      process.exit(1);
    }
    console.info("[patrimonio] dist/producao/patrimonio-dominio.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[patrimonio] dist/producao/patrimonio-dominio.js gerado");
  }
}
