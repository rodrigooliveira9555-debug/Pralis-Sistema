import { describe, expect, it } from "vitest";
import { casarGrupo, casarLocal, limparNome, limparNomeDoProduto, nomeForaDaRegra, nomeTemNumero, origemPeloGrupo, unidadesNoNome, papeisDosGrupos, produtoCriacaoSchema, separarGrupo, vinculoManualDe } from "@cicluz/shared";

// Origem pelo grupo (Ficha do Produto, passo 3; P-72 resposta 4).
describe("origem do produto pelo grupo", () => {
  it("a marca papelProducao do grupo manda, pelo id, mesmo com outro nome", () => {
    const papeis = papeisDosGrupos({ mercadorias: [{ id: "g10", name: "MASSAS", papelProducao: "base" }, { id: "g3", name: "FAB. PRÓPRIA" }] });
    expect([...papeis]).toEqual([["g10", "base"]]);
  });
  it("sem marca no documento ainda: os nomes de antes e os de agora", () => {
    const papeis = papeisDosGrupos({ mercadorias: [{ id: "g10", name: "FAB. PRÓPRIA" }, { id: "g11", name: "FAB. PRÓPRIA PROD BASE" }, { id: "g3", name: "BEBIDAS" }] });
    expect([...papeis].sort()).toEqual([["g10", "final"], ["g11", "base"]]);
  });
  it("fabricado nasce com a ficha pendente e mantém a situação que já tinha; comprado não tem papel nem ficha", () => {
    const papeis = new Map([["g10", "final" as const]]);
    expect(origemPeloGrupo("g10", papeis)).toEqual({ origem: "fabricado", papelProducao: "final", situacaoFicha: "pendente" });
    expect(origemPeloGrupo("g10", papeis, "completa")).toEqual({ origem: "fabricado", papelProducao: "final", situacaoFicha: "completa" });
    expect(origemPeloGrupo("g3", papeis, "completa")).toEqual({ origem: "comprado", papelProducao: null, situacaoFicha: null });
    expect(origemPeloGrupo(null, papeis)).toEqual({ origem: "comprado", papelProducao: null, situacaoFicha: null });
  });
  it("documento ausente ou estranho não quebra", () => {
    expect(papeisDosGrupos(null).size).toBe(0);
    expect(papeisDosGrupos({ mercadorias: "x" }).size).toBe(0);
  });
  it("nome do app de antes casa com o grupo renomeado; RN03 nome com número", () => {
    const grupos = [{ id: "g10", nome: "FAB. PRÓPRIA PROD FINAL", subgrupos: [{ id: "g10s0", nome: "PANIFICAÇÃO" }] }];
    expect(casarGrupo("MER FAB. PROPRIA - PANIFICACAO", grupos)).toEqual({ grupoId: "g10", subgrupoId: "g10s0" });
    expect([nomeTemNumero("PÃO 50G"), nomeTemNumero("PÃO DE SAL")]).toEqual([true, false]);
  });
});

// RN03 ampliada (pedido do Zé, 08/12/2026): nome sem número e sem unidade de medida, por extenso ou abreviada.
describe("nome do produto sem número nem unidade de medida", () => {
  it("acha a unidade em qualquer forma: abreviada, por extenso, com acento, maiúscula ou ponto", () => {
    for (const nome of ["Café 500 G", "Café Gr", "Café grs.", "Farinha KG", "Farinha Kgs", "Farinha quilo", "Farinha Quilos", "Farinha kilograma",
      "Leite L", "Leite LT", "Leite lts", "Leite litros", "Água ml", "Água Mililitros", "Ovos dz", "Ovos Dúzia", "Ovos duzias", "Copos un",
      "Copos Und", "Copos unid.", "Copos unidades", "Fita cm", "Fita centímetros", "Fita mm", "Fita metros", "Chocolate oz", "Queijo lb",
      "Vitamina mg", "Guardanapo milheiro", "Açúcar Tonelada"]) {
      expect(nomeForaDaRegra(nome), nome).toBe(true);
    }
  });
  it("não confunde palavra do nome com unidade (só a palavra inteira conta)", () => {
    for (const nome of ["Leite", "Pão de Ló", "Milho Verde", "Mil Folhas", "Bolo Três Leites", "Grão de Bico", "Caixa conjugada", "M&M'S", "Unicórnio", "Glacê", "Kit Kat", "Litoral"]) {
      expect(nomeForaDaRegra(nome), nome).toBe(false);
    }
    expect(unidadesNoNome("Suco de Uva 300 ML")).toEqual(["ml"]);
  });
  it("enquanto digita: o número sai na hora; a unidade sai quando a palavra termina; ao sair do campo, sai também a última", () => {
    expect(limparNomeDoProduto("Pão de sal 50")).toEqual({ nome: "Pão de sal ", tirou: true });
    expect(limparNomeDoProduto("Leite L")).toEqual({ nome: "Leite L", tirou: false }); // pode ser o começo de "Leite Longa Vida"
    expect(limparNomeDoProduto("Leite L ")).toEqual({ nome: "Leite ", tirou: true });
    expect(limparNomeDoProduto("Coca 2 litros ")).toEqual({ nome: "Coca ", tirou: true });
    expect(limparNomeDoProduto("Café 500g", true)).toEqual({ nome: "Café", tirou: true });
    expect(limparNomeDoProduto("Farinha de trigo kg", true)).toEqual({ nome: "Farinha de trigo", tirou: true });
    expect(limparNomeDoProduto("Pão de Ló", true)).toEqual({ nome: "Pão de Ló", tirou: false });
  });
});

