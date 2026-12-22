import { describe, expect, it } from "vitest";
import { FichaTecnica as FT, Taco, TACO_OFICIAL } from "@cicluz/shared";

// P-97, entrega 1 (Zé, 15/12/2026): a ficha usa o nome comum (o ingrediente da TACO) e o custo vem da COMPRA RECENTE MAIS BARATA (últimos 90
// dias; sem compra no período, a mais recente; sem compra nenhuma, o cadastro). Dados fictícios.
const hoje = new Date("2026-12-15T12:00:00Z");
const dias = (n: number) => new Date(hoje.getTime() - n * 86_400_000).toISOString();
// Farinha em saco de 25 kg (estoque em SC), em 5 kg (estoque em UN de 5 kg) e em kg.
const produtos: Record<string, FT.ProdutoDaMarca> = {
  saco25: { id: "saco25", unidade: "SC", quantidadeIndividual: 25, unidadeIndividual: "KG", custoUnitario: 100 },
  pct5: { id: "pct5", unidade: "UN", quantidadeIndividual: 5, unidadeIndividual: "KG", custoUnitario: 30 },
  kg: { id: "kg", unidade: "KG", custoUnitario: 6 }
};
const produto = (id: string) => produtos[id];
const escolher = (compras: FT.CompraRecebida[], extra: Partial<Parameters<typeof FT.escolherMarca>[0]> = {}) =>
  FT.escolherMarca({ ingredienteId: "ing-farinha", marcas: ["saco25", "pct5", "kg"], referencia: "saco25", produto, compras, hoje, ...extra });

describe("escolherMarca: a compra recente mais barata", () => {
  it("compara as marcas por quilo e fica com a mais barata do período", () => {
    const m = escolher([
      { produtoId: "saco25", custoUnitario: 110, em: dias(10) }, // 4,40/kg
      { produtoId: "pct5", custoUnitario: 20.5, em: dias(30) }, // 4,10/kg
      { produtoId: "kg", custoUnitario: 4.5, em: dias(2) } // 4,50/kg
    ]);
    expect(m).toMatchObject({ produtoId: "pct5", custoUnitario: 20.5, precoBase: 4.1, unidadeBase: "KG", origem: "compra_recente", compraEm: dias(30), janelaDias: 90 });
  });

  it("a marca barata que não se compra mais (fora dos 90 dias) não entra", () => {
    const m = escolher([
      { produtoId: "kg", custoUnitario: 3.2, em: dias(150) },
      { produtoId: "saco25", custoUnitario: 110, em: dias(5) }
    ]);
    expect(m).toMatchObject({ produtoId: "saco25", precoBase: 4.4, origem: "compra_recente" });
  });

  it("sem compra no período vale a mais recente, mesmo mais cara", () => {
    const m = escolher([
      { produtoId: "kg", custoUnitario: 3.2, em: dias(200) },
      { produtoId: "pct5", custoUnitario: 35, em: dias(120) }
    ]);
    expect(m).toMatchObject({ produtoId: "pct5", precoBase: 7, origem: "compra_antiga", compraEm: dias(120) });
  });

  it("a janela vem dos Parâmetros de Custo", () => {
    const compras = [
      { produtoId: "kg", custoUnitario: 3.2, em: dias(150) },
      { produtoId: "saco25", custoUnitario: 110, em: dias(5) }
    ];
    expect(escolher(compras, { janelaDias: 180 })).toMatchObject({ produtoId: "kg", origem: "compra_recente", janelaDias: 180 });
  });

  it("no empate de preço fica a compra mais recente", () => {
    const m = escolher([
      { produtoId: "kg", custoUnitario: 4, em: dias(40) },
      { produtoId: "pct5", custoUnitario: 20, em: dias(3) }
    ]);
    expect(m.produtoId).toBe("pct5");
  });

  it("sem compra nenhuma: o custo do cadastro da marca de referência (como hoje)", () => {
    const m = escolher([]);
    expect(m).toMatchObject({ produtoId: "saco25", custoUnitario: 100, precoBase: 4, origem: "cadastro", compraEm: null });
    expect(m.marcasComCadastro).toEqual(["saco25", "pct5", "kg"]);
  });

  it("sem custo nem compra: sem_custo, com a marca de referência", () => {
    const sem = (id: string) => ({ ...produtos[id]!, custoUnitario: null });
    const m = FT.escolherMarca({ ingredienteId: "i", marcas: ["saco25", "kg"], referencia: "kg", produto: sem, compras: [], hoje });
    expect(m).toMatchObject({ produtoId: "kg", origem: "sem_custo", custoUnitario: null });
  });

  it("marca inativa no cadastro (descontinuada) não é escolhida, mesmo com a compra mais barata", () => {
    const inativa = (id: string) => (id === "pct5" ? { ...produtos[id]!, ativo: false } : produtos[id]);
    const m = FT.escolherMarca({ ingredienteId: "i", marcas: ["saco25", "pct5"], referencia: "saco25", produto: inativa, compras: [{ produtoId: "pct5", custoUnitario: 10, em: dias(3) }, { produtoId: "saco25", custoUnitario: 110, em: dias(9) }], hoje });
    expect(m).toMatchObject({ produtoId: "saco25", origem: "compra_recente" });
  });

  it("compra de produto que não é marca do nome comum não conta", () => {
    const m = escolher([{ produtoId: "outro", custoUnitario: 0.5, em: dias(1) }]);
    expect(m.origem).toBe("cadastro");
  });
});

