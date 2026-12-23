import { describe, expect, it } from "vitest";
import type { Exame, Pessoa } from "../../site/globais.ts";
import * as E from "./etapas.ts";

const HOJE = "2026-12-23";
const pessoa = (mais: Partial<Pessoa> = {}): Pessoa => ({
  id: "c1",
  name: "Pessoa Teste",
  status: "CANDIDATO",
  flow: 2,
  simple: { status: "ok" },
  ...mais,
});
const exame = (result: string, mais: Partial<Exame> = {}): Exame => ({
  id: "e1",
  personId: "c1",
  type: "ADMISSIONAL",
  scheduleStatus: "Realizado",
  result,
  createdAt: "2026-12-10T10:00:00Z",
  ...mais,
});
const periodo = (start: string, end: string, decision?: "aprovado" | "reprovado") => ({
  start,
  end,
  days: 5,
  status: "Em andamento",
  notes: "",
  ...(decision ? { decision } : {}),
});
const APTO = [exame("APTO")];
const situacoes = (p: Pessoa, exames: Exame[]) => E.etapasDe(p, exames, HOJE).map((e) => e.state);

describe("etapas da admissão", () => {
  it("cada etapa só abre com a anterior feita", () => {
    expect(situacoes(pessoa({ simple: undefined }), [])).toEqual([
      "pending",
      "blocked",
      "blocked",
      "blocked",
      "blocked",
    ]);
    expect(situacoes(pessoa(), [])).toEqual(["done", "pending", "blocked", "blocked", "blocked"]);
    expect(situacoes(pessoa(), APTO)).toEqual(["done", "done", "pending", "blocked", "blocked"]);
    const aprovado = pessoa({ trial: periodo("2026-12-01", "2026-12-05", "aprovado") });
    expect(situacoes(aprovado, APTO)).toEqual(["done", "done", "done", "pending", "blocked"]);
    expect(situacoes({ ...aprovado, complete: { status: "concluido" } }, APTO)).toEqual([
      "done",
      "done",
      "done",
      "done",
      "pending",
    ]);
  });
  it("NÃO APTO para o fluxo e o exame cancelado não conta", () => {
    expect(E.etapasDe(pessoa(), [exame("NÃO APTO")], HOJE)[1]).toMatchObject({
      state: "failed",
      text: "NÃO APTO · acompanhamento do DP",
    });
    expect(E.estaApto(pessoa(), [exame("APTO", { scheduleStatus: "Cancelado" })])).toBe(false);
  });
  it("quem é de antes do Período de Teste passa sem ele", () => {
    const antigo = pessoa({ flow: undefined });
    expect(E.prontoParaCompleto(antigo, APTO)).toBe(true);
    expect(E.etapasDe(antigo, APTO, HOJE)[2]!.state).toBe("legacy");
  });
  it("a etapa de agora e o próximo passo", () => {
    expect(E.etapaAtual(E.etapasDe(pessoa(), [], HOJE))).toBe("Exame Admissional: Pendente: agendar exame");
    expect(E.proximoPasso(pessoa(), [], HOJE)).toBe("Agende o Exame Admissional.");
    expect(E.proximoPasso(pessoa(), APTO, HOJE)).toBe("Registre o Período de Teste.");
  });
});

describe("prazo do período de teste", () => {
  const prazo = (start: string, end: string, decision?: "aprovado" | "reprovado") =>
    E.prazoDoPeriodo(pessoa({ trial: periodo(start, end, decision) }), HOJE);
  it.each([
    ["2026-12-25", "2026-12-30", "waiting", "Aguardando início em 25/12/2026 (faltam 2 dia(s))"],
    ["2026-12-20", "2026-12-24", "running", "Em andamento · 1 dia restante"],
    ["2026-12-20", "2026-12-26", "running", "Em andamento · 3 dias restantes"],
    ["2026-12-20", "2026-12-23", "today", "Vence hoje (23/12/2026)"],
    ["2026-12-01", "2026-12-05", "ended", "Prazo encerrado em 05/12/2026 · aguardando decisão do DP"],
  ])("de %s a %s: %s", (inicio, fim, kind, text) => {
    expect(prazo(inicio, fim)).toMatchObject({ kind, text });
  });
  it("com a decisão, o prazo não conta mais", () => {
    expect(prazo("2026-12-01", "2026-12-05", "reprovado")).toEqual({ kind: "rejected", text: "Não aprovado" });
  });
  it("conta o primeiro e o último dia", () => {
    expect(E.diasDoTeste("2026-12-01", "2026-12-05")).toBe(5);
    expect(E.diasDoTeste("2026-12-05", "2026-12-01")).toBeNull();
  });
});

it("o demissional de um desligamento anterior não vale para o de agora", () => {
  const p = pessoa({ status: "ATIVO", dismissal: { status: "andamento", startedAt: "2026-12-15T00:00:00Z" } });
  const antes = exame("APTO", { type: "DEMISSIONAL" });
  const agora = exame("APTO", { id: "e2", type: "DEMISSIONAL", createdAt: "2026-12-16T10:00:00Z" });
  expect(E.emDesligamento(p)).toBe(true);
  expect(E.examesDemissionais(p, [antes, agora]).map((e) => e.id)).toEqual(["e2"]);
});
