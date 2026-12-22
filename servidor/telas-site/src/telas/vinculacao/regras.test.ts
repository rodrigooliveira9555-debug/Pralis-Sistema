import { describe, expect, it } from "vitest";
import type { PgrResposta, Risco } from "@cicluz/shared/dp/pgr.ts";
import * as R from "./regras.ts";

// Regras de DES - Vinculação Rápida: as tabelas, o que mudou e o que vai para o servidor. Dados fictícios.

const linha = (chave: string, nome: string, areas: string[] = [], curto = nome) => ({ chave, nome, areas, curto });
const linhas = [linha("ref:0", "Padeiro", ["Produção"]), linha("ref:1", "Operador de Caixa", ["Loja"], "Caixa")];
const peca = (id: string, name: string, extra = {}) => ({ id, name, category: "Camisa", family: "LOJA", ...extra });
const pecas = [
  peca("uni-01", "LOJA - BONÉ"),
  peca("uni-02", "GERAL - AVENTAL", { family: "GERAL" }),
  peca("uni-03", "LOJA - CAMISA M"),
  peca("uni-04", "LUVA", { category: "EPI", family: "EPI" }),
  peca("uni-05", "LOJA - TOUCA", { active: false }),
  peca("uni-06", "LOJA - CALÇA", { active: false }),
];
const vinculos: R.Vinculos = {
  "ref:0": {
    jobName: "Padeiro",
    versao: 4,
    items: [
      { uniformId: "uni-01", quantity: 2 },
      { uniformId: "uni-05", quantity: 1 },
      { uniformId: "uni-99", quantity: 1 },
    ],
  },
};
const muda = (...m: [string, string, string][]): R.Valores => {
  const mapa = new Map<string, Map<string, string>>();
  for (const [l, c, v] of m) mapa.set(l, new Map([...(mapa.get(l) ?? []), [c, v]]));
  return mapa;
};

describe("uniforme e EPI", () => {
  it("separa as abas pela categoria, junta o grupo e mostra a inativa só se algum cargo usa", () => {
    const g = R.gradeDasPecas("uniforme", linhas, vinculos, pecas);
    expect(g.colunas.map((c) => [c.grupo, c.nome])).toEqual([
      ["LOJA", "BONÉ"],
      ["LOJA", "CAMISA M"],
      ["LOJA", "TOUCA (inativo)"],
      ["GERAL", "AVENTAL"],
    ]);
    expect(R.valorDe(g.valores, "ref:0", "uni-01")).toBe("2");
    expect(R.gradeDasPecas("epi", linhas, vinculos, pecas).colunas.map((c) => c.id)).toEqual(["uni-04"]);
  });

  it("manda só o cargo que mudou, com o kit inteiro: a peça fora do cadastro continua", () => {
    const envio = R.envioDasPecas(linhas, vinculos, [
      muda(["ref:0", "uni-01", ""], ["ref:0", "uni-03", "3"]),
      muda(["ref:0", "uni-04", "1"]),
    ]);
    expect(envio).toEqual({
      cargos: [
        {
          key: "ref:0",
          jobName: "Padeiro",
          versao: 4,
          items: [
            { uniformId: "uni-05", quantity: 1 },
            { uniformId: "uni-99", quantity: 1 },
            { uniformId: "uni-03", quantity: 3 },
            { uniformId: "uni-04", quantity: 1 },
          ],
        },
      ],
    });
  });

  it("quantidade antiga acima de 3 no cargo que mudou é avisada", () => {
    const antigo: R.Vinculos = { "ref:0": { items: [{ uniformId: "uni-01", quantity: 5 }] } };
    expect(R.envioDasPecas(linhas, antigo, [muda(["ref:0", "uni-03", "1"])])).toHaveProperty("erro");
    expect(R.envioDasPecas(linhas, antigo, [muda(["ref:0", "uni-01", "2"])])).toHaveProperty("cargos");
  });
});

