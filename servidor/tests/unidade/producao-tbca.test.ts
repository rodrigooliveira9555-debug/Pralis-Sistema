import { describe, expect, it } from "vitest";
import { COLUNAS_TBCA, Taco, TACO_OFICIAL, tbcaImportadaSchema } from "@cicluz/shared";

// P-97, entrega 2 (0084): a TBCA importada por arquivo. Dados fictícios (nenhum valor da TBCA real: os termos dela não permitem reproduzir).
const csv = "codigo;descricao;grupo;kcal;proteina;acucarAdicao\nbrc9001a;Farinha de teste, fictícia;Cereais;350,5;Tr;0\nBRC9002B;Água de teste;Bebidas;0;;\n";
const tbca = Taco.lerCsv(csv, COLUNAS_TBCA, { codigoTexto: true });
const itensTbca = Taco.itensDe(tbca.tabela as never);
const itensTaco = Taco.itensDe(TACO_OFICIAL);

describe("TBCA: leitura do arquivo", () => {
  it("lê o código em texto (maiúsculas), os valores e o traço; só as colunas da TBCA", () => {
    expect(tbca.erros).toEqual([]);
    expect(tbca.tabela!.colunas).toEqual([["kcal", "kcal"], ["proteina", "g"], ["acucarAdicao", "g"]]);
    expect(tbca.tabela!.linhas).toEqual([
      ["BRC9001A", "Farinha de teste, fictícia", "Cereais", 350.5, "Tr", 0],
      ["BRC9002B", "Água de teste", "Bebidas", 0, null, null]
    ]);
    expect(tbcaImportadaSchema.safeParse({ nome: "tbca.csv", ...tbca.tabela }).success).toBe(true);
  });
  it("código com espaço ou símbolo, código repetido e coluna que não é da TBCA não entram", () => {
    expect(Taco.lerCsv("codigo;descricao;kcal\nBRC 1;X;1\n", COLUNAS_TBCA, { codigoTexto: true }).erros[0]).toMatch(/só letras e números/);
    expect(Taco.lerCsv("codigo;descricao;kcal\nA1;X;1\na1;Y;2\n", COLUNAS_TBCA, { codigoTexto: true }).erros[0]).toMatch(/repetido/);
    expect(tbcaImportadaSchema.safeParse({ nome: "x", colunas: [["inventada", "g"]], linhas: [["A1", "X", "G", 1]] }).success).toBe(false);
    expect(tbcaImportadaSchema.safeParse({ nome: "x", colunas: [["kcal", "kcal"]], linhas: [[1, "X", "G", 1]] }).success).toBe(false);
    // A TACO continua com o código numérico.
    expect(Taco.lerCsv("codigo;descricao;kcal\nA1;X;1\n", TACO_OFICIAL.colunas).erros[0]).toMatch(/número inteiro/);
  });
  it("a busca acha pelo código da TBCA e pelo nome", () => {
    expect(Taco.buscar(itensTbca, "brc9002b").map((i) => i.codigo)).toEqual(["BRC9002B"]);
    expect(Taco.buscar(itensTbca, "farinha teste").map((i) => i.codigo)).toEqual(["BRC9001A"]);
  });
});

describe("TBCA: nome comum e conferência do ingrediente", () => {
  const farinhaTaco = itensTaco.find((i) => i.descricao === "Farinha, de trigo")!.codigo;
  it("com a TBCA ligada o nome é o dela; sem ela, o da TACO; sem nenhuma, o digitado", () => {
    expect(Taco.nomeComum({ nome: "x", tacoCodigo: farinhaTaco, tbcaCodigo: "brc9001a" }, itensTaco, itensTbca)).toBe("Farinha de teste, fictícia");
    expect(Taco.nomeComum({ nome: "x", tacoCodigo: farinhaTaco, tbcaCodigo: null }, itensTaco, itensTbca)).toBe("Farinha, de trigo");
    // Código TBCA sem a TBCA importada: vale a TACO.
    expect(Taco.nomeComum({ nome: "x", tacoCodigo: farinhaTaco, tbcaCodigo: "BRC9001A" }, itensTaco, [])).toBe("Farinha, de trigo");
  });
  it("o código precisa estar na TBCA importada e é o nome comum de um ingrediente só (entre os ativos)", () => {
    expect(Taco.validarIngrediente({ nome: "X", tbcaCodigo: "BRC9001A" }, [], itensTaco, [])).toMatch(/ainda não foi importada/);
    expect(Taco.validarIngrediente({ nome: "X", tbcaCodigo: "BRC0000Z" }, [], itensTaco, itensTbca)).toMatch(/não existe na TBCA importada/);
    const lista = [{ id: "a", nome: "Farinha de teste, fictícia", tbcaCodigo: "BRC9001A", ativo: true }];
    expect(Taco.validarIngrediente({ id: "b", nome: "Y", tbcaCodigo: "brc9001a" }, lista, itensTaco, itensTbca)).toMatch(/já é o nome comum/);
    expect(Taco.validarIngrediente({ id: "b", nome: "Y", tbcaCodigo: "BRC9001A" }, [{ ...lista[0]!, ativo: false }], itensTaco, itensTbca)).toBe("");
  });
});
