import { describe, expect, it } from "vitest";
import padaria from "../../../../telas/src/paginas/contas/icones-padaria.json";
import { ICONES_DA_PADARIA, ICONES_DE_PESSOA } from "./icones-da-padaria.ts";

// Fica aqui, e não em servidor/telas: a montagem da API (servidor/Dockerfile) não leva a pasta telas-site.
describe("ícones da padaria", () => {
  it("são os mesmos da tela nova de Contas (servidor/telas)", () => {
    expect([...ICONES_DA_PADARIA, ...ICONES_DE_PESSOA]).toEqual(padaria);
  });
});