const risco = (extra: Partial<Risco>): Risco => ({
  id: "r1",
  cargoChave: "ref:0",
  tipo: "acidente",
  perigo: "Piso molhado",
  nivel: "medio",
  componenteId: null,
  medidas: "Calçado fechado",
  epiPecas: ["uni-04"],
  versao: 2,
  ...extra,
});
const pgr = (riscos: Risco[]): PgrResposta => ({
  podeEditar: true,
  cargos: [],
  epis: [{ id: "uni-04", nome: "LUVA" }],
  componentes: [{ id: "k1", nome: "Cloro", cas: null, restrito: false, motivo: "", ativo: false, versao: 1 }],
  riscos,
  usos: [],
});

describe("risco", () => {
  const COL = R.colunaDoRisco(risco({}));

  it("o mesmo perigo, com ou sem acento e maiúscula, é uma coluna só; na ordem dos tipos", () => {
    const g = R.gradeDosRiscos(
      linhas,
      pgr([
        risco({}),
        risco({ id: "r2", cargoChave: "ref:1", perigo: "PISO  MOLHADO", nivel: "alto" }),
        risco({ id: "r3", tipo: "fisico", perigo: "Calor do forno" }),
      ]),
    );
    expect(g.colunas.map((c) => c.completo)).toEqual(["Físico: Calor do forno", "Acidente: Piso molhado"]);
    expect(R.valorDe(g.valores, "ref:1", COL)).toBe("alto");
  });

  it("trava o perigo repetido no cargo e o componente inativo no cargo que ainda não o tem", () => {
    const g = R.gradeDosRiscos(
      linhas,
      pgr([
        risco({}),
        risco({ id: "r2" }),
        risco({ id: "r3", tipo: "quimico", perigo: "Contato", componenteId: "k1" }),
      ]),
    );
    const quimico = g.colunas.find((c) => c.grupo === "Químico")!;
    expect(quimico.nome).toBe("Contato (Cloro)");
    expect(R.valorDe(g.travas, "ref:0", COL)).toMatch(/2 vezes/);
    expect(R.valorDe(g.travas, "ref:0", quimico.id)).toBe("");
    expect(R.valorDe(g.travas, "ref:1", quimico.id)).toMatch(/inativo/);
  });

  it("muda o nível, tira e cria com as medidas e o EPI iguais nos outros cargos", () => {
    const d = pgr([risco({})]);
    expect(R.envioDosRiscos(d, muda(["ref:0", COL, "alto"], ["ref:1", COL, "baixo"]))).toEqual({
      gravar: [
        { ...risco({}), nivel: "alto" },
        { ...risco({}), id: null, versao: null, cargoChave: "ref:1", nivel: "baixo" },
      ],
      excluir: [],
    });
    expect(R.envioDosRiscos(d, muda(["ref:0", COL, ""]))).toEqual({ gravar: [], excluir: [{ id: "r1", versao: 2 }] });
    expect(R.riscosQueSaem(R.gradeDosRiscos(linhas, d), muda(["ref:0", COL, ""]))).toEqual([
      "Piso molhado, de Padeiro",
    ]);
  });

  it("medidas ou EPI diferentes entre os cargos: o novo fica em branco; EPI fora do cadastro não vai", () => {
    const d = pgr([risco({}), risco({ id: "r2", cargoChave: "x", medidas: "Outra" })]);
    expect(R.modeloDoRisco(d, COL)).toMatchObject({ medidas: "", epiPecas: ["uni-04"], igual: false });
    expect(R.modeloDoRisco(pgr([risco({ epiPecas: ["uni-04", "uni-77"] })]), COL)?.epiPecas).toEqual(["uni-04"]);
  });

  it("diz o EPI que o PGR pede em cada cargo, também quando o uniforme guarda o cargo por outra chave", () => {
    const l = [linha('custom:["Padeiro",""]', "Padeiro")];
    const p = R.epiPedidoPeloPgr(
      [risco({ cargoChave: "id-1" }), risco({ id: "r2", cargoChave: "id-1", perigo: "Forno", nivel: "alto" })],
      l,
      new Map([[l[0]!.chave, "id-1"]]),
    );
    expect(R.valorDe(p, l[0]!.chave, "uni-04")).toBe("Forno, Piso molhado");
  });
});

