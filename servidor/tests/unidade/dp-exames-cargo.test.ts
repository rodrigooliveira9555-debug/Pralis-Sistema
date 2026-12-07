import { describe, expect, it } from "vitest";
import { ExamesCargo as X } from "@cicluz/shared";

// Vencimento do exame ocupacional (DP bloco 06): a periodicidade vem do cargo ou da data escrita no ASO; o sistema não decide prazo legal.
const apto = (data: string | null, proximoPeriodico = "") => ({ tipo: "admissional", resultado: "apto", data, proximoPeriodico });

describe("exames por cargo: somar meses", () => {
  it("soma meses e vira o ano", () => {
    expect(X.somarMeses("2026-12-06", 12)).toBe("2027-12-06");
    expect(X.somarMeses("2026-11-15", 3)).toBe("2027-02-15");
  });

  it("dia que não existe cai no último dia do mês", () => {
    expect(X.somarMeses("2027-01-31", 1)).toBe("2027-02-28");
    expect(X.somarMeses("2028-01-31", 1)).toBe("2028-02-29");
    expect(X.somarMeses("2026-08-31", 6)).toBe("2027-02-28");
  });
});

describe("exames por cargo: quando vence", () => {
  it("data do ASO vale sobre a periodicidade do cargo", () => {
    expect(X.venceEm(apto("2026-01-10", "2026-07-10"), 12)).toBe("2026-07-10");
  });

  it("sem data no ASO: data do exame + periodicidade do cargo", () => {
    expect(X.venceEm(apto("2026-01-10"), 12)).toBe("2027-01-10");
  });

  it("sem periodicidade nem data do ASO, não vence", () => {
    expect(X.venceEm(apto("2026-01-10"), null)).toBeNull();
    expect(X.venceEm(apto(null), 12)).toBeNull();
  });

  it("só exame APTO e não demissional vence", () => {
    expect(X.venceEm({ ...apto("2026-01-10", "2026-07-10"), resultado: "inapto" }, 12)).toBeNull();
    expect(X.venceEm({ ...apto("2026-01-10"), resultado: "aguardando" }, 12)).toBeNull();
    expect(X.venceEm({ ...apto("2026-01-10", "2026-07-10"), tipo: "demissional" }, 12)).toBeNull();
    expect(X.venceEm({ ...apto("2026-01-10"), tipo: "periodico" }, 6)).toBe("2026-07-10");
  });
});

describe("exames por cargo: situação do vencimento", () => {
  it("vencido, a vencer dentro da antecedência (contando hoje) e em dia", () => {
    expect(X.situacaoVencimento("2026-12-05", "2026-12-06", 30)).toBe("vencido");
    expect(X.situacaoVencimento("2026-12-06", "2026-12-06", 30)).toBe("a_vencer");
    expect(X.situacaoVencimento("2027-01-05", "2026-12-06", 30)).toBe("a_vencer");
    expect(X.situacaoVencimento("2027-01-06", "2026-12-06", 30)).toBe("em_dia");
    expect(X.ROTULO_VENCIMENTO.a_vencer).toBe("A vencer");
  });
});

describe("exames por cargo: gravação", () => {
  const base = { periodicidadeMeses: 12, complementares: ["Audiometria"], observacao: "", versao: null };

  it("aceita de 1 a 60 meses ou vazio", () => {
    expect(X.gravacaoSchema.safeParse(base).success).toBe(true);
    expect(X.gravacaoSchema.safeParse({ ...base, periodicidadeMeses: null }).success).toBe(true);
    expect(X.gravacaoSchema.safeParse({ ...base, periodicidadeMeses: 0 }).success).toBe(false);
    expect(X.gravacaoSchema.safeParse({ ...base, periodicidadeMeses: 61 }).success).toBe(false);
    expect(X.gravacaoSchema.safeParse({ ...base, periodicidadeMeses: 1.5 }).success).toBe(false);
  });

  it("recusa exame sugerido repetido, vazio ou demais", () => {
    expect(X.gravacaoSchema.safeParse({ ...base, complementares: ["Audiometria", "audiometria"] }).success).toBe(false);
    expect(X.gravacaoSchema.safeParse({ ...base, complementares: ["  "] }).success).toBe(false);
    expect(X.gravacaoSchema.safeParse({ ...base, complementares: Array.from({ length: 31 }, (_, i) => "Exame " + i) }).success).toBe(false);
  });

  it("observação até 500 letras", () => {
    expect(X.gravacaoSchema.safeParse({ ...base, observacao: "x".repeat(501) }).success).toBe(false);
  });
});
