import { describe, expect, it } from "vitest";
import type { Etapa, InfoPeriodo, Pessoa } from "../../site/globais.ts";
import * as R from "./regras.ts";

// Resumos das telas de pessoas do DP (Simples, Completo, Admissão, Período de Teste e Demissão). Dados fictícios.

const pessoa = (id: string, extra: Partial<Pessoa> = {}): Pessoa => ({
  id,
  name: "Pessoa " + id,
  status: "CANDIDATO",
  ...extra,
});
const etapa = (key: string, state: string): Etapa => ({ key, state, text: "", label: key });

describe("datas e nomes", () => {
  it("dias entre duas datas pelo calendário", () => {
    expect(R.diasEntre("2026-12-10", "2026-12-17")).toBe(7);
    expect(R.diasEntre("2026-12-31", "2027-01-01")).toBe(1);
    expect(R.diasEntre("2026-12-10", "2026-12-09")).toBe(-1);
  });
  it("alguns nomes: até 3 e o resto em número", () => {
    expect(R.algunsNomes([])).toBe("");
    expect(R.algunsNomes(["Ana"])).toBe("Ana");
    expect(R.algunsNomes(["Ana", "Bia"])).toBe("Ana e Bia");
    expect(R.algunsNomes(["Ana", "Bia", "Caio", "Davi", "Eva"])).toBe("Ana, Bia, Caio e mais 2");
  });
});

describe("etapas da admissão", () => {
  it("cada candidato conta na primeira etapa não feita; atenção quando a etapa pede o DP", () => {
    const etapas: Record<string, Etapa[]> = {
      a: [etapa("simple", "pending"), etapa("exam", "blocked")],
      b: [etapa("simple", "done"), etapa("exam", "failed"), etapa("trial", "blocked")],
      c: [etapa("simple", "done"), etapa("exam", "done"), etapa("trial", "attention")],
      d: [etapa("simple", "done"), etapa("exam", "done"), etapa("trial", "legacy"), etapa("complete", "progress")],
      e: [
        etapa("simple", "done"),
        etapa("exam", "done"),
        etapa("trial", "done"),
        etapa("complete", "done"),
        etapa("active", "pending"),
      ],
    };
    const f = R.funilDaAdmissao(
      ["a", "b", "c", "d", "e"].map((id) => pessoa(id)),
      (p) => etapas[p.id]!,
    );
    expect(f.map((x) => x.key + ":" + x.pessoas.length + "/" + x.atencao.length)).toEqual([
      "simple:1/0",
      "exam:1/1",
      "trial:1/1",
      "complete:1/0",
      "active:1/0",
    ]);
  });
});

describe("período de teste", () => {
  const dia = "2026-12-10";
  const t = (start: string, end: string, days = 30) => ({ start, end, days, status: "", notes: "" });
  const lista = [
    pessoa("w", { trial: t("2026-12-15", "2027-01-13") }),
    pessoa("r1", { trial: t("2026-12-01", "2026-12-30") }),
    pessoa("r2", { trial: t("2026-11-20", "2026-12-15") }),
    pessoa("hj", { trial: t("2026-11-11", "2026-12-10") }),
    pessoa("fim", { trial: t("2026-11-01", "2026-11-30") }),
    pessoa("ok", { trial: t("2026-10-01", "2026-10-30") }),
  ];
  const kinds: Record<string, string> = {
    w: "waiting",
    r1: "running",
    r2: "running",
    hj: "today",
    fim: "ended",
    ok: "approved",
  };
  const info = (p: Pessoa): InfoPeriodo => ({ kind: kinds[p.id]!, text: "" });

  it("separa por prazo: terminando em até 7 dias e o que espera decisão", () => {
    const r = R.resumoDoPeriodo(lista, info, dia);
    const ids = (l: Pessoa[]) => l.map((p) => p.id).join(",");
    expect(ids(r.aguardando)).toBe("w");
    expect(ids(r.andamento)).toBe("r1,r2");
    expect(ids(r.terminando)).toBe("r2,hj");
    expect(ids(r.decidir)).toBe("hj,fim");
    expect(ids(r.aprovados)).toBe("ok");
    expect(ids(R.filtrarPeriodo(lista, "decidir", r))).toBe("hj,fim");
    expect(ids(R.filtrarPeriodo(lista, "andamento", r))).toBe("w,r1,r2");
    expect(ids(R.filtrarPeriodo(lista, "decididos", r))).toBe("ok");
    expect(R.filtrarPeriodo(lista, "todos", r)).toHaveLength(6);
  });

  it("dias passados para a barra: zero antes, o total depois", () => {
    expect(R.diasPassados(t("2026-12-15", "2027-01-13"), dia)).toBe(0);
    expect(R.diasPassados(t("2026-12-01", "2026-12-30"), dia)).toBe(10);
    expect(R.diasPassados(t("2026-11-01", "2026-11-30"), dia)).toBe(30);
  });
});

describe("checklists", () => {
  const r = (abertos: number, semDono: number, vencidos: number, total = 9) => ({
    linhas: Array(total).fill(0),
    abertos: Array(abertos).fill(0),
    semDono: Array(semDono).fill(0),
    vencidos: Array(vencidos).fill(0),
    completo: abertos === 0,
  });
  const lista = [
    { p: pessoa("a"), r: r(7, 7, 0) },
    { p: pessoa("b"), r: r(2, 0, 1) },
  ];
  it("soma itens, sem responsável e vencidos; filtra quem tem cada um", () => {
    const s = R.resumoDoChecklist(lista);
    expect([s.abertas, s.itensAbertos, s.semDono, s.vencidos]).toEqual([2, 9, 7, 1]);
    expect(s.comVencido.map((p) => p.id)).toEqual(["b"]);
    expect(R.filtrarChecklist(lista, "semDono").map((x) => x.p.id)).toEqual(["a"]);
    expect(R.filtrarChecklist(lista, "vencidos").map((x) => x.p.id)).toEqual(["b"]);
    expect(R.feitos(lista[0]!.r)).toBe(2);
  });
});

describe("uniforme a devolver", () => {
  it("só as peças com saldo, por nome", () => {
    const pecas = [
      { id: "u1", name: "CAMISA P" },
      { id: "u2", name: "AVENTAL" },
      { id: "u3", name: "BONÉ" },
    ];
    const saldo: Record<string, number> = { u1: 2, u2: 1, u3: 0 };
    const l = R.pecasADevolver(pecas, (id) => saldo[id]!);
    expect(R.textoDasPecas(l)).toBe("CAMISA P ×2 · AVENTAL ×1");
  });
});