describe("exame", () => {
  const cargos = [
    {
      cargoChave: "ref:0",
      periodicidadeMeses: 12,
      complementares: ["Audiometria", "Antigo"],
      observacao: "PCMSO",
      versao: 3,
      atualizadoEm: "",
    },
  ];
  const g = R.gradeDosExames(linhas, ["Hemograma", "Audiometria"], cargos);

  it("o desativado aparece onde ainda está, só para sair", () => {
    expect(g.colunas.map((c) => c.nome)).toEqual(["Antigo (desativado)", "Audiometria", "Hemograma"]);
    expect(R.valorDe(g.travas, "ref:0", "antigo")).toBe("");
    expect(R.valorDe(g.travas, "ref:1", "antigo")).toMatch(/desativado/);
  });

  it("mantém o periódico e a observação; cargo sem cadastro vai sem versão", () => {
    const m = muda(["ref:0", "audiometria", ""], ["ref:0", "hemograma", "sim"], ["ref:1", "hemograma", "sim"]);
    expect(R.envioDosExames(g, cargos, m)).toEqual({
      cargos: [
        {
          cargoChave: "ref:0",
          periodicidadeMeses: 12,
          complementares: ["Antigo", "Hemograma"],
          observacao: "PCMSO",
          versao: 3,
        },
        { cargoChave: "ref:1", periodicidadeMeses: null, complementares: ["Hemograma"], observacao: "", versao: null },
      ],
    });
  });

  it("mais de 30 exames no cargo não vai ao servidor", () => {
    const nomes = Array.from({ length: 31 }, (_, i) => "Exame " + (i + 1));
    const cheia = R.gradeDosExames(linhas, nomes, []);
    const m = muda(...cheia.colunas.map((c): [string, string, string] => ["ref:1", c.id, "sim"]));
    expect(R.envioDosExames(cheia, [], m)).toHaveProperty("erro");
  });
});

describe("o que mudou na tabela", () => {
  const g = R.gradeDasPecas("uniforme", linhas, vinculos, pecas);

  it("voltar ao gravado deixa de ser mudança; 0 é vazio; só a linha mexida troca de objeto", () => {
    const a = R.mudarCelula(g, R.VAZIO, "ref:0", "uni-01", "3");
    const b = R.mudarCelula(g, a, "ref:1", "uni-01", "1");
    expect(b.get("ref:0")).toBe(a.get("ref:0"));
    expect(R.quantas(b)).toBe(2);
    expect(R.quantas(R.mudarCelula(g, b, "ref:0", "uni-01", "2"))).toBe(1);
    expect(R.quantas(R.mudarCelula(g, R.VAZIO, "ref:1", "uni-01", "0"))).toBe(0);
  });

  it("aplica na coluna só nos cargos à mostra e pula a célula travada", () => {
    const r = R.gradeDosRiscos(linhas, pgr([risco({}), risco({ id: "r2" })]));
    const col = r.colunas[0]!.id;
    const m = R.aplicarNaColuna(r, R.VAZIO, linhas, col, "alto");
    expect([...m.keys()]).toEqual(["ref:1"]);
    expect(R.quantas(R.aplicarNaColuna(g, R.VAZIO, R.filtrarLinhas(linhas, "", "Loja"), "uni-01", "1"))).toBe(1);
  });

  it("depois de reler, sai a mudança igual ao gravado e a de cargo ou item que não existe mais", () => {
    const m = muda(
      ["ref:0", "uni-01", "2"],
      ["ref:0", "uni-03", "1"],
      ["ref:9", "uni-01", "1"],
      ["ref:1", "uni-88", "1"],
    );
    expect(R.manterMudancas(g, m)).toEqual(muda(["ref:0", "uni-03", "1"]));
  });

  it("busca sem acento, pelo nome inteiro ou pelo reduzido; total do cargo com o que mudou", () => {
    expect(R.filtrarLinhas(linhas, "caixa", "").map((l) => l.chave)).toEqual(["ref:1"]);
    expect(R.filtrarLinhas([linha("a", "Forneiro", [], "Fornéro")], "fornero", "")).toHaveLength(1);
    expect(R.totalDaLinha("uniforme", g.valores.get("ref:0"), new Map([["uni-01", ""]]))).toBe(1);
    expect(R.totalDaLinha("risco", new Map([["a", "alto"]]), new Map([["b", "baixo"]]))).toBe(2);
  });
});
