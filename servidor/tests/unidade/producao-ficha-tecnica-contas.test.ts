import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FichaTecnica as FT } from "@cicluz/shared";

// Ficha Técnica — as contas (Bloco C, C3; fórmulas do plano, seção 5.2, aprovadas pelo Zé em 11/12/2026). O site antigo
// (dist/producao/dominio.js) prova que a conta nova dá o mesmo custo e a mesma nutrição da ficha de antes; o que muda de propósito (o valor
// de venda com o passo da loja, o custo que sobe da base, as tarefas de apoio) tem caso próprio. Dados fictícios.
type Antigo = {
  planoDaFicha: (f: unknown, q: number, bem: (id: string) => unknown) => unknown;
  custoDoPlano: (plano: unknown, f: { custoIngrediente: (x: { produtoId: string; quantidade: number; unidade: string }) => number | null; custoMinuto: (r: { cargoKey: string; cargoNome: string }) => number | null; precoEnergia: (t: string) => number | null }) => { ingredientes: number; maoDeObra: number; energia: number; total: number; faltas: string[] };
  custoMinuto: (salario: number, p: { horasMes: number; encargosPct: number }) => number | null;
  converter: (q: number, u: string, p: unknown) => number | null;
  nutricaoDaFicha: (f: unknown, c: { pesoG: (x: { produtoId: string; quantidade: number; unidade: string }) => number | null; valoresDe: (id: string) => Record<string, number> | null; nomeDe: (id: string) => string }) => { por100g: Record<string, number> | null };
};
const antigo = createRequire(import.meta.url)("../../../dist/producao/dominio.js") as Antigo;

// Farinha em saco de 25 kg (R$ 100 o saco), açúcar em kg (R$ 5), ovo em unidade de 50 g (R$ 1), a massa base (fabricada).
const PRODUTOS: Record<string, FT.ProdutoDaFicha & { custoUnitario: number | null }> = {
  "p-farinha": { id: "p-farinha", nome: "Farinha", base: false, unidade: "SC", quantidadeIndividual: 25, unidadeIndividual: "KG", custoUnitario: 100 },
  "p-acucar": { id: "p-acucar", nome: "Açúcar", base: false, unidade: "KG", custoUnitario: 5 },
  "p-ovo": { id: "p-ovo", nome: "Ovo", base: false, unidade: "UN", quantidadeIndividual: 50, unidadeIndividual: "G", custoUnitario: 1 },
  "p-massa": { id: "p-massa", nome: "Massa", base: true, unidade: "KG", custoUnitario: null },
  "p-pao": { id: "p-pao", nome: "Pão", base: false, unidade: "UN", custoUnitario: null }
};
const BENS: Record<string, FT.BemDaConta> = {
  masseira: { id: "masseira", nome: "Masseira", energia: "gas", consumoHora: 3.5, ciclos: [{ tipo: "discreto", unidade: "KG", maximo: 20 }] },
  forno: { id: "forno", nome: "Forno", energia: "eletrica", consumoHora: 6, ciclos: [] }
};
const PAR = { horasMes: 220, encargosPct: 80 };
const SALARIO: Record<string, number> = { PADEIRO: 2200 };
const custoMinuto = (_k: string | null, nome: string | null) => (nome && SALARIO[nome] ? antigo.custoMinuto(SALARIO[nome]!, PAR) : null);
const precoEnergia = (t: string) => (t === "gas" ? 8 : 0.95);
const VALORES: Record<string, Record<string, number>> = { "p-farinha": { kcal: 360, proteina: 10 }, "p-acucar": { kcal: 387, proteina: 0 }, "p-ovo": { kcal: 143, proteina: 13 } };

