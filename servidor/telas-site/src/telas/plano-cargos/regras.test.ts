import { describe, expect, it } from "vitest";
import type { CarreiraLinha, Progressao } from "@cicluz/shared/dp/plano-cargos-regras.ts";
import { casaBusca, degrauVazio, envioDe, rascunhoDe } from "./regras.ts";

const carreira: CarreiraLinha = {
  id: "c1",
  nome: "Padeiro",
  observacao: null,
  ativo: true,
  versao: 3,
  atualizadoEm: "2026-12-10T12:00:00.000Z",
  degraus: [
    {
      ordem: 1,
      cargoId: "cg-1",
      cargoNome: "Padeiro I",
      faixaMinimaCentavos: 200000,
      faixaMaximaCentavos: 230010,
      mesesMinimos: null,
      treinamentosExigidos: [],
      notaMinima: null,
      salarioCentavos: 210000,
      salarioDesde: "2026-01-01",
      foraDaFaixa: null,
      pessoas: 2,
    },
    {
      ordem: 2,
      cargoId: "cg-2",
      cargoNome: "Padeiro II",
      faixaMinimaCentavos: null,
      faixaMaximaCentavos: null,
      mesesMinimos: 12,
      treinamentosExigidos: ["t1"],
      notaMinima: 70,
      salarioCentavos: null,
      salarioDesde: null,
      foraDaFaixa: null,
      pessoas: 0,
    },
  ],
};

describe("janela da carreira", () => {
  it("ida e volta: o que veio do servidor volta igual, em centavos inteiros", () => {
    const r = rascunhoDe(carreira);
    expect(r.degraus[0]!.faixaMaxima).toBe("2.300,10");
    const e = envioDe(r, 3);
    expect("corpo" in e && e.corpo).toEqual({
      nome: "Padeiro",
      observacao: null,
      ativo: true,
      versao: 3,
      degraus: [
        {
          cargoId: "cg-1",
          faixaMinimaCentavos: 200000,
          faixaMaximaCentavos: 230010,
          mesesMinimos: null,
          treinamentosExigidos: [],
          notaMinima: null,
        },
        {
          cargoId: "cg-2",
          faixaMinimaCentavos: null,
          faixaMaximaCentavos: null,
          mesesMinimos: 12,
          treinamentosExigidos: ["t1"],
          notaMinima: 70,
        },
      ],
    });
  });

  it("carreira nova nasce com um degrau vazio e sem nenhum valor", () => {
    const r = rascunhoDe(null);
    expect(r.degraus).toHaveLength(1);
    expect(r.degraus[0]).toMatchObject({
      cargoId: "",
      faixaMinima: "",
      faixaMaxima: "",
      meses: "",
      nota: "",
      treinamentos: [],
    });
  });

  it("a entrada não leva regra, mesmo com algo digitado", () => {
    const r = rascunhoDe(null);
    r.degraus[0] = { ...degrauVazio(), cargoId: "cg-1", meses: "6", nota: "abc", treinamentos: ["t1"] };
    const e = envioDe(r, null);
    expect("corpo" in e && e.corpo.degraus[0]).toMatchObject({
      mesesMinimos: null,
      notaMinima: null,
      treinamentosExigidos: [],
    });
  });

  it("valor, meses e nota digitados errado voltam como erro, sem chamar o servidor", () => {
    const r = rascunhoDe(carreira);
    r.degraus[0]!.faixaMinima = "2.000,999";
    r.degraus[1]!.meses = "doze";
    r.degraus[1]!.nota = "7,5";
    expect(envioDe(r, 3)).toEqual({
      erros: [
        "1º degrau: faixa mínima inválida (ex.: 2.000,00).",
        "2º degrau: meses no degrau anterior em número inteiro.",
        "2º degrau: nota mínima em número inteiro de 0 a 100.",
      ],
    });
  });
});

describe("busca dos aptos", () => {
  const p: Progressao = {
    colaboradorId: "a",
    nome: "Ana Teste",
    carreiraId: "c1",
    carreiraNome: "Padeiro",
    deCargoNome: "Padeiro I",
    paraOrdem: 2,
    paraCargoNome: "Padeiro II",
    desde: "2020-01-01",
    meses: 80,
    faltam: [],
    avisoVaga: null,
  };
  it("casa nome, carreira e cargo, sem caixa", () => {
    expect(casaBusca(p, "ana")).toBe(true);
    expect(casaBusca(p, "PADEIRO II")).toBe(true);
    expect(casaBusca(p, "confeiteiro")).toBe(false);
    expect(casaBusca(p, "  ")).toBe(true);
  });
});
