// Gera o bundle das telas do DP em React (servidor/telas-site → dist/dp/react/telas-dp.js), que vai COMMITADO junto do site.
//   node servidor/scripts/gerar-telas-dp.mjs            → gera o arquivo
//   node servidor/scripts/gerar-telas-dp.mjs --conferir → gera numa pasta temporária e sai com erro se o commitado estiver diferente
// O teste "bundle das telas do DP igual à fonte" (servidor/tests/unidade/dp-telas-site.test.ts) roda o --conferir.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const pasta = fileURLToPath(new URL("../telas-site/", import.meta.url));
const destino = fileURLToPath(new URL("../../dist/dp/react/telas-dp.js", import.meta.url));
const CABECALHO = [
  "/*",
  " * ARQUIVO GERADO — não edite. Fonte: servidor/telas-site/src (telas do DP em React dentro do site).",
  " * Gerar de novo: node servidor/scripts/gerar-telas-dp.mjs (confere com --conferir).",
  " */",
  "",
].join("\n");

export async function gerar() {
  // Build sempre de produção: quem chama pelo vitest herda NODE_ENV=test, e o Vite mudaria o bundle por isso.
  process.env.NODE_ENV = "production";
  const saida = mkdtempSync(path.join(process.env.TMPDIR || process.env.TEMP || tmpdir(), "telas-dp-"));
  try {
    await build({
      root: pasta,
      configFile: path.join(pasta, "vite.config.ts"),
      mode: "production",
      logLevel: "warn",
      build: { outDir: saida },
    });
    return CABECALHO + readFileSync(path.join(saida, "telas-dp.js"), "utf8").replace(/\r\n/g, "\n");
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
}

const ler = (arquivo) => {
  try {
    return readFileSync(arquivo, "utf8").replace(/\r\n/g, "\n");
  } catch {
    return "";
  }
};

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  const novo = await gerar();
  if (process.argv.includes("--conferir")) {
    if (ler(destino) !== novo) {
      console.error("[telas-dp] dist/dp/react/telas-dp.js está diferente da fonte. Rode: node servidor/scripts/gerar-telas-dp.mjs");
      process.exit(1);
    }
    console.info("[telas-dp] dist/dp/react/telas-dp.js igual à fonte");
  } else {
    mkdirSync(path.dirname(destino), { recursive: true });
    writeFileSync(destino, novo);
    console.info(`[telas-dp] dist/dp/react/telas-dp.js gerado (${(novo.length / 1024).toFixed(0)} KB)`);
  }
}
