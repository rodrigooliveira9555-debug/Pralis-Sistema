import { describe, expect, it } from "vitest";
import { Calculadora as C } from "@cicluz/shared";

// A calculadora do valor (shared/src/calculadora.ts): a mesma conta de dist/transferencias/transferencias.js › calculadora, em centavos.
type E = ReturnType<typeof C.novaCalculadora>;
/** Aperta as teclas em ordem: dígitos, + - * / = n (notas) m (moedas) e < (apagar). Devolve o estado e o último aviso. */
function teclas(seq: string, e: E = C.novaCalculadora()) {
  let aviso = "";
  for (const k of seq) {
    const r =
      /[0-9]/.test(k) ? C.digito(e, k)
      : k === "+" ? C.mais(e, 1)
      : k === "-" ? C.mais(e, -1)
      : k === "*" ? C.vezes(e, "*")
      : k === "/" ? C.vezes(e, "/")
      : k === "=" ? C.igual(e)
      : k === "n" ? C.escolherTipo(e, "notas")
      : k === "m" ? C.escolherTipo(e, "moedas")
      : C.apagar(e);
    e = r.estado;
    if (r.aviso) aviso = r.aviso;
  }
  return { e, aviso };
}

describe("calculadora do valor (centavos)", () => {
  it("os dígitos entram como centavos e o visor mostra em reais", () => {
    const { e } = teclas("10000");
    expect(C.visor(e)).toBe("R$ 100,00");
    expect(C.finalizar(e)).toEqual({ erro: "Clique em = para fechar o valor." });
  });
  it("soma notas e moedas e fecha com =", () => {
    const { e } = teclas("2000*5n50m=");
    expect(C.finalizar(e)).toEqual({ total: 10050, notas: 10000, moedas: 50 });
    expect(C.resumo(e)).toBe("R$ 100,00 notas + R$ 0,50 moedas = R$ 100,50");
    expect(C.visor(e)).toBe("R$ 100,50");
  });
  it("sem escolha, o termo conta como notas; − subtrai", () => {
    const { e } = teclas("1000-300=");
    expect(C.finalizar(e)).toEqual({ total: 700, notas: 700, moedas: 0 });
  });
  it("× e ÷ por inteiros, com arredondamento no centavo", () => {
    expect(C.finalizar(teclas("1000/3=").e)).toMatchObject({ total: 333 });
    expect(C.visor(teclas("2000*5").e)).toBe("R$ 20,00 × 5");
  });
  it("avisos: dividir por zero, número depois do ×, valor antes, zero", () => {
    // O zero à esquerda não entra (como no site): "÷ 0" fica esperando o número.
    expect(teclas("1000/0=").aviso).toBe("Digite o número depois do ÷.");
    expect(teclas("1000*=").aviso).toBe("Digite o número depois do ×.");
    expect(teclas("+").aviso).toBe("Digite um valor antes.");
    expect(teclas("=").aviso).toBe("Digite um valor antes.");
    expect(teclas("0=").aviso).toBe("Digite um valor antes.");
  });
  it("limites: 11 dígitos, fator de 6 e o total grande demais", () => {
    expect(teclas("123456789012").e.atual).toBe("12345678901");
    expect(teclas("1*1234567").e.atual).toBe("123456");
    expect(teclas("99999999999*2=").aviso).toBe("Valor grande demais.");
  });
  it("apagar: depois do = só reabre; tira o ×; devolve a parcela para edição", () => {
    let { e } = teclas("500=");
    e = C.apagar(e).estado;
    expect(e.fechado).toBe(false);
    expect(C.visor(e)).toBe("R$ 5,00");
    e = teclas("2000*<", C.novaCalculadora()).e;
    expect([e.op, e.atual, e.base]).toEqual(["", "2000", null]);
    e = teclas("700+<", C.novaCalculadora()).e;
    expect([e.atual, e.parcelas.length]).toEqual(["700", 0]);
  });
  it("valor já gravado entra fechado; definir troca pelo total", () => {
    const e = C.novaCalculadora(1234);
    expect(C.finalizar(e)).toEqual({ total: 1234, notas: 0, moedas: 0 });
    expect(C.finalizar(C.definir(e, 999))).toEqual({ total: 999, notas: 999, moedas: 0 });
  });
});
