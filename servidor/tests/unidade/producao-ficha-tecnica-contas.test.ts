import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FichaTecnica as FT } from "@cicluz/shared";

// Ficha Técnica — as contas (Bloco C, C3; fórmulas do plano, seção 5.2, aprovadas pelo Zé em 11/12/2026). O site antigo
// (dist/producao/dominio.js) prova que a conta nova dá o mesmo custo e a mesma nutrição da ficha de antes; o que muda de propósito (o valor
// de venda com o passo da loja, o custo que sobe da base, as tarefas de apoio) tem caso próprio. Dados fictícios.
type Antigo = {
  planoDaFicha: (f: unknown, q: number, bem: (id: string) => unknown) => unknown;
  converter: (q: number, u: string, p: unknown) => number | null;
};
const antigo = createRequire(import.meta.url)("../../../dist/producao/dominio.js") as Antigo;

/*
 * A conta do site antigo como estava em dist/producao/dominio.js até 11/12/2026 (C3 tirou do site: as contas são do servidor). Copiada aqui,
 * sem mudar a lógica, só para provar que a conta nova dá o mesmo resultado. O plano (planoDaFicha) e a conversão continuam no site.
 */
type LinhaAntiga = { produtoId: string; quantidade: number; unidade: string };
type RecursoDoPlano = { tempoEquipe: number; tempo: number; bem: { energia?: string; consumoHora?: number } | null; cargoKey: string; cargoNome: string };
const centavos = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
const arredAntigo = (n: number, casas = 3) => Math.round((n + Number.EPSILON) * 10 ** casas) / 10 ** casas;
const referencia = {
  custoMinuto(salario: number, { horasMes, encargosPct }: { horasMes: number; encargosPct: number }) {
    if (!(salario > 0) || !(horasMes > 0)) return null;
    return (salario * (1 + (Number(encargosPct) || 0) / 100)) / (horasMes * 60);
  },
  custoDoPlano(
    plano: { etapas: { ingredientes: LinhaAntiga[]; recursos: RecursoDoPlano[] }[] },
    f: { custoIngrediente: (x: LinhaAntiga) => number | null; custoMinuto: (r: RecursoDoPlano) => number | null; precoEnergia: (t: string) => number | null }
  ) {
    let ingredientes = 0; let maoDeObra = 0; let energia = 0;
    const faltas = new Set<string>();
    plano.etapas.forEach((e) => {
      e.ingredientes.forEach((x) => { const v = f.custoIngrediente(x); if (v == null) faltas.add("custo ou conversão de ingrediente"); else ingredientes += v; });
      e.recursos.forEach((r) => {
        if (r.tempoEquipe > 0) { const m = f.custoMinuto(r); if (m == null) faltas.add("salário do cargo ou horas por mês"); else maoDeObra += r.tempoEquipe * m; }
        const bem = r.bem;
        if (bem && bem.energia && bem.energia !== "nenhuma" && bem.energia !== "solar" && r.tempo > 0) {
          const preco = f.precoEnergia(bem.energia);
          if (preco == null) faltas.add(bem.energia === "gas" ? "preço do gás" : "preço do kWh");
          else energia += (r.tempo / 60) * (Number(bem.consumoHora) || 0) * preco;
        }
      });
    });
    return { ingredientes: centavos(ingredientes), maoDeObra: centavos(maoDeObra), energia: centavos(energia), total: centavos(ingredientes + maoDeObra + energia), faltas: [...faltas] };
  },
  nutricaoDaFicha(ficha: { etapas?: { ingredientes?: LinhaAntiga[] }[]; rendimentoLiquido?: number }, c: { pesoG: (x: LinhaAntiga) => number | null; valoresDe: (id: string) => Record<string, number> | null }) {
    const soma: Record<string, number> = {};
    let totalG = 0;
    for (const e of ficha.etapas ?? []) {
      for (const x of e.ingredientes ?? []) {
        if (!x.produtoId || !(x.quantidade > 0)) continue;
        const g = c.pesoG(x);
        const v = c.valoresDe(x.produtoId);
        if (g == null) continue;
        totalG += g;
        if (!v) continue;
        for (const [k, val] of Object.entries(v)) if (typeof val === "number") soma[k] = (soma[k] || 0) + (val * g) / 100;
      }
    }
    const liquidoG = ficha.rendimentoLiquido && ficha.rendimentoLiquido > 0 ? ficha.rendimentoLiquido * 1000 : totalG;
    if (!(liquidoG > 0) || !Object.keys(soma).length) return { por100g: null };
    return { por100g: Object.fromEntries(Object.entries(soma).map(([k, v]) => [k, arredAntigo((v * 100) / liquidoG, 1)])) };
  }
};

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
// Bloco E3: o custo do minuto é o do NÍVEL da etapa (o maior salário dos cargos com esse nível). Na conta de antes, o mesmo salário vinha
// do cargo da etapa (o Padeiro, que é intermediário): as duas contas têm de dar igual.
const SALARIO: Record<string, number> = { PADEIRO: 2200 };
const SALARIO_DO_NIVEL: Record<string, number> = { intermediario: 2200 };
const custoMinutoAntigo = (_k: string | null, nome: string | null) => (nome && SALARIO[nome] ? referencia.custoMinuto(SALARIO[nome]!, PAR) : null);
const custoMinuto = (nivel: string) => (SALARIO_DO_NIVEL[nivel] ? referencia.custoMinuto(SALARIO_DO_NIVEL[nivel]!, PAR) : null);
const precoEnergia = (t: string) => (t === "gas" ? 8 : 0.95);
const VALORES: Record<string, Record<string, number>> = { "p-farinha": { kcal: 360, proteina: 10 }, "p-acucar": { kcal: 387, proteina: 0 }, "p-ovo": { kcal: 143, proteina: 13 } };

