import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Peças do DP que o site carrega por <script> (dist/dp/admissao-api.js, uniformes-api.js…): a fonte é TypeScript em
// servidor/telas-site/src/pontes e o arquivo do site é gerado (servidor/scripts/gerar-pecas-dp.mjs). Quem editar a fonte sem gerar de
// novo (ou editar o arquivo gerado à mão) quebra aqui.

describe("peças do DP geradas da fonte em TypeScript", () => {
  it("dist/dp/<peça>.js igual à fonte em telas-site/src/pontes", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-pecas-dp.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  }, 120_000);
});
