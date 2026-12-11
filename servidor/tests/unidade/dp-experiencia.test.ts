import { Experiencia, ExperienciaRegras } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

const { prazosDaExperiencia, situacaoDaExperiencia, errosDaExperiencia, somarDias } = ExperienciaRegras;

// Contrato de experiência (0074, P-88): prazos como na planilha de contratos do DP, situação e aviso. Datas fictícias.
describe("contrato de experiência: regras puras", () => {
  const x = { inicio: "2026-12-01", primeiraEtapaDias: 45, prorrogacaoDias: 45 };

  it("45 + 45: a 1ª etapa termina no 45º dia e a prorrogação começa no dia seguinte", () => {
    expect(prazosDaExperiencia(x)).toEqual({
      fimPrimeira: "2027-01-14",
      inicioProrrogacao: "2027-01-15",
      fimProrrogacao: "2027-02-28",
      fim: "2027-02-28",
      totalDias: 90
    });
  });

  it("sem prorrogação, o fim é o da 1ª etapa", () => {
    expect(prazosDaExperiencia({ ...x, primeiraEtapaDias: 30, prorrogacaoDias: 0 })).toMatchObject({
      fimPrimeira: "2026-12-30",
      inicioProrrogacao: null,
      fimProrrogacao: null,
      fim: "2026-12-30"
    });
    expect(somarDias("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("situação por etapa e o aviso dentro da antecedência, contando hoje", () => {
    expect(situacaoDaExperiencia(x, "2026-11-30", 10)).toMatchObject({ etapa: "aguardando", aviso: false, faltam: null });
    expect(situacaoDaExperiencia(x, "2026-12-20", 10)).toMatchObject({ etapa: "primeira", venceEm: "2027-01-14", faltam: 25, aviso: false });
    expect(situacaoDaExperiencia(x, "2027-01-05", 10)).toMatchObject({ etapa: "primeira", faltam: 9, aviso: true });
    expect(situacaoDaExperiencia(x, "2027-01-04", 10)).toMatchObject({ faltam: 10, aviso: false });
    expect(situacaoDaExperiencia(x, "2027-01-14", 10)).toMatchObject({ faltam: 0, aviso: true });
    expect(situacaoDaExperiencia(x, "2027-01-15", 10)).toMatchObject({ etapa: "prorrogacao", venceEm: "2027-02-28", faltam: 44, aviso: false });
    expect(situacaoDaExperiencia(x, "2027-02-28", 10).texto).toBe("Prorrogação até 28/02/2027 (vence hoje).");
    expect(situacaoDaExperiencia(x, "2027-03-01", 10)).toMatchObject({ etapa: "encerrada", aviso: false, venceEm: null });
  });

  it("limite legal: até 90 dias somados, 1ª etapa a partir de 1 dia", () => {
    expect(errosDaExperiencia({ primeiraEtapaDias: 45, prorrogacaoDias: 45 })).toEqual([]);
    expect(errosDaExperiencia({ primeiraEtapaDias: 60, prorrogacaoDias: 31 })[0]).toContain("91 dias");
    expect(errosDaExperiencia({ primeiraEtapaDias: 0, prorrogacaoDias: 0 })).toHaveLength(1);
    expect(errosDaExperiencia({ primeiraEtapaDias: 30, prorrogacaoDias: -1 })).toHaveLength(1);
  });

  it("o contrato da API recusa o que o banco recusaria", () => {
    const base = { inicio: "2026-12-01", primeiraEtapaDias: 45, prorrogacaoDias: 45, observacoes: "", versao: null };
    expect(Experiencia.gravacaoExperienciaSchema.safeParse(base).success).toBe(true);
    expect(Experiencia.gravacaoExperienciaSchema.safeParse({ ...base, prorrogacaoDias: 46 }).success).toBe(false);
    expect(Experiencia.gravacaoExperienciaSchema.safeParse({ ...base, inicio: "01/12/2026" }).success).toBe(false);
    expect(Experiencia.gravacaoExperienciaSchema.safeParse({ ...base, primeiraEtapaDias: 1.5 }).success).toBe(false);
  });
});
