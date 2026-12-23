import { describe, expect, it } from "vitest";
import { emVigor, faltas, paraLista, situacao, type Referencia } from "./regras.ts";

const ref = (id: string, from: string, mais: Partial<Referencia> = {}): Referencia => ({
  id,
  sector: "Copa",
  kind: "trial",
  valueCents: 8000,
  from,
  source: "Tabela",
  notes: "",
  createdAt: from + "T10:00:00Z",
  ...mais,
});
const HOJE = "2026-12-08";

describe("valor em vigor", () => {
  const lista = [ref("a", "2026-11-01"), ref("b", "2026-12-01"), ref("c", "2027-01-01")];
  it("é o último que já começou, sem ligar para acento ou maiúscula do setor", () => {
    expect(emVigor(lista, "COPÁ", "trial", HOJE)?.id).toBe("b");
    expect(emVigor(lista, "Copa", "trial", "2026-11-15")?.id).toBe("a");
    expect(emVigor(lista, "Copa", "trial", "2026-10-31")).toBeNull();
    expect(emVigor(lista, "Copa", "daily", HOJE)).toBeNull();
  });
  it("cancelada não vale: volta a anterior", () => {
    expect(emVigor([lista[0]!, { ...lista[1]!, cancelledAt: "x" }], "Copa", "trial", HOJE)?.id).toBe("a");
  });
  it("no mesmo dia vale a cadastrada por último", () => {
    const outra = ref("d", "2026-12-01", { createdAt: "2026-12-01T11:00:00Z" });
    expect(emVigor([outra, ...lista], "Copa", "trial", HOJE)?.id).toBe("d");
  });
  it("a situação de cada uma", () => {
    expect(lista.map((r) => situacao(r, lista, HOJE)[0])).toEqual(["Substituída", "Vigente", "Programada"]);
  });
});
it("a lista sai por setor, tipo e da mais nova para a mais antiga, sem as canceladas", () => {
  const l = [
    ref("a", "2026-11-01"),
    ref("p", "2026-11-01", { sector: "Bar" }),
    ref("b", "2026-12-01"),
    ref("x", "2026-12-01", { cancelledAt: "x" }),
  ];
  expect(paraLista(l).map((r) => r.id)).toEqual(["p", "b", "a"]);
});
it("diz tudo o que falta de uma vez", () => {
  expect(faltas({ setor: "", valor: null, de: "", fonte: "" })).toBe(
    "Informe o setor. Informe o valor da tabela oficial. Informe o início da vigência (DD/MM/AAAA). Informe a fonte da informação.",
  );
  expect(faltas({ setor: "Copa", valor: 1, de: HOJE, fonte: "x" })).toBe("");
});