const fichaAntiga = {
  id: "ft-1", produtoId: "p-pao", nome: "Do zero", padrao: true, quantidadeBase: 100, rendimentoLiquido: 5, porcaoG: 50,
  etapas: [
    { id: "e1", processo: "pre-pesar", ingredientes: [{ produtoId: "p-farinha", quantidade: 30, unidade: "KG" }, { produtoId: "p-acucar", quantidade: 1500, unidade: "G" }, { produtoId: "p-ovo", quantidade: 10, unidade: "UN" }], recursos: [{ patrimonioId: "", tempoMin: 15, acompanhamento: 1, cargoKey: "ref:1", cargoNome: "PADEIRO" }] },
    { id: "e2", processo: "misturar", ingredientes: [], recursos: [{ patrimonioId: "masseira", tempoMin: 12, acompanhamento: 0.5, cargoKey: "ref:1", cargoNome: "PADEIRO" }] },
    { id: "e3", processo: "assar", ingredientes: [], recursos: [{ patrimonioId: "forno", tempoMin: 25, acompanhamento: 0 }] }
  ]
};
const CATALOGO = ["pre-pesar", "misturar", "assar"].map((k) => ({ id: "proc-" + k, nome: k }));
const nova = () => {
  const f = FT.fichaDeAntes(fichaAntiga, { catalogo: CATALOGO, produtoExiste: (id) => id in PRODUTOS, bemExiste: (id) => id in BENS, localExiste: () => false })!;
  f.etapas = FT.sincronizarAutomaticas(f.etapas, f.estrutura, (id) => PRODUTOS[id], (t) => "auto-" + t);
  return f;
};
const ctx = (fichas: Omit<FT.FichaTecnica, "versao">[] = []): FT.ContextoContas => ({
  produto: (id) => PRODUTOS[id],
  bem: (id) => BENS[id],
  fichaPadrao: (id) => fichas.find((f) => f.produtoId === id) ?? null,
  custoMinuto,
  precoEnergia
});

describe("contas da ficha técnica: a mesma conta do site antigo", () => {
  it("custo (ingredientes, mão de obra, energia, total) igual ao de antes, para várias quantidades", () => {
    for (const q of [100, 50, 400]) {
      const plano = antigo.planoDaFicha(fichaAntiga, q, (id) => BENS[id] ?? null);
      const antes = antigo.custoDoPlano(plano, {
        custoIngrediente: (x) => {
          const p = PRODUTOS[x.produtoId];
          const c = antigo.converter(x.quantidade, x.unidade, p);
          return c == null || !p?.custoUnitario ? null : c * p.custoUnitario;
        },
        custoMinuto: (r) => custoMinuto(r.cargoKey, r.cargoNome),
        precoEnergia
      });
      const depois = FT.custoDaFichaTecnica(nova(), ctx(), q);
      expect([depois.ingredientes, depois.maoDeObra, depois.energia, depois.total], `quantidade ${q}`).toEqual([antes.ingredientes, antes.maoDeObra, antes.energia, antes.total]);
    }
  });
  it("a conversão para a unidade do estoque é a do site (saco de 25 kg, gramas, unidade de 50 g)", () => {
    for (const [q, u, id] of [[60, "KG", "p-farinha"], [1500, "G", "p-acucar"], [10, "UN", "p-ovo"], [500, "G", "p-ovo"], [1, "LT", "p-acucar"]] as const)
      expect(FT.naUnidadeDoEstoque(q, u, PRODUTOS[id]), `${q} ${u} de ${id}`).toBe(antigo.converter(q, u, PRODUTOS[id]));
  });
  it("nutrição por 100 g igual à de antes (sobre o peso final, já com a perda de cocção)", () => {
    const antes = antigo.nutricaoDaFicha(fichaAntiga, {
      pesoG: (x) => FT.gramasDoItem(x, PRODUTOS[x.produtoId]),
      valoresDe: (id) => VALORES[id] ?? null,
      nomeDe: (id) => PRODUTOS[id]?.nome ?? id
    });
    const depois = FT.nutricaoDaFichaTecnica(nova(), { produto: (id) => PRODUTOS[id], fichaPadrao: () => null, valoresDe: (id) => VALORES[id] ?? null });
    expect(Object.keys(depois.por100g!).sort()).toEqual(Object.keys(antes.por100g!).sort());
    for (const k of Object.keys(antes.por100g!)) expect(depois.por100g![k]).toBeCloseTo(antes.por100g![k]!, 1);
  });
});

