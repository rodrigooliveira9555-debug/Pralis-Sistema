import { describe, expect, it } from "vitest";
import type { CicluzPeople, Etapa, Pessoa } from "../../site/globais.ts";
import * as R from "./regras.ts";

// Regras de tela do DES - Cadastro Colaborador (sem React e sem DOM), com os mesmos textos do antigo dist/collaborators.js. As
// etapas (stages) e o "pronto para ativar" (completeReady) são do site (people.js); aqui vão fingidos. A tela inteira é coberta
// pelos prints (tests/dp-react-prints.mjs). Dados fictícios.

const pessoa = (id: string, name: string, status: string, extra: Partial<Pessoa> = {}): Pessoa => ({
  id,
  name,
  status,
  ...extra,
});
const etapa = (label: string, state: string): Etapa => ({ key: label, label, state, text: label });
const P = (pronto: (p: Pessoa) => boolean = () => false) =>
  ({
    completeReady: pronto,
    stages: (p: Pessoa) =>
      p.status === "CANDIDATO"
        ? [etapa("Cadastro Simples", "done"), etapa("Exame Admissional", "pending")]
        : [etapa("Cadastro Simples", "done"), etapa("Colaborador Cadastrado", "done")],
  }) as unknown as CicluzPeople;

describe("lista de colaboradores", () => {
  const pessoas = [
    pessoa("i", "Ivo Teste", "INATIVO"),
    pessoa("c", "Caio Teste", "CANDIDATO"),
    pessoa("p", "Paula Teste", "CANDIDATO", { complete: { status: "concluido" } }),
    pessoa("b", "Bia Teste", "ATIVO"),
    pessoa("a", "Ágata Teste", "ATIVO"),
  ];
  const pronto = (p: Pessoa) => p.id === "p";

  it("ativos primeiro (por nome), depois quem aguarda ativação e os inativos; candidato em andamento fica de fora", () => {
    const l = R.lista(P(pronto), pessoas, "");
    expect(l.linhas.map((p) => p.id)).toEqual(["a", "b", "p", "i"]);
    expect(l.frase).toBe(
      "2 ativo(s) · 1 inativo(s) · 1 aguardando ativação. Ativos primeiro; candidatos em andamento ficam em Acompanhamento da admissão.",
    );
  });

  it("busca sem acento e a frase do vazio", () => {
    expect(R.lista(P(pronto), pessoas, "agata").linhas.map((p) => p.id)).toEqual(["a"]);
    expect(R.lista(P(pronto), pessoas, "zé").vazio).toBe("Nenhum colaborador com esse nome.");
    expect(R.lista(P(), [], "").vazio).toBe("Nenhum colaborador cadastrado.");
    expect(R.lista(P(), [], "").frase).toBe(
      "0 ativo(s) · 0 inativo(s). Ativos primeiro; candidatos em andamento ficam em Acompanhamento da admissão.",
    );
  });

  it("última etapa concluída e quem pode ativar", () => {
    expect(R.ultimaEtapaFeita(P(), pessoas[1]!)).toBe("Cadastro Simples");
    expect(R.ultimaEtapaFeita(P(), pessoas[3]!)).toBe("Colaborador Cadastrado");
    expect(R.podeAtivar(P(pronto), pessoas[2]!)).toBe(true);
    expect(R.podeAtivar(P(pronto), pessoas[1]!)).toBe(false);
  });
});

describe("acompanhamento: candidatos do seletor", () => {
  it("só candidatos (sem os demonstrativos) pelo nome; o escolhido fica mesmo já ativado", () => {
    const pessoas = [
      pessoa("c", "Caio Teste", "CANDIDATO"),
      pessoa("d", "Dora Teste", "CANDIDATO", { demo: true }),
      pessoa("a", "Ana Teste", "ATIVO"),
    ];
    expect(R.candidatos(pessoas, "", "")).toEqual([{ valor: "c", texto: "Caio Teste" }]);
    expect(R.candidatos(pessoas, "a", "zzz")).toEqual([{ valor: "a", texto: "Ana Teste (já ativado)" }]);
  });
});

