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
  // As telas (React, servidor/telas-site) não têm cópia da lista: montam a partir do ITENS do shared, o mesmo do servidor.
  it.each([
    ["admissao.ts", "admissao"],
    ["desligamento/index.ts", "demissao"],
  ] as const)("tela %s monta a lista a partir do ITENS do shared", (arquivo, processo) => {
    const tela = readFileSync(
      new URL("../../telas-site/src/telas/" + arquivo, import.meta.url),
      "utf8",
    );
    expect(tela).toContain('import { ITENS } from "@cicluz/shared/dp/checklist-itens.ts"');
    expect(tela).toContain(`itensDaTela(ITENS.${processo},`);
    expect(tela).not.toMatch(/\bid: "[a-z_]+", nome:/);
    expect(ITENS[processo].length).toBeGreaterThan(0);
  });

  it("demissão: patrimônio, lançamentos e rescisão manuais; uniforme só não aplicável; exame e conclusão vêm da fonte", () => {
    expect(erroDoItem(itemDefinido("demissao", "patrimonio")!, "entregue")).toBeNull();
    expect(erroDoItem(itemDefinido("demissao", "rescisao")!, "nao_aplicavel")).toBeNull();
    expect(erroDoItem(itemDefinido("demissao", "uniforme")!, "entregue")).toMatch(/vem da própria tela/);
    expect(erroDoItem(itemDefinido("demissao", "exame")!, "entregue")).toMatch(/vem da própria tela/);
    expect(erroDoItem(itemDefinido("demissao", "conclusao")!, "nao_aplicavel")).toMatch(/vem da própria tela/);
    // Crachá, chave e EPI (0075, P-90): vem da lista de devolução; o DP só marca não aplicável.
    expect(erroDoItem(itemDefinido("demissao", "devolucao")!, "nao_aplicavel")).toBeNull();
    expect(erroDoItem(itemDefinido("demissao", "devolucao")!, "entregue")).toMatch(/vem da própria tela/);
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
