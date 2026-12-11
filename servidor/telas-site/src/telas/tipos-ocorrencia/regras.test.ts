import { describe, expect, it } from "vitest";
import { ESCALA_PADRAO } from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import type { LinhaCatalogo } from "../ocorrencias-painel/regras.ts";
import * as R from "./regras.ts";

let n = 0;
const linha = (extra: Partial<LinhaCatalogo> = {}): LinhaCatalogo => ({
  id: "l" + ++n,
  type: "ADVERTÊNCIA",
  catId: "cat-a",
  subId: "sub-1",
  name: "Pontualidade",
  subcategory: "Atraso",
  grupo: "A",
  nivel: "leve",
  active: true,
  ...extra,
});

describe("resumo do catálogo", () => {
  it("conta ativos, inativos, sem nível e os repetidos pelo nome", () => {
    const r = R.resumoDoCatalogo([
      linha(),
      linha({ catId: "cat-a2" }),
      linha({ type: "SUSPENSÃO", nivel: null }),
      linha({ subcategory: "Saída antecipada", active: false }),
    ]);
    expect(r).toEqual({ ativos: 3, inativos: 1, semNivel: 1, repetidos: 1, diferentes: 2 });
  });
});

describe("catálogo por grupo", () => {
  it("cinco grupos, categorias pelo nome com subcategorias, tipos e níveis; escada só dos níveis usados", () => {
    const g = R.gruposDoCatalogo([
      linha(),
      linha({ type: "SUSPENSÃO", subcategory: "Falta sem aviso", nivel: "medio" }),
      linha({ name: "Higiene", grupo: "C", nivel: null }),
      linha({ type: "FALTA JUSTIFICADA", name: "Saúde", grupo: "E", nivel: "registro" }),
      linha({ name: "Inativa", active: false }),
    ]);
    expect(g.map((x) => x.grupo + ":" + x.ativos)).toEqual(["A:2", "B:0", "C:1", "D:0", "E:1"]);
    expect(g[0]!.categorias).toEqual([
      {
        nome: "Pontualidade",
        cadastros: 2,
        subcategorias: 2,
        tipos: ["Advertência", "Suspensão"],
        niveis: "Leve 1 · Médio 1",
      },
    ]);
    expect(g[0]!.niveisDaEscada).toEqual(["leve", "medio"]);
    expect(g[2]!.semNivel).toBe(1);
    expect(g[4]!.semNivel).toBe(0);
    expect(g[4]!.categorias[0]!.niveis).toBe("Registro 1");
  });
  it("conta os ativos sem grupo e escreve a escada", () => {
    expect(R.semGrupo([linha({ grupo: null }), linha()])).toBe(1);
    expect(R.textoDaEscada(ESCALA_PADRAO.grave)).toBe("Suspensão ou justa causa de 1 a 2 dias → Justa causa");
    expect(R.meses(1) + " / " + R.meses(6)).toBe("1 mês / 6 meses");
  });
});
