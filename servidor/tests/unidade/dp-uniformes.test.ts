import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Uniformes as U } from "@cicluz/shared";

// Uniformes no servidor (DP bloco 07a): o contrato da API e as regras de saldo, que são as mesmas da tela (cópia gerada em
// dist/dp/uniformes-saldo-regras.js). Dados fictícios.
const S = U.Saldo;
const pecas = [
  { id: "uni-05", name: "CAMISA M" },
  { id: "uni-01", name: "BONÉ UC" }
];
const mov = (id: string, type: string, items: { uniformId: string; quantity: number; unitPrice?: number; returnOf?: string }[], extra = {}) => ({
  id,
  date: "2026-12-07",
  collaboratorId: "c1",
  type,
  status: "ATIVO",
  items,
  ...extra
});
const estado = (initial: number) => ({ ...S.emptyState(), stock: { "uni-05": { initial } } });

describe("uniformes: saldo (mesma fórmula da tela)", () => {
  it("inicial + compras + devoluções − vendas − entregas − descartes; cancelado não conta", () => {
    const e = {
      ...estado(10),
      purchases: [{ id: "k1", status: "ATIVO", items: [{ uniformId: "uni-05", quantity: 5 }] }],
      movements: [
        mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 3 }]),
        mov("m2", "VENDIDO", [{ uniformId: "uni-05", quantity: 1, unitPrice: 3990 }]),
        mov("m3", "DEVOLVIDO", [{ uniformId: "uni-05", quantity: 2, returnOf: "m1" }], { returnOf: "m1" }),
        mov("m4", "DESCARTADO", [{ uniformId: "uni-05", quantity: 4 }], { status: "CANCELADO" })
      ]
    };
    expect(S.totals(e, ["uni-05"])["uni-05"]!.balance).toBe(10 + 5 + 2 - 1 - 3);
    expect(S.held(e.movements, "c1", "uni-05")).toBe(2);
    expect(S.saleTotal(e.movements[1]!)).toBe(3990);
  });

  it("saída acima do saldo é recusada com o nome da peça", () => {
    const erros = S.validateMovement(mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 11 }]), estado(10), pecas);
    expect(erros.map((e) => e.message)).toEqual(["Saldo insuficiente de CAMISA M: disponível 10."]);
  });

  it("devolução acima do retirado e cancelar a origem de uma devolução são recusados", () => {
    const e = { ...estado(10), movements: [mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 2 }])] };
    const devolver = mov("m2", "DEVOLVIDO", [{ uniformId: "uni-05", quantity: 3, returnOf: "m1" }], { returnOf: "m1" });
    expect(S.validateMovement(devolver, e, pecas)[0]!.message).toBe("Devolução de CAMISA M acima do retirado: máximo 2.");
    const comDevolucao = { ...e, movements: [...e.movements, { ...devolver, items: [{ uniformId: "uni-05", quantity: 1, returnOf: "m1" }] }] };
    const semOrigem = { ...comDevolucao, movements: comDevolucao.movements.map((m) => (m.id === "m1" ? { ...m, status: "CANCELADO" } : m)) };
    expect(S.integrity(semOrigem, pecas).some((x) => x.message.includes("perderia a movimentação de origem"))).toBe(true);
  });

  it("baixar o estoque inicial abaixo do que já saiu deixa o saldo negativo", () => {
    const e = { ...estado(1), movements: [mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 3 }])] };
    expect(S.integrity(e, pecas)[0]!.message).toBe("Saldo de CAMISA M ficaria negativo (-2).");
  });
});

describe("uniformes: contrato da API", () => {
  const base = { tipo: "entregue", data: "2026-12-07", colaboradorId: "c1", devolucaoDe: null, versao: null };
  const item = { pecaId: "uni-05", quantidade: 1, valorUnitarioCentavos: null };

  it("lançamento: venda exige valor; só a venda tem valor; só a devolução tem origem; peça não repete", () => {
    expect(U.movimentoSchema.safeParse({ ...base, itens: [item] }).success).toBe(true);
    expect(U.movimentoSchema.safeParse({ ...base, tipo: "vendido", itens: [item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, itens: [{ ...item, valorUnitarioCentavos: 100 }] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, devolucaoDe: "m1", itens: [item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, tipo: "devolvido", devolucaoDe: "m1", itens: [item] }).success).toBe(true);
    expect(U.movimentoSchema.safeParse({ ...base, itens: [item, item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, data: "2026-02-30", itens: [item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, itens: [{ ...item, pecaId: "camisa" }] }).success).toBe(false);
  });

  it("vínculo do cargo: de 1 a 3 por peça (0 não grava linha)", () => {
    const cargo = (quantidade: number) => ({ cargos: [{ cargoChave: "ref:0", cargoNome: "FAXINEIRO", itens: [{ pecaId: "uni-05", quantidade }], versao: null }] });
    expect(U.cargosSchema.safeParse(cargo(3)).success).toBe(true);
    expect(U.cargosSchema.safeParse(cargo(4)).success).toBe(false);
    expect(U.cargosSchema.safeParse(cargo(0)).success).toBe(false);
  });

  it("peça e compra: valores em centavos maiores que zero; WhatsApp com DDD", () => {
    expect(U.pecaSchema.safeParse({ estoqueInicial: 0, custoCentavos: 1250, vendaCentavos: null, versao: null }).success).toBe(true);
    expect(U.pecaSchema.safeParse({ estoqueInicial: -1, custoCentavos: null, vendaCentavos: null, versao: null }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ estoqueInicial: null, custoCentavos: 0, vendaCentavos: null, versao: null }).success).toBe(false);
    const compra = { data: "2026-12-07", fornecedorId: null, fornecedorNome: null, itens: [{ pecaId: "uni-05", quantidade: 2, valorUnitarioCentavos: 2500 }], versao: null };
    expect(U.compraSchema.safeParse({ ...compra, whatsapp: "32999990001" }).success).toBe(true);
    expect(U.compraSchema.safeParse({ ...compra, whatsapp: "9999" }).success).toBe(false);
  });
});

describe("uniformes: cópia do site igual à fonte", () => {
  it("dist/dp/uniformes-saldo-regras.js foi gerado do shared", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-dp.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });
});