const fichaAntiga = {
  id: "ft-1", produtoId: "p-pao", nome: "Do zero", padrao: true, quantidadeBase: 100, rendimentoLiquido: 5, porcaoG: 50,
  etapas: [
    { id: "e1", processo: "pre-pesar", ingredientes: [{ produtoId: "p-farinha", quantidade: 30, unidade: "KG" }, { produtoId: "p-acucar", quantidade: 1500, unidade: "G" }, { produtoId: "p-ovo", quantidade: 10, unidade: "UN" }], recursos: [{ patrimonioId: "", tempoMin: 15, acompanhamento: 1, cargoKey: "ref:1", cargoNome: "PADEIRO", nivel: "intermediario" }] },
    { id: "e2", processo: "misturar", ingredientes: [], recursos: [{ patrimonioId: "masseira", tempoMin: 12, acompanhamento: 0.5, cargoKey: "ref:1", cargoNome: "PADEIRO", nivel: "intermediario" }] },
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
      const antes = referencia.custoDoPlano(plano as Parameters<typeof referencia.custoDoPlano>[0], {
        custoIngrediente: (x) => {
          const p = PRODUTOS[x.produtoId];
          const c = antigo.converter(x.quantidade, x.unidade, p);
          return c == null || !p?.custoUnitario ? null : c * p.custoUnitario;
        },
        custoMinuto: (r) => custoMinutoAntigo(r.cargoKey, r.cargoNome),
        precoEnergia
      });
      const depois = FT.custoDaFichaTecnica(nova(), ctx(), q);
      expect([depois.ingredientes, depois.maoDeObra, depois.energia, depois.total], `quantidade ${q}`).toEqual([antes.ingredientes, antes.maoDeObra, antes.energia, antes.total]);
      // Ficha discriminada (13/12/2026): o valor de cada linha soma o custo dos ingredientes (até o arredondamento de cada linha).
      const soma = depois.itens.reduce((s, x) => s + (x.valor ?? 0), 0);
      expect(depois.itens.map((x) => x.itemId)).toEqual(nova().estrutura.map((x) => x.id));
      expect(Math.abs(soma - depois.ingredientes), `quantidade ${q}`).toBeLessThanOrEqual(0.01 * depois.itens.length);
    }
  });
  it("a conversão para a unidade do estoque é a do site (saco de 25 kg, gramas, unidade de 50 g)", () => {
    for (const [q, u, id] of [[60, "KG", "p-farinha"], [1500, "G", "p-acucar"], [10, "UN", "p-ovo"], [500, "G", "p-ovo"], [1, "LT", "p-acucar"]] as const)
      expect(FT.naUnidadeDoEstoque(q, u, PRODUTOS[id]), `${q} ${u} de ${id}`).toBe(antigo.converter(q, u, PRODUTOS[id]));
  });
  it("nutrição por 100 g igual à de antes (sobre o peso final, já com a perda de cocção)", () => {
    const antes = referencia.nutricaoDaFicha(fichaAntiga, {
      pesoG: (x) => FT.gramasDoItem(x, PRODUTOS[x.produtoId]),
      valoresDe: (id) => VALORES[id] ?? null
    });
    const depois = FT.nutricaoDaFichaTecnica(nova(), { produto: (id) => PRODUTOS[id], fichaPadrao: () => null, valoresDe: (id) => VALORES[id] ?? null });
    expect(Object.keys(depois.por100g!).sort()).toEqual(Object.keys(antes.por100g!).sort());
    for (const k of Object.keys(antes.por100g!)) expect(depois.por100g![k]).toBeCloseTo(antes.por100g![k]!, 1);
  });
});

