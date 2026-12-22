import { describe, expect, it } from "vitest";
import { Cotacao as C } from "@cicluz/shared";

// MER - Cotação por Fornecedor (migração para React, 22/12/2026): as contas da compra automática, os casos que estavam em
// tests/compras-dominio.cjs. O fluxo inteiro (tests/compras-regras-navegador.mjs) está em integracao/compras-cotacao.test.ts.
const base = { indisponivel: false, custo: 10, referencia: 10, pedida: 10, disponivel: 10, margemPct: 10, teto: null, gastoComprometido: 0, jaComprado: false };
describe("cotação: a compra automática", () => {
  it("compra até a referência, dentro da margem e do teto; fora disso, o motivo", () => {
    expect(C.avaliarItem(base).situacao).toBe("comprado");
    expect(C.avaliarItem({ ...base, custo: 10.01 }).motivo).toBe("acima_da_base");
    expect(C.avaliarItem({ ...base, referencia: null })).toEqual({ situacao: "com_aumento", motivo: "sem_referencia" });
    expect(C.avaliarItem({ ...base, disponivel: 11 }).situacao).toBe("comprado");
    expect(C.avaliarItem({ ...base, disponivel: 12 }).motivo).toBe("fora_da_margem");
    expect(C.avaliarItem({ ...base, teto: 99.99 }).motivo).toBe("barrado_pelo_teto");
    expect(C.avaliarItem({ ...base, teto: 100 }).situacao).toBe("comprado");
    expect(C.avaliarItem({ ...base, teto: 100, gastoComprometido: 0.01 }).motivo).toBe("barrado_pelo_teto");
    expect(C.avaliarItem({ ...base, indisponivel: true }).motivo).toBe("indisponivel");
    expect(C.avaliarItem({ ...base, custo: null }).motivo).toBe("custo_nao_calculado");
    expect(C.avaliarItem({ ...base, jaComprado: true }).motivo).toBe("ja_comprado");
  });
  it("a referência só desce; sem referência, a menor oferta", () => {
    expect(C.novaReferencia(10, [12, 9.5])).toBe(9.5);
    expect(C.novaReferencia(10, [12, 11])).toBe(10);
    expect(C.novaReferencia(null, [12, 11, null, 0])).toBe(11);
    expect(C.novaReferencia(10, [])).toBe(10);
  });
  it("a faixa aceita, em 3 casas", () => {
    expect(C.limitesDaMargem(5, 10)).toEqual({ minimo: 4.5, maximo: 5.5 });
    expect(C.limitesDaMargem(3, 30)).toEqual({ minimo: 2.1, maximo: 3.9 });
    expect([5.2, 5.6, 0, null].map((q) => C.quantidadeDentroDaMargem(5, q, 10))).toEqual([true, false, false, false]);
  });
  it("o token forte: só o criado no servidor abre a página pública", () => {
    expect(C.TOKEN_FORTE.test("tk-" + "a".repeat(24))).toBe(true);
    expect(C.TOKEN_FORTE.test("tk-lx3k-1-abc123")).toBe(false);
  });
});
