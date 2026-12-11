import { describe, expect, it } from "vitest";
import type { GrupoLotacao, LinhaLotacao } from "@cicluz/shared/dp/lotacao.ts";
import * as R from "./regras.ts";

const L = (
  id: string,
  cargo: string,
  horario: string,
  previstas: number,
  ocupadas: number,
  situacao: LinhaLotacao["situacao"],
) =>
  ({
    posto: {
      id,
      localId: "s",
      cargoId: "c",
      cargoNome: cargo,
      horarioId: null,
      horarioNome: horario,
      contratacao: "clt",
      pagamento: "m",
      vagasPrevistas: previstas,
    },
    ocupadas,
    situacao,
    diferenca: Math.abs(previstas - ocupadas),
  }) as LinhaLotacao;
const G = (caminho: string, linhas: LinhaLotacao[]) => ({
  lugar: { id: caminho } as GrupoLotacao["lugar"],
  caminho,
  linhas,
});

describe("quadro de lotação: filtros e ocupação", () => {
  const grupos = [
    G("Loja › Caixa", [
      L("1", "Operador de Caixa", "Manhã", 2, 1, "falta"),
      L("2", "Operador de Caixa", "Tarde", 1, 1, "completo"),
    ]),
    G("Loja › Padaria", [L("3", "Padeiro", "Manhã", 1, 2, "acima")]),
  ];
  it("mostra só a situação escolhida e tira o lugar que ficou vazio", () => {
    expect(R.filtrar(grupos, "falta", "").map((g) => g.linhas.map((l) => l.posto.id))).toEqual([["1"]]);
    expect(R.filtrar(grupos, "acima", "").map((g) => g.caminho)).toEqual(["Loja › Padaria"]);
  });
  it("a busca casa cargo, horário e lugar, sem acento", () => {
    expect(R.filtrar(grupos, "", "padaria").map((g) => g.caminho)).toEqual(["Loja › Padaria"]);
    expect(R.filtrar(grupos, "", "TARDE")[0]!.linhas.map((l) => l.posto.id)).toEqual(["2"]);
    expect(R.filtrar(grupos, "", "xyz")).toEqual([]);
  });
  it("ocupação do lugar e percentual com falta e sobra posto a posto", () => {
    expect(R.ocupacao(grupos[0]!.linhas)).toEqual({
      previstas: 3,
      ocupadas: 2,
      faltam: 1,
      acima: 0,
      texto: "2 de 3 vagas · falta 1",
      alerta: true,
    });
    expect(R.ocupacao([L("2", "x", "y", 1, 1, "completo")]).alerta).toBe(false);
    // Um posto com 2 a menos e outro com 2 a mais: 4 de 4, mas falta 2 e sobra 2 (não se anulam).
    const meio = R.ocupacao([L("a", "x", "y", 2, 0, "falta"), L("b", "x", "y", 2, 4, "acima")]);
    expect(meio).toMatchObject({ texto: "4 de 4 vagas · falta 2 · 2 acima", alerta: true });
    expect(R.percentual(4, 2)).toBe(50);
    expect(R.percentual(3, 1)).toBe(67);
    expect(R.percentual(1, 0)).toBe(100);
    expect(R.percentual(0, 0)).toBeNull();
  });
});
