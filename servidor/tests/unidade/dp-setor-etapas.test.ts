import { SetorEtapas as S } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Etapas do setor (DP bloco 14a): as 11 etapas e as atividades sugeridas. A mesma regra roda na tela (dist/dp/setor-etapas-regras.js, gerado).
const vazio: S.ProdutosDoSetor = { transformar: [], venda: [] };

describe("etapas do setor", () => {
  it("são 11, na ordem do ciclo, com os três receber separados", () => {
    expect(S.TOTAL_ETAPAS).toBe(11);
    expect(S.ETAPAS.map((e) => e.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(S.ETAPAS.filter((e) => e.chave.startsWith("receber")).map((e) => e.numero)).toEqual([4, 8, 11]);
  });

  it("normaliza: tira repetida, fora da faixa e não inteiro, e ordena", () => {
    expect(S.normalizarEtapas([9, 7, 7, 0, 12, 2.5, "3", 1])).toEqual([1, 7, 9]);
  });

  it("Copa com Transformar sugere Preparar café (o exemplo da conversa de 03/12)", () => {
    const p: S.ProdutosDoSetor = { transformar: [{ produto: "Café", cozinha: "Copa" }], venda: [] };
    expect(S.atividadesSugeridas([7], p)).toEqual([{ etapa: 7, texto: "Preparar Café" }]);
  });

  it("sem produtos, cada etapa usa a frase geral", () => {
    expect(S.atividadesSugeridas([1, 7, 10], vazio).map((a) => a.texto)).toEqual([
      "Solicitar mercadorias aos fornecedores",
      "Preparar os produtos do setor",
      "Vender e atender os clientes"
    ]);
  });

  it("mais de 15 produtos para preparar: mostra 15 e resume o resto com as cozinhas", () => {
    const transformar = Array.from({ length: 18 }, (_, i) => ({ produto: `Pão ${String(i + 1).padStart(2, "0")}`, cozinha: i % 2 ? "Forno" : "Bancada" }));
    const a = S.atividadesSugeridas([7], { transformar, venda: [] });
    expect(a).toHaveLength(16);
    expect(a[0]!.texto).toBe("Preparar Pão 01");
    expect(a.at(-1)!.texto).toBe("Preparar os outros 3 produtos de Bancada e Forno");
  });

  it("expor e vender: uma linha por bem, com os produtos dele", () => {
    const venda = [
      { bem: "Vitrine", produtos: ["Sonho", "Bolo", "Torta", "Pudim", "Quindim", "Brigadeiro", "Cocada"] },
      { bem: "Balcão", produtos: ["Café"] },
      { bem: "Prateleira vazia", produtos: [] }
    ];
    expect(S.atividadesSugeridas([10, 9], { transformar: [], venda }).map((a) => a.texto)).toEqual([
      "Expor e repor Café em Balcão",
      "Expor e repor Bolo, Brigadeiro, Cocada, Pudim, Quindim e mais 2 em Vitrine",
      "Vender Café em Balcão",
      "Vender Bolo, Brigadeiro, Cocada, Pudim, Quindim e mais 2 em Vitrine"
    ]);
  });

  it("juntar: um, dois, três nomes e repetidos", () => {
    expect(S.juntar([])).toBe("");
    expect(S.juntar(["A"])).toBe("A");
    expect(S.juntar(["B", "A", "A"])).toBe("A e B");
    expect(S.juntar(["C", "A", "B"])).toBe("A, B e C");
  });
});
