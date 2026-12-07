import { describe, expect, it } from "vitest";
import { equipamentoPendente, faltasDoEquipamento } from "@cicluz/shared";

// RI05: equipamento de produção (categoria MAC) sem o que a Ficha precisa fica pendente; não bloqueia salvar.
describe("faltasDoEquipamento", () => {
  const completo = { categoria: "MAC", processoIds: ["proc-1"], energia: "eletrica", potenciaW: 9000, ciclos: [{ tipo: "discreto", maximo: 8 }] };

  it("equipamento completo não está pendente", () => {
    expect(faltasDoEquipamento(completo)).toEqual([]);
    expect(equipamentoPendente(completo)).toBe(false);
  });

  it("lista o que falta: processos, potência (elétrico) e ciclo", () => {
    expect(faltasDoEquipamento({ categoria: "MAC", energia: "eletrica" })).toEqual([
      "processos que ele faz",
      "potência",
      "ciclo (por batida/fornada ou contínuo, com a capacidade)"
    ]);
  });

  it("PT.02: a gás, a potência é o consumo de gás; sem energia, falta a potência; a capacidade antiga vale como ciclo", () => {
    const gas = { categoria: "MAC", processoIds: ["p"], energia: "gas", capacidade: { valor: 60, unidade: "KG" } };
    expect(faltasDoEquipamento({ ...gas, consumoGas: { valor: 1.2, unidade: "kg/h" } })).toEqual([]);
    expect(faltasDoEquipamento(gas)).toEqual(["potência (consumo de gás)"]);
    expect(faltasDoEquipamento({ ...gas, energia: undefined })).toEqual(["potência"]);
  });

  it("PT.04: por ciclo sem utensílio fica pendente (a masseira sem a cuba); o contínuo não precisa", () => {
    expect(faltasDoEquipamento({ ...completo, utensilioIds: [] })).toEqual(["utensílios que entram nele"]);
    expect(faltasDoEquipamento({ ...completo, utensilioIds: ["bem-cuba"] })).toEqual([]);
    expect(faltasDoEquipamento({ ...completo, ciclos: [{ tipo: "continuo", maximo: 50 }], utensilioIds: [] })).toEqual([]);
  });

  it("o que não é equipamento (utensílio, mobiliário) nunca fica pendente", () => {
    expect(faltasDoEquipamento({ categoria: "UTS" })).toEqual([]);
    expect(faltasDoEquipamento({ categoria: null })).toEqual([]);
  });
});
