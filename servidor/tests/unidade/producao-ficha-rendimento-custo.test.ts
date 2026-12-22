import { describe, expect, it } from "vitest";
import { FichaTecnica as FT } from "@cicluz/shared";

// P-99, perguntas 1, 2 e 4 (respondidas pelo Zé em 22/12/2026): o rendimento é o pedido mínimo do Como se pede; a embalagem e o material de
// limpeza das sub-etapas entram no custo; e o tempo de quem faz a tarefa mais de uma vez. Dados fictícios.
type Produto = NonNullable<ReturnType<FT.ContextoContas["produto"]>>;
const PRODUTOS: Record<string, Produto> = {
  farinha: { id: "farinha", nome: "Farinha", base: false, unidade: "KG", custoUnitario: 4 },
  fermento: { id: "fermento", nome: "Fermento", base: false, unidade: "KG", custoUnitario: 32 },
  saco: { id: "saco", nome: "Saco", base: false, unidade: "UN", custoUnitario: 0.25 },
  caixa: { id: "caixa", nome: "Caixa", base: false, unidade: "UN", custoUnitario: null },
  // Álcool em galão de 5 LT, R$ 40 o galão: 10 ML = R$ 0,08.
  alcool: { id: "alcool", nome: "Álcool", base: false, unidade: "UN", quantidadeIndividual: 5, unidadeIndividual: "LT", custoUnitario: 40 },
};
const ctx: FT.ContextoContas = {
  produto: (id) => PRODUTOS[id],
  bem: () => null,
  fichaPadrao: () => null,
  custoMinuto: () => 0.1,
  precoEnergia: () => 1,
};
const linha = (id: string, produtoId: string, quantidade: number, extra: Partial<FT.ItemEstrutura> = {}): FT.ItemEstrutura => ({
  id, componenteId: FT.COMPONENTE_INGREDIENTE, produtoId, quantidade, unidade: "KG", ...extra,
});
const sub = (id: string, tipo: FT.TipoSubetapa, extra: Partial<FT.Subetapa> = {}): FT.Subetapa => ({ ...FT.subetapaVazia(id, tipo), ...extra });
const material = (produtoId: string, quantidade: number | null, unidade: string | null = "UN"): FT.ItemSubetapa => ({ ...FT.itemVazio(), produtoId, quantidade, unidade });
const marca = (...ids: string[]) => sub("ing", "ingredientes", { itens: ids.map((estruturaId) => ({ ...FT.itemVazio(), estruturaId })) });
const etapa = (id: string, subetapas: FT.Subetapa[], extra: Partial<FT.EtapaFicha> = {}): FT.EtapaFicha => ({ ...FT.etapaVazia(id), processoId: "proc-assar", subetapas, ...extra });
const ficha = (extra: Partial<FT.FichaTecnica> = {}): Omit<FT.FichaTecnica, "versao"> => ({
  id: "f", produtoId: "bolo", nome: "Do zero", padrao: true, ativa: true, rende: 72, producaoDe: 36, producaoAte: 360, pesoFinalKg: 7.2, pesoUnitarioG: 110, porcaoG: 60,
  estrutura: [linha("x1", "farinha", 6), linha("x2", "fermento", 0.09)],
  etapas: [etapa("e1", [marca("x1", "x2")])],
  ...extra,
});

