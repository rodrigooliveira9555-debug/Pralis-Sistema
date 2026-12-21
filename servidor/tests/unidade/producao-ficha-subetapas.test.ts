import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FichaTecnica as FT } from "@cicluz/shared";

// Demanda de 21/12/2026, entrega 4 (0091; Zé aprovou o plano em 21/12, P-99): as sub-etapas de cada etapa, no desenho do Rodrigo (folha 1).
// Cada uma tem o tempo nos 3 modos, o acompanhamento e o nível; as que rodam "junto com a anterior" contam pelo maior; as tarefas (o 5S de
// antes) entram no tempo de produção. A energia: cada bem da sub-etapa pelos minutos dela. O motor da Produção do site chega ao mesmo tempo.
// Os números dos cenários são os de antes (tempo por equipamento, P-97 entrega 4): a conversão da 0091 não muda as contas. Dados fictícios.
const site = createRequire(import.meta.url)(
  "../../../dist/producao/dominio.js",
) as {
  planoDaFicha: (
    f: unknown,
    q: number,
    bem: () => null,
  ) => { tempo: number; tempoEquipe: number };
};

type Sub = FT.Subetapa;
const sub = (
  id: string,
  extra: Partial<Sub> & { bem?: string; principal?: boolean } = {},
): Sub => {
  const { bem, principal, ...resto } = extra;
  return {
    ...FT.subetapaVazia(id, "patrimonio"),
    tempoMin: 10,
    tempoModo: "por_ciclo",
    acompanhamento: "com",
    ...(bem
      ? {
          itens: [
            { ...FT.itemVazio(), bemId: bem, principal: Boolean(principal) },
          ],
        }
      : {}),
    ...resto,
  };
};
const etapa = (
  subetapas: Sub[],
  extra: Partial<FT.EtapaFicha> = {},
): FT.EtapaFicha => ({
  ...FT.etapaVazia("e1"),
  processoId: "proc-assar",
  capacidadeMax: 10,
  capacidadeUnidade: "UN",
  subetapas,
  ...extra,
});
const ficha = (e: FT.EtapaFicha) => ({
  id: "f",
  produtoId: "p",
  nome: "x",
  padrao: true,
  ativa: true,
  rende: 10,
  producaoDe: null,
  producaoAte: null,
  pesoFinalKg: null,
  pesoUnitarioG: null,
  porcaoG: null,
  estrutura: [],
  etapas: [e],
});
const bens = new Map<string, FT.BemDaConta>([
  ["forno", { id: "forno", nome: "Forno", energia: "gas", consumoHora: 1 }],
  [
    "batedeira",
    { id: "batedeira", nome: "Batedeira", energia: "eletrica", consumoHora: 2 },
  ],
]);
const ctx = { produto: () => null, bem: (id: string) => bens.get(id) };

