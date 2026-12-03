import type { LugarDp, PostoDp } from "@cicluz/shared";
import { describe, expect, it } from "vitest";
import { lerAparelho, montarQuadro, situacaoDaLinha } from "./lotacao";

// Dados fictícios.
const lugar = (id: string, paiId: string | null, nivel: number, ordem: number, nome: string): LugarDp => ({
  id,
  paiId,
  nivel,
  ordem,
  nome,
  sigla: null,
  cor: null,
});
const posto = (
  id: string,
  localId: string,
  cargoId: string,
  vagasPrevistas: number,
  horarioId: string | null = null,
): PostoDp => ({
  id,
  localId,
  cargoId,
  cargoNome: cargoId,
  horarioId,
  horarioNome: null,
  contratacao: "clt",
  pagamento: "mensalista",
  vagasPrevistas,
});
const LUGARES = [lugar("a1", null, 1, 0, "Loja"), lugar("s2", "a1", 2, 1, "Padaria"), lugar("s1", "a1", 2, 0, "Caixa")];

describe("Quadro de Lotação: regras", () => {
  it("situação de cada posto", () => {
    expect(situacaoDaLinha(4, 3)).toEqual({ situacao: "falta", diferenca: 1 });
    expect(situacaoDaLinha(2, 2)).toEqual({ situacao: "completo", diferenca: 0 });
    expect(situacaoDaLinha(1, 3)).toEqual({ situacao: "acima", diferenca: 2 });
    expect(situacaoDaLinha(0, 0)).toEqual({ situacao: "sem-vaga", diferenca: 0 });
  });

  it("conta só pessoa ativa com o cargo e o lugar; grupos na ordem da árvore com o caminho", () => {
    const pessoas = [
      { id: "1", status: "ATIVO", jobKey: "ref:3", orgUnitIds: ["s1"] },
      { id: "2", status: "ATIVO", jobKey: "ref:3", orgUnitIds: ["s2"] },
      { id: "3", status: "ATIVO", jobKey: "ref:9", orgUnitIds: ["s1"] },
    ];
    const { grupos, resumo } = montarQuadro(
      LUGARES,
      [posto("p2", "s2", "ref:5", 2), posto("p1", "s1", "ref:3", 4)],
      pessoas,
      new Map(),
    );
    expect(grupos.map((g) => g.caminho)).toEqual(["Loja › Caixa", "Loja › Padaria"]);
    expect(grupos[0]!.linhas[0]).toMatchObject({ ocupadas: 1, situacao: "falta", diferenca: 3 });
    expect(grupos[1]!.linhas[0]).toMatchObject({ ocupadas: 0, situacao: "falta", diferenca: 2 });
    expect(resumo).toEqual({ previstas: 6, ocupadas: 1, faltam: 5, acima: 0 });
  });

  it("dois postos do mesmo cargo no lugar: o horário atual da pessoa decide; sem horário vai para o primeiro", () => {
    const pessoas = [
      { id: "1", status: "ATIVO", jobKey: "ref:3", orgUnitIds: ["s1"] },
      { id: "2", status: "ATIVO", jobKey: "ref:3", orgUnitIds: ["s1"] },
      { id: "3", status: "ATIVO", jobKey: "ref:3", orgUnitIds: ["s1"] },
    ];
    const postos = [posto("m", "s1", "ref:3", 2, "hr-manha"), posto("t", "s1", "ref:3", 1, "hr-tarde")];
    const { grupos, resumo } = montarQuadro(LUGARES, postos, pessoas, new Map([["2", "hr-tarde"]]));
    expect(grupos[0]!.linhas.map((l) => [l.posto.id, l.ocupadas, l.situacao])).toEqual([
      ["m", 2, "completo"],
      ["t", 1, "completo"],
    ]);
    expect(resumo).toEqual({ previstas: 3, ocupadas: 3, faltam: 0, acima: 0 });
  });

  it("lê o aparelho: só ATIVO; horário atual é o último vínculo já começado", () => {
    const itens: Record<string, string> = {
      "cicluz-pessoas-v1": JSON.stringify({
        version: 1,
        people: [
          { id: "1", status: "ATIVO" },
          { id: "2", status: "INATIVO" },
        ],
      }),
      "cicluz-jornadas-v1": JSON.stringify({
        links: [
          { personId: "1", kind: "jornada", modelId: "hr-a", from: "2026-01-01", createdAt: "a" },
          { personId: "1", kind: "jornada", modelId: "hr-b", from: "2026-11-01", createdAt: "b" },
          { personId: "1", kind: "jornada", modelId: "hr-futuro", from: "2027-01-01", createdAt: "c" },
        ],
      }),
    };
    const { pessoas, horarioAtual } = lerAparelho({ getItem: (k) => itens[k] ?? null }, "2026-12-03");
    expect(pessoas!.map((p) => p.id)).toEqual(["1"]);
    expect(horarioAtual.get("1")).toBe("hr-b");
    expect(lerAparelho({ getItem: () => null }, "2026-12-03").pessoas).toBeNull();
  });
});
