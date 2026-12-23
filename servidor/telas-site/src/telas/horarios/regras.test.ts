import { describe, expect, it } from "vitest";
import * as E from "./escala.ts";
import * as R from "./regras.ts";
import type { Dados, Horas, Modelo, Vinculo } from "./tipos.ts";

// Contas e textos de Horários e Escalas (sem React e sem DOM), com os mesmos resultados do antigo dist/schedules.js. As telas inteiras são
// cobertas por tests/horarios-lancamento-telas.mjs. Dados fictícios. 07/12/2026 é uma segunda-feira.

const DIA: Horas = { start: "08:00", end: "17:00", breakStart: "12:00", breakEnd: "13:00" };
const CURTO: Horas = { start: "08:00", end: "12:00", breakStart: "", breakEnd: "" };
const NOITE: Horas = { start: "22:00", end: "06:00", breakStart: "01:00", breakEnd: "02:00" };
const manha: Modelo = {
  id: "m",
  name: "Manhã",
  active: true,
  padrao: DIA,
  dias: { 1: DIA, 2: DIA, 3: DIA, 4: DIA, 5: DIA, 6: CURTO },
};
const domingo: Modelo = { id: "d", name: "Domingo", active: true, padrao: CURTO, dias: { 0: CURTO } };
const vinculo = (extra: Partial<Vinculo>): Vinculo => ({
  id: "l",
  personId: "p1",
  kind: "jornada",
  modelId: "m",
  from: "2026-12-01",
  createdAt: "2026-12-01T10:00:00.000Z",
  ...extra,
});
const dados = (extra: Partial<Dados> = {}): Dados => ({
  version: 1,
  jornadas: [manha, domingo],
  shifts: [{ id: "t", name: "Turno antigo", start: "06:00", end: "14:00", breakStart: "10:00", breakEnd: "10:30" }],
  scales: [{ id: "e", name: "Escala antiga", days: [1, 2, 3, 4, 5] }],
  links: [],
  exceptions: [],
  sets: [],
  holidays: [],
  days: {},
  dayLog: [],
  ...extra,
});

describe("horas", () => {
  it("desconta o intervalo e passa da meia-noite", () => {
    expect(R.calcular("08:00", "17:00", "12:00", "13:00")).toEqual({ work: 540, brk: 60, net: 480 });
    expect(R.calcular("22:00", "06:00", "01:00", "02:00").net).toBe(420);
    expect(R.calcular("", "17:00").net).toBeNull();
    expect(R.horasTexto(485)).toBe("8h05");
    expect(R.horasTexto(null)).toBe("—");
  });
  it("aponta o que falta ou não cabe", () => {
    expect(R.errosDasHoras("", "25:00", "", "")).toEqual(["Informe a hora de entrada.", "Informe a hora de saída."]);
    expect(R.errosDasHoras("08:00", "08:00", "", "")).toEqual(["Entrada e saída não podem ser iguais."]);
    expect(R.errosDasHoras("08:00", "17:00", "12:00", "")[0]).toMatch(/deixe os dois em branco/);
    expect(R.errosDasHoras("08:00", "17:00", "07:00", "07:30")[0]).toMatch(/entre a entrada e a saída/);
    expect(R.errosDasHoras("22:00", "06:00", "01:00", "02:00")).toEqual([]);
  });
  it("o intervalo individual precisa caber em todos os dias de trabalho", () => {
    expect(R.errosDoIntervalo(manha, "10:00", "10:30")).toEqual([]);
    expect(R.errosDoIntervalo(manha, "12:00", "13:00")).toEqual([
      "Sábado: O intervalo individual precisa ficar entre a entrada e a saída.",
    ]);
  });
});

describe("textos", () => {
  it("junta os dias seguidos", () => {
    expect(R.textoDosDias([1, 2, 3, 4, 5, 6])).toBe("Seg a Sáb");
    expect(R.textoDosDias([6, 0, 1])).toBe("Dom, Seg, Sáb");
    expect(R.textoDosDias([])).toBe("Nenhum dia");
    expect(R.textoDaFolga([1, 2, 3, 4, 5, 6])).toBe("Dom");
    expect(R.textoDaFolga([])).toBe("Todos os dias");
  });
  it("resume o cadastro e diz o dia que muda", () => {
    expect(R.textoDoModelo(manha)).toBe("Seg a Sáb · 08:00 às 17:00 (muda em Sáb)");
    expect(R.horasTexto(R.horasNaSemana(manha))).toBe("44h00");
    expect(R.horasTexto(R.horasNaSemana(manha, ["10:00", "10:30"]))).toBe("46h00");
    expect(R.textoDasHoras(NOITE)).toBe("22:00 às 06:00 · intervalo 01:00 às 02:00 (1h00)");
  });
});

describe("calendário", () => {
  it("a semana vai de segunda a domingo", () => {
    expect(R.inicioDaSemana("2026-12-13")).toBe("2026-12-07");
    expect(R.diasDaSemana("2026-12-09").at(-1)).toBe("2026-12-13");
    expect(R.tituloDoPeriodo("week", "2026-12-09")).toBe("Semana de 07/12/2026 a 13/12/2026");
  });
  it("o mês começa na coluna certa e não perde dia", () => {
    const semanas = R.semanasDoMes("2026-12-09");
    expect(semanas[0]).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(semanas.flat().filter(Boolean)).toHaveLength(31);
    // Fevereiro de 2027 começa na segunda e cabe em quatro semanas certas.
    expect(R.semanasDoMes("2027-02-10")).toHaveLength(4);
    expect(R.diasDoMes("2028-02-10")).toHaveLength(29);
  });
  it("Anterior e Próximo andam no período à vista", () => {
    expect(R.andar("week", "2026-12-30", 1)).toBe("2027-01-06");
    // Do dia 31 para o mês seguinte: vai pelo dia 1º, sem pular fevereiro.
    expect(R.andar("month", "2027-01-31", 1)).toBe("2027-02-01");
    expect(R.andar("year", "2026-12-09", -1)).toBe("2025-12-09");
    expect(R.tituloDoPeriodo("month", "2027-02-01")).toBe("Fevereiro de 2027");
  });
});

