import { describe, expect, it } from "vitest";
import * as R from "./regras.ts";
import type { CargoDaLista } from "./site.ts";

const C = (nome: string, categoria: string, extra: Partial<CargoDaLista["j"]> = {}, inativo = false): CargoDaLista => ({
  j: { nome, categoria, cbo: "", ...extra },
  key: "local:" + nome,
  inativo,
});

describe("cargos C/salários: busca, filtro e textos", () => {
  it("busca no nome, no nome reduzido, no CBO e na categoria, sem diferença de maiúscula", () => {
    const padeiro = C("Padeiro", "Produção", { cbo: "8483-05", nomeReduzido: "Pad" });
    expect(R.passa("PADEIRO", "")(padeiro)).toBe(true);
    expect(R.passa("8483", "")(padeiro)).toBe(true);
    expect(R.passa("produção", "")(padeiro)).toBe(true);
    expect(R.passa("barista", "")(padeiro)).toBe(false);
  });

  it("o filtro de categoria é exato", () => {
    expect(R.passa("", "Produção")(C("Padeiro", "Produção"))).toBe(true);
    expect(R.passa("", "Produ")(C("Padeiro", "Produção"))).toBe(false);
  });

  it("categorias sem repetir, sem vazias, em ordem alfabética", () => {
    expect(R.categorias([C("a", "Loja"), C("b", "Café"), C("c", "Loja"), C("d", "")])).toEqual(["Café", "Loja"]);
  });

  it("contagem no singular e no plural; Ano vira Inativo no desativado", () => {
    expect(R.descricaoDaContagem(1)).toBe("1 cargo");
    expect(R.descricaoDaContagem(32)).toBe("32 cargos");
    expect(R.estadoDaLinha(C("a", "x", { ano: "2025" }))).toBe("2025");
    expect(R.estadoDaLinha(C("a", "x", { ano: "2025" }, true))).toBe("Inativo");
  });

  it("o id do cargo é o que o posto guarda: ref:N no de referência, o id próprio no local", () => {
    expect(R.idDoCargo({ key: "ref:3", j: { nome: "Padeiro" } })).toBe("ref:3");
    expect(R.idDoCargo({ key: "local:0", j: { id: "a1", nome: "Barista" } })).toBe("a1");
    expect(R.idDoCargo({ key: "local:1", j: { nome: "Sem id" } })).toBe("local:1");
  });

  it("vagas do cargo: falta e sobra posto a posto, sem uma cobrir a outra", () => {
    expect(R.textoDasVagas(undefined).texto).toBe("—");
    expect(R.textoDasVagas({ previstas: 3, ocupadas: 2, faltam: 1, acima: 0 })).toMatchObject({
      texto: "2 de 3",
      alerta: true,
    });
    const meio = R.textoDasVagas({ previstas: 4, ocupadas: 4, faltam: 2, acima: 2 });
    expect(meio.alerta).toBe(true);
    expect(meio.dica).toBe("4 de 4 vagas ocupadas · falta 2 · 2 acima");
    expect(R.textoDasVagas({ previstas: 2, ocupadas: 2, faltam: 0, acima: 0 }).alerta).toBe(false);
  });

  it("desativar pede duas confirmações; reativar, uma", () => {
    expect(R.textosDaConfirmacao("Barista", false, 1).botao).toBe("Continuar");
    expect(R.textosDaConfirmacao("Barista", false, 2).botao).toBe("Sim, desativar");
    expect(R.textosDaConfirmacao("Barista", true, 1)).toMatchObject({
      titulo: "Reativar cargo?",
      botao: "Sim, reativar",
    });
  });
});