describe("ficha individual", () => {
  it("desligamento em andamento e concluído com o exame removido", () => {
    const andamento = pessoa("d", "Davi Teste", "ATIVO", {
      dismissal: { status: "andamento", startedDay: "2026-12-01" },
    });
    expect(R.desligamento(andamento, undefined)).toEqual([
      ["Situação", "Em andamento"],
      ["Iniciado em", "01/12/2026"],
      ["Data do desligamento", "Aguardando conclusão pelo DP"],
      ["Exame demissional", "Nenhum exame demissional registrado"],
      ["Observações", undefined],
    ]);
    const concluido = pessoa("e", "Eva Teste", "INATIVO", {
      dismissal: { status: "concluido", startedDay: "2026-12-01", date: "2026-12-03", examId: "x" },
    });
    expect(R.desligamento(concluido, undefined)[3]).toEqual([
      "Exame demissional",
      "Registro removido do histórico de exames",
    ]);
  });

  it("dados pessoais: máscaras do site e a situação desde a ativação ou o desligamento", () => {
    const p = pessoa("c", "Carla Teste", "ATIVO", {
      cpf: "39053344705",
      whatsapp: "32999990001",
      activatedAt: "2026-10-11T10:00:00Z",
    });
    const linhas = R.dadosPessoais(
      p,
      () => "390.533.447-05",
      () => "(32) 99999-0001",
    );
    expect(linhas[1]).toEqual(["CPF", "390.533.447-05"]);
    expect(linhas[8]).toEqual(["WhatsApp", "(32) 99999-0001"]);
    expect(linhas[9]).toEqual(["Status", "Ativo desde 11/10/2026"]);
    expect(R.dadosPessoais(p, undefined, undefined)[1]).toEqual(["CPF", ""]);
    const inativo = pessoa("e", "Eva Teste", "INATIVO", { dismissal: { status: "concluido", date: "2026-12-03" } });
    expect(R.dadosPessoais(inativo, undefined, undefined)[9]).toEqual([
      "Status",
      "Inativo desde 03/12/2026 (desligamento)",
    ]);
  });

  it("uniformes: uma linha por peça, valor só na venda, cancelado riscado", () => {
    const linhas = R.uniformesDaFicha(
      [
        {
          id: "m1",
          collaboratorId: "c",
          date: "2026-12-02",
          type: "VENDIDO",
          status: "ATIVO",
          items: [{ uniformId: "u1", quantity: 2, unitPrice: 1500 }],
        },
        {
          id: "m2",
          collaboratorId: "c",
          date: "2026-12-05",
          type: "ENTREGUE",
          status: "CANCELADO",
          items: [{ uniformId: "u2", quantity: 1 }],
        },
      ],
      (id) => "Peça " + id,
      (c) => "R$ " + (c / 100).toFixed(2),
    );
    expect(linhas).toEqual([
      { cancelada: true, celulas: ["05/12/2026", "ENTREGUE", "Peça u2", 1, "—", "Cancelado"] },
      { cancelada: false, celulas: ["02/12/2026", "VENDIDO", "Peça u1", 2, "R$ 30.00", "Registrado"] },
    ]);
  });

  it("histórico geral do mais novo para o mais antigo, sem evento sem data", () => {
    const p = pessoa("c", "Carla Teste", "ATIVO", {
      history: [
        { at: "2026-12-01T10:00:00Z", text: "Cadastro Simples" },
        { at: "", text: "sem data" },
      ],
    });
    const linhas = R.historicoGeral(
      p,
      [
        {
          id: "o",
          collaboratorId: "c",
          date: "2026-12-04",
          type: "ADVERTÊNCIA",
          status: "Registrada",
          createdAt: "2026-12-04T10:00:00Z",
        },
      ],
      [],
      [],
      (id) => id,
    );
    expect(linhas.map((l) => l.celulas[1])).toEqual([
      "Ocorrência ADVERTÊNCIA de 04/12/2026 · Registrada",
      "Cadastro Simples",
    ]);
  });
});
