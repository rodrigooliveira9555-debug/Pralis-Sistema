import { describe, expect, it } from "vitest";
import * as R from "./regras.ts";

// Dados fictícios.
const COLUNAS = [
  { id: "g8", nome: "Folha Pagamento" },
  { id: "g9", nome: "Premiação" },
];
const pessoa = (id: string, nome: string, cpf = "") => ({ id, nome, cpf, cargo: "", ativo: true });

describe("folha: planilha da contabilidade", () => {
  it("lê o CSV com ; ou , aspas, quebra dentro das aspas e linhas em branco", () => {
    expect(R.lerCsv('\uFEFFNome;Valor\r\n"Ana; Teste";"1.234,56"\r\n\r\n"Bia ""B""";2\r\n')).toEqual({
      titulos: ["Nome", "Valor"],
      linhas: [
        ["Ana; Teste", "1.234,56"],
        ['Bia "B"', "2"],
      ],
    });
    expect(R.lerCsv("a,b\n1,2").linhas).toEqual([["1", "2"]]);
    expect(R.lerCsv("")).toEqual({ titulos: [], linhas: [] });
  });
  it("lê o arquivo em UTF-8 e em UTF-16 (o Unicode do Excel), pela marca do começo", () => {
    const utf16 = new Uint8Array([
      0xff,
      0xfe,
      ...[..."Função;1"].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8]),
    ]);
    expect(R.textoDoArquivo(utf16.buffer)).toBe("Função;1");
    expect(R.textoDoArquivo(new TextEncoder().encode("Função;1").buffer as ArrayBuffer)).toBe("Função;1");
  });
  it("lê o dinheiro nos formatos que aparecem nas planilhas", () => {
    const casos: [string, number | null][] = [
      ["1.234,56", 123456],
      ["R$ 1.234,56", 123456],
      ["1234.56", 123456],
      ["1234,5", 123450],
      ["1.234", 123400],
      ["1,234.56", 123456],
      ["-10,00", -1000],
      ["(10,00)", -1000],
      ["", null],
      ["-", null],
    ];
    for (const [texto, valor] of casos) expect(R.centavosDe(texto), texto).toBe(valor);
    expect(R.centavosDe("abc")).toBeNaN();
  });
  it("sugere as colunas pelo título, sem ligar para acento", () => {
    expect(R.sugerir(["CPF", "Funcionário", "PREMIACAO"], COLUNAS)).toEqual({ cpf: 0, nome: 1, g8: null, g9: 2 });
  });
  it("liga pelo CPF, depois pelo nome igual, e conta o que ficou de fora", () => {
    const r = R.conferir(
      [
        ["111.444.777-35", "Outro nome", "100,00", "10,00"],
        ["", "bía teste", "200,00", "x"],
        ["", "Ninguém", "1,00", ""],
      ],
      { cpf: 0, nome: 1, g8: 2, g9: 3 },
      COLUNAS,
      [pessoa("a", "Ana Teste", "11144477735"), pessoa("b", "Bia Teste")],
    );
    expect(r).toMatchObject({ achados: 2, semPessoa: [4], invalidos: 1, total: 31000, temValor: true });
    expect(r.valores).toEqual({ a: { g8: 10000, g9: 1000 }, b: { g8: 20000 } });
  });
  it("sem valor não vira zero, e a diferença só existe com os dois", () => {
    expect(R.somar(null, null)).toBeNull();
    expect(R.somar(null, 0)).toBe(0);
    expect(R.diferenca(null, 100)).toBeNull();
    expect(R.diferenca(80, 100)).toBe(20);
    expect(R.situacaoDoValor(null, 100)).toBe("Sem projetado (aguarda as regras da folha)");
    expect(R.situacaoDoValor(100, 100)).toBe("Conciliado");
    expect(R.valorDe({ a: { g8: 5 } }, "b", "g8")).toBeNull();
  });
});
