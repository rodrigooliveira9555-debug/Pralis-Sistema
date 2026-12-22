import { ProdutoRegras as R } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// "Como se compra" encadeado, referências de compra e de venda (pedido do Zé, 09/12/2026): shared/src/produto/compra.ts.

const LEITE: R.NivelCompra[] = [
  { unidade: "UN/PLT", quantidade: 1 },
  { unidade: "UN/CX", quantidade: 5 },
  { unidade: "UN/PCT", quantidade: 40 },
  { unidade: "KG", quantidade: 0.4 },
];
const OVOS: R.NivelCompra[] = [
  { unidade: "UN/CX", quantidade: 1 },
  { unidade: "UN", quantidade: 360 },
  { unidade: "KG", quantidade: 0.05 },
];

describe("compra encadeada", () => {
  it("unidade de estoque pela regra de antes: UN antes do KG conta em UN; embalagem antes do KG conta em KG", () => {
    expect(R.unidadeDeEstoqueDaCompra(OVOS)).toBe("UN");
    expect(R.unidadeDeEstoqueDaCompra(LEITE)).toBe("KG");
    expect(
      R.unidadeDeEstoqueDaCompra([
        { unidade: "UN/SC", quantidade: 1 },
        { unidade: "KG", quantidade: 25 },
      ]),
    ).toBe("KG");
    expect(R.unidadeDeEstoqueDaCompra([{ unidade: "UN", quantidade: 1 }])).toBe(
      "UN",
    );
    expect(R.unidadeDeEstoqueDaCompra([{ unidade: "KG", quantidade: 1 }])).toBe(
      "KG",
    );
  });

  it("fator de cada nível para a unidade de estoque", () => {
    expect([0, 1, 2].map((i) => R.fatorDoNivel(LEITE, i))).toEqual([
      80, 16, 0.4,
    ]);
    expect([0, 1].map((i) => R.fatorDoNivel(OVOS, i))).toEqual([360, 1]);
    // Produto já cadastrado com estoque em UN não troca: o fator passa a ser em pacotes.
    expect(R.fatorDoNivel(LEITE, 0, "UN")).toBe(200);
  });

  it("referências possíveis e o texto de cada uma", () => {
    expect(R.niveisDeReferencia(LEITE)).toEqual([0, 1, 2]);
    expect(R.textoReferencia(LEITE, 0, "leite em pó italac")).toBe(
      "UN/PLT DE LEITE EM PÓ ITALAC C/ 5 UN/CX C/ 40 UN/PCT C/ 0,400 KG",
    );
    expect(R.textoReferencia(LEITE, 2, "leite em pó italac", true)).toBe(
      "UN/PCT DE LEITE EM PÓ ITALAC C/ APROXIMADAMENTE 0,400 KG",
    );
    expect(R.niveisDeReferencia([{ unidade: "KG", quantidade: 1 }])).toEqual([
      0,
    ]);
  });

  it("problemas: unidade repetida, quantidade inteira, 3 casas, cadeia pela metade e referência principal", () => {
    const c = (
      niveis: R.NivelCompra[],
      referencias: string[] = [],
      principal = "",
    ) => ({ niveis, aproximado: false, referencias, principal });
    expect(R.problemasDaCompra(c(LEITE, ["UN/CX"], "UN/CX"), true)).toEqual([]);
    expect(
      R.problemasDaCompra(
        c([
          { unidade: "UN/CX", quantidade: 1 },
          { unidade: "UN", quantidade: 2.5 },
        ]),
        false,
      ),
    ).toContain("A quantidade de UN dentro de 1 UN/CX é um número inteiro.");
    expect(
      R.problemasDaCompra(
        c([
          { unidade: "UN/PCT", quantidade: 1 },
          { unidade: "KG", quantidade: 0.4005 },
        ]),
        false,
      ),
    ).toContain("Use no máximo 3 casas decimais em KG (ex.: 0,400).");
    expect(
      R.problemasDaCompra(c([{ unidade: "UN/CX", quantidade: 1 }]), true),
    ).toContain("Diga o que vem dentro de 1 UN/CX.");
    expect(
      R.problemasDaCompra(c([{ unidade: "UN/CX", quantidade: 1 }]), false),
    ).toEqual([]);
    expect(R.problemasDaCompra(c(OVOS), true)).toContain(
      "Marque ao menos uma referência de compra.",
    );
    expect(R.problemasDaCompra(c(OVOS, ["UN/CX"], "UN"), false)).toContain(
      "Escolha qual referência de compra é a principal.",
    );
    expect(
      R.problemasDaCompra(
        c([
          { unidade: "UN/CX", quantidade: 1 },
          { unidade: "UN/CX", quantidade: 2 },
        ]),
        false,
      )[0],
    ).toBe("UN/CX aparece duas vezes: cada nível é uma unidade diferente.");
  });

  it("os campos de antes saem da referência principal (o Compras e a Produção seguem lendo o mesmo)", () => {
    const ovos = R.camposAntigosDaCompra({
      niveis: OVOS,
      aproximado: true,
      referencias: ["UN/CX"],
      principal: "UN/CX",
    });
    expect(ovos).toEqual({
      embalagem: "CX",
      cDe: "C/",
      qtdEmbalagem: 360,
      medidaCompra: "UN",
      quantidadeIndividual: 0.05,
      unidadeIndividual: "KG",
      compraAproximada: true,
    });
    const leite = R.camposAntigosDaCompra({
      niveis: LEITE,
      aproximado: false,
      referencias: ["UN/PLT", "UN/PCT"],
      principal: "UN/PCT",
    });
    expect(leite).toMatchObject({
      embalagem: "PCT",
      cDe: "DE",
      qtdEmbalagem: 0.4,
      medidaCompra: "KG",
    });
    // Pela metade: sem medida de compra (o produto liberado aparece pendente).
    expect(
      R.camposAntigosDaCompra({
        niveis: [{ unidade: "UN/CX", quantidade: 1 }],
        aproximado: false,
        referencias: [],
        principal: "",
      }).medidaCompra,
    ).toBe("");
  });

  it("o produto de antes é lido no formato novo, sem perder nada (G vira KG)", () => {
    const antes = {
      embalagem: "CX",
      cDe: "C/",
      qtdEmbalagem: 360,
      medidaCompra: "UN",
      quantidadeIndividual: 50,
      unidadeIndividual: "G",
      compraAproximada: true,
    };
    const c = R.compraDosCamposAntigos(antes);
    expect(c).toEqual({
      niveis: OVOS,
      aproximado: true,
      referencias: ["UN/CX"],
      principal: "UN/CX",
    });
    // Ida e volta: os campos de antes que importam para o Compras continuam os mesmos.
    expect(R.camposAntigosDaCompra(c, "UN")).toMatchObject({
      embalagem: "CX",
      qtdEmbalagem: 360,
      medidaCompra: "UN",
    });
    expect(
      R.compraDosCamposAntigos({
        embalagem: "SC",
        medidaCompra: "KG",
        qtdEmbalagem: 25,
      }).niveis,
    ).toEqual([
      { unidade: "UN/SC", quantidade: 1 },
      { unidade: "KG", quantidade: 25 },
    ]);
    expect(
      R.compraDosCamposAntigos({
        embalagem: "BAND",
        medidaCompra: "UN",
        qtdEmbalagem: 6,
      }).niveis[0]!.unidade,
    ).toBe("BAND");
    expect(R.compraDosCamposAntigos({}).niveis).toEqual([]);
  });

  it("fator da referência gravada (recebimento em UN/CX ou CX)", () => {
    const d = {
      compraNiveis: LEITE,
      compraReferencias: ["UN/PLT", "UN/CX"],
      compraPrincipal: "UN/PLT",
      unidade: "KG",
    };
    expect(R.fatorDaReferencia(d, "UN/CX")).toBe(16);
    expect(R.fatorDaReferencia(d, "CX")).toBe(16);
    expect(R.fatorDaReferencia(d, "UN/FD")).toBeNull();
  });

  it("referência de venda e nome final sem a marca", () => {
    expect(R.textoReferenciaVenda("cx de ovos", 360, "UN")).toBe(
      "CX DE OVOS 360 UN",
    );
    expect(R.montarNomeFinal("CX DE OVOS", 360, "UN")).toBe(
      "CX DE OVOS 360 UN",
    );
    expect(R.montarNomeFinal("TALENTO", 85, "G")).toBe("TALENTO 85 G");
  });

  it("produto base de fabricação própria leva a marca da empresa no nome (P-85, resposta 6)", () => {
    expect(R.montarNomeDaBase("Arroz", "Pralis", 200, "G")).toBe("ARROZ PRALIS 200 G");
    expect(R.montarNomeDaBase("massa de pizza", "PRALÍS", 1, "KG")).toBe("MASSA DE PIZZA PRALÍS 1 KG");
    // A marca que já está no nome não se repete; sem marca ou sem gramatura, fica o que houver.
    expect(R.montarNomeDaBase("RECHEIO PRALIS DE COCO", "Pralis", 0.5, "KG")).toBe("RECHEIO PRALIS DE COCO 0,5 KG");
    expect(R.montarNomeDaBase("Arroz", "", 200, "G")).toBe("ARROZ 200 G");
    expect(R.montarNomeDaBase("Arroz", "Pralis", 0, "G")).toBe("ARROZ PRALIS");
    // "PRALISMIX" não conta como a marca PRALIS (palavra inteira).
    expect(R.montarNomeDaBase("MASSA PRALISMIX", "Pralis", 1, "KG")).toBe("MASSA PRALISMIX PRALIS 1 KG");
  });
});