describe("comprasRecebidasDoDocumento", () => {
  it("o que entrou no estoque conta mesmo se o pedido foi cancelado depois", () => {
    const doc = {
      pedidos: [{ id: "p9", status: "cancelado", itens: [{ produtoId: "kg", custo: 4.2, recebida: 5 }], eventos: [] }],
      movimentos: [{ tipo: "recebimento_compra", pedidoId: "p9", produtoId: "kg", entrada: 5, em: dias(6) }]
    };
    expect(FT.comprasRecebidasDoDocumento(doc)).toEqual([{ produtoId: "kg", custoUnitario: 4.2, em: dias(6) }]);
  });

  it("cada recebimento com o valor unitário do item do pedido; pedido cancelado sem entrada e item sem custo ficam de fora", () => {
    const doc = {
      pedidos: [
        { id: "p1", status: "recebido", itens: [{ produtoId: "kg", custo: 4.5, recebida: 10 }], eventos: [] },
        { id: "p2", status: "cancelado", itens: [{ produtoId: "kg", custo: 1, recebida: 10 }], eventos: [] },
        { id: "p3", status: "recebido", itens: [{ produtoId: "pct5", custo: 0, recebida: 2 }], eventos: [] },
        // Recebido sem o movimento (cópia antiga): a data do último evento de recebimento.
        { id: "p4", status: "recebido_parcial", itens: [{ produtoId: "saco25", custo: 105, recebida: 1 }, { produtoId: "kg", custo: 5, recebida: 0 }], eventos: [{ status: "recebido_parcial", em: dias(7) }] }
      ],
      movimentos: [
        { tipo: "recebimento_compra", pedidoId: "p1", produtoId: "kg", entrada: 6, em: dias(4) },
        { tipo: "recebimento_compra", pedidoId: "p1", produtoId: "kg", entrada: 4, em: dias(2) },
        { tipo: "recebimento_compra", pedidoId: "p3", produtoId: "pct5", entrada: 2, em: dias(1) },
        { tipo: "ajuste", pedidoId: "p1", produtoId: "kg", entrada: 1, em: dias(1) }
      ]
    };
    expect(FT.comprasRecebidasDoDocumento(doc)).toEqual([
      { produtoId: "kg", custoUnitario: 4.5, em: dias(4) },
      { produtoId: "kg", custoUnitario: 4.5, em: dias(2) },
      { produtoId: "saco25", custoUnitario: 105, em: dias(7) }
    ]);
    expect(FT.comprasRecebidasDoDocumento(null)).toEqual([]);
  });
});

