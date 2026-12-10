import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { comUnidade, dataBr, situacaoVigencia } from "@cicluz/shared";

// Regras das telas do DP no site: as cópias geradas têm de ser iguais à fonte (shared). O Quadro de Lotação é React e importa a
// fonte direto (servidor/telas-site/src/telas/lotacao).
describe("regras das telas do DP no site: cópias geradas", () => {
  it("dist/dp/*-regras.js iguais à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-dp.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });
});

describe("Parâmetros do DP: textos da tela", () => {
  it("valor com a unidade", () => {
    expect(comUnidade(10, "min")).toBe("10 min");
    expect(comUnidade(1, "meses")).toBe("1 mês");
    expect(comUnidade(12, "meses")).toBe("12 meses");
    expect(comUnidade(50, "%")).toBe("50%");
  });

  it("data no formato brasileiro", () => {
    expect(dataBr("2026-12-03")).toBe("03/12/2026");
  });

  it("situação da vigência: agendada, valendo e passada", () => {
    expect(situacaoVigencia("2027-01-01", "2026-12-03", "2026-06-01")).toBe("agendada para 01/01/2027");
    expect(situacaoVigencia("2026-06-01", "2026-12-03", "2026-06-01")).toBe("valendo desde 01/06/2026");
    expect(situacaoVigencia("2026-01-01", "2026-12-03", "2026-06-01")).toBe("valeu desde 01/01/2026");
  });
});
