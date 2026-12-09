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
