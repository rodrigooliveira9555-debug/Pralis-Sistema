import { describe, expect, it } from "vitest";
import { diferencas, PROTEGIDO } from "../../api/src/auditoria/auditoria.regras.ts";

describe("diferenças para a auditoria", () => {
  it("guarda só o que mudou", () => {
    expect(diferencas({ nome: "Ana", turno: "manha" }, { nome: "Ana", turno: "tarde" })).toEqual({
      antes: { turno: "manha" },
      depois: { turno: "tarde" }
    });
  });

  it("sem mudança não gera registro", () => {
    expect(diferencas({ nome: "Ana", areas: ["a"] }, { nome: "Ana", areas: ["a"] })).toBeNull();
  });

  it("ignora carimbo de atualização", () => {
    expect(diferencas({ nome: "Ana", atualizadoEm: "ontem" }, { nome: "Ana", atualizadoEm: "hoje" })).toBeNull();
  });

  it("esconde o valor do campo protegido, mas registra que mudou", () => {
    expect(diferencas({ cpf: "v1:k1:a:b:c" }, { cpf: "v1:k1:d:e:f" }, ["cpf"])).toEqual({
      antes: { cpf: PROTEGIDO },
      depois: { cpf: PROTEGIDO }
    });
    expect(diferencas({ cpf: null }, { cpf: "v1:k1:d:e:f" }, ["cpf"])).toEqual({ antes: { cpf: null }, depois: { cpf: PROTEGIDO } });
  });

  it("na criação só há o depois; campo que some vira null", () => {
    expect(diferencas(null, { nome: "Ana" })).toEqual({ antes: {}, depois: { nome: "Ana" } });
    expect(diferencas({ apelido: "Aninha" }, {})).toEqual({ antes: { apelido: "Aninha" }, depois: { apelido: null } });
  });
});
