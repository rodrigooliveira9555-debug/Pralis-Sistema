import { describe, expect, it } from "vitest";
import { definicaoParametroDp, novaVigenciaParametroSchema, PARAMETROS_DP, valorNaData } from "@cicluz/shared";

describe("parâmetros do DP: valor na data", () => {
  const vigencias = [
    { valor: 8, vigenteDesde: "2027-01-01" },
    { valor: 3, vigenteDesde: "2026-06-01" }
  ];

  it("sem vigência gravada, vale o padrão", () => {
    expect(valorNaData("tolerancia_dia_min", [], "2026-12-03")).toEqual({ valor: 10, vigenteDesde: null });
  });

  it("vale a vigência mais recente já começada", () => {
    expect(valorNaData("tolerancia_dia_min", vigencias, "2026-12-03")).toEqual({ valor: 3, vigenteDesde: "2026-06-01" });
    expect(valorNaData("tolerancia_dia_min", vigencias, "2027-01-01")).toEqual({ valor: 8, vigenteDesde: "2027-01-01" });
  });

  it("antes da primeira vigência, o passado continua no padrão", () => {
    expect(valorNaData("tolerancia_dia_min", vigencias, "2026-05-31").valor).toBe(10);
  });
});

describe("parâmetros do DP: catálogo e envio", () => {
  it("padrões da especificação (PDF §3)", () => {
    const padrao = Object.fromEntries(PARAMETROS_DP.map((p) => [p.chave, p.padrao]));
    expect(padrao).toEqual({
      tolerancia_marcacao_min: 5,
      tolerancia_dia_min: 10,
      aviso_atraso_min: 10,
      aviso_falta_min: 30,
      atestado_prazo_h: 48,
      reincidencia_leve_meses: 6,
      reincidencia_media_meses: 12,
      reincidencia_grave_meses: 12,
      imediatidade_dias: 30,
      desconto_uniforme_danificado_pct: 50,
      desconto_uniforme_nao_devolvido_pct: 100,
      aviso_periodico_dias: 30,
      aviso_experiencia_dias: 10
    });
    for (const p of PARAMETROS_DP) {
      expect(p.padrao).toBeGreaterThanOrEqual(p.minimo);
      expect(p.padrao).toBeLessThanOrEqual(p.maximo);
    }
  });

  it("desconto de uniforme fica marcado para o contador", () => {
    expect(definicaoParametroDp("desconto_uniforme_danificado_pct").contador).toBe(true);
  });

  it("recusa parâmetro desconhecido, valor fora da faixa, fração e sem motivo", () => {
    const base = { chave: "tolerancia_dia_min", valor: 8, vigenteDesde: "2027-01-01", motivo: "Convenção 2027" };
    expect(novaVigenciaParametroSchema.safeParse(base).success).toBe(true);
    expect(novaVigenciaParametroSchema.safeParse({ ...base, chave: "salario" }).success).toBe(false);
    expect(novaVigenciaParametroSchema.safeParse({ ...base, valor: 11 }).success).toBe(false);
    expect(novaVigenciaParametroSchema.safeParse({ ...base, valor: 2.5 }).success).toBe(false);
    expect(novaVigenciaParametroSchema.safeParse({ ...base, motivo: " " }).success).toBe(false);
    expect(novaVigenciaParametroSchema.safeParse({ ...base, vigenteDesde: "01/01/2027" }).success).toBe(false);
  });
});