describe("contas da ficha técnica: o que muda de propósito (plano, seção 5.2)", () => {
  it("valor de venda = custo × (1 + margem do produto, senão a do grupo), para cima no passo da loja; sem o + R$ 0,01", () => {
    expect(FT.valorDeVenda(3.12, 0.6, 0.3, 5)).toBe(5); // 4,992 → 5,00
    expect(FT.valorDeVenda(3.12, null, 0.3, 1)).toBe(4.06); // 4,056 → 4,06
    expect(FT.valorDeVenda(3.12, null, null, 1)).toBeNull();
    expect(FT.valorDeVenda(0, 0.6, null, 1)).toBeNull();
  });
  it("por quilo pela gramatura da unidade (peso final ÷ rende, ou o peso por unidade)", () => {
    expect(FT.gramasDaUnidade({ pesoFinalKg: 5, rende: 100, pesoUnitarioG: 65 })).toBe(50);
    expect(FT.gramasDaUnidade({ pesoFinalKg: null, rende: 100, pesoUnitarioG: 65 })).toBe(65);
    expect(FT.porQuilo(1.5, 50)).toBe(30);
    expect(FT.porQuilo(1.5, null)).toBeNull();
  });
  it("o custo do item base sobe da ficha padrão dele (custo total ÷ rende); sem a ficha da base, fica como falta", () => {
    const massa: Omit<FT.FichaTecnica, "versao"> = {
      id: "ft-massa", produtoId: "p-massa", nome: "Massa", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: null, porcaoG: null,
      estrutura: [{ id: "m1", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-acucar", quantidade: 10, unidade: "KG" }],
      etapas: FT.sincronizarAutomaticas([], [{ id: "m1", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-acucar", quantidade: 10, unidade: "KG" }], (id) => PRODUTOS[id], () => "m-auto")
    };
    const pao = { ...nova(), estrutura: [{ id: "x", componenteId: FT.COMPONENTE_MASSA, produtoId: "p-massa", quantidade: 2, unidade: "KG" }] };
    pao.etapas = FT.sincronizarAutomaticas([], pao.estrutura, (id) => PRODUTOS[id], (t) => "a-" + t);
    // A massa custa R$ 50 para 10 kg = R$ 5/kg; o pão usa 2 kg = R$ 10.
    expect(FT.custoDaFichaTecnica(pao, ctx([massa])).ingredientes).toBe(10);
    expect(FT.custoDaFichaTecnica(pao, ctx([])).faltas).toContain("ficha técnica de Massa");
  });
  it("tarefas de apoio entram no tempo da pessoa e na mão de obra; a capacidade da etapa vale antes do ciclo do equipamento", () => {
    const f = nova();
    const sem = FT.custoDaFichaTecnica(f, ctx());
    f.etapas = f.etapas.map((e) => (e.processoId === "proc-misturar" ? { ...e, apoio: [{ id: "a", tipo: "Higienizar", escopo: "equipamento" as const, tempoMin: 10 }] } : e));
    const com = FT.custoDaFichaTecnica(f, ctx());
    expect(com.maoDeObra).toBeCloseTo(sem.maoDeObra + 10 * custoMinuto(null, "PADEIRO")!, 2);
    // 31,5 kg de ingredientes na masseira de 20 kg = 2 ciclos; com a capacidade de 40 kg gravada na etapa, 1 ciclo.
    const plano = (x: typeof f) => FT.planoDaFichaTecnica(x, 100, ctx()).etapas.find((e) => e.etapa.processoId === "proc-misturar")!.ciclos;
    const misturarCom = (extra: Partial<FT.EtapaFicha>) => ({ ...f, etapas: f.etapas.map((e) => (e.processoId === "proc-misturar" ? { ...e, ...extra, itens: f.estrutura.map((x) => x.id) } : e)) });
    expect(plano(misturarCom({}))).toBe(2);
    expect(plano(misturarCom({ capacidadeMax: 40, capacidadeUnidade: "KG" }))).toBe(1);
    expect(FT.avisosDeCapacidade(misturarCom({ capacidadeMax: 40, capacidadeUnidade: "KG" }), (id) => BENS[id])[0]).toMatch(/capacidade gravada \(40 kg\) é diferente do ciclo de Masseira \(20 kg\)/);
  });
});
