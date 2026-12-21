import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FichaTecnica as FT } from "@cicluz/shared";

// P-97, entrega 4 (0086; Zé aprovou em 15/12/2026): o tempo e o acompanhamento de cada equipamento e utensílio. Os que rodam "junto com o
// anterior" contam pelo maior; sem marcar, somam. A pessoa: a soma do tempo presa de cada um. A energia: cada equipamento pelo tempo dele.
// O motor da Produção do site chega ao mesmo tempo. Dados fictícios.
const site = createRequire(import.meta.url)("../../../dist/producao/dominio.js") as { planoDaFicha: (f: unknown, q: number, bem: () => null) => { tempo: number; tempoEquipe: number } };

type Bem = FT.BemDaEtapa;
const bem = (bemId: string, extra: Partial<Bem>): Bem => ({ bemId, papel: "equipamento", principal: false, tempoMin: 10, tempoModo: "por_ciclo", acompanhamento: "com", minutosPresos: null, juntoAnterior: false, ...extra });
const etapa = (bens: Bem[], extra: Partial<FT.EtapaFicha> = {}): FT.EtapaFicha => ({ ...FT.etapaVazia("e1"), processoId: "proc-assar", capacidadeMax: 10, capacidadeUnidade: "UN", bens, ...extra });
const ficha = (e: FT.EtapaFicha) => ({ id: "f", produtoId: "p", nome: "x", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null, pesoUnitarioG: null, porcaoG: null, estrutura: [], etapas: [e] });
const bens = new Map<string, FT.BemDaConta>([
  ["forno", { id: "forno", nome: "Forno", energia: "gas", consumoHora: 1 }],
  ["batedeira", { id: "batedeira", nome: "Batedeira", energia: "eletrica", consumoHora: 2 }]
]);
const ctx = { produto: () => null, bem: (id: string) => bens.get(id) };