describe("sub-etapas: o tempo", () => {
  it("soma quem roda depois, conta o maior de quem roda junto; o fixo conta uma vez; a pessoa soma o tempo presa", () => {
    // 25 unidades em ciclos de 10 = 3 ciclos.
    const e = etapa([
      sub("s1", {
        bem: "forno",
        principal: true,
        tempoMin: 18,
        acompanhamento: "parcial",
        minutosPresos: 4,
      }),
      sub("s2", {
        bem: "batedeira",
        tempoMin: 10,
        juntoAnterior: true,
        acompanhamento: "sem",
      }),
      sub("s3", { bem: "mesa", tempoMin: 5, tempoModo: "fixo" }),
    ]);
    const p = FT.planoDaFichaTecnica(ficha(e), 25, ctx);
    // Etapa: max(18 × 3, 10 × 3) + 5 = 59. Pessoa: 54 × 4/18 + 0 + 5 = 17.
    expect([p.etapas[0]!.ciclos, p.producaoMin, p.pessoaMin]).toEqual([
      3, 59, 17,
    ]);
    expect(p.porAcompanhamento).toEqual({ com: 5, parcial: 54, sem: 30 });
  });

  it("os 3 modos: fixo uma vez, por unidade vezes a quantidade pedida, por ciclo vezes os ciclos", () => {
    expect([
      FT.vezesDoTempo("fixo", 3, 25),
      FT.vezesDoTempo("por_unidade", 3, 25),
      FT.vezesDoTempo("por_ciclo", 3, 25),
      FT.vezesDoTempo("por_ciclo", 0, 25),
    ]).toEqual([1, 25, 3, 1]);
    // 25 pães: forno 18 min por ciclo (3 ciclos de 10) + modelar 0:00:10 (1/6 min) por pão.
    const e = etapa([
      sub("s1", { bem: "forno", principal: true, tempoMin: 18 }),
      sub("s2", { bem: "mesa", tempoMin: 1 / 6, tempoModo: "por_unidade" }),
    ]);
    const p = FT.planoDaFichaTecnica(ficha(e), 25, ctx);
    expect([p.producaoMin, p.pessoaMin]).toEqual([58.17, 58.17]);
    // O motor do Mapa de Produção chega ao mesmo tempo, e o por unidade não repete o processo (1 lote).
    const motor = FT.fichaParaMotor(ficha(e));
    expect(
      motor.etapas[0]!.recursos.map((r) => [
        r.patrimonioId,
        r.porCiclo,
        r.porUnidade,
      ]),
    ).toEqual([
      ["forno", true, undefined],
      ["mesa", false, true],
    ]);
    const plano = site.planoDaFicha(motor, 25, () => null) as unknown as {
      tempo: number;
      etapas: { recursos: { lotes: number }[] }[];
    };
    expect(plano.tempo).toBe(58.17);
    expect(plano.etapas[0]!.recursos.map((r) => r.lotes)).toEqual([3, 1]);
    const tempo = (modo: FT.ModoTempo) =>
      FT.planoDaFichaTecnica(
        ficha(etapa([sub("s", { tempoMin: 12, tempoModo: modo })])),
        25,
        ctx,
      ).producaoMin;
    expect([tempo("por_ciclo"), tempo("fixo"), tempo("por_unidade")]).toEqual([
      36, 12, 300,
    ]);
  });

  it("as tarefas (o 5S de antes) entram no tempo de produção e no da pessoa; ingredientes só marcam (tempo 0)", () => {
    const e = etapa([
      sub("s1", {
        bem: "forno",
        principal: true,
        tempoMin: 18,
        acompanhamento: "sem",
      }),
      {
        ...sub("s2", { tempoMin: 2, tempoModo: "por_ciclo" }),
        tarefas: ["higienizar"],
      },
      {
        ...FT.subetapaVazia("s3", "ingredientes"),
        itens: [{ ...FT.itemVazio(), estruturaId: "x" }],
      },
    ]);
    const p = FT.planoDaFichaTecnica(ficha(e), 25, ctx);
    // 18 × 3 (máquina sozinha) + 2 × 3 (higienizar) = 60 de produção; a pessoa, só os 6 da tarefa.
    expect([p.producaoMin, p.pessoaMin, p.apoioMin]).toEqual([60, 6, 6]);
    expect(FT.itensDaEtapa(e)).toEqual(["x"]);
  });

  it("a capacidade por ciclo só aparece quando algum tempo da etapa é por ciclo", () => {
    expect(FT.temTempoPorCiclo(etapa([sub("s", { tempoModo: "fixo" })]))).toBe(
      false,
    );
    expect(
      FT.temTempoPorCiclo(
        etapa([
          sub("a", { tempoModo: "fixo" }),
          sub("b", { tempoModo: "por_ciclo" }),
        ]),
      ),
    ).toBe(true);
    expect(
      FT.temTempoPorCiclo(
        etapa([sub("s", { tempoModo: "por_ciclo", tempoMin: 0 })]),
      ),
    ).toBe(false);
    expect(FT.temTempoPorCiclo(etapa([]))).toBe(false);
  });

  it("a ordem é a do desenho: Patrimônio, Embalagem, Limpeza, Ingredientes", () => {
    const lista = [
      FT.subetapaVazia("i", "ingredientes"),
      FT.subetapaVazia("l", "limpeza"),
      FT.subetapaVazia("p1", "patrimonio"),
      FT.subetapaVazia("e", "embalagem"),
      FT.subetapaVazia("p2", "patrimonio"),
    ];
    expect(FT.naOrdemDoDesenho(lista).map((s) => s.id)).toEqual([
      "p1",
      "p2",
      "e",
      "l",
      "i",
    ]);
  });
});

