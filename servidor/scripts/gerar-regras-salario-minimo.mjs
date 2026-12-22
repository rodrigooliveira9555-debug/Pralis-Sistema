// Gera dist/acessos/salario-minimo-dominio.js (window.CicluzSalarioMinimoDominio e module.exports) a partir de
// servidor/shared/src/salario-minimo.ts, a fonte única das regras do Salário Mínimo Vigente (o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-regras-salario-minimo.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-salario-minimo.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "Salário Mínimo: arquivo gerado para o site igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/salario-minimo.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/acessos/salario-minimo-dominio.js", import.meta.url));

export async function gerarRegrasSalarioMinimo() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/salario-minimo.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-salario-minimo.mjs",
    " * Salário Mínimo Vigente: validar, o vigente do dia, o alerta do fim previsto e percentual ↔ valor, escritos uma vez; usados pelo contrato do site antigo e pela tela nova.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzSalarioMinimoDominio = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasSalarioMinimo();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[salario-minimo] dist/acessos/salario-minimo-dominio.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-salario-minimo.mjs");
      process.exit(1);
    }
    console.info("[salario-minimo] dist/acessos/salario-minimo-dominio.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[salario-minimo] dist/acessos/salario-minimo-dominio.js gerado");
  }
}
