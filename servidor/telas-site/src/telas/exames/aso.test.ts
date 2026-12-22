import { describe, expect, it } from "vitest";
import { andamentoDoExame, examesParaFicha } from "./andamento.ts";
import { errosDoAso, type AsoDigitado } from "./aso.ts";
import type { Aso, ExameGravado, Prestadores } from "./tipos.ts";

const HOJE = "2026-12-08";
const exame = (extra: Partial<ExameGravado> = {}) =>
  ({
    id: "e1",
    personId: "c1",
    type: "PERIÓDICO",
    scheduleStatus: "Agendado",
    result: "Aguardando resultado",
    date: "2026-12-10",
    unit: "CENTRO",
    ...extra,
  }) as ExameGravado;
const aso = (checkedAt: string | null) => ({ origin: "Físico", checkedAt }) as Aso;
const andamento = (extra: Partial<ExameGravado>) => andamentoDoExame(exame(extra), HOJE)[0];

describe("andamento do exame", () => {
  it("o agendamento: sem data, por vir, hoje e passado", () => {
    expect(andamento({ scheduleStatus: "Pendente" })).toBe("Pendente de agendamento");
    expect(andamento({ date: "" })).toBe("Pendente de agendamento");
    expect(andamento({})).toBe("Agendado");
    expect(andamento({ preparedAt: "x" })).toBe("Encaminhamento preparado");
    expect(andamento({ preparedAt: "x", date: HOJE })).toBe("Aguardando realização");
    expect(andamento({ date: "2026-12-07" })).toBe("Reagendamento necessário");
  });
  it("o ASO só vale depois da conferência", () => {
    expect(andamento({ scheduleStatus: "Realizado" })).toBe("Realizado — aguardando ASO");
    expect(andamento({ scheduleStatus: "Realizado", aso: aso(null) })).toBe("ASO recebido — aguardando conferência");
    expect(andamento({ scheduleStatus: "Realizado", aso: aso("x") })).toBe("Realizado — aguardando ASO");
  });
  it("com resultado, concluído; cancelado vence tudo", () => {
    expect(andamentoDoExame(exame({ result: "APTO" }), HOJE)).toEqual(["Concluído — apto", "p-green"]);
    expect(andamentoDoExame(exame({ result: "NÃO APTO" }), HOJE)).toEqual(["Concluído — inapto", "p-red"]);
    expect(andamento({ result: "APTO", scheduleStatus: "Cancelado" })).toBe("Cancelado");
  });
});

describe("os exames na ficha do colaborador", () => {
  it("só os da pessoa, do mais novo ao mais antigo, com o prestador e a situação do ASO", () => {
    const prestadores = {
      resolve: (chave: string) =>
        chave === "CENTRO"
          ? { provider: { name: "Clínica" }, address: { label: "Centro", street: "Rua Um", city: "JF" } }
          : null,
    } as unknown as Prestadores;
    const lista = [
      exame({ id: "a", date: "2026-01-01", aso: aso("x") }),
      exame({ id: "b", unit: "SUMIU" }),
      exame({ id: "c", personId: "c2" }),
    ];
    const linhas = examesParaFicha(lista, "c1", prestadores);
    expect(linhas.map((l) => [l.id, l.provider, l.address, l.aso])).toEqual([
      ["b", "", "", "Sem ASO"],
      ["a", "Clínica", "Centro — Rua Um, JF", "ASO conferido"],
    ]);
  });
});

describe("o que impede salvar o ASO", () => {
  const certo: AsoDigitado = {
    origin: "WhatsApp",
    issuedAt: "2026-12-07",
    receivedAt: "2026-12-08",
    doctor: "",
    crm: "",
    aptidao: "APTO",
    nextPeriodicAt: "",
    arquivo: undefined,
    conferido: false,
  };
  it("por WhatsApp, com o arquivo já guardado, passa sem médico", () => {
    expect(errosDoAso(certo, true)).toBe("");
  });
  it("pede o arquivo, e no recebimento físico o médico e o CRM", () => {
    expect(errosDoAso({ ...certo, origin: "Físico", doctor: "Dra. Paula" }, false)).toBe(
      "Anexe a foto ou o arquivo do ASO. No recebimento físico, informe o médico emissor e o CRM conforme o documento.",
    );
  });
  it("não aceita recebido antes de emitido", () => {
    expect(errosDoAso({ ...certo, receivedAt: "2026-12-06" }, true)).toBe(
      "O recebimento não pode ser anterior à emissão.",
    );
  });
});
