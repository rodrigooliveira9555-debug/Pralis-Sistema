import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { janela } from "./site.ts";

// O que o pacote publica e registra ao carregar (os nomes e os ids que o menu e as outras telas usam). As telas em si são do navegador.
type Site = ReturnType<typeof janela>;
const TOPICOS = [
  "letras",
  "tamanhos",
  "cores",
  "espacamento",
  "icones",
  "cabecalho",
  "padrao",
  "botoes",
  "campos",
  "mascaras",
  "quadros",
  "listas",
  "menu",
  "janelas",
  "mensagens",
  "conferencia",
];
const MODELOS = ["ds-modelo-financeiro", "ds-modelo-preenchimento", "ds-modelo-avaliacoes"];

async function carregar(pecas: object): Promise<Site> {
  vi.stubGlobal("window", { ...pecas });
  await import("../design-system.ts");
  return window as unknown as Site;
}

describe("pacote do Design System", () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registra os 16 tópicos e os 3 modelos em CicluzAcessos e publica os mesmos nomes de antes", async () => {
    const registradas: string[] = [];
    const site = await carregar({
      CicluzAcessos: { registrar: (nome: string) => registradas.push(nome) },
      CicluzComprasUI: {},
    });
    expect(registradas).toEqual([...TOPICOS.map((id) => "ds-" + id), ...MODELOS]);
    expect(site.CicluzDesignSystem?.TOPICOS.map((t) => t.id)).toEqual(TOPICOS);
    expect(Object.keys(site.CicluzDsModelos ?? {})).toEqual(["modeloFinanceiro", "modeloPreenchimento"]);
    expect(site.CicluzDesignCheck?.REGRAS).toHaveLength(22);
    expect(site.CicluzDesignCheck?.ROTEIRO).toHaveLength(18);
  });

  it("sem as peças do site, não liga as telas e publica só a conferência", async () => {
    const site = await carregar({});
    expect(site.CicluzDesignSystem).toBeUndefined();
    expect(site.CicluzDsModelos).toBeUndefined();
    expect(Object.keys(site.CicluzDesignCheck ?? {})).toEqual([
      "conferir",
      "conferirTudo",
      "raizAtual",
      "painel",
      "REGRAS",
      "ROTEIRO",
    ]);
  });
});
