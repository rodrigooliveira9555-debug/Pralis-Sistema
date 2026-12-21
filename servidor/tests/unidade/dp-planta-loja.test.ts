import { PlantaLoja as P, type LugarDp } from "@cicluz/shared";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// DES - Mapa da Loja, planta clicável (21/12/2026): vínculos setor → lugar e peça → bem, sugestão pelo nome, resumo do setor e o
// arquivo do desenho da TNP - Catedral. Dados fictícios.

const lugar = (id: string, paiId: string | null, nivel: number, nome: string): LugarDp => ({ id, paiId, nivel, ordem: 0, nome, sigla: null, cor: null });
const LUGARES = [
  lugar("a1", null, 1, "Atendimento"),
  lugar("s1", "a1", 2, "Salão"),
  lugar("s1b", "s1", 3, "Balcão do salão"),
  lugar("s2", "a1", 2, "Caixa"),
  lugar("a2", null, 1, "Produção"),
  lugar("s3", "a2", 2, "Cozinha"),
];
const SETOR = { id: "catedral-salao", nome: "Salão", poligono: [[0, 0], [10, 0], [10, 10], [0, 10]] as [number, number][] };

describe("vínculos da planta", () => {
  it("documento ausente ou estranho vira vazio, sem derrubar a tela", () => {
    expect(P.lerVinculos(null)).toEqual(P.VINCULOS_VAZIOS);
    expect(P.lerVinculos("{quebrado")).toEqual(P.VINCULOS_VAZIOS);
    expect(P.lerVinculos(JSON.stringify({ versao: 2 }))).toEqual(P.VINCULOS_VAZIOS);
  });

  it("liga e desliga o setor sem mexer nos outros", () => {
    let v = P.vincularSetor(P.VINCULOS_VAZIOS, "catedral", "catedral-salao", "s1");
    v = P.vincularSetor(v, "catedral", "catedral-caixa", "s2");
    expect(v.lojas["catedral"]!.setores).toEqual({ "catedral-salao": "s1", "catedral-caixa": "s2" });
    v = P.vincularSetor(v, "catedral", "catedral-salao", null);
    expect(v.lojas["catedral"]!.setores).toEqual({ "catedral-caixa": "s2" });
    expect(P.lerVinculos(JSON.stringify(v))).toEqual(v);
  });

  it("um bem fica em um móvel só: ligar em outro tira do anterior", () => {
    let v = P.vincularPeca(P.VINCULOS_VAZIOS, "catedral", "p1", "bem-1");
    v = P.vincularPeca(v, "catedral", "p2", "bem-1");
    expect(v.lojas["catedral"]!.pecas).toEqual({ p2: { bemId: "bem-1" } });
    v = P.vincularPeca(v, "catedral", "p2", null);
    expect(v.lojas["catedral"]!.pecas).toEqual({});
  });
});

