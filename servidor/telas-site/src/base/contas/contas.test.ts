import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contasAtivas, juntarContas, lerGrupos, semearContas } from "./contas.ts";

const guardado = new Map<string, string>();
beforeEach(() => {
  guardado.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => guardado.set(k, v),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("contas ativas", () => {
  const pagina = { tiGroups: { contas: ["A", "B", "C"] }, accountDetails: { B: { status: "INATIVA" }, C: {} } };

  it("tira as inativas e mantém a que já estava escolhida", () => {
    vi.stubGlobal("window", pagina);
    expect(contasAtivas()).toEqual(["A", "C"]);
    expect(contasAtivas("B")).toEqual(["A", "B", "C"]);
  });

  it("lê a lista que vale na hora, não uma cópia", () => {
    const w: Record<string, unknown> = { ...pagina };
    vi.stubGlobal("window", w);
    w["tiGroups"] = { contas: ["Nova"] };
    expect(contasAtivas()).toEqual(["Nova"]);
    w["tiGroups"] = {};
    expect(contasAtivas()).toEqual([]);
  });
});

describe("lista inicial de contas", () => {
  it("põe as iniciais na frente e não repete nome por causa de maiúscula", () => {
    const contas = juntarContas(["cnt conta - nubank", "Minha conta"]);
    expect(contas).toHaveLength(35);
    expect(contas[0]).toBe("CNT Conta - Caixa Economica");
    expect(contas.at(-1)).toBe("Minha conta");
  });

  it("entra uma vez só e guarda o que a pessoa já tinha", () => {
    guardado.set("cicluz-ti-groups-v1", JSON.stringify({ contas: ["Minha conta"], outros: ["x"] }));
    semearContas(lerGrupos());
    const depois = lerGrupos();
    expect(depois.contas).toHaveLength(35);
    expect(depois["outros"]).toEqual(["x"]);
    guardado.set("cicluz-ti-groups-v1", JSON.stringify({ contas: [] }));
    semearContas(lerGrupos());
    expect(lerGrupos().contas).toEqual([]);
  });

  it("guardado estragado conta como vazio", () => {
    guardado.set("cicluz-ti-groups-v1", "{");
    expect(lerGrupos()).toEqual({});
  });
});
