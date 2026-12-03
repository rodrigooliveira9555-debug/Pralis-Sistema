import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ProdutoFiscal, ProdutoRegras } from "@cicluz/shared";

// Regras do cadastro de produtos em TypeScript (fonte única). O comportamento detalhado é testado sobre a cópia gerada em
// tests/compras-produto.cjs (94 verificações); aqui: a cópia está igual à fonte e as contas principais.
describe("regras do produto", () => {
  it("arquivos gerados (dist/compras/produto-regras.js e produto-fiscal.js) iguais à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-produto.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });

  it("preço, descrição e como se compra", () => {
    expect(ProdutoRegras.calcularPrecoVenda({ auto: true, custo: 24, quantidadeCaixa: 12, margem: 0.5 })).toBe(3);
    expect(ProdutoRegras.calcularPrecoVenda({ auto: false, precoManual: 7.355 })).toBe(7.36);
    expect(ProdutoRegras.montarDescricao("biscoito integral", "200", "g")).toBe("BISCOITO INTEGRAL 200 G");
    expect(ProdutoRegras.montarComoSeCompra({ embalagem: "CX", cDe: "C/", quantidadeCaixa: 12, medidaCompra: "UN", descricao: "BISCOITO" })).toBe("BISCOITO - CAIXA COM BISCOITO 12UN");
  });

  it("promoções que se sobrepõem são recusadas", () => {
    const base = { tipo: "valor", valor: 1, dias: [true, true, true, true, true, true, true] };
    expect(ProdutoRegras.validarPromocoesDoProduto([base, base])).toContain("Promoções 1 e 2 se sobrepõem no mesmo dia e horário.");
  });

  it("fiscal pelo grupo e subgrupo", () => {
    const r = ProdutoFiscal.fiscalDoProduto({ nome: "SUCO UVA INTEGRAL", codigoBarras: "", nomeGrupo: "BEBIDAS", nomeSubgrupo: "SUCOS" });
    expect([r.grupo, r.fiscal["cstPisCofins"], r.resultado.estado, r.margemPadrao]).toEqual(["BEBIDAS - SUCOS", "01", "pendente_conflito", 0.35]);
  });
});
