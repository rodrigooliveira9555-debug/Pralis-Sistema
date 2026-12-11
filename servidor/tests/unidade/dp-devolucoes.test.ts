import { Devolucoes } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

const { situacaoDoChecklist, contarDevolucoes, gravacaoDevolucaoSchema, novoItemDevolucaoSchema } = Devolucoes;

// Devolução no desligamento (0076, P-91): situação do item do checklist e o contrato da API. Dados fictícios.
describe("devolução no desligamento: regras puras", () => {
  const item = (situacao: "pendente" | "devolvido" | "nao_devolvido") => ({ situacao });

  it("sem nada lançado: pendente, ou não aplicável quando o DP marcou", () => {
    expect(situacaoDoChecklist([], false)).toEqual({ estado: "pendente", texto: "Lance o que a pessoa tem a devolver" });
    expect(situacaoDoChecklist([], true)).toEqual({ estado: "na", texto: "Não aplicável" });
  });

  it("com itens: pendente enquanto falta devolver; feito com tudo resolvido, contando o que não voltou", () => {
    expect(situacaoDoChecklist([item("pendente"), item("devolvido")], true)).toEqual({ estado: "pendente", texto: "1 item a devolver" });
    expect(situacaoDoChecklist([item("devolvido"), item("devolvido")], false)).toEqual({ estado: "feito", texto: "2 devolvidos" });
    expect(situacaoDoChecklist([item("devolvido"), item("nao_devolvido")], false).texto).toBe("1 devolvido · 1 não devolvido");
    expect(contarDevolucoes([item("pendente"), item("nao_devolvido")])).toEqual({ total: 2, pendentes: 1, devolvidos: 0, naoDevolvidos: 1 });
  });

  it("contrato da API: devolvido com data, não devolvido com motivo, tipo conhecido", () => {
    const base = { tipo: "chave", descricao: "Chave do depósito", identificacao: "", observacao: "", versao: 1 };
    expect(gravacaoDevolucaoSchema.safeParse({ ...base, situacao: "devolvido", devolvidoEm: "2026-12-11" }).success).toBe(true);
    expect(gravacaoDevolucaoSchema.safeParse({ ...base, situacao: "devolvido", devolvidoEm: null }).success).toBe(false);
    expect(gravacaoDevolucaoSchema.safeParse({ ...base, situacao: "pendente", devolvidoEm: "2026-12-11" }).success).toBe(false);
    expect(gravacaoDevolucaoSchema.safeParse({ ...base, situacao: "nao_devolvido", devolvidoEm: null }).success).toBe(false);
    expect(gravacaoDevolucaoSchema.safeParse({ ...base, situacao: "nao_devolvido", devolvidoEm: null, observacao: "Perdeu" }).success).toBe(true);
    expect(novoItemDevolucaoSchema.safeParse({ tipo: "cofre", descricao: "x", identificacao: "" }).success).toBe(false);
    expect(novoItemDevolucaoSchema.safeParse({ tipo: "epi", descricao: " ", identificacao: "" }).success).toBe(false);
  });
});
