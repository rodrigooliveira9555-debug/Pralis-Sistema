import { calculadoraInicial, definirTotal } from "@cicluz/shared";
import { describe, expect, it } from "vitest";
import { adicionarRetorno, formInicial, montarTransferencia, trocarOrigem, type FormTransferencia } from "./modelo";

// As conferências da Nova Transferência, na ordem do esboço antigo (dist/transferencias/transferencias.js), e o corpo que grava (P-48).
const base = (p: Partial<FormTransferencia> = {}): FormTransferencia => ({
  ...formInicial(),
  valor: definirTotal(calculadoraInicial(), 5000),
  data: "2026-12-22",
  origem: "CNT A",
  destino: "CNT B",
  ...p,
});
const erro = (p: Partial<FormTransferencia>) => {
  const r = montarTransferencia(base(p));
  return "erro" in r ? r.erro : "";
};

describe("Nova Transferência", () => {
  it("o corpo em centavos, com notas e moedas", () => {
    expect(montarTransferencia(base())).toEqual({
      corpo: {
        data: "2026-12-22",
        valorCentavos: 5000,
        notasCentavos: 5000,
        moedasCentavos: 0,
        origem: "CNT A",
        destinos: ["CNT B"],
        lacreDestino: { comLacre: false, lacreNumero: null },
        retornos: [],
        aceite: null,
        observacao: "",
      },
    });
  });
  it("as recusas, na ordem do esboço", () => {
    expect(erro({ data: "" })).toBe("Informe a data da transferência.");
    expect(erro({ destino: "" })).toBe("Escolha a origem e o destino.");
    expect(erro({ multiplo: true, destinos: [] })).toBe("Escolha a origem e o destino.");
    expect(erro({ valor: calculadoraInicial() })).toBe("Informe o valor da transferência.");
    expect(erro({ aceite: { sim: true, modo: "", dias: "1", horas: "" } })).toMatch(/Escolha em que contar/);
    expect(erro({ aceite: { sim: true, modo: "dias", dias: "400", horas: "" } })).toMatch(/de 1 a 365/);
    expect(erro({ aceite: { sim: true, modo: "horas", dias: "1", horas: "25:00" } })).toMatch(/hh:mm/);
    expect(erro({ lacre: { com: true, numero: " " } })).toBe("Informe o número do lacre da transferência.");
    expect(erro({ retornos: [{ com: true, numero: "" }] })).toMatch(/transferência de retorno com lacre/);
    expect(erro({ lacre: { com: true, numero: "A1" }, retornos: [{ com: true, numero: "a1" }] })).toBe(
      "Os lacres precisam ser diferentes entre si.",
    );
  });
  it("trocar a origem tira a conta do destino", () => {
    expect(trocarOrigem(base({ destinos: ["CNT B", "CNT C"] }), "CNT B")).toMatchObject({
      origem: "CNT B",
      destino: "",
      destinos: ["CNT C"],
    });
  });
  it("o próximo retorno nasce igual ao anterior; com lacre sem número não adiciona", () => {
    expect(adicionarRetorno([]).lista).toEqual([{ com: false, numero: "" }]);
    expect(adicionarRetorno([{ com: true, numero: "7" }]).lista[1]).toEqual({ com: true, numero: "" });
    expect(adicionarRetorno([{ com: true, numero: "" }]).aviso).toMatch(/Insira o lacre/);
  });
});
