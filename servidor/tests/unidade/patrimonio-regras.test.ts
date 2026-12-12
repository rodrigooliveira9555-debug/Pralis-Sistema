import { describe, expect, it } from "vitest";
import { ehEquipamentoDeProducao, equipamentoPendente, faltasDoEquipamento, locaisDaProducaoNaArvore } from "@cicluz/shared";

// RI05: equipamento de produção sem o que a Ficha precisa fica pendente; não bloqueia salvar.
// P-76: equipamento de produção = "É utilizado na produção?" Sim, ou o local num setor da produção (não mais a categoria MAC).
describe("faltasDoEquipamento", () => {
  const forno = { categoria: "MAC", usadoNaProducao: true, processoIds: ["proc-1"], energia: "eletrica", potenciaW: 9000, ciclos: [{ tipo: "discreto", unidade: "UTS", maximo: 8 }] };

  it("equipamento completo não está pendente", () => {
    expect(faltasDoEquipamento(forno)).toEqual([]);
    expect(equipamentoPendente(forno)).toBe(false);
  });

  it("lista o que falta: processos, potência (elétrico) e ciclo", () => {
    expect(faltasDoEquipamento({ categoria: "MAC", usadoNaProducao: true, energia: "eletrica" })).toEqual([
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

  it("P-86: móvel que não consome energia (armário, mesa) dispensa a potência; máquina sem energia não", () => {
    const armario = { categoria: "MOB", usadoNaProducao: true, processoIds: ["p"], energia: "nenhuma", ciclos: [{ tipo: "discreto", unidade: "UTS", maximo: 20 }], utensilioIds: ["bem-assadeira"] };
    expect(faltasDoEquipamento(armario)).toEqual([]);
    expect(faltasDoEquipamento({ ...armario, categoria: "mobiliario" })).toEqual([]);
    expect(faltasDoEquipamento({ ...armario, energia: undefined })).toEqual(["potência"]);
    expect(faltasDoEquipamento({ ...armario, categoria: "MAC" })).toEqual(["potência"]);
  });

  it("PT.04: o ciclo contado em utensílios exige utensílio; o ciclo em kg ou litro (masseira, fritadeira) e o contínuo dispensam", () => {
    expect(faltasDoEquipamento({ ...forno, utensilioIds: [] })).toEqual(["utensílios que entram nele"]);
    expect(faltasDoEquipamento({ ...forno, utensilioIds: ["bem-assadeira"] })).toEqual([]);
    expect(faltasDoEquipamento({ ...forno, ciclos: [{ tipo: "discreto", unidade: "KG", maximo: 40 }], utensilioIds: [] })).toEqual([]);
    expect(faltasDoEquipamento({ ...forno, ciclos: [{ tipo: "continuo", maximo: 50 }], utensilioIds: [] })).toEqual([]);
  });

  it("o que não é equipamento de produção (utensílio, mobiliário, 'não é usado na produção') nunca fica pendente", () => {
    expect(faltasDoEquipamento({ categoria: "UTS", usadoNaProducao: true })).toEqual([]);
    expect(faltasDoEquipamento({ categoria: null })).toEqual([]);
    expect(faltasDoEquipamento({ categoria: "MAC", energia: "eletrica" })).toEqual([]);
    expect(faltasDoEquipamento({ ...forno, usadoNaProducao: false })).toEqual([]);
  });
});

describe("ehEquipamentoDeProducao (P-76)", () => {
  it("vale a resposta do Patrimônio, de qualquer categoria; utensílio nunca", () => {
    expect(ehEquipamentoDeProducao({ categoria: "MOB", usadoNaProducao: true })).toBe(true);
    expect(ehEquipamentoDeProducao({ categoria: "MAC", usadoNaProducao: false, ciclos: [{ tipo: "continuo", maximo: 1 }] })).toBe(false);
    expect(ehEquipamentoDeProducao({ categoria: "UTS", usadoNaProducao: true })).toBe(false);
  });

  it("o local num setor da produção basta", () => {
    expect(ehEquipamentoDeProducao({ categoria: "MOB", localNaProducao: true })).toBe(true);
    expect(ehEquipamentoDeProducao({ categoria: "MOB", localNaProducao: false })).toBe(false);
  });

  it("bem de antes da pergunta: com ciclo ou capacidade conta como Sim (é o que a tela do Patrimônio mostra)", () => {
    expect(ehEquipamentoDeProducao({ categoria: "MAC", ciclos: [{ tipo: "discreto", maximo: 8 }] })).toBe(true);
    expect(ehEquipamentoDeProducao({ categoria: "MAC", capacidade: { valor: 40, unidade: "KG" } })).toBe(true);
    expect(ehEquipamentoDeProducao({ categoria: "MAC" })).toBe(false);
  });
});

describe("locaisDaProducaoNaArvore", () => {
  it("o local que começa por PROD, e tudo abaixo dele, sem contar acento nem maiúscula", () => {
    const arvore = [
      { id: "a-prod", paiId: null, nome: "Produção" },
      { id: "s-pan", paiId: "a-prod", nome: "Panificação" },
      { id: "s-forno", paiId: "s-pan", nome: "Área dos fornos" },
      { id: "a-loja", paiId: null, nome: "LOJA" },
      { id: "s-conf", paiId: "a-loja", nome: "PROD. - CONFEITARIA" },
      { id: "s-caixa", paiId: "a-loja", nome: "CAIXA" }
    ];
    expect([...locaisDaProducaoNaArvore(arvore)].sort()).toEqual(["a-prod", "s-conf", "s-forno", "s-pan"]);
  });

  it("árvore com laço não trava", () => {
    expect(locaisDaProducaoNaArvore([{ id: "x", paiId: "y", nome: "X" }, { id: "y", paiId: "x", nome: "Y" }]).size).toBe(0);
  });
});
