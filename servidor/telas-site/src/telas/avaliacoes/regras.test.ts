import { describe, expect, it } from "vitest";
import {
  comparar,
  contar,
  CRITERIOS,
  GRUPOS_DO_INDIVIDUAL,
  respostasEmBranco,
  textoDaComparacao,
  textoDaVariacao,
  textoDoPct,
  type Marca,
} from "./regras.ts";
import { centavos } from "../../site/formato.ts";

const marcas = (...m: Marca[]) => m.map((state) => ({ state }));
const reais = (c: number) => "R$ " + (c / 100).toFixed(2).replace(".", ",");

describe("aproveitamento", () => {
  it("é conformes ÷ (conformes + não conformes), com uma casa", () => {
    expect(contar(marcas("ok", "ok", "bad"))).toEqual({ ok: 2, bad: 1, na: 0, pending: 0, applicable: 3, pct: 66.7 });
    expect(contar(marcas("bad", "bad")).pct).toBe(0);
  });
  it("não se aplica e sem avaliação ficam fora da conta", () => {
    expect(contar(marcas("ok", "na", "", ""))).toEqual({ ok: 1, bad: 0, na: 1, pending: 2, applicable: 1, pct: 100 });
  });
  it("sem nada marcado não há aproveitamento (não é 0%)", () => {
    expect(contar(marcas("", "na")).pct).toBeNull();
    expect(textoDoPct(null)).toBe("—");
    expect(textoDoPct(0)).toBe("0%");
    expect(textoDoPct(66.7)).toBe("66,7%");
  });
  it("as respostas em branco cobrem todos os critérios dos grupos, sem chave repetida", () => {
    const r = respostasEmBranco(GRUPOS_DO_INDIVIDUAL);
    expect(r).toHaveLength(GRUPOS_DO_INDIVIDUAL.reduce((n, g) => n + CRITERIOS[g].items.length, 0));
    expect(new Set(r.map((x) => x.key)).size).toBe(r.length);
    expect(r[0]).toEqual({
      key: "horario:0",
      group: "horario",
      groupTitle: "Cumprimento do horário de trabalho",
      label: "Trabalha todos os dias previstos na escala",
      state: "",
      reason: "",
      note: "",
    });
  });
});

describe("Avaliação Geral", () => {
  const base = {
    empresa: "Padaria Teste",
    setorId: "",
    indicador: "Aumento de vendas gerais",
    de: "2026-12-01",
    ate: "2026-12-08",
    referencia: 100000,
    realizado: 112550,
  };
  it("lê o dinheiro em centavos; vazio ou zero não vale", () => {
    expect(centavos("R$ 1.125,50")).toBe(112550);
    expect(centavos("")).toBeNull();
    expect(centavos("R$ 0,00")).toBeNull();
  });
  it("diz tudo o que falta de uma vez", () => {
    expect(
      comparar({ empresa: "", setorId: "", indicador: "", de: "", ate: "", referencia: null, realizado: null }),
    ).toEqual({
      erro: "Informe a empresa. Selecione o indicador. Informe o período de referência. Informe o valor de referência. Informe o valor realizado.",
    });
    expect(comparar({ ...base, ate: "2026-11-30", indicador: "Aumento de vendas por setor" })).toEqual({
      erro: "O fim do período não pode ser anterior ao início. Selecione o setor para este indicador.",
    });
  });
  it("compara com a referência: acima, abaixo e igual", () => {
    const de = (realizado: number) => {
      const r = comparar({ ...base, realizado });
      if ("erro" in r) throw new Error(r.erro);
      return r.geral;
    };
    expect(de(112550).diffPct).toBe(12.6);
    expect(textoDaVariacao(12.6)).toBe("+12,6% vs referência");
    expect(textoDaVariacao(-10)).toBe("-10% vs referência");
    expect(textoDaComparacao(de(112550), reais)).toBe("realizado 12,6% acima da referência (+R$ 125,50).");
    expect(textoDaComparacao(de(90000), reais)).toBe("realizado 10% abaixo da referência (−R$ 100,00).");
    expect(textoDaComparacao(de(100000), reais)).toBe("realizado igual à referência.");
  });
});
