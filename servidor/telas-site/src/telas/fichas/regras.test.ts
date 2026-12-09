import { describe, expect, it } from "vitest";
import * as R from "./regras.ts";
import type { DadosDasFichas, Vinculo } from "./tipos.ts";

const vinculo = (id: string, areaId: string, required: string[] = []): Vinculo => ({
  id,
  areaId,
  areaName: "Loja",
  sourceId: "ref:" + id,
  jobName: "Cargo " + id,
  cbo: "",
  mission: "",
  autonomy: "",
  required,
});
const vazio = (): DadosDasFichas => ({ areas: [], roles: [], requirements: [], cards: {} });

describe("fichas: catálogo e áreas", () => {
  it("a chave da ficha: ref:N para os de referência e [nome, cbo] para os criados", () => {
    const c = R.catalogo([
      { id: "ref:0", key: "ref:0", j: { nome: "FAXINEIRO", nomeReduzido: "Faxineiro", cbo: "5143-20" } },
      { id: "x", key: "local:0", j: { nome: "Chapeiro" } },
    ]);
    expect(c.map((e) => [e.sourceId, e.name])).toEqual([
      ["ref:0", "Faxineiro"],
      ['custom:["Chapeiro",""]', "Chapeiro"],
    ]);
  });
  it("áreas da estrutura, as criadas aqui e a que sumiu mas tem cargo (preservada)", () => {
    const d = vazio();
    d.areas.push({ id: "profile:1", name: "Eventos" });
    d.roles.push({ ...vinculo("a", "location:antiga"), areaName: "Antiga" });
    expect(R.areasDoQuadro([{ id: "o1", name: "Loja" }], d)).toEqual([
      { id: "location:o1", name: "Loja" },
      { id: "profile:1", name: "Eventos" },
      { id: "location:antiga", name: "Antiga (área preservada)" },
    ]);
    expect(R.erroDaArea("eventos", R.areasDoQuadro([], d))).toBe("Esta área já está cadastrada.");
    expect(R.erroDaArea("", [])).toBe("Informe o nome da área.");
  });
});

describe("fichas: Matriz de Exigências", () => {
  const exig = [
    { id: "q1", areaId: "A", group: "technical" as const, text: "PDV" },
    { id: "q2", areaId: "B", group: "technical" as const, text: "Forno" },
  ];
  it("conta só as exigências que existem", () => {
    expect(R.contar(vinculo("a", "A", ["q1", "apagada"]), exig)).toBe(1);
  });
  it("cabeçalho junta as áreas seguidas; ordenada, uma por cargo", () => {
    const cols = [vinculo("a", "A"), vinculo("b", "A"), vinculo("c", "B")];
    const nome = (r: Vinculo) => r.areaId;
    expect(R.cabecalhoDasAreas(cols, false, nome).map((h) => [h.nome, h.span])).toEqual([
      ["A", 2],
      ["B", 1],
    ]);
    expect(R.cabecalhoDasAreas(cols, true, nome)).toHaveLength(3);
  });
  it("com área escolhida: as dela e as marcadas por cargos da tela", () => {
    expect(R.exigenciasDaMatriz(exig, "technical", "A", [vinculo("c", "B", ["q2"])]).map((q) => q.id)).toEqual([
      "q1",
      "q2",
    ]);
    expect(R.exigenciasDaMatriz(exig, "technical", "A", []).map((q) => q.id)).toEqual(["q1"]);
  });
});

describe("fichas: ficha do cargo", () => {
  it("o líder direto vira o id do cargo; sem escolha, o texto antigo fica", () => {
    const base = {
      textos: { internalCode: " 12 " },
      contratacao: "CLT - MÊS",
      documentos: { contract: "Exigido" },
      listas: { primary: "Abrir o caixa\n\n Fechar o caixa " },
      salario: " ",
      unidades: ["o1"],
      jornadas: [],
      nome: "Operador",
    };
    const sem = R.fichaNova({ leaderDirect: "Gerência Loja" }, { ...base, lider: null }, "2026-12-09T10:00:00Z");
    expect(sem.leaderDirect).toBe("Gerência Loja");
    expect(sem["primary"]).toEqual(["Abrir o caixa", "Fechar o caixa"]);
    expect(sem["internalCode"]).toBe("12");
    const lider = { id: "ref:20", key: "ref:20", j: { nome: "GERENTE" }, sourceId: "ref:20", name: "Gerente" };
    const com = R.fichaNova({ leaderDirect: "Gerência Loja" }, { ...base, lider }, "2026-12-09T10:00:00Z");
    expect([com.leaderDirectJobId, com.leaderDirect]).toEqual(["ref:20", "Gerente"]);
  });
  it("impressão escapa o HTML", () => {
    expect(R.paginaDeImpressao("<b>", "", [["A", "x & y"]])).toContain("Ficha de Cargo — &lt;b&gt;");
    expect(R.paginaDeImpressao("A", "", [["A", "x & y"]])).toContain("x &amp; y");
  });
});

describe("fichas: semente da FICHA Caixa", () => {
  const cargos = R.catalogo([
    { id: "ref:16", key: "ref:16", j: { nome: "OPERADOR DE CAIXA", nomeReduzido: "Operador de Caixa" } },
  ]);
  const org = [
    { id: "o7", name: "Operação de Loja", level: 1, parentId: null },
    { id: "o8", name: "Caixa", level: 2, parentId: "o7" },
    { id: "o9", name: "Principal", level: 3, parentId: "o8" },
  ];
  let n = 0;
  const id = () => "id" + ++n;
  it("vincula o caixa à Operação de Loja, reaproveita a exigência que já existe e não repete", () => {
    const d = vazio();
    d.requirements.push({ id: "q2", areaId: "location:o7", group: "behavior", text: "Capacidade de ouvir" });
    expect(R.semearCaixa(d, cargos, org, id, "2026-12-09T10:00:00Z")).toBe(true);
    expect(d.roles).toHaveLength(1);
    expect(d.roles[0]!.required).toContain("q2");
    expect(d.requirements.filter((q) => q.text === "Capacidade de ouvir")).toHaveLength(1);
    expect(d.cards["ref:16"]!.unitIds).toEqual(["o7", "o8", "o9"]);
    expect(R.semearCaixa(d, cargos, org, id, "2026-12-09T10:00:00Z")).toBe(false);
  });
  it("sem a Operação de Loja não semeia", () => {
    expect(R.semearCaixa(vazio(), cargos, [], id, "x")).toBe(false);
  });
});
