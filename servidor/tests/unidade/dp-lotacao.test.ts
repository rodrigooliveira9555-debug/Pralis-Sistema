import { Lotacao, type ColaboradorResumo, type LugarDp, type PostoDp } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

const { montarQuadro, ocupadasPorPosto, situacaoDaLinha, vagasPorCargo } = Lotacao;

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

  it("conta pelo posto aberto de cada colaborador; grupos na ordem da árvore com o caminho", () => {
    const { grupos, resumo } = montarQuadro(
      LUGARES,
      [posto("p2", "s2", "ref:5", 2), posto("p1", "s1", "ref:3", 4)],
      new Map([["p1", 1]]),
    );
    expect(grupos.map((g) => g.caminho)).toEqual(["Loja › Caixa", "Loja › Padaria"]);
    expect(grupos[0]!.linhas[0]).toMatchObject({ ocupadas: 1, situacao: "falta", diferenca: 3 });
    expect(grupos[1]!.linhas[0]).toMatchObject({ ocupadas: 0, situacao: "falta", diferenca: 2 });
    expect(resumo).toEqual({ previstas: 6, ocupadas: 1, faltam: 5, acima: 0 });
  });

  it("ocupado = colaborador ATIVO com posto aberto (candidato, inativo e sem posto não contam)", () => {
    const c = (id: string, situacao: ColaboradorResumo["situacao"], postoId: string | null): ColaboradorResumo => ({
      id,
      nome: id,
      situacao,
      turno: null,
      versao: 1,
      criadoEm: "2026-12-03T10:00:00Z",
      posto: postoId ? { postoId, inicio: "2026-12-01", posto: null, localNome: null } : null,
      contato: null,
      cpf: null,
      admissao: null,
    });
    const conta = ocupadasPorPosto([
      c("1", "ativo", "m"),
      c("2", "ativo", "m"),
      c("3", "candidato", "m"),
      c("4", "inativo", "t"),
      c("5", "ativo", null),
      c("6", "ativo", "t"),
    ]);
    expect([...conta.entries()]).toEqual([
      ["m", 2],
      ["t", 1],
    ]);
  });

  it("vagas por cargo: soma os postos do cargo, conta só ativos e faz falta e sobra posto a posto", () => {
    const c = (id: string, situacao: ColaboradorResumo["situacao"], postoId: string): ColaboradorResumo => ({
      id,
      nome: "Pessoa " + id,
      situacao,
      turno: null,
      versao: 1,
      criadoEm: "2026-12-03T10:00:00Z",
      posto: { postoId, inicio: "2026-12-01", posto: null, localNome: null },
      contato: null,
      cpf: null,
      admissao: null,
    });
    // ref:3 tem dois postos: m prevê 2 e tem 4 (2 acima); t prevê 2 e tem 0 (falta 2). A sobra de um não cobre a falta do outro.
    const v = vagasPorCargo(
      [posto("m", "s1", "ref:3", 2), posto("t", "s1", "ref:3", 2), posto("pd", "s2", "local-a", 1)],
      [c("4", "ativo", "m"), c("2", "ativo", "m"), c("3", "ativo", "m"), c("1", "ativo", "m"), c("5", "inativo", "t"), c("6", "ativo", "pd")],
    );
    expect(v.get("ref:3")).toEqual({ previstas: 4, ocupadas: 4, faltam: 2, acima: 2, postos: 2, pessoas: ["Pessoa 1", "Pessoa 2", "Pessoa 3", "Pessoa 4"] });
    expect(v.get("local-a")).toMatchObject({ previstas: 1, ocupadas: 1, faltam: 0, acima: 0 });
  });
});
