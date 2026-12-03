import { describe, expect, it } from "vitest";
import { lerHorarios } from "../../api/src/projecoes/horarios.leitura.ts";
import { ErroProjecao } from "../../api/src/projecoes/leitura.ts";

// DES - Horários e Escalas de trabalho (DP bloco 03a): documento cicluz-horarios-v1 → linhas da tabela horarios. Dados fictícios.

const modelo = (extra: Record<string, unknown> = {}) => ({
  id: "hr-1",
  name: "Seg a Sex 08:00-17:00",
  type: "Dias fixos da semana",
  active: true,
  notes: "",
  unitIds: [],
  modelo: {
    nome: "Seg a Sex 08:00-17:00",
    sigla: "SS0817",
    escala: "5x2",
    dias: ["1", "2", "3", "4", "5"],
    entrada: "08:00",
    saida: "17:00",
    intervaloInicio: "12:00",
    intervaloMin: 60,
    porDia: { "5": { entrada: "08:00", saida: "16:00", intervaloInicio: "12:00", intervaloMin: 60 } },
    cargaSemanal: 39.5,
    nomeModo: "montado"
  },
  history: [{ at: "2026-11-28T10:00:00.000Z", before: { name: "antigo" } }],
  ...extra
});

describe("horários do DP: leitura do documento", () => {
  it("sem documento, nenhuma linha", () => {
    expect(lerHorarios(null)).toEqual([]);
  });

  it("modelo novo vira linha com dias 0-6, horas HH:MM e carga em minutos; o histórico fica fora", () => {
    const [linha] = lerHorarios({ version: 1, jornadas: [modelo()], shifts: [], scales: [] });
    expect(linha).toMatchObject({
      id: "hr-1",
      nome: "Seg a Sex 08:00-17:00",
      sigla: "SS0817",
      escala: "5x2",
      diasSemana: [1, 2, 3, 4, 5],
      entrada: "08:00",
      saida: "17:00",
      intervaloInicio: "12:00",
      intervaloMin: 60,
      cargaSemanalMin: 2370,
      ativo: true
    });
    expect(linha!.porDia).toHaveProperty("5");
    expect(linha!.modelo).not.toHaveProperty("history");
    expect(linha!.modelo).toHaveProperty("modelo.sigla", "SS0817");
  });

  it("domingo é 0 e os dias saem em ordem; desativado fica ativo = false", () => {
    const m = modelo({ active: false });
    m.modelo.dias = ["6", "0", "1"];
    const [linha] = lerHorarios({ jornadas: [m] });
    expect(linha).toMatchObject({ diasSemana: [0, 1, 6], ativo: false });
  });

  it("gravado antes da conversão (sem modelo) usa os campos antigos", () => {
    const [linha] = lerHorarios({
      jornadas: [
        {
          id: "j-antigo",
          name: "Turno da manhã",
          type: "Dias fixos da semana",
          padrao: { start: "06:00", end: "14:00", breakStart: "10:00", breakEnd: "10:15" },
          dias: { "1": { start: "06:00", end: "14:00" }, "3": { start: "06:00", end: "14:00" } }
        }
      ]
    });
    expect(linha).toMatchObject({
      id: "j-antigo",
      nome: "Turno da manhã",
      escala: null,
      diasSemana: [1, 3],
      entrada: "06:00",
      saida: "14:00",
      intervaloInicio: "10:00",
      intervaloMin: 15,
      cargaSemanalMin: null,
      ativo: true
    });
  });

  it("hora fora do formato, dia inválido e id repetido viram erro com o lugar", () => {
    const horaRuim = modelo();
    horaRuim.modelo.entrada = "8h";
    expect(() => lerHorarios({ jornadas: [horaRuim] })).toThrow(/entrada: hora "8h"/);
    const diaRuim = modelo();
    diaRuim.modelo.dias = ["7"];
    expect(() => lerHorarios({ jornadas: [diaRuim] })).toThrow(ErroProjecao);
    expect(() => lerHorarios({ jornadas: [modelo(), modelo()] })).toThrow(/id repetido/);
  });
});
