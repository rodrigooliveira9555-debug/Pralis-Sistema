import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Telas do DP em React (servidor/telas-site, ilha React dentro do site). O bundle commitado dist/dp/react/telas-dp.js tem de
// ser o build exato da fonte: alguém que edite a fonte sem regerar (ou edite o bundle à mão) quebra aqui.

describe("telas do DP em React", () => {
  it("bundle dist/dp/react/telas-dp.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-telas-dp.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  }, 120_000);
});