describe("setor da planta × organograma", () => {
  it("sem vínculo, sugere o lugar de mesmo nome (sem acento e sem caixa), nunca a área", () => {
    const r = P.lugarDoSetor(P.VINCULOS_VAZIOS, "catedral", { ...SETOR, nome: "SALAO" }, LUGARES);
    expect(r).toEqual({ tipo: "sugerido", lugar: LUGARES[1] });
    expect(P.lugarDoSetor(P.VINCULOS_VAZIOS, "catedral", { ...SETOR, nome: "Atendimento" }, LUGARES)).toEqual({ tipo: "sem-vinculo", perdido: false });
  });

  it("vínculo para lugar que saiu do organograma aparece como perdido", () => {
    const v = P.vincularSetor(P.VINCULOS_VAZIOS, "catedral", SETOR.id, "sumiu");
    expect(P.lugarDoSetor(v, "catedral", SETOR, LUGARES)).toEqual({ tipo: "sem-vinculo", perdido: true });
  });

  it("o setor inclui os subsetores; o caminho mostra a árvore", () => {
    expect([...P.lugarEDescendentes("s1", LUGARES)].sort()).toEqual(["s1", "s1b"]);
    expect(P.caminhoDoLugar("s1b", LUGARES)).toBe("Atendimento › Salão › Balcão do salão");
  });

  it("resumo do setor: postos do lugar e dos subsetores, presentes e bens que não foram baixados", () => {
    const posto = (id: string, localId: string, vagas: number, hoje = true) => ({
      id, localId, cargoId: "c", cargoNome: "Atendente", horarioId: null, horarioNome: null, contratacao: "clt", pagamento: "mensal", vagasPrevistas: vagas,
      hoje: hoje ? { entrada: "06:00", saida: "14:00" } : null,
    });
    const mapa = {
      postos: [posto("pt1", "s1", 2), posto("pt2", "s1b", 1), posto("pt3", "s2", 3), posto("pt4", "s1", 4, false)],
      pessoas: [
        { id: "c1", nome: "Ana", postoId: "pt1", marca: "presente" as const, batida: "05:58" },
        { id: "c2", nome: "Bia", postoId: "pt1", marca: "sem-entrada" as const, batida: null },
        { id: "c3", nome: "Caio", postoId: "pt2", marca: "atrasado" as const, batida: "06:20" },
        { id: "c4", nome: "Duda", postoId: "pt3", marca: "presente" as const, batida: "06:00" },
      ],
    } as unknown as Parameters<typeof P.resumoDoSetor>[1];
    const bens = [
      { id: "b1", numero: "01", nome: "Vitrine", categoria: "MOB", situacao: "ativo", localId: "s1b" },
      { id: "b2", numero: "02", nome: "Mesa velha", categoria: "MOB", situacao: "baixado", localId: "s1" },
      { id: "b3", numero: "03", nome: "Forno", categoria: "MAC", situacao: "ativo", localId: "s3" },
    ];
    const r = P.resumoDoSetor(P.lugarEDescendentes("s1", LUGARES), mapa, bens);
    expect(r.postos.map((p) => p.id)).toEqual(["pt1", "pt2", "pt4"]);
    expect(r.vagasPrevistas).toBe(3);
    expect(r.presentes).toBe(2);
    expect(r.bens.map((b) => b.id)).toEqual(["b1"]);
  });
});

describe("câmera e rótulo", () => {
  it("enquadra dentro do andar e mantém a proporção", () => {
    const andar: P.Vista = [0, 0, 800, 600];
    const v = P.enquadrar([700, 500, 790, 590], andar, 0.1);
    expect(v[2] / v[3]).toBeCloseTo(800 / 600);
    expect(v[0] + v[2]).toBeLessThanOrEqual(800);
    expect(v[1] + v[3]).toBeLessThanOrEqual(600);
    expect(P.enquadrar([0, 0, 800, 600], andar)).toEqual(andar);
  });

  it("rótulo do setor em L fica dentro do polígono", () => {
    const l: [number, number][] = [[0, 0], [100, 0], [100, 20], [20, 20], [20, 100], [0, 100]];
    expect(P.dentroDoPoligono(P.pontoDoRotulo(l), l)).toBe(true);
  });
});

describe("desenho da TNP - Catedral (dist/dp/plantas/catedral.json)", () => {
  const planta = JSON.parse(readFileSync(new URL("../../../dist/dp/plantas/catedral.json", import.meta.url), "utf8")) as P.PlantaDaLoja;

  it("três andares, ids únicos e toda peça dentro de um setor do mesmo andar", () => {
    expect(planta.andares.map((a) => a.nome)).toEqual(["Térreo", "2º andar", "3º andar"]);
    const ids = planta.andares.flatMap((a) => [...a.setores.map((s) => s.id), ...a.pecas.map((p) => p.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of planta.andares) {
      const setores = new Set(a.setores.map((s) => s.id));
      for (const p of a.pecas) expect(p.setorId !== null && setores.has(p.setorId)).toBe(true);
    }
  });

  it("os setores do levantamento estão todos lá", () => {
    const nomes = planta.andares.flatMap((a) => a.setores.map((s) => s.nome));
    for (const n of ["Salão", "Caixa", "Fatiaria", "Copa de apoio ao atendimento", "Estoque de bebidas", "Cozinha", "Diretoria", "RH / DP / Fiscal", "Estoque de embalagens"])
      expect(nomes).toContain(n);
  });
});
