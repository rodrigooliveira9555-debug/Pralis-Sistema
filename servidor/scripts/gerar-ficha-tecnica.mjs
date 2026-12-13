// Gera a cópia do site das regras da Ficha Técnica (Bloco C, C2) a partir da fonte única em servidor/shared/src/producao:
//   dist/producao/ficha-tecnica.js (window.CicluzFichaTecnica e module.exports) ← ficha-tecnica-regras.ts
// A Produção do site (ordens, cronograma, custo, nutrição) lê a ficha da tabela pela porta producao/fichas-api.js e a passa ao motor
// antigo com fichaParaMotor; o peso bruto e a perda de cocção são as mesmas contas da tela React.
//   node servidor/scripts/gerar-ficha-tecnica.mjs            → grava o arquivo
//   node servidor/scripts/gerar-ficha-tecnica.mjs --conferir → sai com erro se estiver diferente da fonte
// O teste "cópia do site da Ficha Técnica igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const raiz = (caminho) => fileURLToPath(new URL("../../" + caminho, import.meta.url));
const DESTINO = "dist/producao/ficha-tecnica.js";

async function gerar() {
  const r = await build({
    entryPoints: [raiz("servidor/shared/src/producao/ficha-tecnica-regras.ts")],
    // Fixo na raiz do repositório: o comentário com o caminho da fonte não muda com a pasta de onde se roda.
    absWorkingDir: raiz(""),
    bundle: true,
    write: false,
    format: "iife",
    globalName: "fichaTecnica",
    target: "es2020",
    charset: "utf8",
    legalComments: "none",
    logLevel: "silent"
  });
  const codigo = r.outputFiles[0].text.replace(/\r\n/g, "\n").trimEnd();
  return [
    "/*",
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/producao/ficha-tecnica-regras.ts",
    " * Gerar de novo: node servidor/scripts/gerar-ficha-tecnica.mjs",
    " * Ficha Técnica: regras puras (etapas automáticas, peso bruto, perda, a ficha no formato do motor da Produção).",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = fichaTecnica;",
    "  root.CicluzFichaTecnica = fichaTecnica;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const ler = () => {
  try {
    return readFileSync(raiz(DESTINO), "utf8").replace(/\r\n/g, "\n");
  } catch {
    return "";
  }
};

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerar();
  if (process.argv.includes("--conferir")) {
    if (ler() !== novo) {
      console.error(`[ficha-tecnica] ${DESTINO} está diferente da fonte. Rode: node servidor/scripts/gerar-ficha-tecnica.mjs`);
      process.exit(1);
    }
    console.info("[ficha-tecnica] arquivo gerado igual à fonte");
  } else {
    writeFileSync(raiz(DESTINO), novo);
    console.info(`[ficha-tecnica] ${DESTINO} gerado`);
  }
}