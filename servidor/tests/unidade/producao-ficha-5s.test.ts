import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { FichaTecnica as FT } from "@cicluz/shared";

// P-97, entrega 3 (0085; Zé aprovou em 15/12/2026): o 5S da etapa. Tempo fixo ou por ciclo da etapa (vezes os ciclos; o ambiente é fixo),
// entra no tempo da pessoa; o motor da Produção do site repete o 5S por ciclo como a etapa. Dados fictícios.
const site = createRequire(import.meta.url)("../../../dist/producao/dominio.js") as { planoDaFicha: (f: unknown, q: number, bem: () => null) => { tempo: number; tempoEquipe: number } };

const cinco = (extra: Partial<FT.TarefaApoio>): FT.TarefaApoio => ({ id: "s1", senso: "higiene", tipo: null, escopo: "utensilio", tempoMin: 2, tempoModo: "por_ciclo", bemIds: [], ...extra });
const etapa = (apoio: FT.TarefaApoio[]): FT.EtapaFicha => ({
  ...FT.etapaVazia("e1"),
  processoId: "proc-assar",
  tempoMin: 10,
  acompanhamento: "sem",
  capacidadeMax: 10,
  capacidadeUnidade: "UN",
  bens: [
    { bemId: "forno", papel: "equipamento", principal: true },
    { bemId: "assadeira", papel: "utensilio", principal: false }
  ],
  apoio
});
const ficha = (apoio: FT.TarefaApoio[]) => ({
  id: "f", produtoId: "pao", nome: "Do zero", padrao: true, ativa: true, rende: 10, producaoDe: null, producaoAte: null, pesoFinalKg: null,
  pesoUnitarioG: null, porcaoG: null, estrutura: [], etapas: [etapa(apoio)]
});
const ctx = { produto: () => null, bem: () => null };

describe("5S: o tempo", () => {
  it("por ciclo multiplica pelos ciclos da etapa; fixo conta uma vez; entra no tempo da pessoa", () => {
    // 25 unidades em ciclos de 10 = 3 ciclos (fornadas).
    const p = FT.planoDaFichaTecnica(ficha([cinco({}), cinco({ id: "s2", senso: "organizacao", escopo: "ambiente", tempoMin: 5, tempoModo: "fixo" })]), 25, ctx);
    expect(p.etapas[0]!.ciclos).toBe(3);
    expect(p.apoioMin).toBe(2 * 3 + 5);
    // Sem acompanhamento: a pessoa só fica no 5S.
    expect(p.pessoaMin).toBe(11);
    expect(FT.minutosDo5S({ tempoMin: 4, tempoModo: "por_ciclo" }, 0)).toBe(4);
  });

  it("o motor da Produção do site repete o 5S por ciclo como a etapa (mesmo tempo da pessoa)", () => {
    const motor = FT.fichaParaMotor(ficha([cinco({}), cinco({ id: "s2", escopo: "ambiente", tempoMin: 5, tempoModo: "fixo" })]));
    const recursos = motor.etapas[0]!.recursos;
    expect(recursos.map((r) => [r.apoio ?? null, r.capacidade?.valor ?? null])).toEqual([
      [null, 10],
      ["Higiene · Utensílios", 10],
      ["Higiene · Ambiente", null]
    ]);
    const plano = site.planoDaFicha(motor, 25, () => null);
    // Equipe: 5S por ciclo 2 × 3 + fixo 5 = 11 (a etapa sem acompanhamento não prende a pessoa).
    expect(plano.tempoEquipe).toBe(11);
  });
});

describe("5S: o que não deixa salvar", () => {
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
  const comEstrutura = (apoio: FT.TarefaApoio[]) => ({ ...ficha(apoio), estrutura: [{ id: "x", componenteId: "comp-ingrediente", produtoId: "farinha", quantidade: 1, unidade: "KG" }] });
  it("ambiente só com tempo fixo; bens só de equipamentos ou utensílios das etapas da ficha", () => {
    expect(FT.validarFichaTecnica(comEstrutura([cinco({})]), ctxValidar)).toBe("");
    expect(FT.validarFichaTecnica(comEstrutura([cinco({ escopo: "ambiente" })]), ctxValidar)).toMatch(/no ambiente o tempo é fixo/);
    expect(FT.validarFichaTecnica(comEstrutura([cinco({ bemIds: ["assadeira"] })]), ctxValidar)).toBe("");
    expect(FT.validarFichaTecnica(comEstrutura([cinco({ bemIds: ["forno"] })]), ctxValidar)).toMatch(/marque só utensílios/);
    expect(FT.validarFichaTecnica(comEstrutura([cinco({ escopo: "ingrediente", tempoModo: "fixo", bemIds: ["assadeira"] })]), ctxValidar)).toMatch(/só no 5S de equipamentos ou de utensílios/);
    expect(FT.validarFichaTecnica(comEstrutura([cinco({ tempoMin: -1 })]), ctxValidar)).toMatch(/não pode ser negativo/);
    expect(FT.nomeDo5S(cinco({ tipo: "lavar as assadeiras" }))).toBe("Higiene · Utensílios (lavar as assadeiras)");
  });
});
