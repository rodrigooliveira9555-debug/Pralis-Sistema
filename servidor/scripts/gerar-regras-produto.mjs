// Gera dist/compras/produto-regras.js (window.CicluzProdutoRegras), produto-fiscal.js (window.CicluzProdutoFiscal) e produto-importacao.js (window.CicluzProdutoImportacao),
// e também module.exports para os testes em Node, a partir de servidor/shared/src/produto/regras.ts e fiscal.ts: a fonte única
// das regras do cadastro de produtos (a tela nova em React importa a fonte; o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-regras-produto.mjs            → grava os arquivos
//   node servidor/scripts/gerar-regras-produto.mjs --conferir → sai com erro se algum estiver diferente da fonte
// O teste "regras do produto: arquivos gerados iguais à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const raiz = (caminho) => fileURLToPath(new URL("../../" + caminho, import.meta.url));
export const ALVOS = [
  { fonte: "servidor/shared/src/produto/regras.ts", destino: "dist/compras/produto-regras.js", global: "CicluzProdutoRegras", sobre: "Regras puras do cadastro de produtos (descrição, como se compra, preço, promoções, duplicidade, estoque, balança)." },
  { fonte: "servidor/shared/src/produto/fiscal.ts", destino: "dist/compras/produto-fiscal.js", global: "CicluzProdutoFiscal", sobre: "Fiscal do produto puxado pelo grupo (porte do fiscal-motor do S1)." },
  { fonte: "servidor/shared/src/produto/importacao.ts", destino: "dist/compras/produto-importacao.js", global: "CicluzProdutoImportacao", sobre: "Importação dos produtos do app (backup XLSX) e o casamento de grupo e local por nome." }
];

export async function gerar(alvo) {
  const r = await build({
    entryPoints: [raiz(alvo.fonte)],
    // Fixo na raiz do repositório: o comentário com o caminho da fonte não muda com a pasta de onde se roda.
    absWorkingDir: raiz(""),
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
    " * ARQUIVO GERADO — não edite. Fonte: " + alvo.fonte,
    " * Gerar de novo: node servidor/scripts/gerar-regras-produto.mjs",
    " * " + alvo.sobre,
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root." + alvo.global + " = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = (alvo) => { try { return readFileSync(raiz(alvo.destino), "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const conferir = process.argv.includes("--conferir");
  let diferente = false;
  for (const alvo of ALVOS) {
    const novo = await gerar(alvo);
    if (conferir) {
      if (lerDestino(alvo) !== novo) { console.error("[produto] " + alvo.destino + " está diferente da fonte. Rode: node servidor/scripts/gerar-regras-produto.mjs"); diferente = true; }
    } else {
      writeFileSync(raiz(alvo.destino), novo);
      console.info("[produto] " + alvo.destino + " gerado");
    }
  }
  if (diferente) process.exit(1);
  if (conferir) console.info("[produto] regras do produto iguais à fonte");
}