describe("sub-etapas: custo", () => {
  it("a energia de cada bem pelos minutos da sub-etapa; a mão de obra pelo nível de cada uma", () => {
    const e = etapa([
      sub("s1", {
        bem: "forno",
        principal: true,
        tempoMin: 30,
        nivel: "ajudante",
      }),
      sub("s2", {
        bem: "batedeira",
        tempoMin: 15,
        juntoAnterior: true,
        nivel: "avancado",
      }),
    ]);
    const minuto = { ajudante: 0.1, avancado: 0.4 } as Record<string, number>;
    const c = FT.custoDaFichaTecnica(
      ficha(e),
      {
        ...ctx,
        fichaPadrao: () => null,
        custoMinuto: (n) => minuto[n] ?? null,
        precoEnergia: (t) => (t === "gas" ? 6 : 1),
      },
      10,
    );
    // Forno 30 min × 1 kg/h × R$ 6 = 3,00; batedeira 15 min × 2 kWh × R$ 1 = 0,50. Mão de obra: 30 × 0,10 + 15 × 0,40 = 9,00.
    expect([c.energia, c.maoDeObra]).toEqual([3.5, 9]);
    expect(c.etapas).toEqual([
      {
        etapaId: "e1",
        ciclos: 1,
        producaoMin: 30,
        pessoaMin: 45,
        apoioMin: 0,
        ingredientes: 0,
        maoDeObra: 9,
        energia: 3.5,
        total: 12.5,
      },
    ]);
    expect(c.etapas.reduce((s, x) => s + x.total, 0)).toBe(c.total);
  });

  it("a sub-etapa sem nível (com tempo de pessoa) fica em falta, sem valor inventado", () => {
    const c = FT.custoDaFichaTecnica(
      ficha(etapa([sub("s1", { tempoMin: 10 })])),
      {
        ...ctx,
        fichaPadrao: () => null,
        custoMinuto: () => 1,
        precoEnergia: () => 1,
      },
      10,
    );
    expect(c.maoDeObra).toBe(0);
    expect(c.faltas).toContain("nível profissional da sub-etapa");
  });

  it("as etapas fecham no centavo com o total mesmo quando cada uma tem fração de centavo", () => {
    // 3 etapas com a batedeira 1 min: 1/60 × 2 kWh × R$ 1 = R$ 0,0333 cada; total R$ 0,10 (arredondar cada uma daria 0,09).
    const ets = ["a", "b", "c"].map((id) => ({
      ...etapa([
        sub("s-" + id, {
          bem: "batedeira",
          principal: true,
          tempoMin: 1,
          acompanhamento: "sem",
        }),
      ]),
      id,
    }));
    const c = FT.custoDaFichaTecnica(
      { ...ficha(ets[0]!), etapas: ets },
      {
        ...ctx,
        fichaPadrao: () => null,
        custoMinuto: () => 0,
        precoEnergia: () => 1,
      },
      10,
    );
    expect(c.total).toBe(0.1);
    expect(c.etapas.map((x) => x.total)).toEqual([0.03, 0.04, 0.03]);
  });
});

describe("sub-etapas: o motor da Produção do site", () => {
  it("um recurso por sub-etapa, com o nível dela; chega ao mesmo tempo da etapa e da pessoa", () => {
    const e = etapa([
      sub("s1", {
        bem: "forno",
        principal: true,
        tempoMin: 18,
        acompanhamento: "parcial",
        minutosPresos: 4,
        nivel: "avancado",
      }),
      sub("s2", {
        bem: "batedeira",
        tempoMin: 10,
        juntoAnterior: true,
        acompanhamento: "sem",
      }),
      {
        ...sub("s3", { bem: "mesa", tempoMin: 5, tempoModo: "fixo" }),
        tarefas: ["organizar", "higienizar"],
      },
    ]);
    const motor = FT.fichaParaMotor(ficha(e));
    expect(
      motor.etapas[0]!.recursos.map((r) => [
        r.patrimonioId,
        r.porCiclo,
        r.junto,
        r.nivel,
        r.apoio,
      ]),
    ).toEqual([
      ["forno", true, false, "avancado", undefined],
      ["batedeira", true, true, "", undefined],
      ["mesa", false, false, "", "Organizar · Higienizar"],
    ]);
    const plano = site.planoDaFicha(motor, 25, () => null);
    expect([plano.tempo, plano.tempoEquipe]).toEqual([59, 17]);
  });

  it("a etapa sem sub-etapa ainda entra no motor (0 min)", () => {
    const motor = FT.fichaParaMotor(ficha(etapa([])));
    expect(motor.etapas[0]!.recursos).toHaveLength(1);
    expect(motor.etapas[0]!.recursos[0]!.tempoMin).toBe(0);
  });
});

