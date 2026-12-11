import { describe, expect, it } from "vitest";
import type { PosicaoDoDia } from "@cicluz/shared/dp/ponto-encaixe.ts";
import type { PessoaNoDia } from "@cicluz/shared/dp/ponto-respostas.ts";
import * as R from "./resumo.ts";

// Resumo do dia e filtro do ponto. Dados fictícios.

const pos = (
  posicao: 1 | 2 | 3 | 4,
  estado: PosicaoDoDia["estado"],
  diferenca: number | null = null,
): PosicaoDoDia => ({
  posicao,
  previsto: "06:00",
  hora: estado === "sem_marcacao" ? null : "06:20",
  batidaId: null,
  diferenca,
  estado,
  ajuste: null,
});
const pessoa = (id: string, parcial: Partial<PessoaNoDia> = {}): PessoaNoDia => ({
  colaboradorId: id,
  nome: "Pessoa " + id,
  posto: "Balconista · Loja",
  horario: "Manhã",
  previsto: { tipo: "trabalho", posicoes: [{ posicao: 1, hora: "06:00" }] },
  batidas: [{ id: "b" + id, hora: "06:00", nsr: 1, origem: "relogio" }],
  ajustes: [],
  dia: { situacao: "ok", pendente: false, motivo: null, posicoes: [pos(1, "ok", 0)], sobras: [] },
  ...parcial,
});

const lista = [
  pessoa("1"),
  pessoa("2", {
    dia: { situacao: "fora_tolerancia", pendente: true, motivo: null, posicoes: [pos(1, "fora", 20)], sobras: [] },
  }),
  pessoa("3", {
    nome: "Pessoa Três Ávila",
    batidas: [],
    dia: { situacao: "sem_marcacao", pendente: true, motivo: null, posicoes: [pos(1, "sem_marcacao")], sobras: [] },
  }),
  pessoa("4", {
    previsto: { tipo: "folga" },
    batidas: [],
    dia: { situacao: "folga", pendente: false, motivo: null, posicoes: [], sobras: [] },
  }),
  pessoa("5", {
    batidas: [],
    dia: { situacao: "aguardando", pendente: false, motivo: null, posicoes: [pos(1, "aguardando")], sobras: [] },
  }),
  // Saída antes da hora fora da tolerância (diferença negativa na entrada não é atraso).
  pessoa("6", {
    dia: { situacao: "fora_tolerancia", pendente: true, motivo: null, posicoes: [pos(1, "fora", -15)], sobras: [] },
  }),
];

describe("resumo do dia do ponto", () => {
  it("conta escalados, presentes, atrasos, sem marcação, aguardando, folga e pendências", () => {
    expect(R.resumoDoDia(lista)).toEqual({
      escalados: 5,
      presentes: 3,
      atrasos: 1,
      semMarcacao: 1,
      aguardando: 1,
      folga: 1,
      pendentes: 3,
    });
  });
  it("filtra pela situação e busca pelo nome sem acento", () => {
    const ids = (f: R.Filtro, b = "") => R.filtrar(lista, f, b).map((p) => p.colaboradorId);
    expect(ids("todos")).toHaveLength(6);
    expect(ids("pendentes")).toEqual(["2", "3", "6"]);
    expect(ids("atrasos")).toEqual(["2"]);
    expect(ids("sem_marcacao")).toEqual(["3"]);
    expect(ids("presentes")).toEqual(["1", "2", "6"]);
    expect(ids("todos", "tres avila")).toEqual(["3"]);
    expect(ids("atrasos", "tres")).toEqual([]);
  });
  it("cor do selo pela situação", () => {
    expect(R.corDaSituacao("ok")).toBe("p-green");
    expect(R.corDaSituacao("sem_marcacao")).toBe("p-red");
    expect(R.corDaSituacao("ambiguo")).toBe("p-yellow");
    expect(R.corDaSituacao("folga")).toBe("");
  });
});
