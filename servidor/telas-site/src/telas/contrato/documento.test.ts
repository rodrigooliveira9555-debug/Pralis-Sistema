import { Clientes, ContratoDocumento as CD, Fornecedores as F, ProducaoDominio } from "@cicluz/shared";
import { expect, it, vi } from "vitest";
import gabarito from "../../../../tests/unidade/contrato-antigo.json";
import { imprimirContrato } from "../../../../telas/src/paginas/compras-empresa/fornecedor/imprimirContrato.ts";

// O contrato de hoje comparado, palavra por palavra, com o que o site antigo (dist/compras/contratos.js) montava e mandava imprimir, nos mesmos
// casos fictícios. O gabarito vem de servidor/tests/unidade/contrato-gerar-antigo.mjs, que roda o código antigo guardado no git.
type No = { tag: string; filhos: (No | string)[]; append: (...n: (No | string)[]) => void };
const no = (tag: string, texto?: string | null): No => {
  const filhos: (No | string)[] = texto == null ? [] : [String(texto)];
  return { tag, filhos, append: (...n) => void filhos.push(...n) };
};
const texto = (n: No | string): string => (typeof n === "string" ? n : n.filhos.map(texto).join(""));
let papel = "";
vi.mock("../../../../telas/src/componentes/imprimir", () => ({
  imprimir: (_: string, montar: (doc: unknown, criar: unknown) => void) => {
    const body = no("body");
    montar({ body, createTextNode: (t: string) => t }, no);
    papel = body.filhos
      .map((x) => {
        const n = x as No;
        return n.tag.toUpperCase() + ": " + texto(n) + (n.tag === "ol" ? ` {${n.filhos.length}}` : "");
      })
      .join("\n")
      .replace(/\u00a0/g, " ");
  },
}));

const { casos, empresas, hierarquia, produtos, bens } = gabarito.entradas;
const ctx = {
  empresas,
  hierarquia,
  produtos: new Map(produtos.map((p) => [p.id, p.descricao])),
  bens: new Map(bens.map((b) => [b.id, b.nome])),
  categoriasPatrimonio: ProducaoDominio.CATEGORIAS,
} as unknown as CD.ContextoDoContrato;
const semNbsp = (v: unknown) => JSON.parse(JSON.stringify(v).replace(/\u00a0/g, " ")) as unknown;

it.each(Object.entries(casos))("%s: igual ao do site antigo", (nome, [papelDaParte, registro]) => {
  const antes = gabarito.saidas[nome as keyof typeof gabarito.saidas];
  const quem = papelDaParte as CD.Papel;
  const r = registro as Record<string, unknown>;
  const faltas = Clientes.faltasDoContrato(r as unknown as Clientes.ClienteRegra, quem);
  expect(faltas).toEqual(antes.faltas);
  expect(semNbsp(CD.secoesContrato(r, quem, ctx))).toEqual(antes.secoes);
  // Com falta, os dois param antes do papel e dizem o que falta: nunca sai um contrato com o CPF, o CNPJ ou o nome em branco.
  if (faltas.length) {
    expect(antes.papel).toBe("");
    expect(faltas.length === 1 && /Tem contrato/.test(faltas[0]!) ? faltas[0] : CD.avisoDeFaltas(faltas)).toBe(
      antes.aviso,
    );
  } else {
    imprimirContrato(CD.montarDocumento(r, quem, ctx));
    expect(papel).toBe(antes.papel);
  }
});

it("o texto sugerido de rescisão é o mesmo", () =>
  expect(F.RESCISAO_SUGERIDA).toBe(
    "Qualquer das partes pode encerrar este contrato, sem multa, mediante aviso por escrito à outra parte com antecedência mínima de ____ dias. O contrato também pode ser encerrado de imediato, por qualquer das partes, se a outra descumprir o que foi combinado e não corrigir a falha depois de avisada por escrito. Os valores devidos até a data do encerramento continuam devidos.",
  ));