describe("sub-etapas: o que não deixa salvar", () => {
  const ctxValidar: FT.ContextoFicha = {
    produto: (id) => (id === "sumiu" ? null : { id, nome: id, base: false }),
    fabricado: () => true,
    componentes: [
      { id: "comp-ingrediente", nome: "Ingrediente", ordem: 0, ativo: true },
    ],
    catalogo: [{ id: "proc-assar", nome: "Assar", ativo: true } as never],
    processosDoBem: (id) =>
      id === "batedeira" ? ["proc-bater"] : ["proc-assar"],
    bemExiste: (id) => id !== "sumiu",
    localExiste: () => true,
    estruturaDe: () => [],
  };
  const com = (s: Sub) => ({
    ...ficha(etapa([s])),
    estrutura: [
      {
        id: "x",
        componenteId: "comp-ingrediente",
        produtoId: "farinha",
        quantidade: 1,
        unidade: "KG",
      },
    ],
  });
  it("tempo, acompanhamento e itens de cada tipo", () => {
    expect(
      FT.validarFichaTecnica(com(sub("s", { bem: "forno" })), ctxValidar),
    ).toBe("");
    expect(
      FT.validarFichaTecnica(com(sub("s", { tempoMin: -1 })), ctxValidar),
    ).toMatch(/sub-etapa 1 \(Patrimônio\): o tempo não pode ser negativo/);
    expect(
      FT.validarFichaTecnica(
        com(sub("s", { acompanhamento: "parcial", minutosPresos: null })),
        ctxValidar,
      ),
    ).toMatch(/quanto tempo a pessoa fica presa/);
    expect(
      FT.validarFichaTecnica(
        com(sub("s", { acompanhamento: "parcial", minutosPresos: 20 })),
        ctxValidar,
      ),
    ).toMatch(/não pode passar do tempo/);
    expect(
      FT.validarFichaTecnica(com(sub("s", { bem: "sumiu" })), ctxValidar),
    ).toMatch(/não existe mais no Patrimônio/);
    // O equipamento do trabalho (sem tarefa) faz o processo da etapa; numa tarefa (higienizar a batedeira) entra qualquer bem.
    expect(
      FT.validarFichaTecnica(com(sub("s", { bem: "batedeira" })), ctxValidar),
    ).toMatch(/não faz assar/);
    expect(
      FT.validarFichaTecnica(
        com({ ...sub("s", { bem: "batedeira" }), tarefas: ["higienizar"] }),
        ctxValidar,
      ),
    ).toBe("");
    const ing = (estruturaId: string): Sub => ({
      ...FT.subetapaVazia("i", "ingredientes"),
      itens: [{ ...FT.itemVazio(), estruturaId }],
    });
    expect(FT.validarFichaTecnica(com(ing("x")), ctxValidar)).toBe("");
    expect(FT.validarFichaTecnica(com(ing("y")), ctxValidar)).toMatch(
      /não está na estrutura/,
    );
    const emb = (produtoId: string): Sub => ({
      ...FT.subetapaVazia("b", "embalagem"),
      itens: [{ ...FT.itemVazio(), produtoId }],
    });
    expect(FT.validarFichaTecnica(com(emb("saco")), ctxValidar)).toBe("");
    expect(FT.validarFichaTecnica(com(emb("sumiu")), ctxValidar)).toMatch(
      /um dos produtos não existe mais/,
    );
    expect(
      FT.validarFichaTecnica(
        com({ ...emb("saco"), itens: [{ ...FT.itemVazio(), bemId: "forno" }] }),
        ctxValidar,
      ),
    ).toMatch(/escolha os produtos/);
    const dois: FT.ItemSubetapa = {
      ...FT.itemVazio(),
      bemId: "forno",
      produtoId: "saco",
    };
    expect(
      FT.validarFichaTecnica(com({ ...sub("s"), itens: [dois] }), ctxValidar),
    ).toMatch(/cada item é um bem, um produto ou um ingrediente/);
  });
  it("um só principal na etapa", () => {
    const e = etapa([
      sub("a", { bem: "forno", principal: true }),
      sub("b", { bem: "forno2", principal: true }),
    ]);
    expect(
      FT.validarFichaTecnica(
        {
          ...ficha(e),
          estrutura: [
            {
              id: "x",
              componenteId: "comp-ingrediente",
              produtoId: "farinha",
              quantidade: 1,
              unidade: "KG",
            },
          ],
        },
        ctxValidar,
      ),
    ).toMatch(/um só equipamento principal/);
  });
});
