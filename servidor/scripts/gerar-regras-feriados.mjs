// Gera dist/acessos/feriados-dominio.js (window.CicluzFeriadosDominio e module.exports) a partir de
// servidor/shared/src/feriados.ts, a fonte única das regras de Feriados (o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-regras-feriados.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-feriados.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "Feriados: arquivo gerado para o site igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/feriados.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/acessos/feriados-dominio.js", import.meta.url));

export async function gerarRegrasFeriados() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/feriados.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-feriados.mjs",
    " * Feriados da empresa: data real, ativos, o do dia, validação e a separação das escalas, escritos uma vez; usados pelo Caixa, Cadastros e a tela nova.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzFeriadosDominio = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasFeriados();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[feriados] dist/acessos/feriados-dominio.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-feriados.mjs");
      process.exit(1);
    }
    console.info("[feriados] dist/acessos/feriados-dominio.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[feriados] dist/acessos/feriados-dominio.js gerado");
  }
}
