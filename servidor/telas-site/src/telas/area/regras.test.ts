import { describe, expect, it } from "vitest";
import * as R from "./regras.ts";
import type { Lugar } from "./site.ts";

const L = (id: string, name: string, children: Lugar[] = []): Lugar => ({ id, name, children });
const arvore = () => [
  L("a", "Operação de Loja", [L("s1", "Caixa", [L("u1", "Principal")]), L("s2", "Limpeza")]),
  L("b", "Gestão", [L("s3", "Área 10"), L("s4", "área 2")]),
];

describe("área / setor: busca e ordem", () => {
  it("busca sem acento e sem maiúscula, mostrando quem tem algum abaixo que casa", () => {
    const [loja, gestao] = arvore();
    expect(R.corresponde(loja!, "PRINCIPAL")).toBe(true);
    expect(R.corresponde(gestao!, "area")).toBe(true);
    expect(R.corresponde(gestao!, "caixa")).toBe(false);
  });
  it("A a Z em todos os níveis, com número em ordem natural", () => {
    const a = arvore();
    R.ordenarAZ(a);
    expect(a.map((n) => n.name)).toEqual(["Gestão", "Operação de Loja"]);
    expect(a[0]!.children.map((n) => n.name)).toEqual(["área 2", "Área 10"]);
  });
  it("seta move um lugar e para nos limites", () => {
    const a = arvore();
    const [loja] = a;
    expect(R.moverUm(a, loja!, -1)).toBe(false);
    expect(R.moverUm(a, loja!, 1)).toBe(true);
    expect(a.map((n) => n.id)).toEqual(["b", "a"]);
  });
  it("depois de arrastar, a ordem da tela vira a do array", () => {
    const a = arvore()[0]!.children;
    R.ordenarPelosIds(a, ["s2", "s1"]);
    expect(a.map((n) => n.id)).toEqual(["s2", "s1"]);
  });
});

describe("área / setor: destinos ao excluir", () => {
  it("só os do mesmo nível, sem o próprio, com o caminho", () => {
    const a = arvore();
    const caixa = a[0]!.children[0]!;
    expect(R.destinosDaExclusao(a, caixa, 2).map((d) => d.label)).toEqual([
      "Operação de Loja / Limpeza",
      "Gestão / Área 10",
      "Gestão / área 2",
    ]);
    expect(R.destinosDaExclusao(a, a[0]!, 1).map((d) => d.label)).toEqual(["Gestão"]);
  });
});

describe("área / setor: resumo", () => {
  const n = (id: string, filhos: Lugar[] = [], inactive = false): Lugar => ({
    id,
    name: id.toUpperCase(),
    children: filhos,
    inactive,
  });
  const arvore = [n("a", [n("s1", [n("l1")]), n("s2"), n("s3", [], true)]), n("b", [], true)];
  it("conta cada nível sem os inativos", () => {
    expect(R.contarNiveis(arvore)).toEqual({ porNivel: [1, 2, 1, 0], inativos: 2 });
  });
  it("soma vagas e pessoas da área pelos lugares de baixo e aponta o setor sem cargo", () => {
    const postos = [
      { id: "p1", localId: "l1", vagasPrevistas: 2 },
      { id: "p2", localId: "s1", vagasPrevistas: 1 },
    ];
    const [a, b] = R.porArea(
      arvore,
      postos,
      new Map([
        ["p1", 1],
        ["p2", 1],
      ]),
    );
    expect(a).toEqual({
      id: "a",
      nome: "A",
      inativa: false,
      lugares: 4,
      postos: 2,
      previstas: 3,
      pessoas: 2,
      faltam: 1,
      acima: 0,
      semCargo: ["S2"],
    });
    // A sobra de um posto não cobre a falta de outro.
    const [c] = R.porArea(arvore, postos, new Map([["p2", 3]]));
    expect(c).toMatchObject({ previstas: 3, pessoas: 3, faltam: 2, acima: 2 });
    expect(b!.inativa).toBe(true);
  });
});
