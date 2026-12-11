import { describe, expect, it } from "vitest";
import type { RegistroLinha, TreinamentoLinha } from "@cicluz/shared/dp/treinamentos-regras.ts";
import {
  LIMITE_REGISTROS,
  montarPainel,
  pessoaDoCargo,
  seloDeQuemFez,
  valeParaCargo,
  type CargoDaTela,
  type Pessoa,
} from "./painel.ts";

// Dados fictícios.
const cargos: CargoDaTela[] = [
  { key: "ref:1", id: "ref:1", nome: "Forneiro" },
  // Cargo próprio: a chave da tela ("local:0") é diferente do id que o posto guarda.
  { key: "local:0", id: "cargo-proprio", nome: "Balconista" },
];

const treino = (id: string, cargosT: string[], ativo = true): TreinamentoLinha => ({
  id,
  titulo: "Treino " + id,
  descricao: null,
  videoUrl: "https://exemplo.com/v",
  cargos: cargosT,
  perguntas: [],
  ativo,
  versao: 1,
  atualizadoEm: "2026-12-01T10:00:00.000Z",
  pessoas: 0,
});

const pessoa = (id: string, cargoId: string | null, situacao: Pessoa["situacao"] = "ativo"): Pessoa => ({
  id,
  nome: "Pessoa " + id,
  situacao,
  posto: cargoId
    ? {
        postoId: "p-" + id,
        inicio: "2026-01-01",
        localNome: "Loja",
        posto: {
          id: "p-" + id,
          localId: "l1",
          cargoId,
          cargoNome: null,
          horarioId: null,
          horarioNome: null,
          contratacao: "",
          pagamento: "",
          vagasPrevistas: 1,
        },
      }
    : null,
});

const registro = (tId: string, pId: string, nota: number, data: string): RegistroLinha => ({
  id: tId + pId + data,
  colaboradorId: pId,
  colaboradorNome: "Pessoa " + pId,
  treinamentoId: tId,
  treinamentoTitulo: "Treino " + tId,
  data,
  acertos: nota / 10,
  total: 10,
  nota,
  itens: [],
  registradoPorNome: "DP",
  registradoEm: data + "T10:00:00.000Z",
});

describe("capacitação: quem deve fazer, quem fez e quem falta", () => {
  const pessoas = [
    pessoa("a", "ref:1"),
    pessoa("b", "cargo-proprio"),
    pessoa("c", "ref:1", "inativo"),
    pessoa("d", null),
  ];
  const treinos = [treino("t1", ["ref:1"]), treino("t2", []), treino("t3", ["local:0"], false)];
  // Do mais recente para o mais antigo, como a API devolve: a última nota de "a" em t1 é 90.
  const regs = [
    registro("t1", "a", 90, "2026-12-05"),
    registro("t1", "a", 50, "2026-12-01"),
    registro("t2", "b", 60, "2026-12-02"),
  ];

  it("cargo marcado = só os ativos daquele cargo; sem cargo = todos os ativos; inativo e o treinamento inativo não contam", () => {
    const p = montarPainel(treinos, regs, pessoas, cargos);
    expect(p.linhas.map((l) => [l.esperados, l.fizeram])).toEqual([
      [1, 1],
      [3, 1],
      [1, 0],
    ]);
    // t2 falta para "a" e "d"; t3 é inativo e não entra.
    expect(p.faltas.map((f) => [f.pessoa.id, f.cargo, f.treinamentos.map((t) => t.id)])).toEqual([
      ["a", "Forneiro", ["t2"]],
      ["d", "Sem cargo", ["t2"]],
    ]);
    expect(p.pendentes).toBe(2);
    expect(p.ativos).toBe(2);
    expect(p.pessoasQueFizeram).toBe(2);
  });

  it("a média usa a última nota de cada pessoa", () => {
    const p = montarPainel(treinos, regs, pessoas, cargos);
    expect(p.linhas[0]!.media).toBe(90);
    expect(p.media).toBe(75);
    expect(p.linhas[2]!.media).toBeNull();
  });

  it("sem os colaboradores, não inventa quem falta", () => {
    const p = montarPainel(treinos, regs, null, cargos);
    expect(p.linhas.every((l) => l.esperados === null)).toBe(true);
    expect(p.faltas).toEqual([]);
  });

  it("filtro de cargo casa a chave da tela com o id do posto", () => {
    expect(pessoaDoCargo(pessoas[1]!, "local:0", cargos)).toBe(true);
    expect(pessoaDoCargo(pessoas[0]!, "local:0", cargos)).toBe(false);
    expect(valeParaCargo(treinos[1]!, "local:0")).toBe(true);
    expect(valeParaCargo(treinos[0]!, "local:0")).toBe(false);
  });

  it("selo de quem fez", () => {
    const [l1, l2, l3] = montarPainel(treinos, regs, pessoas, cargos).linhas;
    expect(seloDeQuemFez(l1!)).toEqual({ estado: "feito", texto: "Todos (1)" });
    expect(seloDeQuemFez(l2!)).toEqual({ estado: "andamento", texto: "1 de 3" });
    // t3 é inativo: não cobra ninguém, então o selo fica neutro.
    expect(seloDeQuemFez(l3!)).toEqual({ estado: "na", texto: "0 de 1" });
  });

  it("cargo que saiu do cadastro avisa em vez de dizer que ninguém tem o cargo", () => {
    const [l] = montarPainel([treino("t9", ["ref:99"])], [], pessoas, cargos).linhas;
    expect(l!.cargoFora).toBe(true);
    expect(seloDeQuemFez(l!)).toEqual({ estado: "atencao", texto: "Cargo fora do cadastro" });
  });

  it("pessoa sem posto só deve os treinamentos sem cargo; registro repetido conta uma vez", () => {
    const p = montarPainel(treinos, [...regs, registro("t1", "a", 70, "2026-11-01")], [pessoa("d", null)], cargos);
    expect(p.faltas.map((f) => f.treinamentos.map((t) => t.id))).toEqual([["t2"]]);
    expect(p.linhas[0]!.media).toBe(90);
  });

  it("avisa quando a API pode ter cortado os registros", () => {
    const muitos = Array.from({ length: LIMITE_REGISTROS }, (_, i) => registro("t1", "p" + i, 80, "2026-12-01"));
    expect(montarPainel(treinos, muitos, pessoas, cargos).limitado).toBe(true);
    expect(montarPainel(treinos, regs, pessoas, cargos).limitado).toBe(false);
  });
});
