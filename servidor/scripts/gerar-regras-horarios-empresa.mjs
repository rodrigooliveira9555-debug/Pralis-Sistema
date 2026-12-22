// Gera dist/acessos/horarios-empresa-dominio.js (window.CicluzHorariosEmpresaDominio e module.exports) a partir de
// servidor/shared/src/horarios-empresa.ts, a fonte única das regras de Horários Empresa (o site antigo usa a cópia gerada).
//   node servidor/scripts/gerar-regras-horarios-empresa.mjs            → grava o arquivo
//   node servidor/scripts/gerar-regras-horarios-empresa.mjs --conferir → sai com erro se o arquivo estiver diferente da fonte
// O teste "Horários Empresa: arquivo gerado para o site igual à fonte" roda o --conferir.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const FONTE = fileURLToPath(new URL("../shared/src/horarios-empresa.ts", import.meta.url));
export const DESTINO = fileURLToPath(new URL("../../dist/acessos/horarios-empresa-dominio.js", import.meta.url));

export async function gerarRegrasHorariosEmpresa() {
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
    " * ARQUIVO GERADO — não edite. Fonte: servidor/shared/src/horarios-empresa.ts",
    " * Gerar de novo: node servidor/scripts/gerar-regras-horarios-empresa.mjs",
    " * Horários Empresa: o quadro dos dias × turnos (normalizar, validar, copiar, texto), escrito uma vez; usado pelo Caixa, Horários dos Caixas, Organograma e Feriados.",
    " */",
    "(function (root) {",
    "  'use strict';",
    codigo,
    "  if (typeof module !== 'undefined' && module.exports) module.exports = regras;",
    "  root.CicluzHorariosEmpresaDominio = regras;",
    "})(typeof window !== 'undefined' ? window : globalThis);",
    ""
  ].join("\n");
}

const lerDestino = () => { try { return readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n"); } catch { return ""; } };

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerarRegrasHorariosEmpresa();
  if (process.argv.includes("--conferir")) {
    if (lerDestino() !== novo) {
      console.error("[horarios-empresa] dist/acessos/horarios-empresa-dominio.js está diferente da fonte. Rode: node servidor/scripts/gerar-regras-horarios-empresa.mjs");
      process.exit(1);
    }
    console.info("[horarios-empresa] dist/acessos/horarios-empresa-dominio.js igual à fonte");
  } else {
    writeFileSync(DESTINO, novo);
    console.info("[horarios-empresa] dist/acessos/horarios-empresa-dominio.js gerado");
  }
}
