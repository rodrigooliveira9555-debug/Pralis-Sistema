import { PlanoCargos as P } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Plano de cargos (DP 3.8): validação da carreira, faixa em centavos, meses no degrau e o que falta para subir. Nada aqui grava salário.
const degrau = (cargoId: string, extra: Partial<P.DegrauEnvio> = {}): P.DegrauEnvio => ({
  cargoId,
  faixaMinimaCentavos: null,
  faixaMaximaCentavos: null,
  mesesMinimos: null,
  treinamentosExigidos: [],
  notaMinima: null,
  ...extra
});
const ctx: P.ContextoCarreira = {
  cargos: new Map([
    ["c1", "Padeiro I"],
    ["c2", "Padeiro II"],
    ["ref:3", "Confeiteiro"]
  ]),
  treinamentos: new Set(["t1", "t2"]),
  emOutraCarreira: new Map(),
  outrosNomes: ["Confeitaria"]
};
const carreira = (extra: Partial<P.CarreiraEnvio> = {}): P.CarreiraEnvio => ({
  nome: "Padeiro",
  observacao: null,
  ativo: true,
  degraus: [degrau("c1"), degrau("c2", { mesesMinimos: 12, treinamentosExigidos: ["t1"], notaMinima: 70 })],
  versao: null,
  ...extra
});

describe("carreira", () => {
  it("válida: nome, degraus com cargos ativos e regra só do 2º em diante", () => {
    expect(P.errosDaCarreira(carreira(), ctx)).toEqual([]);
  });

  it("nasce sem nenhum valor: degrau sem faixa e sem regra também vale", () => {
    expect(P.errosDaCarreira(carreira({ degraus: [degrau("c1"), degrau("c2")] }), ctx)).toEqual([]);
  });

  it("recusa nome curto, nome de outra carreira ativa (sem acento e caixa) e carreira sem degrau", () => {
    expect(P.errosDaCarreira(carreira({ nome: "a", degraus: [] }), ctx)).toEqual([
      "Informe o nome da carreira (2 a 80 caracteres).",
      "Inclua ao menos um degrau."
    ]);
    expect(P.errosDaCarreira(carreira({ nome: " CONFEITÁRIA " }), { ...ctx, outrosNomes: ["Confeitaria"] })).toEqual([
      "Já existe uma carreira ativa com este nome."
    ]);
  });

  it("recusa cargo vazio, repetido, desativado ou já em outra carreira ativa", () => {
    const erros = P.errosDaCarreira(
      carreira({ degraus: [degrau("c1"), degrau(""), degrau("c1"), degrau("sumiu"), degrau("ref:3")] }),
      { ...ctx, emOutraCarreira: new Map([["ref:3", "Confeitaria"]]) }
    );
    expect(erros).toEqual([
      "2º degrau: escolha o cargo.",
      "3º degrau: o cargo já está em outro degrau desta carreira.",
      "4º degrau: o cargo não está ativo no cadastro de cargos.",
      "5º degrau: Confeiteiro já está na carreira Confeitaria."
    ]);
  });

  it("carreira desativada guarda o histórico: não confere cargo nem treinamento ativos", () => {
    expect(P.errosDaCarreira(carreira({ ativo: false, nome: "Confeitaria", degraus: [degrau("sumiu")] }), ctx)).toEqual([]);
  });

  it("faixa: centavos inteiros positivos e máximo não menor que o mínimo", () => {
    const erros = P.errosDaCarreira(
      carreira({
        degraus: [
          degrau("c1", { faixaMinimaCentavos: 230000, faixaMaximaCentavos: 200000 }),
          degrau("c2", { faixaMinimaCentavos: 0 }),
          degrau("ref:3", { faixaMaximaCentavos: 1999.5 })
        ]
      }),
      ctx
    );
    expect(erros).toEqual([
      "1º degrau: o máximo da faixa é menor que o mínimo.",
      "2º degrau: valor da faixa inválido.",
      "3º degrau: valor da faixa inválido."
    ]);
  });

  it("regra: entrada sem regra; nota só com treinamento; treinamento ativo e sem repetir; limites", () => {
    const erros = P.errosDaCarreira(
      carreira({
        degraus: [
          degrau("c1", { mesesMinimos: 6 }),
          degrau("c2", { notaMinima: 80, mesesMinimos: 601 }),
          degrau("ref:3", { treinamentosExigidos: ["t1", "t1"], notaMinima: 101 })
        ]
      }),
      ctx
    );
    expect(erros).toEqual([
      "O 1º degrau é a entrada da carreira: não tem regra para subir.",
      "2º degrau: meses no degrau de 0 a 600.",
      "2º degrau: a nota mínima só vale com treinamento exigido.",
      "3º degrau: nota mínima de 0 a 100.",
      "3º degrau: treinamento repetido."
    ]);
    expect(P.errosDaCarreira(carreira({ degraus: [degrau("c1"), degrau("c2", { treinamentosExigidos: ["velho"] })] }), ctx)).toEqual([
      "2º degrau: um dos treinamentos exigidos não está ativo na Capacitação."
    ]);
  });

  it("no máximo 10 degraus", () => {
    const muitos = Array.from({ length: 11 }, (_, i) => degrau("x" + i));
    expect(P.errosDaCarreira(carreira({ degraus: muitos }), ctx)).toContain("No máximo 10 degraus.");
  });
});