describe("o que vale para a pessoa", () => {
  it("o último vínculo que já começou; os outros ficam programados", () => {
    const d = dados({ links: [vinculo({ id: "b", from: "2026-12-20" }), vinculo({ id: "a" })] });
    expect(E.vinculoNoDia(d, "p1", "jornada", "2026-12-08")?.id).toBe("a");
    expect(E.vinculosFuturos(d, "p1", "jornada", "2026-12-08").map((l) => l.id)).toEqual(["b"]);
    expect(E.vinculoNoDia(d, "p1", "jornada", "2026-11-30")).toBeNull();
    expect(E.quantosVinculados(d, "jornada", "m", "2026-11-30")).toBe(1);
  });
  it("no mesmo dia vale o lançado por último", () => {
    const d = dados({
      links: [vinculo({ id: "novo", createdAt: "2026-12-01T11:00:00.000Z", modelId: "d" }), vinculo({ id: "velho" })],
    });
    expect(E.vinculoNoDia(d, "p1", "jornada", "2026-12-08")?.id).toBe("novo");
  });
  it("usa o horário do dia e o intervalo da pessoa", () => {
    const d = dados({ links: [vinculo({ breakStart: "10:00", breakEnd: "10:30" })] });
    const sabado = E.vigente(d, "p1", "2026-12-12");
    expect(sabado.shift?.end).toBe("12:00");
    expect([sabado.breakStart, sabado.ownBreak, sabado.weekNet]).toEqual(["10:00", true, 2760]);
  });
  it("sem o cadastro novo, valem os dois antigos", () => {
    const d = dados({
      links: [vinculo({ id: "s", kind: "shift", modelId: "t" }), vinculo({ id: "c", kind: "scale", modelId: "e" })],
    });
    const v = E.vigente(d, "p1", "2026-12-08");
    expect([v.jornada, E.nomeDoAntigo(v), v.weekNet]).toEqual([null, "Turno antigo + Escala antiga", 2250]);
    expect(E.nomeDoAntigo(E.vigente(dados(), "p1", "2026-12-08"))).toBe("");
  });
  it("o retrato do vínculo não muda quando o cadastro muda", () => {
    const m = structuredClone(manha);
    const retrato = E.retratoDe("jornada", m);
    m.dias[1]!.start = "09:00";
    expect(retrato.dias?.[1]?.start).toBe("08:00");
  });
});

describe("escala individual", () => {
  const set = { id: "s1", personId: "p1", from: "2026-12-01", createdAt: "x", sunday: "d", holiday: "d" };
  it("sem lançamento segue o cadastro; sem cadastro fica sem escala", () => {
    const d = dados({ links: [vinculo({})] });
    expect(E.infoDoDia(d, "p1", "2026-12-07")).toMatchObject({
      work: true,
      slot: "main",
      minutes: 480,
      explicit: false,
    });
    expect(E.infoDoDia(d, "p1", "2026-12-13")).toMatchObject({ work: false, minutes: 0 });
    expect(E.infoDoDia(d, "p2", "2026-12-07").work).toBeNull();
  });
  it("o dia lançado vence o cadastro", () => {
    const d = dados({
      links: [vinculo({})],
      sets: [set],
      days: { p1: { "2026-12-13": { work: true, slot: "sunday" }, "2026-12-07": { work: false, slot: "main" } } },
    });
    expect(E.infoDoDia(d, "p1", "2026-12-13")).toMatchObject({ work: true, minutes: 240, explicit: true });
    expect(E.infoDoDia(d, "p1", "2026-12-07")).toMatchObject({ work: false, minutes: 0 });
  });
  it("sugere o horário de feriado e o de domingo; feriado cancelado não conta", () => {
    const d = dados({ links: [vinculo({})], sets: [set], holidays: [{ id: "f", date: "2026-12-08", name: "Teste" }] });
    expect(E.infoDoDia(d, "p1", "2026-12-08").slot).toBe("holiday");
    expect(E.infoDoDia(d, "p1", "2026-12-13").slot).toBe("sunday");
    d.holidays[0]!.cancelledAt = "x";
    expect(E.infoDoDia(d, "p1", "2026-12-08")).toMatchObject({ slot: "main", holiday: null });
  });
  it("horário não cadastrado não existe", () => {
    expect(E.horarioDaVaga(dados(), "p1", "2026-12-08", "main")).toBeNull();
    expect(E.horarioDaVaga(dados({ sets: [set] }), "p1", "2026-12-08", "alt2")).toBeNull();
    expect(E.minutosDoHorario(null)).toBeNull();
  });
  it("conta o período", () => {
    const d = dados({
      links: [vinculo({ from: "2026-12-08" })],
      holidays: [{ id: "f", date: "2026-12-09", name: "Teste" }],
    });
    expect(E.contar(d, "p1", R.diasDaSemana("2026-12-08"))).toEqual({
      work: 5,
      off: 1,
      none: 1,
      sundayWork: 0,
      sundayOff: 1,
      holidayWork: 1,
      holidayOff: 0,
      minutes: 4 * 480 + 240,
    });
  });
});
