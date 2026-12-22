import { describe, expect, it } from "vitest";
import { Projecoes } from "@cicluz/shared";

// Configurações › Dados no Servidor (migração para React, entrega 17): as linhas da tela a partir da situação de cada assunto.
describe("Dados no Servidor: as linhas da tela", () => {
  it("os oito assuntos de antes, na ordem; ok é Em dia, falha é Precisa de correção (com a mensagem), sem registro é Sem dados ainda", () => {
    const linhas = Projecoes.linhasDaTela([
      { assunto: "contas", situacao: "ok", mensagem: null },
      { assunto: "financeiro", situacao: "falha", mensagem: "Tarifa ilegível na operadora Teste." },
      { assunto: "dp-horarios", situacao: "ok", mensagem: null },
      { assunto: "organograma", situacao: "sem_dados", mensagem: null }
    ]);
    expect(linhas.map((l) => l.assunto)).toEqual(["financeiro", "contas", "cargos", "salarios", "ficha-de-cargos", "locais", "organograma", "identidade"]);
    expect(linhas.slice(0, 3).map((l) => [l.situacao, l.mensagem])).toEqual([
      ["corrigir", "Tarifa ilegível na operadora Teste."],
      ["em_dia", ""],
      ["sem_dados", ""]
    ]);
    expect(linhas.find((l) => l.assunto === "organograma")!.situacao).toBe("sem_dados");
    expect(linhas[0]!.nome).toBe("Financeiro (grupos, tipos de venda, bandeiras, operadoras e taxas)");
  });
});