describe("P-99, pergunta 1: o rendimento é o pedido mínimo do Como se pede", () => {
  it("no produto final é o próprio mínimo (un ou kg); sem mínimo, a pessoa digita", () => {
    const bolo = { unidade: "UN", base: false };
    expect(FT.rendimentoDoPedido({ minimo: 36, unidade: "un" }, bolo)).toEqual({ quantidade: 36, unidade: "un" });
    // O final vendido por quilo e guardado em UN: o rendimento conta na unidade do pedido.
    expect(FT.rendimentoDoPedido({ minimo: 2.5, unidade: "kg" }, bolo)).toEqual({ quantidade: 2.5, unidade: "kg" });
    expect([FT.rendimentoDoPedido({ minimo: null, unidade: "un" }, bolo), FT.rendimentoDoPedido(null, bolo)]).toEqual([null, null]);
  });
  it("na base, passa para a unidade do estoque pela conversão de sempre; sem conversão, a pessoa digita", () => {
    const base = (extra: object) => ({ base: true, soBase: true, ...extra });
    expect(FT.rendimentoDoPedido({ minimo: 25, unidade: "kg" }, base({ unidade: "KG" }))).toEqual({ quantidade: 25, unidade: "kg" });
    expect(FT.rendimentoDoPedido({ minimo: 3, unidade: "kg" }, base({ unidade: "UN", transformacao: { quantidade: 1.5, unidade: "KG" } }))).toEqual({ quantidade: 2, unidade: "un" });
    expect(FT.rendimentoDoPedido({ minimo: 5, unidade: "un" }, base({ unidade: "KG" }))).toBeNull();
    // Final que também serve de base, pedido em un e guardado em kg: não dá para saber qual vale.
    expect(FT.rendimentoDoPedido({ minimo: 5, unidade: "un" }, { base: true, soBase: false, unidade: "KG" })).toBeNull();
  });
  it("ajustar de 72 para 36 corta a receita ao meio e não muda o custo por unidade dos ingredientes", () => {
    const antes = ficha();
    const { ficha: depois, arredondadas } = FT.ajustarRendimento(antes, 36);
    expect(depois.estrutura.map((x) => x.quantidade)).toEqual([3, 0.045]);
    expect([depois.rende, depois.pesoFinalKg, arredondadas]).toEqual([36, 3.6, []]);
    // O que é por unidade, as faixas e as etapas não mudam; a ficha de antes também não.
    expect([depois.pesoUnitarioG, depois.porcaoG, depois.producaoDe, depois.producaoAte, depois.etapas]).toEqual([110, 60, 36, 360, antes.etapas]);
    expect([antes.rende, antes.estrutura[0]!.quantidade]).toEqual([72, 6]);
    // 6 × 4 + 0,09 × 32 = R$ 26,88 em 72; R$ 13,44 em 36.
    const a = FT.custoDaFichaTecnica(antes, ctx);
    const d = FT.custoDaFichaTecnica(depois, ctx);
    expect([a.ingredientes, d.ingredientes]).toEqual([26.88, 13.44]);
    expect(d.ingredientes / 36).toBeCloseTo(a.ingredientes / 72, 10);
    // O mesmo pedido custa o mesmo pelas duas fichas; o peso de cada unidade também é o mesmo.
    expect(FT.custoDaFichaTecnica(depois, ctx, 360).ingredientes).toBe(FT.custoDaFichaTecnica(antes, ctx, 360).ingredientes);
    expect(FT.gramasDaUnidade(depois)).toBe(FT.gramasDaUnidade(antes));
  });
  it("proporção quebrada (72 para 30): o custo por unidade fica igual no centavo; quantidade miúda arredondada é dita", () => {
    const antes = ficha({ estrutura: [linha("x1", "farinha", 6), linha("x2", "fermento", 0.0002)] });
    const { ficha: depois, arredondadas } = FT.ajustarRendimento(antes, 30);
    expect(depois.estrutura.map((x) => x.quantidade)).toEqual([2.5, 0.0001]);
    expect(arredondadas).toEqual(["x2"]);
    expect(FT.custoDaFichaTecnica(depois, ctx).unitario).toBe(FT.custoDaFichaTecnica(antes, ctx).unitario);
    expect(FT.ajustarRendimento(ficha({ rende: 0 }), 30).ficha.rende).toBe(0);
  });
  it("o servidor recusa a ficha nova ou mudada fora do mínimo; a antiga sem mexer no rendimento continua", () => {
    const f = ficha();
    const base: FT.ContextoFicha = {
      produto: (id) => ({ id, nome: id, base: false, unidade: "KG" }),
      fabricado: () => true,
      componentes: [{ id: FT.COMPONENTE_INGREDIENTE, nome: "Ingrediente", ordem: 0, ativo: true }],
      catalogo: [{ id: "proc-assar", nome: "Assar", ativo: true } as never],
      processosDoBem: () => [], bemExiste: () => true, localExiste: () => true, estruturaDe: () => [],
    };
    const com = { ...base, rendimento: { quantidade: 36, unidade: "un" } };
    const msg = "O rendimento da ficha é o pedido mínimo do Como se pede (36 un).";
    expect(FT.validarFichaTecnica(f, base)).toBe("");
    expect(FT.validarFichaTecnica(f, com)).toBe(msg);
    expect(FT.validarFichaTecnica({ ...f, rende: 36 }, com)).toBe("");
    const antes = { ...f, versao: 1 };
    expect(FT.validarFichaTecnica({ ...f, nome: "Outro nome" }, { ...com, antes })).toBe("");
    expect(FT.validarFichaTecnica({ ...f, rende: 40 }, { ...com, antes })).toBe(msg);
    expect(FT.validarFichaTecnica({ ...f, rende: 36 }, { ...com, antes })).toBe("");
  });
});

