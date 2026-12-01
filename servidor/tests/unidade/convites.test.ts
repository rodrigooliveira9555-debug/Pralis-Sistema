import { describe, expect, it } from "vitest";
import { cnpjValido, cpfValido, prazoDoConvite } from "@cicluz/shared";

// Validação do documento e prazo do link de cadastro do fornecedor (P-29). Números de exemplo, não de ninguém.

describe("convites: documento e prazo", () => {
  it("CPF e CNPJ conferem os dígitos verificadores", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("529.982.247-26")).toBe(false);
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11.222.333/0001-80")).toBe(false);
    expect(cnpjValido("00.000.000/0000-00")).toBe(false);
    expect(cnpjValido("123")).toBe(false);
  });

  it("dias úteis pulam sábado e domingo e vão até 23:59 de Brasília", () => {
    // Sexta 27/11/2026 às 22:00 de Brasília (sábado 01:00 UTC).
    const sexta = new Date("2026-11-28T01:00:00Z");
    expect(prazoDoConvite({ tipo: "dias-uteis", dias: 1 }, sexta)?.toISOString()).toBe("2026-12-01T02:59:59.000Z"); // segunda 30/11 23:59:59
    expect(prazoDoConvite({ tipo: "dias-uteis", dias: 3 }, sexta)?.toISOString()).toBe("2026-12-03T02:59:59.000Z"); // quarta 02/12
    const segunda = new Date("2026-11-30T12:00:00Z");
    expect(prazoDoConvite({ tipo: "dias-uteis", dias: 5 }, segunda)?.toISOString()).toBe("2026-12-08T02:59:59.000Z"); // segunda 07/12
  });

  it("feriado cadastrado não conta como dia útil", () => {
    const sexta = new Date("2026-11-28T01:00:00Z"); // sexta 27/11, 22:00 de Brasília
    // 1 dia útil seria segunda 30/11; com 30/11 feriado, vai para terça 01/12.
    expect(prazoDoConvite({ tipo: "dias-uteis", dias: 1 }, sexta, ["2026-11-30"])?.toISOString()).toBe("2026-12-02T02:59:59.000Z");
    expect(prazoDoConvite({ tipo: "dias-uteis", dias: 1 }, sexta, ["2026-11-29"])?.toISOString()).toBe("2026-12-01T02:59:59.000Z"); // domingo já não contava
  });

  it("data e hora: sem hora vale o dia todo; passado e mais de 60 dias são recusados", () => {
    const agora = new Date("2026-11-30T12:00:00Z");
    expect(prazoDoConvite({ tipo: "data", data: "2026-12-10", hora: "14:30" }, agora)?.toISOString()).toBe("2026-12-10T17:30:59.000Z");
    expect(prazoDoConvite({ tipo: "data", data: "2026-12-10", hora: "" }, agora)?.toISOString()).toBe("2026-12-11T02:59:59.000Z");
    expect(prazoDoConvite({ tipo: "data", data: "2026-11-29", hora: "" }, agora)).toBeNull();
    expect(prazoDoConvite({ tipo: "data", data: "2027-03-01", hora: "" }, agora)).toBeNull();
  });
});
