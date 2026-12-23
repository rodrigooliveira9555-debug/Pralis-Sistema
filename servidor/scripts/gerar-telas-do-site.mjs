// Gera servidor/telas/src/paginas/agenda/telasDoSite.ts: todas as telas do menu do site (origem, seção e cartão) com o endereço que o
// base/enderecos grava. A Agenda em React usa a lista para escolher "a tela em que a tarefa é feita" e as telas com o ícone de agendar. O
// menu mora no site (dist/index.html); a lista sai dele, aberto no navegador pelo servidor estático dos testes (sem API e sem Docker).
//   node servidor/scripts/gerar-telas-do-site.mjs            → grava o arquivo
//   node servidor/scripts/gerar-telas-do-site.mjs --conferir → sai com erro se o menu mudou
// As telas dos grupos de vendas (Entradas › Criar / Lançar) dependem do cadastro da empresa: não entram aqui.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { abrirNavegador } from "../../tests/navegador.mjs";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
const DESTINO = fileURLToPath(new URL("../telas/src/paginas/agenda/telasDoSite.ts", import.meta.url));
const porta = 8700 + Math.floor(Math.random() * 200);
const site = spawn(process.execPath, ["tests/servidor.mjs", String(porta)], { cwd: RAIZ, stdio: "ignore" });
let telas = [];
const navegador = await abrirNavegador();
try {
  const p = await navegador.newPage();
  await p.route(/^https:\/\/(?!localhost)/, (r) => r.abort());
  for (let n = 0; ; n++) {
    try {
      await p.goto(`http://localhost:${porta}/local.html`, { waitUntil: "load" });
      break;
    } catch (e) {
      if (n >= 20) throw e;
      await new Promise((ok) => setTimeout(ok, 500));
    }
  }
  await p.waitForFunction(() => window.CicluzAgendaRotina && window.CicluzRotas && document.querySelector(".nav-tree details"), null, { timeout: 60000 });
  telas = await p.evaluate(() => window.CicluzAgendaRotina.telasDoMenu().map((t) => ({ endereco: t.endereco, titulo: t.titulo, menu: t.menu, secao: t.secao })));
} finally {
  await navegador.close();
  site.kill();
}
telas = telas.filter((t) => !t.endereco.startsWith("#/entradas-vendas/lancamentos/caixa-vendas-"));
if (telas.length < 50) throw new Error("O menu do site veio com só " + telas.length + " telas.");
const novo =
  "// ARQUIVO GERADO — não edite. Fonte: o menu do site (dist/index.html).\n" +
  "// Gerar de novo: node servidor/scripts/gerar-telas-do-site.mjs\n" +
  "export type TelaDoSite = { endereco: string; titulo: string; menu: string; secao: string };\n" +
  "// prettier-ignore\n" +
  "export const TELAS_DO_SITE: readonly TelaDoSite[] = [\n" +
  telas.map((t) => "  " + JSON.stringify(t) + ",\n").join("") +
  "];\n";
if (process.argv.includes("--conferir")) {
  const atual = readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n");
  if (atual !== novo) {
    console.error("[agenda] o menu do site mudou. Rode: node servidor/scripts/gerar-telas-do-site.mjs");
    process.exit(1);
  }
  console.info(`[agenda] telasDoSite.ts igual ao menu (${telas.length} telas)`);
} else {
  writeFileSync(DESTINO, novo);
  console.info(`[agenda] telasDoSite.ts gerado (${telas.length} telas)`);
}
process.exit(0);
