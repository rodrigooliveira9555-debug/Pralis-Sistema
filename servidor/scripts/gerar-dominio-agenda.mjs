// Gera dist/agenda/dominio.js (window.CicluzAgendaDominio e module.exports) a partir de servidor/shared/src/agenda/exibicao.ts, a fonte
// única das regras de exibição da Agenda (Agenda em React, parte A1, 22/12/2026). A regra de negócio (./regras.ts) NÃO entra no arquivo:
// vem do dist/agenda/regras.js já carregado (window.CicluzAgendaRegras ou require('./regras.js')), e o domínio a reexporta com os mesmos
// objetos (uma implementação só, conferida em tests/agenda-dominio.cjs).
//   node servidor/scripts/gerar-dominio-agenda.mjs            → grava o arquivo
//   node servidor/scripts/gerar-dominio-agenda.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/agenda/exibicao.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/agenda/dominio.js", import.meta.url));

// "./regras.ts" vira a regra já carregada no site (a variável R do invólucro), sem copiar o código dela.
const regraDoSite = {
  name: "regra-do-site",
  setup(b) {
    b.onResolve({ filter: /\/regras\.ts$/ }, () => ({ path: "regras", namespace: "regra-do-site" }));
    b.onLoad({ filter: /.*/, namespace: "regra-do-site" }, () => ({ contents: "module.exports = R;", loader: "js" }));
  },
};

export async function gerarDominioAgenda() {
  const r = await build({
    entryPoints: [FONTE],
    absWorkingDir: fileURLToPath(new URL("../../", import.meta.url)),
    bundle: true,
    write: false,
    format: "iife",
    globalName: "exibicao",
    target: "es2020",
    charset: "utf8",
    legalComments: "none",
    logLevel: "silent",
    plugins: [regraDoSite],
  });
  const codigo = r.outputFiles[0].text.replace(/\r\n/g, "\n").trimEnd();
  return [
    "/*",
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/agenda/exibicao.ts",
    " * Gerar de novo: node servidor/scripts/gerar-dominio-agenda.mjs",
    " * Agenda — regras de exibição (listas automáticas, ordem, grupos, calendário, alertas, frases); a regra de negócio vem de regras.js.",
    " */",
    "(function (root) {",
    "  'use strict';",
    "  const R = typeof module !== 'undefined' && module.exports ? require('./regras.js') : root.CicluzAgendaRegras;",
    codigo,
    "  // A regra única (mesmo objeto de função do servidor) e, por cima, as regras de exibição.",
    "  const api = { ...R };",
    "  for (const [k, v] of Object.entries(exibicao)) if (k !== 'default') api[k] = v;",
    "  if (typeof module !== 'undefined' && module.exports) module.exports = api;",
    "  root.CicluzAgendaDominio = api;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    "",
  ].join("\n");
}

const lerDestino = () => {
  try {
    return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n");
  } catch {
    return "";
  }
};

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarDominioAgenda();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[agenda] dist/agenda/dominio.js está diferente da fonte. Rode: node servidor/scripts/gerar-dominio-agenda.mjs");
      process.exit(1);
    }
    console.info("[agenda] dist/agenda/dominio.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[agenda] dist/agenda/dominio.js gerado");
  }
}
