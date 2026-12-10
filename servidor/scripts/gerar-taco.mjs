// Gera as cópias do site da Tabela TACO a partir da fonte única em servidor/shared/src/producao (migração, entrega 5, 10/12/2026):
//   dist/producao/taco.js       (window.CicluzTaco e module.exports) ← taco.ts (regras: busca, conferência, CSV)
//   dist/producao/taco-dados.js (window.CicluzTacoOficial)           ← taco-oficial.ts (a TACO oficial, 4ª edição)
//   node servidor/scripts/gerar-taco.mjs            → grava os arquivos
//   node servidor/scripts/gerar-taco.mjs --conferir → sai com erro se algum estiver diferente da fonte
// O teste "arquivos gerados da TACO iguais à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const raiz = (caminho) => fileURLToPath(new URL("../../" + caminho, import.meta.url));

async function empacotar(fonte, globalName) {
  const r = await build({
    entryPoints: [raiz(fonte)],
    // Fixo na raiz do repositório: o comentário com o caminho da fonte não muda com a pasta de onde se roda.
    absWorkingDir: raiz(""),
    bundle: true,
    write: false,
    format: "iife",
    globalName,
    target: "es2020",
    charset: "utf8",
    legalComments: "none",
    logLevel: "silent"
  });
  return r.outputFiles[0].text.replace(/\r\n/g, "\n").trimEnd();
}

export const ALVOS = [
  {
    destino: "dist/producao/taco.js",
    async gerar() {
      const codigo = await empacotar("servidor/shared/src/producao/taco.ts", "taco");
      return [
        "/*",
        " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/producao/taco.ts",
        " * Gerar de novo: node servidor/scripts/gerar-taco.mjs",
        " * Tabela TACO e ingredientes da ficha técnica: regras puras (leitura, busca, conferência e importação do CSV).",
        " */",
        "(function (root) {",
        "  'use strict';",
        codigo,
        "  if (typeof module !== 'undefined' && module.exports) module.exports = taco;",
        "  root.CicluzTaco = taco;",
        "})(typeof window !== 'undefined' ? window : globalThis);",
        ""
      ].join("\n");
    }
  },
  {
    destino: "dist/producao/taco-dados.js",
    async gerar() {
      const codigo = await empacotar("servidor/shared/src/producao/taco-oficial.ts", "tacoOficial");
      return [
        "/*",
        " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/producao/taco-oficial.ts",
        " * Gerar de novo: node servidor/scripts/gerar-taco.mjs",
        " * Tabela Brasileira de Composição de Alimentos — TACO, 4ª edição (NEPA/UNICAMP, 2011): valores por 100 g de parte comestível.",
        " */",
        "(function () {",
        "  'use strict';",
        codigo,
        "  window.CicluzTacoOficial = tacoOficial.TACO_OFICIAL;",
        "})();",
        ""
      ].join("\n");
    }
  }
];

const ler = (destino) => {
  try {
    return readFileSync(raiz(destino), "utf8").replace(/\r\n/g, "\n");
  } catch {
    return "";
  }
};

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  let diferente = false;
  for (const alvo of ALVOS) {
    const novo = await alvo.gerar();
    if (process.argv.includes("--conferir")) {
      if (ler(alvo.destino) !== novo) {
        console.error(`[taco] ${alvo.destino} está diferente da fonte. Rode: node servidor/scripts/gerar-taco.mjs`);
        diferente = true;
      }
    } else {
      writeFileSync(raiz(alvo.destino), novo);
      console.info(`[taco] ${alvo.destino} gerado`);
    }
  }
  if (diferente) process.exit(1);
  if (process.argv.includes("--conferir")) console.info("[taco] arquivos gerados iguais à fonte");
}
