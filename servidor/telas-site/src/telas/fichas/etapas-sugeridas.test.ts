import type { SetorEtapasResposta } from "@cicluz/shared/dp/setor-etapas.ts";
import { describe, expect, it } from "vitest";
import { incluirNaPrimaria, sugestoesParaFicha } from "./etapas-sugeridas.ts";

// DP bloco 14b: as sugestões das etapas dos setores na ficha do cargo. Dados fictícios.
const lugar = (nome: string, etapas: number[], produtos: SetorEtapasResposta["produtos"]): SetorEtapasResposta => ({
  localId: nome,
  nome,
  etapas,
  podeEditar: true,
  produtos,
});
const copa = lugar("Copa", [7, 11], { transformar: [{ produto: "Café", cozinha: "Copa" }], venda: [] });
const loja = lugar("Loja", [7, 10], {
  transformar: [{ produto: "Cafe", cozinha: "Copa" }],
  venda: [{ bem: "Balcão", produtos: ["Pão"] }],
});

describe("sugestões da ficha pelas etapas", () => {
  it("Copa com Transformar sugere Preparar Café, com o lugar e a etapa", () => {
    expect(sugestoesParaFicha([copa], {})).toEqual([
      { texto: "Preparar Café", onde: "Copa", etapa: "Transformar" },
      { texto: "Receber o pagamento das vendas", onde: "Copa", etapa: "Receber a venda" },
    ]);
  });

  it("não repete entre setores (sem acento nem caixa) e esconde o que a ficha já tem", () => {
    const ficha = { primary: ["receber o PAGAMENTO das vendas"], secondary: ["Vender Pão em Balcão"] };
    expect(sugestoesParaFicha([copa, loja], ficha).map((s) => s.texto)).toEqual(["Preparar Café"]);
  });

  it("incluir põe no fim das primárias e guarda a versão anterior no histórico", () => {
    const atual = {
      jobName: "Copeiro",
      primary: ["Servir"],
      history: [{ at: "2026-12-01T00:00:00.000Z", before: {} }],
    };
    const nova = incluirNaPrimaria(atual, "Preparar Café", "2026-12-09T12:00:00.000Z");
    expect(nova["primary"]).toEqual(["Servir", "Preparar Café"]);
    expect(nova.updatedAt).toBe("2026-12-09T12:00:00.000Z");
    expect(nova.history).toHaveLength(2);
    expect(nova.history![1]).toEqual({
      at: "2026-12-09T12:00:00.000Z",
      before: { jobName: "Copeiro", primary: ["Servir"] },
    });
    expect(atual.primary).toEqual(["Servir"]);
  });
});