describe("marcaDaLinha e comMarcas", () => {
  const linha = (produtoId: string, ingredienteId: string | null): FT.ItemEstrutura => ({ id: "l-" + produtoId, componenteId: "comp-ingrediente", produtoId, quantidade: 1, unidade: "KG", ingredienteId });
  const base = { ingredienteId: "i", custoUnitario: 1, precoBase: 1, unidadeBase: "KG" as const, compraEm: null, janelaDias: 90 };
  it("veio de compra: vale a marca da compra; do cadastro: a linha fica com a marca dela se tem custo", () => {
    const porCompra = FT.marcaDaLinha({ i: { ...base, produtoId: "pct5", origem: "compra_recente", marcasComCadastro: [] } });
    expect(porCompra(linha("saco25", "i"))).toBe("pct5");
    const porCadastro = FT.marcaDaLinha({ i: { ...base, produtoId: "saco25", origem: "cadastro", marcasComCadastro: ["saco25", "kg"] } });
    expect(porCadastro(linha("kg", "i"))).toBe("kg");
    expect(porCadastro(linha("pct5", "i"))).toBe("saco25");
    expect(porCadastro(linha("kg", null))).toBeNull();
    const ficha = FT.comMarcas({ estrutura: [linha("saco25", "i"), linha("base", null)] }, porCompra);
    expect(ficha.estrutura.map((x) => x.produtoId)).toEqual(["pct5", "base"]);
  });

  it("o motor da Produção do site recebe a marca escolhida (a ordem baixa o estoque dela)", () => {
    const f = {
      id: "f", produtoId: "pao", nome: "Do zero", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null,
      pesoUnitarioG: null, porcaoG: null, estrutura: [linha("saco25", "i")],
      etapas: [{ ...FT.etapaVazia("e1"), automatica: "pre_pesagem" as const, processoId: "proc-pre-pesar", subetapas: [{ ...FT.subetapaVazia("s1", "ingredientes"), itens: [{ ...FT.itemVazio(), estruturaId: "l-saco25" }] }] }]
    };
    const marcaDe = FT.marcaDaLinha({ i: { ...base, produtoId: "kg", origem: "compra_recente", marcasComCadastro: [] } });
    expect(FT.fichaParaMotor(f, { marcaDe }).etapas[0]!.ingredientes[0]!.produtoId).toBe("kg");
    expect(FT.fichaParaMotor(f).etapas[0]!.ingredientes[0]!.produtoId).toBe("saco25");
  });
});

describe("o nome comum é o da TACO", () => {
  const itens = Taco.itensDe(TACO_OFICIAL);
  const farinha = itens.find((i) => i.descricao === "Farinha, de trigo")!;
  it("com o item da TACO o nome é o dele; sem item, o digitado", () => {
    expect(Taco.nomeComum({ nome: "farinha boa", tacoCodigo: farinha.codigo }, itens)).toBe("Farinha, de trigo");
    expect(Taco.nomeComum({ nome: " Água filtrada ", tacoCodigo: null }, itens)).toBe("Água filtrada");
  });
  it("um item da TACO = um nome comum (entre os ativos)", () => {
    const lista = [{ id: "a", nome: "Farinha, de trigo", tacoCodigo: farinha.codigo, ativo: true }];
    expect(Taco.validarIngrediente({ id: "b", nome: "Farinha 2", tacoCodigo: farinha.codigo }, lista, itens)).toContain("já é o nome comum");
    expect(Taco.validarIngrediente({ id: "b", nome: "Farinha 2", tacoCodigo: farinha.codigo, ativo: false }, lista, itens)).toBe("");
    expect(Taco.validarIngrediente({ id: "b", nome: "Farinha 2", tacoCodigo: farinha.codigo }, [{ ...lista[0]!, ativo: false }], itens)).toBe("");
  });
});
