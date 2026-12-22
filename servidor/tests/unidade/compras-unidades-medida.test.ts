import { describe, expect, it } from "vitest";
import {
  ordenarUnidades,
  siglaDaUnidade,
  siglasAtivas,
  siglasDoProduto,
  unidadeMedidaSchema,
  unidadesVindasDoDocumento,
  usosDasSiglas
} from "@cicluz/shared";

// Unidades de Medida (migração para React, entrega 11): as regras que saíram de dist/compras/telas-produto-extras.js.
describe("unidades de medida: regras", () => {
  it("a sigla tem a máscara da tela antiga: maiúsculas, só A–Z, 0–9 e /, até 6", () => {
    expect(siglaDaUnidade(" un/cx ")).toBe("UN/CX");
    expect(siglaDaUnidade("Saco-25kg")).toBe("SACO25");
    expect(siglaDaUnidade("ção")).toBe("O"); // Ç e Ã saem, como no campo da tela antiga
    expect(siglaDaUnidade(null)).toBe("");
  });

  it("o esquema pede sigla e nome (até 40) e tira os espaços a mais do nome", () => {
    expect(unidadeMedidaSchema.parse({ sigla: "pct", nome: "  Pacote   grande ", ativa: true })).toEqual({ sigla: "PCT", nome: "Pacote grande", ativa: true });
    expect(unidadeMedidaSchema.safeParse({ sigla: "--", nome: "X", ativa: true }).error?.issues[0]?.message).toBe("Informe a sigla da unidade.");
    expect(unidadeMedidaSchema.safeParse({ sigla: "X", nome: " ", ativa: true }).error?.issues[0]?.message).toBe("Informe o nome da unidade.");
    expect(unidadeMedidaSchema.safeParse({ sigla: "X", nome: "a".repeat(41), ativa: true }).success).toBe(false);
  });

  it("a lista: ativas primeiro, cada grupo pela sigla; as escolhas oferecem só as ativas", () => {
    const lista = [
      { sigla: "UN", ativa: true },
      { sigla: "BAND", ativa: false },
      { sigla: "CX", ativa: true }
    ];
    expect(ordenarUnidades(lista).map((u) => u.sigla)).toEqual(["CX", "UN", "BAND"]);
    expect(siglasAtivas(lista)).toEqual(["CX", "UN"]);
  });

  it("a cópia do documento: mesmo id, máscara, sem sigla vazia ou repetida; sem lista, as iniciais do Compras", () => {
    const doc = { unidades: [{ id: "a", sigla: "cx", nome: "" }, { id: "b", sigla: "CX", nome: "Outra" }, { id: "a", sigla: "FD", nome: "Fardo", ativa: false }, "pct", { sigla: "" }] };
    expect(unidadesVindasDoDocumento(doc)).toEqual([
      { id: "a", sigla: "CX", nome: "CX", ativa: true },
      { id: "a-fd", sigla: "FD", nome: "Fardo", ativa: false },
      { id: "un-pct", sigla: "PCT", nome: "PCT", ativa: true }
    ]);
    const iniciais = unidadesVindasDoDocumento(null);
    expect(iniciais).toHaveLength(11);
    expect(iniciais[0]).toEqual({ id: "un-un", sigla: "UN", nome: "Unidade", ativa: true });
    expect(unidadesVindasDoDocumento({ unidades: [] })).toHaveLength(11);
  });

  it("as siglas que o produto usa: medidas, unidade de estoque, venda, conversões e os níveis da compra", () => {
    const p = {
      embalagem: "cx",
      medidaCompra: "KG",
      unidadeIndividual: "G",
      unidade: "KG",
      vendaUnidade: "ML",
      conversoes: [{ unidade: "DZ" }],
      compraNiveis: [{ unidade: "UN/FD" }, { unidade: "SC" }]
    };
    expect([...siglasDoProduto(p)].sort()).toEqual(["CX", "DZ", "G", "KG", "ML", "SC", "UN/FD"]);
    expect(siglasDoProduto(null).size).toBe(0);
    const usos = usosDasSiglas([p, { embalagem: "CX" }, { medidaCompra: "LT" }]);
    expect([usos.get("CX"), usos.get("KG"), usos.get("LT"), usos.get("PCT")]).toEqual([2, 1, 1, undefined]);
  });
});
