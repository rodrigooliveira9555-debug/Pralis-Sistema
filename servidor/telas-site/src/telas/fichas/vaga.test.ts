import { describe, expect, it } from "vitest";
import type { LugarDp, PostoDp } from "@cicluz/shared/dp/postos.ts";
import * as V from "./vaga.ts";
import type { DadosDasFichas, Ficha, Vinculo } from "./tipos.ts";

const lugar = (id: string, nome: string, paiId: string | null, nivel: number): LugarDp => ({
  id,
  nome,
  paiId,
  nivel,
  ordem: 0,
  sigla: null,
  cor: null,
});
const lugares = [lugar("loja", "Loja Centro", null, 1), lugar("cx", "Caixa", "loja", 2)];
const posto = (id: string, cargoId = "ref:3", horario = "Manhã 6x1"): PostoDp => ({
  id,
  localId: "cx",
  cargoId,
  cargoNome: "Operador de caixa",
  horarioId: "h1",
  horarioNome: horario,
  contratacao: "CLT",
  pagamento: "Mensal",
  vagasPrevistas: 2,
});
const doCargo: Ficha = {
  primary: ["Abrir o caixa", "Fechar o caixa"],
  secondary: ["Repor sacolas"],
  autonomyLevel: "Total",
  department: "Operacional",
  unitIds: ["loja"],
};
const vinculo: Vinculo = {
  id: "r1",
  areaId: "location:loja",
  areaName: "Loja Centro",
  sourceId: "ref:3",
  jobName: "Operador de caixa",
  cbo: "4211-25",
  mission: "",
  autonomy: "",
  required: [],
};
const dados = (vacancyCards: DadosDasFichas["vacancyCards"] = {}): DadosDasFichas => ({
  areas: [],
  roles: [vinculo],
  requirements: [],
  cards: { "ref:3": doCargo },
  vacancyCards,
});
const AGORA = "2026-12-10T12:00:00.000Z";

describe("ficha da vaga: situação e ficha efetiva", () => {
  it("sem ficha própria, a vaga usa a do cargo inteira", () => {
    const s = V.situacaoDaVaga(dados(), posto("pt-1"));
    expect(s.tipo).toBe("sem-ficha");
    expect(V.fichaEfetiva(doCargo, s)).toEqual(doCargo);
  });
  it("o item próprio substitui o do cargo (não soma) e o resto vem do cargo", () => {
    const f = V.fichaDaVagaNova(undefined, posto("pt-1"), "ref:3", { primary: ["Abrir o caixa da tarde"] }, AGORA);
    const s = V.situacaoDaVaga(dados({ "pt-1": f }), posto("pt-1"));
    const e = V.fichaEfetiva(doCargo, s);
    expect(e["primary"]).toEqual(["Abrir o caixa da tarde"]);
    expect(e["secondary"]).toEqual(["Repor sacolas"]);
    expect(e["department"]).toBe("Operacional");
  });
  it("desativada (voltar a usar só a do cargo) não vale e fica guardada; reativar volta a valer", () => {
    const f = V.fichaDaVagaNova(undefined, posto("pt-1"), "ref:3", { values: "Cuidado" }, AGORA);
    const off = V.alternarVaga(f, AGORA);
    const s = V.situacaoDaVaga(dados({ "pt-1": off }), posto("pt-1"));
    expect(s.tipo).toBe("desativada");
    expect(V.fichaEfetiva(doCargo, s)["values"]).toBeUndefined();
    expect(off.itens).toEqual({ values: "Cuidado" });
    expect(off.history).toHaveLength(1);
    expect(V.situacaoDaVaga(dados({ "pt-1": V.alternarVaga(off, AGORA) }), posto("pt-1")).tipo).toBe("propria");
  });
  it("posto que mudou de cargo: a ficha feita para o cargo antigo não vale", () => {
    const f = V.fichaDaVagaNova(undefined, posto("pt-1"), "ref:3", { primary: ["X"] }, AGORA);
    const s = V.situacaoDaVaga(dados({ "pt-1": f }), posto("pt-1", "ref:9"));
    expect(s.tipo).toBe("outro-cargo");
    expect(V.fichaEfetiva(doCargo, s)["primary"]).toEqual(doCargo["primary"]);
  });
  it("gravar de novo num posto de outro cargo começa do zero e guarda a antiga no histórico", () => {
    const velha = V.fichaDaVagaNova(undefined, posto("pt-1"), "ref:3", { primary: ["X"] }, AGORA);
    const nova = V.fichaDaVagaNova(velha, posto("pt-1", "ref:9"), "ref:9", { kpis: ["Y"] }, AGORA);
    expect(nova).toMatchObject({ cargoId: "ref:9", sourceId: "ref:9", itens: { kpis: ["Y"] }, active: true });
    expect(nova.history?.[0]?.before.itens).toEqual({ primary: ["X"] });
  });
  it("editar no mesmo cargo guarda a origem da réplica e os itens que a janela não edita", () => {
    const antes = {
      ...V.fichaDaVagaNova(undefined, posto("pt-1"), "ref:3", { primary: ["X"], uniformes: ["Avental"] }, AGORA),
      copiedFrom: "pt-0",
    };
    const nova = V.fichaDaVagaNova(antes, posto("pt-1"), "ref:3", { kpis: ["Y"] }, AGORA);
    expect(nova.itens).toEqual({ uniformes: ["Avental"], kpis: ["Y"] });
    expect(nova.copiedFrom).toBe("pt-0");
  });
});

