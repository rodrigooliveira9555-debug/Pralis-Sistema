import { describe, expect, it } from "vitest";
import {
  apagar,
  calculadoraInicial,
  centavosAVista,
  definirTotal,
  digitar,
  escolherTipo,
  fecharConta,
  finalizarCalculadora,
  multiplicarOuDividir,
  resumoDaCalculadora,
  somarOuSubtrair,
  visorDaCalculadora,
  type EstadoCalculadora
} from "@cicluz/shared";

// A calculadora do valor (DES, MER, RET e CNT), a mesma conta de dist/transferencias/transferencias.js (calculadora), em centavos.
type Tecla = string;
function teclar(teclas: Tecla[], inicio: EstadoCalculadora = calculadoraInicial()) {
  let e = inicio;
  let aviso = "";
  for (const t of teclas) {
    const r =
      t === "+" ? somarOuSubtrair(e, 1)
      : t === "-" ? somarOuSubtrair(e, -1)
      : t === "*" || t === "/" ? multiplicarOuDividir(e, t)
      : t === "=" ? fecharConta(e)
      : t === "<" ? apagar(e)
      : t === "N" ? escolherTipo(e, "notas")
      : t === "M" ? escolherTipo(e, "moedas")
      : digitar(e, t);
    e = r.estado;
    aviso = r.aviso;
  }
  return { e, aviso };
}
const digitos = (s: string) => s.split("");