describe("P-99, pergunta 2: embalagem e material de limpeza no custo", () => {
  const custo = (subetapas: FT.Subetapa[], q: number, extra: Partial<FT.FichaTecnica> = {}) =>
    FT.custoDaFichaTecnica(ficha({ rende: 10, etapas: [etapa("e1", [marca("x1", "x2"), ...subetapas], { capacidadeMax: 10, capacidadeUnidade: "UN" })], ...extra }), ctx, q);
  it("a quantidade segue o modo: fixo uma vez, por unidade vezes a quantidade, por ciclo vezes os ciclos", () => {
    const saco = (tempoModo: FT.ModoTempo) => custo([sub("b", "embalagem", { tempoModo, itens: [material("saco", 2)] })], 25).materiais;
    // 25 unidades em ciclos de 10 = 3 ciclos; 2 sacos de R$ 0,25.
    expect([saco("fixo"), saco("por_unidade"), saco("por_ciclo")]).toEqual([0.5, 12.5, 1.5]);
  });
  it("converte para a unidade do estoque, soma no total, na unidade e na etapa, e não mexe na nutrição nem no peso", () => {
    const subs = [
      sub("b", "embalagem", { tempoModo: "por_unidade", itens: [material("saco", 1)] }),
      sub("l", "limpeza", { itens: [material("alcool", 10, "ML")] }),
    ];
    const sem = custo([], 10);
    const c = custo(subs, 10);
    // 10 sacos × R$ 0,25 = R$ 2,50; 10 ML = 0,002 galão × R$ 40 = R$ 0,08.
    expect(c.itensDeMaterial.map((x) => [x.produtoId, x.valor, x.naEstrutura])).toEqual([["saco", 2.5, false], ["alcool", 0.08, false]]);
    expect([c.materiais, c.ingredientes, c.faltas]).toEqual([2.58, sem.ingredientes, []]);
    expect(c.total).toBeCloseTo(sem.total + 2.58, 10);
    expect(c.unitario).toBe(Math.round((c.total / 10) * 100) / 100);
    expect([c.etapas[0]!.materiais, c.etapas[0]!.total]).toEqual([2.58, c.total]);
    const f = (s: FT.Subetapa[]) => ficha({ etapas: [etapa("e1", [marca("x1", "x2"), ...s])] });
    const nutri = (s: FT.Subetapa[]) => FT.nutricaoDaFichaTecnica(f(s), { produto: ctx.produto, fichaPadrao: () => null, valoresDe: () => ({ kcal: 100 }) });
    expect(nutri(subs)).toEqual(nutri([]));
    expect(FT.pesoBruto(f(subs).estrutura, ctx.produto)).toEqual(FT.pesoBruto(f([]).estrutura, ctx.produto));
  });
  it("o mesmo produto que já é Embalagem na estrutura conta só lá (pela marca ou pelo nome comum); sem etapa que o marque, conta na sub-etapa", () => {
    const emb = sub("b", "embalagem", { itens: [material("saco", 1)] });
    const comLinha = (extra: Partial<FT.ItemEstrutura>, marcada: boolean, c: FT.ContextoContas = ctx) =>
      FT.custoDaFichaTecnica(
        ficha({ rende: 10, estrutura: [linha("x3", "saco", 10, { unidade: "UN", componenteId: FT.COMPONENTE_EMBALAGEM, ...extra })], etapas: [etapa("e1", [...(marcada ? [marca("x3")] : []), emb])] }),
        c,
      );
    const na = comLinha({}, true);
    expect([na.ingredientes, na.materiais, na.total, na.faltas, na.itensDeMaterial[0]!.naEstrutura]).toEqual([2.5, 0, 2.5, [], true]);
    // A linha pelo nome comum, com outra marca escolhida pela compra: é a mesma embalagem.
    const doIngrediente = (ing: string, p: string) => ing === "ing-saco" && ["saco", "farinha"].includes(p);
    expect(comLinha({ produtoId: "farinha", unidade: "KG", ingredienteId: "ing-saco" }, true, { ...ctx, doIngrediente }).materiais).toBe(0);
    // Nenhuma etapa marca a linha: ela não entra no custo da estrutura, então a sub-etapa conta (uma vez).
    const fora = comLinha({}, false);
    expect([fora.ingredientes, fora.materiais, fora.total]).toEqual([0, 0.25, 0.25]);
    // O mesmo produto como ingrediente é outro uso: conta nos dois.
    expect(comLinha({ componenteId: FT.COMPONENTE_INGREDIENTE }, true).materiais).toBe(0.25);
  });
  it("sem quantidade, sem custo ou sem conversão: a conta fica parcial e diz o que falta", () => {
    const c = custo([sub("b", "embalagem", { itens: [material("saco", null, null), material("caixa", 1), material("alcool", 1, "KG")] })], 10);
    expect(c.materiais).toBe(0);
    expect(c.faltas).toEqual(["quantidade de Saco", "custo ou conversão de Caixa", "custo ou conversão de Álcool"]);
  });
  it("as etapas fecham no centavo com o total mesmo com fração de centavo", () => {
    // 3 etapas com um saco de R$ 0,0333 cada uma: o total é R$ 0,10 e a soma das etapas também.
    const barato: FT.ContextoContas = { ...ctx, produto: (id) => (id === "saco" ? { ...PRODUTOS["saco"]!, custoUnitario: 0.1 / 3 } : PRODUTOS[id]) };
    const f = ficha({ estrutura: [linha("x1", "farinha", 1)], etapas: ["a", "b", "c"].map((id) => etapa(id, [sub("s-" + id, "embalagem", { itens: [material("saco", 1)] })])) });
    const c = FT.custoDaFichaTecnica(f, barato);
    expect([c.total, c.materiais]).toEqual([0.1, 0.1]);
    expect(c.etapas.map((x) => x.total)).toEqual([0.03, 0.04, 0.03]);
  });
  it("as unidades oferecidas são as que convertem; a embalagem entra em UN e a limpeza líquida em ML", () => {
    const alcool = PRODUTOS["alcool"]!;
    expect(FT.unidadesDoMaterial(PRODUTOS["saco"])).toEqual(["UN"]);
    expect(FT.unidadesDoMaterial(alcool)).toEqual(["UN", "LT", "ML"]);
    expect(FT.unidadesDoMaterial({ unidade: null })).toEqual([...FT.UNIDADES_DA_LINHA]);
    expect([FT.unidadePadraoDoMaterial("embalagem", PRODUTOS["saco"]), FT.unidadePadraoDoMaterial("limpeza", alcool), FT.unidadePadraoDoMaterial("limpeza", PRODUTOS["saco"])]).toEqual(["UN", "ML", "UN"]);
  });
  it("com a quantidade por ciclo, a capacidade da etapa muda a conta mesmo sem tempo", () => {
    const e = (quantidade: number | null) => etapa("e", [sub("b", "embalagem", { tempoModo: "por_ciclo", itens: [material("saco", quantidade)] })]);
    expect([FT.temTempoPorCiclo(e(1)), FT.temTempoPorCiclo(e(null))]).toEqual([true, false]);
  });
});

