import { describe, expect, it } from "vitest";
import type { Componente, PgrResposta, Risco } from "@cicluz/shared/dp/pgr.ts";
import * as R from "./regras.ts";

const comp = (id: string, nome: string, restrito: boolean, ativo = true): Componente => ({
  id,
  nome,
  cas: null,
  restrito,
  motivo: restrito ? "NR-15" : "",
  ativo,
  versao: 1,
});
const risco = (id: string, cargoChave: string, extra: Partial<Risco> = {}): Risco => ({
  id,
  cargoChave,
  tipo: "fisico",
  perigo: "Calor",
  nivel: "baixo",
  componenteId: null,
  medidas: "",
  epiPecas: [],
  versao: 1,
  ...extra,
});
const dados: PgrResposta = {
  podeEditar: true,
  cargos: [
    { chave: "ref:0", nome: "Padeiro" },
    { chave: "ref:9", nome: "Cargo antigo" },
  ],
  epis: [{ id: "uni-60", nome: "LUVA" }],
  componentes: [comp("c1", "Cloro", false), comp("c2", "Amônia", true), comp("c3", "Formol", true, false)],
  riscos: [
    risco("1", "ref:0", {
      tipo: "quimico",
      perigo: "Cloro",
      nivel: "alto",
      componenteId: "c1",
      epiPecas: ["uni-60", "uni-99"],
    }),
    risco("2", "ref:0", { tipo: "psicossocial", perigo: "Metas", nivel: "muito_alto" }),
    risco("3", "ref:9"),
    risco("4", "local:2"),
  ],
};

describe("PGR na tela", () => {
  it("nome do cargo: o vigente vence o do servidor; o que sumiu fica com a chave", () => {
    const nomes = R.nomesDosCargos([{ chave: "ref:0", nome: "Padeiro Confeiteiro" }], dados.cargos);
    expect(nomes.get("ref:0")).toBe("Padeiro Confeiteiro");
    expect(nomes.get("ref:9")).toBe("Cargo antigo");
    const linhas = R.linhasDosRiscos(dados, nomes, "");
    expect(linhas.map((l) => l.cargo)).toEqual([
      "Cargo antigo",
      "local:2",
      "Padeiro Confeiteiro",
      "Padeiro Confeiteiro",
    ]);
  });

  it("dentro do cargo, o mais grave primeiro; nomes do componente e do EPI", () => {
    const linhas = R.linhasDosRiscos(dados, R.nomesDosCargos([], dados.cargos), "ref:0");
    expect(linhas.map((l) => l.risco.id)).toEqual(["2", "1"]);
    expect(linhas[0]).toMatchObject({ tipo: "Psicossocial", nivel: "Muito alto", componente: "", epi: "" });
    expect(linhas[1]).toMatchObject({ componente: "Cloro", epi: "LUVA, Peça uni-99" });
  });

  it("situação do componente e os que o risco pode escolher", () => {
    expect(R.situacaoDoComponente(dados.componentes[1]!)).toEqual({ texto: "Restrito", pill: "p-red" });
    expect(R.situacaoDoComponente(dados.componentes[2]!).texto).toBe("Inativo");
    expect(R.componentesParaEscolher(dados.componentes, null).map((c) => c.id)).toEqual(["c2", "c1"]);
    expect(R.componentesParaEscolher(dados.componentes, "c3").map((c) => c.id)).toEqual(["c2", "c1", "c3"]);
  });
});