// Regras puras dos produtos no servidor (shared/src/produtos.ts). Dados fictícios.
const WJ = "⁠";
const GRUPOS = [
  { id: "g3", nome: "BEBIDAS", subgrupos: [{ id: "g3s0", nome: "REFRIGERANTES" }] },
  { id: "g15", nome: "INATIVOS", subgrupos: [] }
];
const NOS = [
  { id: "a-lj", nome: "LJ", caminho: ["LJ"] },
  { id: "s-vit", nome: "VITRINES", caminho: ["LJ", "VITRINES"] },
  { id: "s-e1", nome: "ESTOQUE", caminho: ["LJ", "ESTOQUE"] },
  { id: "s-e2", nome: "ESTOQUE", caminho: ["PROD.", "ESTOQUE"] }
];

describe("regras dos produtos", () => {
  it("normaliza tirando U+2060, acento, caixa e espaços", () => {
    expect(limparNome(" mer " + WJ + "Fab.  Própria ")).toBe("MER FAB. PROPRIA");
    expect(separarGrupo("MER " + WJ + "BEBIDAS - " + WJ + "SUCOS")).toEqual({ grupo: "BEBIDAS", sub: "SUCOS" });
    expect(separarGrupo("")).toBeNull();
  });

  it("grupo casa só exato; subgrupo inexistente não casa parecido", () => {
    expect(casarGrupo("MER BEBIDAS - REFRIGERANTES", GRUPOS)).toEqual({ grupoId: "g3", subgrupoId: "g3s0" });
    expect(casarGrupo("MER INATIVOS", GRUPOS)).toEqual({ grupoId: "g15", subgrupoId: null });
    expect(casarGrupo("MER BEBIDAS - VINHOS", GRUPOS)).toBeNull();
    expect(casarGrupo("MER BEBIDA - REFRIGERANTES", GRUPOS)).toBeNull();
  });

  it("local casa por nome ou caminho; nome repetido é ambíguo", () => {
    expect(casarLocal(["LJ - VITRINES"], NOS)).toBe("s-vit");
    expect(casarLocal(["vitrines"], NOS)).toBe("s-vit");
    expect(casarLocal(["ESTOQUE"], NOS)).toBeNull();
    expect(casarLocal(["-", "", "PROD. - ESTOQUE"], NOS)).toBe("s-e2");
  });

  it("dinheiro com no máximo 2 casas; sai como texto para o numeric", () => {
    const base = { nome: "X", descricao: "X", tipo: "revenda", status: "ativo", liberadoCompra: true, calculoAutomatico: false };
    expect(produtoCriacaoSchema.parse({ ...base, custo: 10.5, precoVenda: "15.90" })).toMatchObject({ custo: "10.5", precoVenda: "15.90" });
    expect(produtoCriacaoSchema.safeParse({ ...base, custo: "0.455" }).success).toBe(false);
    expect(produtoCriacaoSchema.safeParse({ ...base, precoVenda: -1 }).success).toBe(false);
  });

  it("vínculo manual lido do dados", () => {
    expect(vinculoManualDe({ vinculoManual: { grupo: true } })).toEqual({ grupo: true });
    expect(vinculoManualDe(null)).toEqual({});
  });
});