describe("faixa de referência (só aviso)", () => {
  it("abaixo, acima, dentro, sem salário e sem faixa", () => {
    expect(P.foraDaFaixa(199999, 200000, 230000)).toBe("abaixo");
    expect(P.foraDaFaixa(230001, 200000, 230000)).toBe("acima");
    expect(P.foraDaFaixa(200000, 200000, 230000)).toBeNull();
    expect(P.foraDaFaixa(230000, 200000, 230000)).toBeNull();
    expect(P.foraDaFaixa(null, 200000, 230000)).toBeNull();
    expect(P.foraDaFaixa(150000, null, null)).toBeNull();
    expect(P.foraDaFaixa(150000, null, 140000)).toBe("acima");
  });

  it("lê reais em centavos inteiros, sem conta com vírgula flutuante", () => {
    expect(P.lerCentavos("2.300,10")).toBe(230010);
    expect(P.lerCentavos("R$ 1.759,74")).toBe(175974);
    expect(P.lerCentavos("0,29")).toBe(29);
    expect(P.lerCentavos("1159.07")).toBe(115907);
    expect(P.lerCentavos("")).toBeNull();
    expect(P.lerCentavos("0")).toBeUndefined();
    expect(P.lerCentavos("12,345")).toBeUndefined();
    expect(P.lerCentavos("abc")).toBeUndefined();
    expect(P.lerCentavos("1000000,01")).toBeUndefined();
  });

  it("salário do banco (numeric com 4 casas) em centavos inteiros", () => {
    expect(P.centavosDoBanco("1759.7400")).toBe(175974);
    expect(P.centavosDoBanco("1668")).toBe(166800);
    expect(P.centavosDoBanco("1759.7450")).toBe(175975);
    expect(P.centavosDoBanco("1759.7449")).toBe(175974);
    expect(P.centavosDoBanco("0.0000")).toBeNull();
    expect(P.centavosDoBanco("-5")).toBeNull();
  });

  it("texto da faixa", () => {
    expect(P.textoDaFaixa(null, null)).toBe("Sem faixa");
    expect(P.textoDaFaixa(200000, 230000).replace(/\s/g, " ")).toBe("R$ 2.000,00 a R$ 2.300,00");
  });
});

describe("meses completos no degrau", () => {
  it("vence no mesmo dia do mês seguinte", () => {
    expect(P.mesesCompletos("2026-01-15", "2026-02-14")).toBe(0);
    expect(P.mesesCompletos("2026-01-15", "2026-02-15")).toBe(1);
    expect(P.mesesCompletos("2025-12-10", "2026-12-10")).toBe(12);
  });

  it("fim de mês: 31/01 vence em 28/02; 29/02 em ano bissexto vence 12 meses em 28/02", () => {
    expect(P.mesesCompletos("2026-01-31", "2026-02-27")).toBe(0);
    expect(P.mesesCompletos("2026-01-31", "2026-02-28")).toBe(1);
    expect(P.mesesCompletos("2026-01-31", "2026-03-30")).toBe(1);
    expect(P.mesesCompletos("2026-01-31", "2026-03-31")).toBe(2);
    expect(P.mesesCompletos("2024-02-29", "2025-02-28")).toBe(12);
  });

  it("data inválida ou hoje antes do início: zero", () => {
    expect(P.mesesCompletos("2026-12-11", "2026-12-10")).toBe(0);
    expect(P.mesesCompletos("", "2026-12-10")).toBe(0);
  });
});

