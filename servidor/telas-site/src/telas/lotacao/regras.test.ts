import { describe, expect, it } from "vitest";
import type { GrupoLotacao, LinhaLotacao } from "@cicluz/shared/dp/lotacao.ts";
import * as R from "./regras.ts";

const L = (id: string, cargo: string, horario: string, previstas: number, ocupadas: number, situacao: LinhaLotacao["situacao"]) =>
  ({
    posto: { id, localId: "s", cargoId: "c", cargoNome: cargo, horarioId: null, horarioNome: horario, contratacao: "clt", pagamento: "m", vagasPrevistas: previstas },
    ocupadas,
    situacao,
    diferenca: Math.abs(previstas - ocupadas),
  }) as LinhaLotacao;
const G = (caminho: string, linhas: LinhaLotacao[]) => ({ lugar: { id: caminho } as GrupoLotacao["lugar"], caminho, linhas });

describe("quadro de lotação: filtros e ocupação", () => {
  const grupos = [
    G("Loja › Caixa", [L("1", "Operador de Caixa", "Manhã", 2, 1, "falta"), L("2", "Operador de Caixa", "Tarde", 1, 1, "completo")]),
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
  it("ocupação do lugar e percentual sem passar de 100", () => {
    expect(R.ocupacao(grupos[0]!.linhas)).toEqual({ previstas: 3, ocupadas: 2, texto: "2 de 3 vagas", alerta: true });
    expect(R.ocupacao([L("2", "x", "y", 1, 1, "completo")]).alerta).toBe(false);
    expect(R.percentual(3, 2)).toBe(67);
    expect(R.percentual(1, 2)).toBe(100);
    expect(R.percentual(0, 0)).toBeNull();
  });
});
