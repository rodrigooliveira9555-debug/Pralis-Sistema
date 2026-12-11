import { describe, expect, it } from "vitest";
import * as R from "./regras.ts";

const H = [
  { start: "2025-05-01", values: [{ key: "ref:0", nome: "Padeiro", valor: 1788 }] },
  { start: "2027-01-01", values: [{ key: "ref:0", nome: "Padeiro", valor: 1900 }] },
];
const C = [
  { chave: "ref:0", nome: "Padeiro", valorTexto: "1.788,00" },
  { chave: "ref:1", nome: "Balconista", valorTexto: "1.700,00" },
  { chave: "local:2", nome: "Barista", valorTexto: "" },
];

describe("atualização salários: resumo, prévia e percentual", () => {
  it("resumo: última, próxima agendada, sem salário e nunca atualizados", () => {
    const r = R.resumoDoReajuste(H, C, "2026-12-10");
    expect(r.total).toBe(2);
    expect(r.ultima?.start).toBe("2025-05-01");
    expect(r.proxima?.start).toBe("2027-01-01");
    expect(r.semSalario).toEqual(["Barista"]);
    expect(r.nuncaAtualizados).toEqual(["Balconista", "Barista"]);
  });
  it("a base é o vigente na data; sem vigente, o valor do cadastro", () => {
    expect(R.salarioBase(H, C[0]!, "2026-12-10")).toBe(178800);
    expect(R.salarioBase(H, C[0]!, "2027-02-01")).toBe(190000);
    expect(R.salarioBase(H, C[1]!, "2026-12-10")).toBe(170000);
  });
  it("prévia com diferença, percentual e redução; texto ilegível fica fora", () => {
    const p = R.previa(H, C, { "ref:0": "1.886,34", "ref:1": "1.600,00", "local:2": "abc" }, "2026-12-10");
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ de: 178800, para: 188634, diferenca: 9834, percentual: "+5,5%", reducao: false });
    // Balconista sem atualização: abaixo do cadastro é só aviso; o Salvar (validarReajuste) não recusa.
    expect(p[1]).toMatchObject({ doCadastro: true, reducao: false, abaixoDoCadastro: true, percentual: "−5,9%" });
  });
  it("redução que o Salvar recusa: menor que o vigente do histórico", () => {
    const p = R.previa(H, C, { "ref:0": "1.700,00" }, "2026-12-10");
    expect(p[0]).toMatchObject({ doCadastro: false, reducao: true, abaixoDoCadastro: false });
  });
  it("percentual preenche com aplicarPercentual (meio para cima) e pula quem não tem base", () => {
    expect(R.preencherComPercentual(H, C, 550, "2026-12-10")).toEqual({ "ref:0": "1.886,34", "ref:1": "1.793,50" });
  });
});