describe("ficha da vaga: linhas com a origem", () => {
  it("o posto traz lugar, horário, contratação e vagas; o item próprio é Vaga; o resto é Cargo", () => {
    const f = V.fichaDaVagaNova(undefined, posto("pt-1"), "ref:3", { primary: ["Só manhã"] }, AGORA);
    const s = V.situacaoDaVaga(dados({ "pt-1": f }), posto("pt-1"));
    const l = V.linhasDaVaga(vinculo, doCargo, s, undefined, posto("pt-1"), lugares);
    expect(l.slice(0, 4)).toEqual([
      ["Lugar da vaga", "Loja Centro › Caixa", "Posto"],
      ["Horário / escala da vaga", "Manhã 6x1", "Posto"],
      ["Contratação e pagamento da vaga", "CLT · Mensal", "Posto"],
      ["Vagas previstas", "2", "Posto"],
    ]);
    expect(l.find(([n]) => n === "Atividades primárias")).toEqual(["Atividades primárias", "Só manhã", "Vaga"]);
    expect(l.find(([n]) => n === "Atividades secundárias")).toEqual([
      "Atividades secundárias",
      "Repor sacolas",
      "Cargo",
    ]);
    expect(l.find(([n]) => n === "Departamento / classificação")?.[2]).toBe("Cargo");
    // Onde o cargo trabalha e os horários compatíveis são do cargo inteiro: na vaga valem os do posto.
    expect(l.some(([n]) => n === "Área(s)" || n === "Horários / Escalas compatíveis")).toBe(false);
    // A contratação da vaga é a do posto: a do cargo não aparece junto (seriam duas respostas).
    expect(l.some(([n]) => n === "Tipo de contratação")).toBe(false);
  });
});

describe("ficha da vaga: janela, replicar e sugestões", () => {
  it("só os itens marcados como próprios entram, as listas uma por linha", () => {
    expect(V.itensDaJanela({ primary: " A \n\n B ", values: " Zelo " })).toEqual({
      primary: ["A", "B"],
      values: "Zelo",
    });
    expect(V.itensDaJanela({ department: "Não é da vaga" })).toEqual({});
  });
  it("o que é sempre do cargo não pode ser da vaga (D2)", () => {
    for (const k of [
      "department",
      "internalCode",
      "contractType",
      "salaryRef",
      "awards",
      "benefits",
      "career",
      "leaderDirect",
    ])
      expect(V.ehDaVaga(k)).toBe(false);
    expect(V.CAMPOS_DA_VAGA.map((c) => c.campo)).toContain("conditions");
  });
  it("replicar copia os itens para as outras vagas, guarda a origem e a ficha anterior delas no histórico", () => {
    const origem = V.fichaDaVagaNova(undefined, posto("pt-1"), "ref:3", { primary: ["A"] }, AGORA);
    const antiga = V.fichaDaVagaNova(undefined, posto("pt-3"), "ref:3", { kpis: ["K"] }, AGORA);
    const d = dados({ "pt-1": origem, "pt-3": antiga });
    V.replicar(d, { postoId: "pt-1", ficha: origem }, [posto("pt-1"), posto("pt-2"), posto("pt-3")], AGORA);
    expect(d.vacancyCards!["pt-2"]).toMatchObject({ itens: { primary: ["A"] }, copiedFrom: "pt-1", active: true });
    expect(d.vacancyCards!["pt-3"]!.itens).toEqual({ primary: ["A"] });
    expect(d.vacancyCards!["pt-3"]!.history?.[0]?.before.itens).toEqual({ kpis: ["K"] });
    expect(d.vacancyCards!["pt-1"]).toBe(origem);
    d.vacancyCards!["pt-2"]!.itens["primary"] = ["mudou"];
    expect(origem.itens["primary"]).toEqual(["A"]);
  });
  it("sugestão numa vaga que herda as primárias: elas viram próprias (as do cargo mais a nova)", () => {
    const f = V.incluirNaPrimariaDaVaga(
      { tipo: "sem-ficha" },
      doCargo,
      posto("pt-1"),
      "ref:3",
      "Conferir troco",
      AGORA,
    );
    expect(f.itens).toEqual({ primary: ["Abrir o caixa", "Fechar o caixa", "Conferir troco"] });
    const s = V.situacaoDaVaga(dados({ "pt-1": f }), posto("pt-1"));
    expect(V.incluirNaPrimariaDaVaga(s, doCargo, posto("pt-1"), "ref:3", "Outra", AGORA).itens["primary"]).toEqual([
      "Abrir o caixa",
      "Fechar o caixa",
      "Conferir troco",
      "Outra",
    ]);
  });
  it("postos do cargo pelo id do cadastro; caminho e área do lugar", () => {
    expect(V.postosDoCargo([posto("pt-1"), posto("pt-2", "ref:9")], { id: "ref:3" }).map((p) => p.id)).toEqual([
      "pt-1",
    ]);
    expect(V.postosDoCargo([posto("pt-1")], undefined)).toEqual([]);
    expect(V.areaDoLugar(lugares, "cx")).toBe("loja");
    expect(V.caminhoDoLugar(lugares, "sumiu")).toBe("Lugar fora da Estrutura");
    expect(V.rotuloDaVaga(posto("pt-1", "ref:3", ""), lugares)).toBe("Loja Centro › Caixa · Sem horário / escala");
  });
});
