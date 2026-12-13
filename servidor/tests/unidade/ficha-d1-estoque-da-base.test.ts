import { describe, expect, it } from "vitest";
import { comoSePedeSchema } from "@cicluz/shared";

// D1 (Bloco D da Ficha, 11/12/2026): "esta base trabalha com estoque ou é produzida direto?" — a resposta mora no Como se pede do produto base
// (campo modelo: "estoque" ou "direto"; vazio = como antes). O estoque de horário continua só do produto final. Dados fictícios.
const base = (extra: Record<string, unknown> = {}) => ({ papel: "base", processoId: "proc-misturar", equipamentoId: "bem-masseira", minimo: 5, unidade: "kg", ...extra });
const erros = (x: Record<string, unknown>) => {
  const r = comoSePedeSchema.safeParse(x);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("D1: estoque da base no Como se pede", () => {
  it("a base aceita trabalhar com estoque (com ou sem o modo da reposição) ou ser produzida direto; sem resposta continua valendo", () => {
    expect(erros(base({ modelo: "estoque" }))).toEqual([]);
    expect(erros(base({ modelo: "estoque", modoEstoque: "automatico" }))).toEqual([]);
    expect(erros(base({ modelo: "direto" }))).toEqual([]);
    expect(erros(base())).toEqual([]);
  });
  it("o estoque de horário é só do produto final; o modo da reposição só vale com estoque", () => {
    expect(erros(base({ modelo: "estoque_horario" }))).toContain("A base trabalha com estoque ou é produzida direto");
    expect(erros(base({ modelo: "direto", modoEstoque: "automatico" }))).toContain("O modo só vale para o pedido ao estoque");
  });
  it("o produto final continua pedindo o modelo e o modo do pedido ao estoque", () => {
    const final = { ...base(), papel: "final" };
    expect(erros(final)).toContain("Escolha como a loja recebe este produto");
    expect(erros({ ...final, modelo: "estoque" })).toContain("Escolha como sai o pedido ao estoque");
  });
});
