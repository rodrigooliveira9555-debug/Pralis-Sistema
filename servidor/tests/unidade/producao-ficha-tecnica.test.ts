import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FichaTecnica as FT } from "@cicluz/shared";

// Ficha Técnica (Bloco C, 0072): regras do shared (validação, automáticas, peso, perda, ciclo, cópia da ficha antiga e o formato do motor
// do site). O motor de antes (dist/producao/dominio.js) é usado para provar que a ficha convertida dá os mesmos tempos. Dados fictícios.
type Plano = { tempo: number; tempoEquipe: number; etapas: { ingredientes: { produtoId: string; quantidade: number }[] }[] };
const motor = createRequire(import.meta.url)("../../../dist/producao/dominio.js") as {
  planoDaFicha: (f: unknown, q: number, bem: (id: string) => unknown, ctx?: unknown) => Plano;
};

const PRODUTOS: Record<string, FT.ProdutoDaFicha & { fabricado?: boolean }> = {
  "p-pizza": { id: "p-pizza", nome: "Massa de pizza", base: true, fabricado: true },
  "p-pao": { id: "p-pao", nome: "Pão de sal", base: false, fabricado: true },
  "p-massa-pao": { id: "p-massa-pao", nome: "Massa de pão de sal", base: true, fabricado: true },
  "p-farinha": { id: "p-farinha", nome: "Farinha", base: false },
  "p-agua": { id: "p-agua", nome: "Água", base: false },
  "p-ovo": { id: "p-ovo", nome: "Ovo", base: false, quantidadeIndividual: 50, unidadeIndividual: "G" },
  "p-saco": { id: "p-saco", nome: "Saco plástico", base: false }
};
const CATALOGO = ["pre-pesar", "separar-bases", "misturar", "modelar", "porcionar", "armazenar", "assar"].map((k) => ({ id: "proc-" + k, nome: k }));
const COMPONENTES = FT.COMPONENTES_INICIAIS.map(([id, nome], ordem) => ({ id, nome, ordem, ativo: true }));
const ctx = (extra: Partial<FT.ContextoFicha> = {}): FT.ContextoFicha => ({
  produto: (id) => PRODUTOS[id],
  fabricado: (id) => Boolean(PRODUTOS[id]?.fabricado),
  componentes: COMPONENTES,
  catalogo: CATALOGO,
  processosDoBem: (id) => (id === "b-masseira" ? ["proc-misturar"] : id === "b-forno" ? ["proc-assar"] : []),
  bemExiste: (id) => ["b-masseira", "b-forno", "b-balanca"].includes(id),
  localExiste: () => true,
  estruturaDe: () => [],
  ...extra
});
const etapa = (id: string, extra: Partial<FT.EtapaFicha> = {}): FT.EtapaFicha => ({ ...FT.etapaVazia(id), processoId: "proc-misturar", ...extra });
// Demanda de 21/12, entrega 4: o equipamento, o tempo e os ingredientes da etapa moram nas sub-etapas.
const pat = (id: string, bemId: string | null, extra: Partial<FT.Subetapa> = {}, principal = true): FT.Subetapa => ({
  ...FT.subetapaVazia(id, "patrimonio"),
  tempoModo: "por_ciclo",
  ...(bemId ? { itens: [{ ...FT.itemVazio(), bemId, principal }] } : {}),
  ...extra
});
const ing = (id: string, estruturaIds: string[]): FT.Subetapa => ({ ...FT.subetapaVazia(id, "ingredientes"), itens: estruturaIds.map((estruturaId) => ({ ...FT.itemVazio(), estruturaId })) });
const ficha = (extra: Partial<FT.FichaTecnicaEntrada> = {}): FT.FichaTecnicaEntrada => ({
  produtoId: "p-pizza",
  nome: "Do zero",
  padrao: true,
  ativa: true,
  rende: 10,
  producaoDe: null,
  producaoAte: null,
  pesoFinalKg: null,
  pesoUnitarioG: null,
  porcaoG: null,
  estrutura: [
    { id: "x1", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-farinha", quantidade: 1, unidade: "KG" },
    { id: "x2", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-agua", quantidade: 600, unidade: "ML" }
  ],
  etapas: [etapa("e1", { subetapas: [pat("s1", "b-masseira", { tempoMin: 12 }), ing("s2", ["x1", "x2"])] })],
  ...extra
});

describe("ficha técnica: fonte única", () => {
  it("a cópia do site (dist/producao/ficha-tecnica.js) está igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-ficha-tecnica.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });
});

describe("ficha técnica: o que não deixa salvar (PDF 12)", () => {
  it("a ficha certa passa", () => {
    expect(FT.validarFichaTecnica(ficha(), ctx())).toBe("");
  });
  it("sem ingrediente, com o próprio produto, massa que não é base, quantidade zero", () => {
    expect(FT.validarFichaTecnica(ficha({ estrutura: [], etapas: [etapa("e1")] }), ctx())).toMatch(/ao menos um ingrediente/);
    expect(FT.validarFichaTecnica(ficha({ estrutura: [{ id: "x1", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-pizza", quantidade: 1, unidade: "KG" }] }), ctx())).toMatch(/própria ficha/);
    expect(FT.validarFichaTecnica(ficha({ estrutura: [{ id: "x1", componenteId: FT.COMPONENTE_MASSA, produtoId: "p-farinha", quantidade: 1, unidade: "KG" }], etapas: [etapa("e1")] }), ctx())).toMatch(/massa é sempre um produto base/);
    expect(FT.validarFichaTecnica(ficha({ estrutura: [{ id: "x1", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-farinha", quantidade: 0, unidade: "KG" }], etapas: [etapa("e1")] }), ctx())).toMatch(/maior que zero/);
  });
  it("a unidade da linha é a do cadastro (entrega 1 de 21/12: fixa); a linha já salva com outra continua até mexerem nela", () => {
    const c = ctx({ produto: (id) => (id === "p-farinha" ? { ...PRODUTOS[id]!, unidade: "KG" } : PRODUTOS[id]) });
    const emGramas = ficha({ estrutura: [{ id: "x1", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-farinha", quantidade: 1000, unidade: "G" }], etapas: [etapa("e1", { subetapas: [ing("s1", ["x1"])] })] });
    expect(FT.validarFichaTecnica(emGramas, c)).toBe("Estrutura, linha 1: a unidade vem do cadastro do produto (KG).");
    expect(FT.validarFichaTecnica(emGramas, ctx({ produto: c.produto, antes: { ...emGramas, id: "ft-1", versao: 1 } as FT.FichaTecnica }))).toBe("");
    expect(FT.validarFichaTecnica({ ...emGramas, estrutura: [{ ...emGramas.estrutura[0]!, quantidade: 1, unidade: "KG" }] }, c)).toBe("");
  });  it("produto comprado não tem ficha técnica", () => {
    expect(FT.validarFichaTecnica(ficha({ produtoId: "p-farinha" }), ctx())).toMatch(/fabricação própria/);
  });
  it("base dentro de si mesma, direto ou por outra ficha", () => {
    // A massa do pão usa a pizza, e a pizza passaria a usar a massa do pão: ciclo.
    const c = ctx({ estruturaDe: (id) => (id === "p-massa-pao" ? ["p-pizza"] : []) });
    const f = ficha({ estrutura: [{ id: "x1", componenteId: FT.COMPONENTE_MASSA, produtoId: "p-massa-pao", quantidade: 1, unidade: "KG" }], etapas: [etapa("e1")] });
    expect(FT.validarFichaTecnica(f, c)).toBe("Base dentro de si mesma: Massa de pizza › Massa de pão de sal › Massa de pizza. Tire o item que fecha o ciclo.");
    expect(FT.cicloDeBases("p-pizza", ["p-farinha"], () => [])).toBeNull();
  });
  it("equipamento que não faz o processo da etapa; o que já estava gravado continua", () => {
    const f = ficha({ etapas: [etapa("e1", { subetapas: [pat("s1", "b-forno")] })] });
    expect(FT.validarFichaTecnica(f, ctx())).toMatch(/não faz misturar/);
    expect(FT.validarFichaTecnica(f, ctx({ antes: { ...f, id: "ft-1", versao: 1 } as FT.FichaTecnica }))).toBe("");
    // Numa tarefa (higienizar o forno) o bem não precisa fazer o processo; nem o bem sem processo nenhum (a balança).
    expect(FT.validarFichaTecnica(ficha({ etapas: [etapa("e1", { subetapas: [pat("s1", "b-forno", { tarefas: ["higienizar"] }, false)] })] }), ctx())).toBe("");
    expect(FT.validarFichaTecnica(ficha({ etapas: [etapa("e1", { subetapas: [pat("s1", "b-balanca")] })] }), ctx())).toBe("");
  });
  it("parcial pede os minutos presos (até o tempo da etapa); um gargalo só; processo obrigatório", () => {
    expect(FT.validarFichaTecnica(ficha({ etapas: [etapa("e1", { subetapas: [pat("s1", null, { acompanhamento: "parcial", tempoMin: 20 })] })] }), ctx())).toMatch(/quanto tempo a pessoa fica presa/);
    expect(FT.validarFichaTecnica(ficha({ etapas: [etapa("e1", { subetapas: [pat("s1", null, { acompanhamento: "parcial", tempoMin: 20, minutosPresos: 25 })] })] }), ctx())).toMatch(/não pode passar/);
    expect(FT.validarFichaTecnica(ficha({ etapas: [etapa("e1", { gargalo: true }), etapa("e2", { gargalo: true })] }), ctx())).toMatch(/um só equipamento principal/);
    expect(FT.validarFichaTecnica(ficha({ etapas: [etapa("e1", { processoId: null })] }), ctx())).toMatch(/escolha o processo/);
    expect(FT.validarFichaTecnica(ficha({ etapas: [etapa("e1", { subetapas: [ing("s1", ["nao-existe"])] })] }), ctx())).toMatch(/não está na estrutura/);
  });
});

describe("ficha técnica: etapas automáticas (PDF 4.2)", () => {
  it("pré-pesagem com os insumos (sem a embalagem) e separar as bases, na frente; somem quando não há o que fazer", () => {
    const estrutura: FT.ItemEstrutura[] = [
      { id: "x1", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-farinha", quantidade: 1, unidade: "KG" },
      { id: "x2", componenteId: FT.COMPONENTE_MASSA, produtoId: "p-massa-pao", quantidade: 2, unidade: "KG" },
      { id: "x3", componenteId: FT.COMPONENTE_EMBALAGEM, produtoId: "p-saco", quantidade: 1, unidade: "UN" }
    ];
    const r = FT.sincronizarAutomaticas([etapa("m1")], estrutura, (id) => PRODUTOS[id], (t) => "auto-" + t);
    expect(r.map((e) => [e.id, e.automatica, e.processoId, FT.itensDaEtapa(e)])).toEqual([
      ["auto-pre_pesagem", "pre_pesagem", "proc-pre-pesar", ["x1"]],
      ["auto-separar_bases", "separar_bases", "proc-separar-bases", ["x2"]],
      ["m1", null, "proc-misturar", []]
    ]);
    // A automática guarda o que a pessoa pôs (uma sub-etapa Patrimônio) e volta a ter só o que a regra diz no processo e nos ingredientes.
    const mudada = r.map((e) => (e.automatica === "pre_pesagem" ? { ...e, processoId: "proc-misturar", subetapas: [...e.subetapas, pat("s-bal", "b-balanca", { tempoMin: 7 })] } : e));
    const r2 = FT.sincronizarAutomaticas(mudada, estrutura.slice(0, 1), (id) => PRODUTOS[id], (t) => "outra-" + t);
    expect(r2.map((e) => [e.id, e.processoId, e.subetapas.map((s) => s.tipo + ":" + s.tempoMin), FT.itensDaEtapa(e)])).toEqual([
      ["auto-pre_pesagem", "proc-pre-pesar", ["ingredientes:0", "patrimonio:7"], ["x1"]],
      ["m1", "proc-misturar", [], []]
    ]);
  });
});

describe("ficha técnica: peso bruto e perda (PDF 8.1)", () => {
  it("peso bruto = soma em kg sem a embalagem; litro pesa pela densidade (P-96; sem ela, 1 g/ml); perda = bruto − final", () => {
    const estrutura: FT.ItemEstrutura[] = [
      { id: "a", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-farinha", quantidade: 1.2, unidade: "KG" },
      { id: "b", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-ovo", quantidade: 4, unidade: "UN" },
      { id: "c", componenteId: FT.COMPONENTE_INGREDIENTE, produtoId: "p-agua", quantidade: 0.5, unidade: "LT" },
      { id: "d", componenteId: FT.COMPONENTE_EMBALAGEM, produtoId: "p-saco", quantidade: 300, unidade: "G" }
    ];
    expect(FT.pesoBruto(estrutura, (id) => PRODUTOS[id])).toEqual({ kg: 1.9, faltam: [] });
    // Óleo a 0,92 g/ml: 0,5 L pesa 460 g.
    expect(FT.gramasDoItem({ quantidade: 0.5, unidade: "LT" }, { id: "oleo", nome: "Óleo", base: false, densidade: 0.92 })).toBe(460);
    expect(FT.gramasDoItem({ quantidade: 200, unidade: "ML" }, { id: "leite", nome: "Leite", base: false })).toBe(200);
    expect(FT.perdaDeCoccao(1.4, 1.19)).toEqual({ kg: 0.21, pct: 0.15 });
    expect(FT.perdaDeCoccao(0, 1)).toBeNull();
  });
});

describe("ficha técnica: cópia da ficha antiga e o motor da Produção", () => {
  const antiga = {
    id: "ft-pao",
    produtoId: "p-pao",
    nome: "Do zero",
    padrao: true,
    quantidadeBase: 100,
    rendimentoLiquido: 6.2,
    pesoUnitarioG: 65,
    massaBaseId: "p-massa-pao",
    etapas: [
      { id: "et-1", processo: "pre-pesar", parte: "massa", ingredientes: [{ produtoId: "p-farinha", quantidade: 4, unidade: "KG" }], recursos: [{ patrimonioId: "b-balanca", tempoMin: 10, acompanhamento: 1, cargoNome: "PADEIRO", nivel: "ajudante" }] },
      {
        id: "et-2", processo: "misturar", parte: "", faixaDe: 50,
        ingredientes: [{ produtoId: "p-agua", quantidade: 2.4, unidade: "LT" }, { produtoId: "p-sumiu", quantidade: 1, unidade: "KG" }],
        recursos: [
          { patrimonioId: "b-masseira", tempoMin: 5, acompanhamento: 1, cargoNome: "PADEIRO", principal: true },
          { patrimonioId: "b-masseira", tempoMin: 10, acompanhamento: 0.3, cargoNome: "PADEIRO", faixaAte: 400, cargosAlternativos: [{ cargoKey: "k", cargoNome: "CONFEITEIRO" }] }
        ]
      },
      { id: "et-3", processo: "receber", recursos: [] }
    ]
  };
  const ctxCopia: FT.ContextoCopia = { catalogo: CATALOGO, produtoExiste: (id) => id in PRODUTOS, bemExiste: () => true, localExiste: () => false };

  it("cada linha de tempo vira uma etapa, o acompanhamento vira com/sem/parcial e a parte vira o alvo", () => {
    const f = FT.fichaDeAntes(antiga, ctxCopia)!;
    expect(f.rende).toBe(100);
    expect(f.pesoFinalKg).toBe(6.2);
    // Demanda de 21/12, entrega 4: o tempo e o equipamento de cada linha viram uma sub-etapa Patrimônio; os ingredientes, uma Ingredientes.
    const tempo = (e: FT.EtapaFicha) => e.subetapas.find((s) => s.tipo === "patrimonio");
    expect(f.etapas.map((e) => [e.id, e.processoId, e.processoAntigo, e.alvoComponenteId, tempo(e)?.tempoMin ?? 0, tempo(e)?.acompanhamento ?? null, tempo(e)?.minutosPresos ?? null, e.faixaDe, e.faixaAte, e.gargalo])).toEqual([
      ["et-1", "proc-pre-pesar", null, FT.COMPONENTE_MASSA, 10, "com", null, null, null, false],
      ["et-2", "proc-misturar", null, null, 5, "com", null, 50, null, true],
      ["et-2-2", "proc-misturar", null, null, 10, "parcial", 3, 50, 400, false],
      ["et-3", null, "receber", null, 0, null, null, null, null, false]
    ]);
    expect(f.etapas[2]!.cargosAlternativos).toEqual([{ cargoKey: "k", cargoNome: "CONFEITEIRO" }]);
    expect(tempo(f.etapas[0]!)?.nivel).toBe("ajudante");
    expect(FT.itensDaEtapa(f.etapas[0]!)).toHaveLength(1);
    // O produto que não existe mais não entra; a massa base fora dos ingredientes entra com o peso que o motor antigo usava.
    expect(f.estrutura.map((x) => [x.produtoId, x.componenteId, x.quantidade, x.unidade])).toEqual([
      ["p-farinha", FT.COMPONENTE_INGREDIENTE, 4, "KG"],
      ["p-agua", FT.COMPONENTE_INGREDIENTE, 2.4, "LT"],
      ["p-massa-pao", FT.COMPONENTE_MASSA, 6.5, "KG"]
    ]);
    expect(FT.fichaDeAntes({ ...antiga, quantidadeBase: 0 }, ctxCopia)).toBeNull();
    expect(FT.fichaDeAntes({ ...antiga, produtoId: "p-sumiu" }, ctxCopia)).toBeNull();
  });

  it("o motor da Produção dá os mesmos tempos com a ficha convertida (com as automáticas e uma tarefa de apoio a mais)", () => {
    const bem = () => null;
    const semMassa = { ...antiga, massaBaseId: "" };
    for (const q of [100, 30, 500]) {
      const antes = motor.planoDaFicha(semMassa, q, bem);
      const nova = FT.fichaDeAntes(semMassa, ctxCopia)!;
      nova.etapas = FT.sincronizarAutomaticas(nova.etapas, nova.estrutura, (id) => PRODUTOS[id], (t) => "auto-" + t);
      const depois = motor.planoDaFicha(FT.fichaParaMotor(nova), q, bem);
      expect([depois.tempo, depois.tempoEquipe]).toEqual([antes.tempo, antes.tempoEquipe]);
      // Cada ingrediente conta uma vez só (a pré-pesagem automática não dobra o estoque nem o custo); o produto que não existe mais
      // (p-sumiu) não vem para a tabela.
      const ings = (p: Plano) => p.etapas.flatMap((e) => e.ingredientes.filter((x) => x.produtoId !== "p-sumiu").map((x) => x.produtoId + ":" + x.quantidade)).sort();
      expect(ings(depois)).toEqual(ings(antes));
    }
    // Uma sub-etapa com tarefa (higienizar, 4 min fixo, com acompanhamento) entra no tempo da pessoa e no da produção.
    const nova = FT.fichaDeAntes(semMassa, ctxCopia)!;
    nova.etapas[0]!.subetapas.push({ ...FT.subetapaVazia("h1", "patrimonio"), tarefas: ["higienizar"], tempoMin: 4 });
    const p = motor.planoDaFicha(FT.fichaParaMotor(nova), 100, bem);
    const antes = motor.planoDaFicha(semMassa, 100, bem);
    expect([p.tempoEquipe, p.tempo]).toEqual([antes.tempoEquipe + 4, antes.tempo + 4]);
  });

  it("com = 1, sem = 0, parcial = minutos presos ÷ tempo", () => {
    expect(FT.fracaoPresa({ acompanhamento: "com", minutosPresos: null, tempoMin: 10 })).toBe(1);
    expect(FT.fracaoPresa({ acompanhamento: "sem", minutosPresos: null, tempoMin: 10 })).toBe(0);
    expect(FT.fracaoPresa({ acompanhamento: "parcial", minutosPresos: 3, tempoMin: 10 })).toBe(0.3);
    expect(FT.acompanhamentoDeAntes(undefined, 10)).toEqual({ acompanhamento: "com", minutosPresos: null });
  });
});
