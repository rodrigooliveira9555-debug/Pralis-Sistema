import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { HorariosEmpresa as H, horariosEmpresaSemanaSchema } from "@cicluz/shared";

// Horários Empresa (migração para React, entrega 20): as regras escritas uma vez no shared; o site antigo usa a cópia gerada (o teste de
// sempre, tests/horarios-empresa-dominio.cjs, confere a cópia).
describe("Horários Empresa: as regras da tela nova e do servidor", () => {
  it("normaliza, valida com as mensagens de antes, copia e escreve o texto da faixa", () => {
    const q = H.normalizar({ dias: { "1": { m: { abre: "06:00", fecha: "14:00" }, t: { abre: "25:00", fecha: "x" } } }, atualizadoEm: "2026-12-01" });
    expect(q.dias["1"]).toEqual({ m: { abre: "06:00", fecha: "14:00" }, t: { abre: "", fecha: "" }, f: { abre: "", fecha: "" } });
    expect(Object.keys(q.dias).sort()).toEqual(["0", "1", "2", "3", "4", "5", "6", "feriado"]);
    expect(H.diasComHorario(q)).toBe(1);
    expect(H.texto({ abre: "22:00", fecha: "02:00" })).toBe("22:00 às 02:00 (dia seguinte)");
    expect(H.texto({ abre: "", fecha: "" })).toBe("—");
    expect(H.validar({ dias: { "6": { f: { abre: "08:00", fecha: "" } } } })).toBe("Sábado, Funcionamento: informe a hora de abrir e a de fechar (ou deixe as duas vazias).");
    expect(H.validar({ dias: { feriado: { m: { abre: "8:00", fecha: "12:00" } } } })).toBe("Feriado, Manhã: use horas de 00:00 a 23:59.");
    const c = H.copiar(q, "1", ["2", "feriado", "1"]);
    expect([c.dias["2"]!.m, c.dias["feriado"]!.m, q.dias["2"]!.m]).toEqual([{ abre: "06:00", fecha: "14:00" }, { abre: "06:00", fecha: "14:00" }, { abre: "", fecha: "" }]);
    expect(H.paraSalvar(q, "2026-12-21T10:00:00.000Z").atualizadoEm).toBe("2026-12-21T10:00:00.000Z");
  });
  it("o envio exige os oito dias e os três turnos", () => {
    expect(horariosEmpresaSemanaSchema.safeParse({ dias: { "1": { m: { abre: "", fecha: "" } } } }).success).toBe(false);
  });
});

it("Horários Empresa: arquivo gerado para o site igual à fonte", () => {
  const script = fileURLToPath(new URL("../../scripts/gerar-regras-horarios-empresa.mjs", import.meta.url));
  expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
});