describe("peso drenado no custo (P-96, recomendação)", () => {
  it("lata de 200 g que rende 130 g drenados: 130 g na ficha gastam a lata inteira; sem drenado, como antes", () => {
    const milhoKg = { unidade: "KG", quantidadeIndividual: 200, unidadeIndividual: "G", pesoDrenado: 130 };
    expect(FT.naUnidadeDoEstoque(130, "G", milhoKg)).toBe(0.2);
    expect(FT.naUnidadeDoEstoque(0.13, "KG", milhoKg)).toBe(0.2);
    expect(FT.naUnidadeDoEstoque(130, "G", { ...milhoKg, pesoDrenado: null })).toBe(0.13);
    const milhoUn = { unidade: "UN", quantidadeIndividual: 200, unidadeIndividual: "G", pesoDrenado: 130 };
    expect(FT.naUnidadeDoEstoque(130, "G", milhoUn)).toBe(1);
    expect(FT.naUnidadeDoEstoque(2, "UN", milhoUn)).toBe(2);
    // Drenado maior que o conteúdo é inválido: a conta segue sem ele.
    expect(FT.naUnidadeDoEstoque(130, "G", { ...milhoKg, pesoDrenado: 250 })).toBe(0.13);
  });
});
describe("unidade da linha fixa pela receita (demanda de 21/12/2026, entrega 1; Zé: \"fixa, sem escolher\"; corrigida em 22/12)", () => {
  it("é o que vem dentro da embalagem: KG ou LT; UN só sem conteúdo no cadastro; sem unidade, null", () => {
    // O caso que o Zé achou no ar em 22/12: sal, farinha e fermento comprados em pacote (UN com 1 KG dentro) pediam UN.
    const salEmPacote = { unidade: "UN", quantidadeIndividual: 1, unidadeIndividual: "KG" };
    expect(FT.unidadeDoCadastro(salEmPacote)).toBe("KG");
    expect(FT.unidadeDoCadastro({ unidade: "UN", quantidadeIndividual: 41.5, unidadeIndividual: "G" })).toBe("KG");
    expect(FT.unidadeDoCadastro({ unidade: "UN", quantidadeIndividual: 1, unidadeIndividual: "LT" })).toBe("LT");
    expect(FT.unidadeDoCadastro({ unidade: "UN", quantidadeIndividual: 395, unidadeIndividual: "ML" })).toBe("LT");
    // A base guardada em UN com a transformação do receituário (massa em UN de 1,5 KG): KG.
    expect(FT.unidadeDoCadastro({ unidade: "UN", transformacao: { quantidade: 1.5, unidade: "KG" } })).toBe("KG");
    // O ovo só em unidade (ou cartela de 30 UN): UN.
    expect([FT.unidadeDoCadastro({ unidade: "UN" }), FT.unidadeDoCadastro({ unidade: "UN", quantidadeIndividual: 30, unidadeIndividual: "UN" })]).toEqual(["UN", "UN"]);
    expect([FT.unidadeDoCadastro({ unidade: "kg" }), FT.unidadeDoCadastro({ unidade: "L" }), FT.unidadeDoCadastro({ unidade: "LT" })]).toEqual(["KG", "LT", "LT"]);
    expect([FT.unidadeDoCadastro({}), FT.unidadeDoCadastro(null), FT.unidadeDoCadastro({ unidade: "CX" })]).toEqual([null, null, null]);
    // Ao escolher o item, a linha toma a da receita; sem ela, fica a que tinha.
    expect([FT.unidadeParaLinha("G", { unidade: "KG" }), FT.unidadeParaLinha("LT", salEmPacote), FT.unidadeParaLinha("KG", { unidade: "UN" }), FT.unidadeParaLinha("g", {})]).toEqual(["KG", "KG", "UN", "G"]);
  });
  it("a linha salva antes com outra unidade passa para a da receita com a quantidade convertida pela conta do custo", () => {
    expect(FT.naUnidadeDoCadastro({ quantidade: 15, unidade: "G" }, { unidade: "KG" })).toEqual({ quantidade: 0.015, unidade: "KG" });
    expect(FT.naUnidadeDoCadastro({ quantidade: 600, unidade: "ML" }, { unidade: "LT" })).toEqual({ quantidade: 0.6, unidade: "LT" });
    expect(FT.naUnidadeDoCadastro({ quantidade: 2, unidade: "KG" }, { unidade: "KG" })).toEqual({ quantidade: 2, unidade: "KG" });
    // Pacote de 1 KG: a linha em KG já está certa; em G vira KG; a que alguém passou para UN volta (0,2 UN = 0,2 KG).
    const salEmPacote = { unidade: "UN", quantidadeIndividual: 1, unidadeIndividual: "KG" };
    expect(FT.naUnidadeDoCadastro({ quantidade: 0.2, unidade: "KG" }, salEmPacote)).toEqual({ quantidade: 0.2, unidade: "KG" });
    expect(FT.naUnidadeDoCadastro({ quantidade: 200, unidade: "G" }, salEmPacote)).toEqual({ quantidade: 0.2, unidade: "KG" });
    expect(FT.naUnidadeDoCadastro({ quantidade: 0.2, unidade: "UN" }, salEmPacote)).toEqual({ quantidade: 0.2, unidade: "KG" });
    expect(FT.naUnidadeDoCadastro({ quantidade: 2, unidade: "UN" }, { unidade: "UN", quantidadeIndividual: 5, unidadeIndividual: "KG" })).toEqual({ quantidade: 10, unidade: "KG" });
    // Não converte (o ovo só em unidade, sem o peso no cadastro): a pessoa digita de novo.
    expect(FT.naUnidadeDoCadastro({ quantidade: 0.1, unidade: "KG" }, { unidade: "UN" })).toBeNull();
    expect(FT.naUnidadeDoCadastro({ quantidade: 1, unidade: "KG" }, {})).toBeNull();
  });
});
describe("peso de cada unidade do ingrediente (P-92, chamada de 11/12/2026)", () => {
  it("o ovo de 50 g entra no peso; o conteúdo em gramas continua valendo antes; sem os dois, falta o peso", () => {
    const ovo = { id: "ovo", nome: "OVO", base: false, unidade: "UN", quantidadeIndividual: 360, unidadeIndividual: "UN", pesoUnidadeG: 50 };
    expect(FT.gramasDoItem({ quantidade: 4, unidade: "UN" }, ovo)).toBe(200);
    expect(FT.gramasDoItem({ quantidade: 2, unidade: "UN" }, { ...ovo, quantidadeIndividual: 60, unidadeIndividual: "G" })).toBe(120);
    expect(FT.gramasDoItem({ quantidade: 2, unidade: "UN" }, { ...ovo, pesoUnidadeG: null })).toBeNull();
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
  it("a tarefa (higienizar) entra no tempo da pessoa e na mão de obra; a capacidade da etapa vale antes do ciclo do equipamento", () => {
    const f = nova();
    const sem = FT.custoDaFichaTecnica(f, ctx());
    // Demanda de 21/12, entrega 4: a tarefa é uma sub-etapa com o nível dela.
    const higienizar: FT.Subetapa = { ...FT.subetapaVazia("a", "patrimonio"), tarefas: ["higienizar"], tempoMin: 10, nivel: "intermediario" };
    f.etapas = f.etapas.map((e) => (e.processoId === "proc-misturar" ? { ...e, subetapas: [...e.subetapas, higienizar] } : e));
    const com = FT.custoDaFichaTecnica(f, ctx());
    expect(com.maoDeObra).toBeCloseTo(sem.maoDeObra + 10 * custoMinuto("intermediario")!, 2);
    // 31,5 kg de ingredientes na masseira de 20 kg = 2 ciclos; com a capacidade de 40 kg gravada na etapa, 1 ciclo.
    const plano = (x: typeof f) => FT.planoDaFichaTecnica(x, 100, ctx()).etapas.find((e) => e.etapa.processoId === "proc-misturar")!.ciclos;
    const ingredientes: FT.Subetapa = { ...FT.subetapaVazia("i", "ingredientes"), itens: f.estrutura.map((x) => ({ ...FT.itemVazio(), estruturaId: x.id })) };
    const misturarCom = (extra: Partial<FT.EtapaFicha>) => ({
      ...f,
      etapas: f.etapas.map((e) => (e.processoId === "proc-misturar" ? { ...e, ...extra, subetapas: [...e.subetapas, ingredientes] } : e))
    });
    expect(plano(misturarCom({}))).toBe(2);
    expect(plano(misturarCom({ capacidadeMax: 40, capacidadeUnidade: "KG" }))).toBe(1);
    expect(FT.avisosDeCapacidade(misturarCom({ capacidadeMax: 40, capacidadeUnidade: "KG" }), (id) => BENS[id])[0]).toMatch(/capacidade gravada \(40 kg\) é diferente do ciclo de Masseira \(20 kg\)/);
  });
});

describe("mão de obra pelo nível de cada sub-etapa (Bloco E3, pergunta 8; demanda de 21/12, entrega 4)", () => {
  const comNivel = (nivel: FT.Subetapa["nivel"]) => {
    const f = nova();
    f.etapas = f.etapas.map((e) => ({ ...e, subetapas: e.subetapas.map((s) => ({ ...s, nivel })) }));
    return FT.custoDaFichaTecnica(f, ctx());
  };
  it("o custo do minuto vem do nível; o cargo antigo da etapa não conta mais", () => {
    const f = nova();
    f.etapas = f.etapas.map((e) => ({ ...e, cargoKey: "ref:99", cargoNome: "OUTRO CARGO" }));
    expect(FT.custoDaFichaTecnica(f, ctx()).maoDeObra).toBe(FT.custoDaFichaTecnica(nova(), ctx()).maoDeObra);
  });
  it("nível sem cargo com salário e sub-etapa sem nível ficam em falta, sem valor inventado", () => {
    expect(comNivel("avancado").faltas).toContain("salário de um cargo com o nível profissional avançado ou horas por mês");
    expect(comNivel(null).faltas).toContain("nível profissional da sub-etapa");
    expect(comNivel(null).maoDeObra).toBe(0);
  });
});
