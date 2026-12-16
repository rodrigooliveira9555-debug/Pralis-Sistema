// Gera dist/producao/dominio.js (window.CicluzProducaoDominio e module.exports) a partir de servidor/shared/src/producao/producao-dominio.ts,
// a fonte única das regras puras da Produção (P-97, entrega 6, parte 2; o site antigo usa a cópia gerada; leva junto as regras do
// Patrimônio e da Ficha que ela usa, as mesmas das cópias producao/patrimonio-dominio.js e producao/ficha-regras.js).
//   node servidor/scripts/gerar-regras-producao.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-producao.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "arquivo gerado dist/producao/dominio.js igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/producao/producao-dominio.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/producao/dominio.js", import.meta.url));

export async function gerarRegrasProducao() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/producao/producao-dominio.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-producao.mjs",
    " * Produção: regras puras (situações, janela, plano da ficha, motor de ciclo, cronograma, estoque, reposição, relatório), escritas uma vez.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzProducaoDominio = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasProducao();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[producao] dist/producao/dominio.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-producao.mjs");
      process.exit(1);
    }
    console.info("[producao] dist/producao/dominio.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[producao] dist/producao/dominio.js gerado");
  }
}
