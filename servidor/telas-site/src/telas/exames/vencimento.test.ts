import { describe, expect, it } from "vitest";
import * as V from "./vencimento.ts";

const pessoa = (id: string, name: string, status = "ATIVO") => ({ id, name, status, jobName: "PADEIRO" });
const exame = (id: string, personId: string, extra: Partial<V.ExameDaPessoa> = {}): V.ExameDaPessoa => ({
  id,
  personId,
  type: "ADMISSIONAL",
  date: "2026-01-10",
  scheduleStatus: "Realizado",
  result: "APTO",
  ...extra,
});
const HOJE = "2026-12-10";

describe("vencimento por pessoa", () => {
  it("separa vencido, a vencer, em dia e sem vencimento pelo último exame com vencimento", () => {
    const l = V.vencimentoPorPessoa(
      [pessoa("a", "Ana"), pessoa("b", "Bia"), pessoa("c", "Caio"), pessoa("d", "Davi", "CANDIDATO")],
      [
        exame("1", "a", { dueAt: "2026-12-01" }),
        exame("2", "b", { dueAt: "2026-12-30" }),
        exame("3", "c", { dueAt: "2027-06-01" }),
        exame("4", "d"),
      ],
      HOJE,
      30,
    );
    expect(l.map((v) => [v.nome, v.situacao])).toEqual([
      ["Ana", "vencido"],
      ["Bia", "a_vencer"],
      ["Davi", "sem"],
      ["Caio", "em_dia"],
    ]);
    expect(V.resumo(l)).toEqual({ vencido: 1, a_vencer: 1, lancado: 0, sem: 1, em_dia: 1, pessoas: 4 });
  });

  it("um periódico lançado depois do exame que venceu resolve (como os alertas do ASO)", () => {
    const l = V.vencimentoPorPessoa(
      [pessoa("a", "Ana")],
      [
        exame("1", "a", { dueAt: "2026-11-01" }),
        exame("2", "a", { type: "PERIÓDICO", date: "2026-12-20", scheduleStatus: "Agendado", result: "" }),
      ],
      HOJE,
      30,
    );
    expect(l[0]!.situacao).toBe("lancado");
  });

  it("vale o exame mais recente com vencimento e ignora cancelados e inativos", () => {
    const l = V.vencimentoPorPessoa(
      [pessoa("a", "Ana"), pessoa("x", "Xavier", "INATIVO")],
      [
        exame("1", "a", { date: "2025-01-10", dueAt: "2026-01-10" }),
        exame("2", "a", { date: "2026-02-10", dueAt: "2027-02-10" }),
        exame("3", "a", { date: "2026-11-10", dueAt: "2026-11-30", scheduleStatus: "Cancelado" }),
        exame("4", "x", { dueAt: "2020-01-01" }),
      ],
      HOJE,
      30,
    );
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ situacao: "em_dia", vence: "2027-02-10" });
  });

  it("a antecedência do DP muda o que é a vencer", () => {
    const l = V.vencimentoPorPessoa([pessoa("a", "Ana")], [exame("1", "a", { dueAt: "2027-01-20" })], HOJE, 60);
    expect(l[0]!.situacao).toBe("a_vencer");
  });
});

describe("linha do tempo e filtros", () => {
  it("linha do tempo do mais antigo ao mais novo, só da pessoa", () => {
    const t = V.linhaDoTempo(
      [
        exame("2", "a", { date: "2026-06-01" }),
        exame("1", "a", { date: "2025-06-01" }),
        exame("3", "b", { date: "2024-01-01" }),
      ],
      "a",
    );
    expect(t.map((e) => e.id)).toEqual(["1", "2"]);
  });

  it("filtra o histórico por nome sem acento, tipo e andamento", () => {
    const l = [
      { ...exame("1", "a"), personName: "Ângela" },
      { ...exame("2", "b", { type: "PERIÓDICO" }), personName: "Bruno" },
    ];
    const andamento = (e: { id: string }) => (e.id === "1" ? "Concluído — apto" : "Agendado");
    expect(V.filtrarHistorico(l, { busca: "ange", tipo: "", andamento: "" }, andamento).map((e) => e.id)).toEqual([
      "1",
    ]);
    expect(V.filtrarHistorico(l, { busca: "", tipo: "PERIÓDICO", andamento: "" }, andamento).map((e) => e.id)).toEqual([
      "2",
    ]);
    expect(V.filtrarHistorico(l, { busca: "", tipo: "", andamento: "Agendado" }, andamento).map((e) => e.id)).toEqual([
      "2",
    ]);
  });

  it("resume os nomes", () => {
    expect(V.algunsNomes(["A", "B", "C", "D", "E"])).toBe("A, B, C e mais 2");
    expect(V.algunsNomes([])).toBe("");
  });
});