describe("desde quando está no cargo", () => {
  it("soma postos seguidos do mesmo cargo (troca de loja não zera)", () => {
    expect(
      P.desdeNoCargo([
        { cargoId: "c1", inicio: "2025-01-10", fim: "2025-06-30" },
        { cargoId: "c1", inicio: "2025-07-01", fim: null }
      ])
    ).toEqual({ cargoId: "c1", desde: "2025-01-10" });
  });

  it("outro cargo no meio ou intervalo sem posto zera a contagem", () => {
    expect(
      P.desdeNoCargo([
        { cargoId: "c1", inicio: "2024-01-01", fim: "2024-12-31" },
        { cargoId: "c2", inicio: "2025-01-01", fim: "2025-03-31" },
        { cargoId: "c1", inicio: "2025-04-01", fim: null }
      ])
    ).toEqual({ cargoId: "c1", desde: "2025-04-01" });
    expect(
      P.desdeNoCargo([
        { cargoId: "c1", inicio: "2024-01-01", fim: "2024-06-30" },
        { cargoId: "c1", inicio: "2024-08-01", fim: null }
      ])
    ).toEqual({ cargoId: "c1", desde: "2024-08-01" });
  });

  it("sem posto aberto ou posto sem cargo: fora do plano", () => {
    expect(P.desdeNoCargo([])).toBeNull();
    expect(P.desdeNoCargo([{ cargoId: "c1", inicio: "2025-01-01", fim: "2025-02-01" }])).toBeNull();
    expect(P.desdeNoCargo([{ cargoId: null, inicio: "2025-01-01", fim: null }])).toBeNull();
  });
});

describe("o que falta para subir (só sugere)", () => {
  const titulos = new Map([
    ["t1", "Pães de fermentação natural"],
    ["t2", "Boas práticas"]
  ]);
  const regra = { mesesMinimos: 12, treinamentosExigidos: ["t1", "t2"], notaMinima: 70 };

  it("apta: tempo cumprido e treinamentos com nota", () => {
    const notas = new Map([
      ["t1", 70],
      ["t2", 100]
    ]);
    expect(P.faltamParaSubir({ regra, desde: "2025-12-10", hoje: "2026-12-10", notas, titulos })).toEqual([]);
  });

  it("diz o que falta: meses, treinamento não feito e nota baixa", () => {
    const notas = new Map([["t1", 60]]);
    expect(P.faltamParaSubir({ regra, desde: "2026-01-10", hoje: "2026-12-10", notas, titulos })).toEqual([
      "Falta 1 mês no degrau (desde 10/01/2026).",
      "“Pães de fermentação natural”: nota 60, precisa de 70.",
      "Falta o treinamento “Boas práticas”."
    ]);
  });

  it("sem nota mínima, basta ter feito", () => {
    const notas = new Map([["t1", 10]]);
    expect(P.faltamParaSubir({ regra: { mesesMinimos: null, treinamentosExigidos: ["t1"], notaMinima: null }, desde: "2026-12-01", hoje: "2026-12-10", notas, titulos })).toEqual([]);
  });

  it("regra vazia não sugere ninguém", () => {
    expect(
      P.faltamParaSubir({ regra: { mesesMinimos: null, treinamentosExigidos: [], notaMinima: null }, desde: "2020-01-01", hoje: "2026-12-10", notas: new Map(), titulos })
    ).toEqual(["O próximo degrau ainda não tem regra para subir."]);
  });

  it("texto da regra", () => {
    expect(P.textoDaRegra(regra, 1)).toBe("Entrada");
    expect(P.textoDaRegra(regra, 2)).toBe("12 meses no degrau anterior · 2 treinamentos (nota 70+)");
    expect(P.textoDaRegra({ mesesMinimos: null, treinamentosExigidos: [], notaMinima: null }, 3)).toBe("Sem regra");
  });
});
