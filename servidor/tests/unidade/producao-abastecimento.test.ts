import { describe, expect, it } from "vitest";
import { Abastecimento as A } from "@cicluz/shared";

// P-97, entrega 6, parte 5: o movimento de estoque no documento do Compras (o mesmo formato do site antigo) não entra duas vezes.
const origem = { pedidoId: "pp-1", numero: 7, agoraIso: "2026-12-16T12:00:00.000Z", novoId: (p: string) => p + "-x" };

describe("movimentarCompras", () => {
  it("muda o saldo, registra o movimento e não repete o mesmo pedido, produto e tipo", () => {
    const doc = { empresas: [{ id: "e1" }], produtos: [{ id: "pao", saldo: 10, vendas3m: 3 }], movimentos: [] };
    const r1 = A.movimentarCompras(doc, [{ produtoId: "pao", quantidade: -4, tipo: "saida_abastecimento" }], origem);
    expect(r1.entraram).toBe(1);
    expect(r1.doc["empresas"]).toEqual([{ id: "e1" }]);
    expect(r1.doc["produtos"]).toEqual([{ id: "pao", saldo: 6, vendas3m: 3 }]);
    expect(r1.doc["movimentos"]).toEqual([
      { id: "mov-x", em: origem.agoraIso, produtoId: "pao", tipo: "saida_abastecimento", entrada: -4, saldoAnterior: 10, saldoPosterior: 6, conferente: "Produção", producaoPedidoId: "pp-1", producaoPedidoNumero: 7 }
    ]);
    const r2 = A.movimentarCompras(r1.doc, [{ produtoId: "pao", quantidade: -4, tipo: "saida_abastecimento" }], origem);
    expect(r2.entraram).toBe(0);
    expect(r2.doc).toBe(r1.doc);
    // A sobra do mesmo pedido é outro tipo: entra.
    expect(A.movimentarCompras(r1.doc, [{ produtoId: "pao", quantidade: 2, tipo: "sobra_retorno" }], origem).entraram).toBe(1);
    // O documento de entrada não muda (a cópia é nova).
    expect(doc.produtos[0]!.saldo).toBe(10);
  });

  it("produto sem estado no documento ganha a linha (só o estado da loja)", () => {
    const r = A.movimentarCompras({}, [{ produtoId: "bolo", quantidade: 3, tipo: "sobra_retorno" }], origem);
    expect(r.doc["produtos"]).toEqual([{ id: "bolo", saldo: 3, vendas3m: 0, compras3m: 0, lucro3m: 0 }]);
  });
});
