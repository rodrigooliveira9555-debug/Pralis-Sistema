import { describe, expect, it } from "vitest";
import { PERMS, proximoLado, TODAS, TOTAL_ACOES } from "./dados.ts";
import {
  colunas,
  copiarItens,
  novoBloco,
  novoEstado,
  ocultaCol,
  ordenarBlocos,
  resumo,
  type Registro,
} from "./estado.ts";
import type { GrupoDoMenu } from "./leitura.ts";

// Acesso por Tela: as regras sem tela (as mesmas de dist/acessos/telas.js). Dados fictícios.

const menu: GrupoDoMenu[] = [
  {
    i: 0,
    n: "Entradas",
    c: "#eab308",
    secoes: [
      {
        n: "Lançamentos",
        telas: [
          { chave: "a", rotulo: "VND - Vendas" },
          { chave: "b", rotulo: "VND - Clientes" },
        ],
      },
    ],
  },
];
const reg = (telas: Record<string, string[]>, conhecidas: string[], acoes: string[] = []): Registro => ({
  telas: Object.fromEntries(Object.entries(telas).map(([k, v]) => [k, new Set(v)])),
  conhecidas: new Set(conhecidas),
  acoes: new Set(acoes),
  itens: {},
  chave: "x",
});

describe("permissões", () => {
  it("sete permissões mais o !, que começa desligado", () => {
    expect(PERMS.map((p) => p.id)).toEqual(["lan", "dis", "edA", "veA", "pag", "edD", "veD", "esp"]);
    expect(TODAS).not.toContain("esp");
    expect(TOTAL_ACOES).toBe(16);
  });
  it("a marcação da conta passa por − → + → ± → vazio", () => {
    expect(["", "o", "d", "od"].map(proximoLado)).toEqual(["o", "d", "od", ""]);
  });
});

describe("resumo da coluna", () => {
  it("área: telas ligadas, quem segue e as novas desligadas", () => {
    const r = reg({ a: ["lan"], b: [] }, ["a"]);
    const area = { tipo: "area" as const, id: "1", nome: "Loja" };
    expect(resumo({ modo: "telas", reg: r, quem: area, menu, seguem: { "area:1": 3 } })).toBe(
      "1 tela · 3 pessoas seguem · 1 nova, desligada",
    );
  });
  it("cargo: em qual área, própria e uma pessoa; colaborador não conta quem segue", () => {
    const r = reg({ a: TODAS, b: TODAS }, ["a", "b"]);
    const cargo = { tipo: "cargo" as const, id: "1|c", nome: "Caixa", areaNome: "Loja" };
    expect(resumo({ modo: "telas", reg: r, quem: cargo, menu, seguem: { "cargo:1|c": 1 } })).toBe(
      "em Loja · 2 telas · própria · 1 pessoa segue",
    );
    const pessoa = { tipo: "pessoa" as const, id: "p", nome: "Ana" };
    expect(resumo({ modo: "telas", reg: r, quem: pessoa, menu, seguem: {} })).toBe("2 telas · própria");
  });
  it("sem escolha e nas ações especiais", () => {
    expect(resumo({ modo: "telas", reg: null, quem: null, menu, seguem: {} })).toBe("Escolha para quem é esta coluna.");
    expect(resumo({ modo: "acoes", reg: reg({}, [], ["caixa_sangria"]), quem: null, menu, seguem: {} })).toBe(
      "1 de 16 ações liberadas",
    );
  });
});

describe("colunas", () => {
  it("ficam na ordem Área, Cargo, Colaborador; nas ações, só a aberta", () => {
    const e = novoEstado();
    e.blocos.push(novoBloco("pessoa"), novoBloco("area"), novoBloco("cargo"));
    ordenarBlocos(e);
    expect(e.blocos.map((b) => b.tipo)).toEqual(["area", "cargo", "pessoa"]);
    e.modo = "acoes";
    e.foco = e.blocos[1]!.id;
    expect(colunas(e).map((b) => b.tipo)).toEqual(["cargo"]);
  });
  it("a linha contraída estreita as colunas do tipo; a coluna recolhida também", () => {
    const e = novoEstado();
    const a = novoBloco("area");
    const c = novoBloco("cargo");
    e.blocos.push(a, c);
    e.linhas.area = 1;
    c.recolhida = true;
    expect([ocultaCol(e, a), ocultaCol(e, c)]).toEqual([true, true]);
    e.linhas.area = 0;
    c.recolhida = false;
    expect([ocultaCol(e, a), ocultaCol(e, c)]).toEqual([false, false]);
  });
  it("a cópia dos itens não divide nada com a de cima", () => {
    const de = { "ti-contas": { Caixa: { lan: "o" } } };
    const copia = copiarItens(de);
    copia["ti-contas"]!["Caixa"]!["lan"] = "d";
    expect(de["ti-contas"].Caixa.lan).toBe("o");
  });
});
