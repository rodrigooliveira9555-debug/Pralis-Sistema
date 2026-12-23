import { describe, expect, it } from "vitest";
import { CATEGORIAS, MODELOS } from "./categorias.ts";
import {
  andamento,
  erroDaData,
  estadoDaCategoria,
  pessoaisEmVigor,
  pessoalSensivel,
  resumoDaPessoa,
  tamanho,
  titularDe,
  type Pessoal,
  type Registro,
} from "./regras.ts";

const ARQ = { id: "f", name: "a.pdf", type: "application/pdf", size: 10 };
const reg = (m: Partial<Registro> = {}): Registro => ({
  id: "r",
  label: "",
  files: [],
  versions: [],
  createdAt: "",
  ...m,
});
const anexado = reg({ files: [ARQ] });
const conferido = reg({ files: [ARQ], checkedAt: "2026-12-01" });
const cat = (...records: Registro[]) => ({ na: null, records });

describe("situação do documento", () => {
  it("anexar não conclui; só a conferência", () => {
    expect(estadoDaCategoria(undefined)).toBe("pending");
    expect(estadoDaCategoria(cat(reg()))).toBe("pending");
    expect(estadoDaCategoria(cat(anexado))).toBe("review");
    expect(estadoDaCategoria(cat(conferido))).toBe("done");
  });
  it("com vários registros, o pior aberto manda", () => {
    expect(estadoDaCategoria(cat(conferido, reg()))).toBe("pending");
    expect(estadoDaCategoria(cat(conferido, reg(), anexado))).toBe("review");
  });
  it("não aplicável vale mais que os registros e sai da conta", () => {
    const na = { na: { reason: "x", at: "", by: "" }, records: [anexado] };
    expect(estadoDaCategoria(na)).toBe("na");
    const r = resumoDaPessoa({ cats: { armario: cat(conferido), saude: na }, history: [] });
    expect(r).toMatchObject({
      total: CATEGORIAS.length,
      done: 1,
      na: 1,
      abertos: CATEGORIAS.length - 2,
      completo: false,
    });
    const todas = Object.fromEntries(CATEGORIAS.map((c) => [c.id, cat(conferido)]));
    expect(resumoDaPessoa({ cats: todas, history: [] }).completo).toBe(true);
  });
  it("todo modelo é de uma categoria que existe", () => {
    expect(Object.keys(MODELOS).filter((id) => !CATEGORIAS.some((c) => c.id === id))).toEqual([]);
  });
});
describe("andamento da assinatura", () => {
  it("física: imprimir e coletar", () => {
    const a = andamento(reg({ viewedAt: "x" }), true);
    expect(a.passos.map((p) => p.label)).toEqual([
      "Preparar",
      "Visualizar",
      "Imprimir",
      "Coletar assinatura",
      "Anexar",
      "Conferir",
      "Concluir",
    ]);
    expect([a.atual, a.passos[2]!.status, a.passos[3]!.status]).toEqual([2, "Próxima etapa", "Aguardando"]);
  });
  it("externa: assinar fora; sem modelo, visualizar já vale", () => {
    const a = andamento({ ...conferido, signMode: "Eletrônica — integração futura", esign: { signedAt: "x" } }, false);
    expect(a.passos.map((p) => p.state)).toEqual(Array(6).fill("done"));
    expect(a.atual).toBe(5);
  });
});
it("documentos pessoais: em vigor, titular e saúde", () => {
  const p = (m: Partial<Pessoal>) => ({ owner: "colaborador", dependent: null, dependentName: "", ...m }) as Pessoal;
  expect(
    pessoaisEmVigor({ cats: {}, history: [], personal: [p({ id: "a", replacedAt: "x" }), p({ id: "b" })] }).map(
      (x) => x.id,
    ),
  ).toEqual(["b"]);
  expect(
    [p({}), p({ owner: "dependente", dependent: 1 }), p({ owner: "dependente", dependentName: "Lia" })].map(titularDe),
  ).toEqual(["Colaborador", "Dependente 2", "Dependente: Lia"]);
  expect(["ASO admissional", "Casos"].map(pessoalSensivel)).toEqual([true, false]);
});
it("tamanho e data", () => {
  expect([10, 2048, 1572864].map(tamanho)).toEqual(["1 KB", "2 KB", "1,5 MB"]);
  expect(erroDaData("", "2026-12-08")).toContain("Informe a data");
  expect(erroDaData("2026-12-09", "2026-12-08")).toContain("futura");
  expect(erroDaData("2026-12-08", "2026-12-08")).toBe("");
});