describe("P-99, pergunta 4: o tempo de fazer duas vezes depende da tarefa", () => {
  const minutos = (s: FT.Subetapa, extra: Partial<FT.EtapaFicha>, rende: number, q: number) =>
    FT.planoDaFichaTecnica(ficha({ rende, estrutura: [linha("x1", "farinha", 10)], etapas: [etapa("e1", [marca("x1"), s], extra)] }), q, ctx).producaoMin;
  it("lavar 2 assadeiras leva o dobro de uma: por ciclo (30 pães por assadeira) ou por unidade", () => {
    const lavar = (tempoModo: FT.ModoTempo) => sub("s", "patrimonio", { tarefas: ["higienizar"], tempoMin: 5, tempoModo });
    const assadeira = { capacidadeMax: 30, capacidadeUnidade: "UN" as const };
    expect([30, 60].map((q) => minutos(lavar("por_ciclo"), assadeira, 30, q))).toEqual([5, 10]);
    expect([1, 2].map((q) => minutos(lavar("por_unidade"), {}, 1, q))).toEqual([5, 10]);
  });
  it("bater 2 receitas leva o mesmo tempo se couber na máquina; se não couber, bate de novo", () => {
    // Uma receita = 10 kg; a masseira bate até 25 kg por vez.
    const bater = sub("s", "patrimonio", { tempoMin: 12, tempoModo: "por_ciclo" });
    const masseira = { capacidadeMax: 25, capacidadeUnidade: "KG" as const };
    expect([30, 60, 90].map((q) => minutos(bater, masseira, 30, q))).toEqual([12, 12, 24]);
  });
});