describe("tempo por equipamento", () => {
  it("soma quem roda depois, conta o maior de quem roda junto; o fixo conta uma vez; a pessoa soma o tempo presa", () => {
    // 25 unidades em ciclos de 10 = 3 ciclos.
    const e = etapa([
      bem("forno", { principal: true, tempoMin: 18, acompanhamento: "parcial", minutosPresos: 4 }),
      bem("batedeira", { tempoMin: 10, juntoAnterior: true, acompanhamento: "sem" }),
      bem("mesa", { papel: "utensilio", tempoMin: 5, tempoModo: "fixo" })
    ]);
    const p = FT.planoDaFichaTecnica(ficha(e), 25, ctx);
    // Etapa: max(18 × 3, 10 × 3) + 5 = 59. Pessoa: 54 × 4/18 + 0 + 5 = 17.
    expect([p.etapas[0]!.ciclos, p.producaoMin, p.pessoaMin]).toEqual([3, 59, 17]);
    expect(p.porAcompanhamento).toEqual({ com: 5, parcial: 54, sem: 30 });
  });

  it("sem bem com tempo, vale o tempo da etapa (como antes)", () => {
    const e = etapa([{ bemId: "forno", papel: "equipamento", principal: true }], { tempoMin: 12, acompanhamento: "parcial", minutosPresos: 3 });
    const p = FT.planoDaFichaTecnica(ficha(e), 25, ctx);
    expect([p.producaoMin, p.pessoaMin]).toEqual([36, 9]);
  });

  it("a energia de cada equipamento pelo tempo dele", () => {
    const e = etapa([bem("forno", { principal: true, tempoMin: 30 }), bem("batedeira", { tempoMin: 15, juntoAnterior: true })], { nivelMinimo: null });
    const c = FT.custoDaFichaTecnica(ficha(e), { ...ctx, fichaPadrao: () => null, custoMinuto: () => 0, precoEnergia: (t) => (t === "gas" ? 6 : 1) }, 10);
    // Forno 30 min × 1 kg/h × R$ 6 = 3,00; batedeira 15 min × 2 kWh × R$ 1 = 0,50.
    expect(c.energia).toBe(3.5);
    // P-97, entrega 5: o custo de cada etapa soma o total (o resumo da ficha abre por etapa).
    expect(c.etapas).toEqual([{ etapaId: "e1", ciclos: 1, producaoMin: 30, pessoaMin: 45, apoioMin: 0, ingredientes: 0, maoDeObra: 0, energia: 3.5, total: 3.5 }]);
    expect(c.etapas.reduce((s, x) => s + x.total, 0)).toBe(c.total);
  });

  it("as etapas fecham no centavo com o total mesmo quando cada uma tem fração de centavo", () => {
    // 3 etapas com a batedeira 1 min: 1/60 × 2 kWh × R$ 1 = R$ 0,0333 cada; total R$ 0,10 (arredondar cada uma daria 0,09).
    const ets = ["a", "b", "c"].map((id) => ({ ...etapa([bem("batedeira", { principal: true, tempoMin: 1 })], { nivelMinimo: null }), id }));
    const c = FT.custoDaFichaTecnica({ ...ficha(ets[0]!), etapas: ets }, { ...ctx, fichaPadrao: () => null, custoMinuto: () => 0, precoEnergia: () => 1 }, 10);
    expect(c.total).toBe(0.1);
    expect(c.etapas.map((x) => x.total)).toEqual([0.03, 0.04, 0.03]);
    expect(Math.round(c.etapas.reduce((s, x) => s + x.total, 0) * 100)).toBe(Math.round(c.total * 100));
    expect(Math.round(c.etapas.reduce((s, x) => s + x.energia, 0) * 100)).toBe(Math.round(c.energia * 100));
  });

  it("o motor do site chega ao mesmo tempo da etapa e da pessoa", () => {
    const e = etapa([
      bem("forno", { principal: true, tempoMin: 18, acompanhamento: "parcial", minutosPresos: 4 }),
      bem("batedeira", { tempoMin: 10, juntoAnterior: true, acompanhamento: "sem" }),
      bem("mesa", { papel: "utensilio", tempoMin: 5, tempoModo: "fixo" })
    ]);
    const motor = FT.fichaParaMotor(ficha(e));
    expect(motor.etapas[0]!.recursos.map((r) => [r.patrimonioId, r.porCiclo, r.junto])).toEqual([
      ["forno", true, false],
      ["batedeira", true, true],
      ["mesa", false, false]
    ]);
    const plano = site.planoDaFicha(motor, 25, () => null);
    expect([plano.tempo, plano.tempoEquipe]).toEqual([59, 17]);
  });

  // Demanda de 21/12/2026, entrega 3 (0089): o tempo em 3 modos, os mesmos no equipamento e na etapa.
  it("os 3 modos: fixo uma vez, por unidade vezes a quantidade pedida, por ciclo vezes os ciclos", () => {
    expect([FT.vezesDoTempo("fixo", 3, 25), FT.vezesDoTempo("por_unidade", 3, 25), FT.vezesDoTempo("por_ciclo", 3, 25), FT.vezesDoTempo("por_ciclo", 0, 25)]).toEqual([1, 25, 3, 1]);
    // 25 pães: forno 18 min por ciclo (3 ciclos de 10) + modelar 0:00:10 (1/6 min) por pão, junto não.
    const e = etapa([bem("forno", { principal: true, tempoMin: 18 }), bem("mesa", { papel: "utensilio", tempoMin: 1 / 6, tempoModo: "por_unidade" })]);
    const p = FT.planoDaFichaTecnica(ficha(e), 25, ctx);
    // 18 × 3 + 25 × 10 s (4 min 10 s = 4,17 min) = 58,17.
    expect([p.producaoMin, p.pessoaMin]).toEqual([58.17, 58.17]);
    // O motor do Mapa de Produção chega ao mesmo tempo, e o por unidade não repete o processo (1 lote).
    const motor = FT.fichaParaMotor(ficha(e));
    expect(motor.etapas[0]!.recursos.map((r) => [r.patrimonioId, r.porCiclo, r.porUnidade])).toEqual([
      ["forno", true, undefined],
      ["mesa", false, true]
    ]);
    const plano = site.planoDaFicha(motor, 25, () => null) as unknown as { tempo: number; etapas: { recursos: { lotes: number }[] }[] };
    expect(plano.tempo).toBe(58.17);
    expect(plano.etapas[0]!.recursos.map((r) => r.lotes)).toEqual([3, 1]);
  });

  it("a etapa sem equipamento com tempo também escolhe o modo; por ciclo é o de antes", () => {
    const base = { tempoMin: 12, acompanhamento: "com" as const };
    const tempo = (modo: FT.ModoTempo) => FT.planoDaFichaTecnica(ficha(etapa([], { ...base, tempoModo: modo })), 25, ctx).producaoMin;
    expect([tempo("por_ciclo"), tempo("fixo"), tempo("por_unidade")]).toEqual([36, 12, 300]);
    // O motor: o da etapa por ciclo fica no formato de antes (sem porCiclo); o fixo conta uma vez.
    const motor = (modo: FT.ModoTempo) => FT.fichaParaMotor(ficha(etapa([], { ...base, tempoModo: modo }))).etapas[0]!.recursos[0]!;
    expect([motor("por_ciclo").porCiclo, motor("fixo").porCiclo, motor("por_unidade").porUnidade]).toEqual([undefined, false, true]);
    expect([site.planoDaFicha(FT.fichaParaMotor(ficha(etapa([], { ...base, tempoModo: "fixo" }))), 25, () => null).tempo]).toEqual([12]);
  });

  it("a capacidade por ciclo só aparece quando algum tempo da etapa é por ciclo", () => {
    expect(FT.temTempoPorCiclo(etapa([bem("forno", { tempoModo: "fixo" })]))).toBe(false);
    expect(FT.temTempoPorCiclo(etapa([bem("forno", { tempoModo: "fixo" }), bem("mesa", { tempoModo: "por_ciclo" })]))).toBe(true);
    expect(FT.temTempoPorCiclo(etapa([], { tempoModo: "por_unidade" }))).toBe(false);
    expect(FT.temTempoPorCiclo(etapa([], { tempoModo: "por_ciclo" }))).toBe(true);
    expect(FT.temTempoPorCiclo(etapa([], { tempoModo: "fixo", apoio: [{ id: "a", senso: "higiene", tipo: null, escopo: "utensilio", tempoMin: 2, tempoModo: "por_ciclo", bemIds: [] }] }))).toBe(true);
  });

  it("o que não deixa salvar", () => {
    const ctxValidar: FT.ContextoFicha = {
      produto: (id) => ({ id, nome: id, base: false }),
      fabricado: () => true,
      componentes: [{ id: "comp-ingrediente", nome: "Ingrediente", ordem: 0, ativo: true }],
      catalogo: [{ id: "proc-assar", nome: "Assar", ativo: true } as never],
      processosDoBem: () => ["proc-assar"],
      bemExiste: () => true,
      localExiste: () => true,
      estruturaDe: () => []
    };
    const comEstrutura = (b: Bem) => ({ ...ficha(etapa([b])), estrutura: [{ id: "x", componenteId: "comp-ingrediente", produtoId: "farinha", quantidade: 1, unidade: "KG" }] });
    expect(FT.validarFichaTecnica(comEstrutura(bem("forno", {})), ctxValidar)).toBe("");
    expect(FT.validarFichaTecnica(comEstrutura(bem("forno", { tempoMin: -1 })), ctxValidar)).toMatch(/não pode ser negativo/);
    expect(FT.validarFichaTecnica(comEstrutura(bem("forno", { acompanhamento: "parcial", minutosPresos: null })), ctxValidar)).toMatch(/quanto tempo a pessoa fica presa/);
    expect(FT.validarFichaTecnica(comEstrutura(bem("forno", { acompanhamento: "parcial", minutosPresos: 20 })), ctxValidar)).toMatch(/não pode passar do tempo/);
  });
});
