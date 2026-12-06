import { readFileSync } from "node:fs";
import { Checklist } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

const { ITENS, itemDefinido, erroDoItem, gravacaoItemSchema } = Checklist;

// Regras puras do checklist de admissão (DP bloco 05b). Dados fictícios.
const base = {
  situacao: null,
  concluidoEm: null,
  responsavelId: null,
  prazo: null,
  observacao: "",
  versao: null,
};

describe("checklist de admissão: regras puras", () => {
  it("a tela usa exatamente os itens do servidor, na mesma ordem", () => {
    const tela = readFileSync(
      new URL("../../../dist/admission.js", import.meta.url),
      "utf8",
    );
    const bloco = tela.slice(
      tela.indexOf("const ITENS=["),
      tela.indexOf("];", tela.indexOf("const ITENS=[")),
    );
    const ids = [...bloco.matchAll(/\{id:'([a-z_]+)'/g)].map((m) => m[1]);
    expect(ids).toEqual(ITENS.admissao.map((i) => i.id));
  });

  it("só capacitação marca feita; uniforme só não aplicável; etapas não têm situação manual", () => {
    const cap = itemDefinido("admissao", "capacitacao")!;
    const uni = itemDefinido("admissao", "uniforme")!;
    const exa = itemDefinido("admissao", "exame")!;
    expect(erroDoItem(cap, "entregue")).toBeNull();
    expect(erroDoItem(cap, "nao_aplicavel")).toBeNull();
    expect(erroDoItem(uni, "nao_aplicavel")).toBeNull();
    expect(erroDoItem(uni, "entregue")).toMatch(/vem da própria tela/);
    expect(erroDoItem(exa, "nao_aplicavel")).toMatch(/vem da própria tela/);
    expect(erroDoItem(exa, null)).toBeNull();
    expect(itemDefinido("admissao", "xyz")).toBeNull();
    expect(itemDefinido("demissao", "capacitacao")).toBeNull();
  });

  it("feita pede a data; data só com feita; não aplicável pede o motivo", () => {
    expect(
      gravacaoItemSchema.safeParse({ ...base, situacao: "entregue" }).success,
    ).toBe(false);
    expect(
      gravacaoItemSchema.safeParse({
        ...base,
        situacao: "entregue",
        concluidoEm: "2026-12-06",
      }).success,
    ).toBe(true);
    expect(
      gravacaoItemSchema.safeParse({ ...base, concluidoEm: "2026-12-06" })
        .success,
    ).toBe(false);
    expect(
      gravacaoItemSchema.safeParse({ ...base, situacao: "nao_aplicavel" })
        .success,
    ).toBe(false);
    expect(
      gravacaoItemSchema.safeParse({
        ...base,
        situacao: "nao_aplicavel",
        observacao: "Prestador",
      }).success,
    ).toBe(true);
    expect(
      gravacaoItemSchema.safeParse({ ...base, observacao: "x".repeat(501) })
        .success,
    ).toBe(false);
    expect(
      gravacaoItemSchema.safeParse({ ...base, prazo: "06/12/2026" }).success,
    ).toBe(false);
  });
});
