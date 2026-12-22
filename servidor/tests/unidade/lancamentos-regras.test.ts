import { describe, expect, it } from "vitest";
import { apiParaDinheiro, calcularDiscriminacao, dinheiroParaApi, jurosCentavos, numeroParaApi, paraCentavos } from "@cicluz/shared";

// A conta de dinheiro dos lançamentos, uma vez só: o servidor e a tela React usam estas funções. (Até 22/12/2026 o site tinha uma cópia
// gerada, dist/lancamentos/regras.js, que saiu com a última tela antiga que a usava.)
describe("regras de lançamentos", () => {
  it("juros e discriminação com rateio do desconto geral", () => {
    expect(jurosCentavos({ valorOriginal: "333.33", jurosTipo: "percentual", jurosValorInformado: "2" })).toBe(667);
    expect(paraCentavos("1234.5")).toBe(123450);
    // 3 × 3,30 com 10% no unitário = 8,91; + 10,00 = 18,91; menos R$ 1,00 no total = 17,91.
    const r = calcularDiscriminacao({
      itens: [
        { quantidade: "3", valorUnitario: "3.3", descontoTipo: "percentual", descontoValor: "10" },
        { quantidade: "1", valorUnitario: "10" }
      ],
      descontoGeralTipo: "valor",
      descontoGeralValor: "1"
    });
    expect(r).toMatchObject({ totalItensCentavos: 1891, descontoGeralCentavos: 100, totalComDescontoCentavos: 1791 });
    expect(r.itens.reduce((n, i) => n + i.rateioDescontoGeralCentavos, 0)).toBe(100);
  });

  it("número digitado: vírgula decimal, milhar e casas demais", () => {
    expect(dinheiroParaApi("1.234,56")).toBe("1234.56");
    expect(dinheiroParaApi("1,234")).toBeNull();
    expect(numeroParaApi("2,5", 4)).toBe("2.5");
    expect(apiParaDinheiro("1234.5")).toBe("1.234,50");
  });
});