describe("calculadora do valor", () => {
  it("os números entram como centavos: 1, 0, 0, 0, 0 = R$ 100,00", () => {
    const { e } = teclar([...digitos("10000"), "="]);
    expect(finalizarCalculadora(e)).toEqual({ total: 10000, notas: 10000, moedas: 0 });
    expect(visorDaCalculadora(e)).toBe("R$ 100,00");
  });

  it("soma notas e moedas separadas e guarda cada tipo", () => {
    const { e } = teclar([...digitos("5000"), "N", ...digitos("125"), "M", "="]);
    expect(finalizarCalculadora(e)).toEqual({ total: 5125, notas: 5000, moedas: 125 });
    expect(resumoDaCalculadora(e)).toBe("R$ 50,00 notas + R$ 1,25 moedas = R$ 51,25");
  });

  it("× e ÷ por número inteiro, com o arredondamento da divisão (Math.round)", () => {
    expect(finalizarCalculadora(teclar([...digitos("2000"), "*", "5", "="]).e)).toMatchObject({ total: 10000 });
    // 100 centavos ÷ 3 = 33,33… → 33
    expect(finalizarCalculadora(teclar([...digitos("100"), "/", "3", "="]).e)).toMatchObject({ total: 33 });
    // 5 centavos ÷ 2 = 2,5 → 3 (Math.round)
    expect(finalizarCalculadora(teclar(["5", "/", "2", "="]).e)).toMatchObject({ total: 3 });
    expect(visorDaCalculadora(teclar([...digitos("2000"), "*", "5"]).e)).toBe("R$ 20,00 × 5");
  });

  it("+ e − juntam os termos; o − subtrai", () => {
    const { e } = teclar([...digitos("1000"), "+", ...digitos("500"), "-", ...digitos("200"), "="]);
    expect(finalizarCalculadora(e)).toMatchObject({ total: 1300 });
  });

  it("dividir por zero e valor grande demais avisam e não fecham", () => {
    // Como no site antigo, o 0 sozinho depois do ÷ não entra (o zero à esquerda some): a conta pede o número.
    expect(teclar(["5", "/", "0", "="]).aviso).toBe("Digite o número depois do ÷.");
    expect(teclar([...digitos("99999999999"), "*", "9", "="]).aviso).toBe("Valor grande demais.");
    expect(teclar(["5", "*", "="]).aviso).toBe("Digite o número depois do ×.");
  });

  it("sem fechar com = não vale: pede o =", () => {
    expect(finalizarCalculadora(teclar(digitos("150")).e)).toEqual({ erro: "Clique em = para fechar o valor." });
    expect(finalizarCalculadora(calculadoraInicial())).toEqual({ total: 0, notas: 0, moedas: 0 });
    // A prévia mostra o termo completo ainda aberto.
    expect(centavosAVista(teclar(digitos("150")).e)).toBe(150);
  });

  it("um lançamento gravado entra fechado, sem marca de notas nem moedas", () => {
    const e = calculadoraInicial(12345);
    expect(finalizarCalculadora(e)).toEqual({ total: 12345, notas: 0, moedas: 0 });
  });

  it("apagar: o 1º ⌫ depois do = só reabre; depois tira dígito, operador e parcela", () => {
    let { e } = teclar([...digitos("2000"), "*", "5", "="]);
    e = apagar(e).estado;
    expect(e.fechado).toBe(false);
    expect(finalizarCalculadora(e)).toEqual({ erro: "Clique em = para fechar o valor." });
    e = apagar(e).estado; // tira a parcela e volta o valor para edição
    expect(e.atual).toBe("10000");
    const r = teclar(["5", "*", "3", "<", "<"]);
    expect(r.e).toMatchObject({ atual: "5", op: "", base: null });
  });

  it("no máximo 11 dígitos no valor e 6 no fator; zero à esquerda some", () => {
    expect(teclar(digitos("123456789012")).e.atual).toBe("12345678901");
    expect(teclar(["1", "*", ...digitos("12345678")]).e.atual).toBe("123456");
    expect(teclar(digitos("0050")).e.atual).toBe("50");
  });

  it("+ sem valor avisa; definirTotal fecha o valor dado", () => {
    expect(teclar(["+"]).aviso).toBe("Digite um valor antes.");
    expect(finalizarCalculadora(definirTotal(calculadoraInicial(), 777))).toEqual({ total: 777, notas: 777, moedas: 0 });
    expect(definirTotal(calculadoraInicial(5), 0)).toEqual(calculadoraInicial(5));
  });

  // Casos que eram de calculadora.test.ts, a cópia das peças do Design System, unida a esta em 23/12/2026.
  it("notas e moedas na mesma conta; o visor mostra o total", () => {
    const { e } = teclar(digitos("2000*5N50M="));
    expect(finalizarCalculadora(e)).toEqual({ total: 10050, notas: 10000, moedas: 50 });
    expect(resumoDaCalculadora(e)).toBe("R$ 100,00 notas + R$ 0,50 moedas = R$ 100,50");
    expect(visorDaCalculadora(e)).toBe("R$ 100,50");
    expect(finalizarCalculadora(teclar(digitos("1000-300=")).e)).toEqual({ total: 700, notas: 700, moedas: 0 });
    expect(finalizarCalculadora(teclar(digitos("1000/3=")).e)).toMatchObject({ total: 333 });
  });

  it("fechar sem valor, ou só com zero, avisa", () => {
    expect(teclar(["="]).aviso).toBe("Digite um valor antes.");
    expect(teclar(["0", "="]).aviso).toBe("Digite um valor antes.");
  });

  it("apagar depois do + devolve a parcela para edição; depois do ×, tira o ×", () => {
    const { e } = teclar(digitos("700+<"));
    expect([e.atual, e.parcelas.length]).toEqual(["700", 0]);
    expect(teclar(digitos("2000*<")).e).toMatchObject({ op: "", atual: "2000", base: null });
  });

  it("definirTotal troca o valor já gravado", () => {
    const total = definirTotal(calculadoraInicial(1234), 999);
    expect(finalizarCalculadora(total)).toEqual({ total: 999, notas: 999, moedas: 0 });
  });

  // Decidido em 23/12/2026, ao unir as duas: como no site antigo, × ou ÷ depois do = reabre a conta. O total não muda.
  it.each(["*", "/"])("%s logo depois do = avisa e pede o = de novo", (op) => {
    const { e, aviso } = teclar([...digitos("500="), op]);
    expect(aviso).toBe("Digite um valor antes.");
    expect(finalizarCalculadora(e)).toEqual({ erro: "Clique em = para fechar o valor." });
    expect(finalizarCalculadora(fecharConta(e).estado)).toEqual({ total: 500, notas: 500, moedas: 0 });
  });
});
