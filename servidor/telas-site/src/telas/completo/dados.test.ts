import { describe, expect, it } from "vitest";
import { DEPENDENTE, IDENTIFICACAO } from "./campos.ts";
import { doCampo, linhas, paraOCampo } from "./dados.ts";

const nascimento = IDENTIFICACAO.find((c) => c.chave === "nascimento")!;
const cpf = IDENTIFICACAO.find((c) => c.chave === "cpf")!;

describe("Cadastro Completo: tela ⇄ contrato", () => {
  it("a data aparece em DD/MM/AAAA e vai ao servidor em AAAA-MM-DD", () => {
    expect(paraOCampo(nascimento, "2018-02-03")).toBe("03/02/2018");
    expect(doCampo(nascimento, "03/02/2018")).toBe("2018-02-03");
    expect(doCampo(nascimento, "31/02/2018")).toBe("");
    expect(doCampo(nascimento, "")).toBe("");
  });
  it("o CPF volta com a máscara da tela", () => {
    expect(paraOCampo(cpf, "52998224725")).toBe("529.982.247-25");
    expect(paraOCampo(cpf, "529.982.247-25")).toBe("529.982.247-25");
  });
  it("a ficha recebe o que foi preenchido, na ordem da tela e formatado", () => {
    const L = linhas({
      pessoais: { nomeCompleto: "Ana Teste", cpf: "52998224725", nascimento: "1990-05-01", nomeSocial: "" },
      endereco: { cep: "30110000", telefone: "31999998888" },
      temDependentes: "Sim",
      dependentes: [{ nome: "Caio Teste", nascimento: "2018-02-03", parentesco: "Filho(a)", impostoRenda: true }],
    });
    expect(L.resumo).toEqual([
      ["Nome completo", "Ana Teste"],
      ["CPF", "529.982.247-25"],
      ["Data de nascimento", "01/05/1990"],
      ["CEP", "30110-000"],
      ["Telefone", "(31) 99999-8888"],
      ["Você tem dependentes?", "Sim"],
    ]);
    expect(L.dependentes).toEqual([
      [
        ["Nome completo", "Caio Teste"],
        ["Data de nascimento", "03/02/2018"],
        ["Parentesco", "Filho(a)"],
        ["Imposto de renda", "Informado"],
      ],
    ]);
    expect(DEPENDENTE.map((c) => c.chave)).toContain("cpf");
  });
  it("sem dados, a ficha fica vazia", () => {
    expect(linhas(null)).toEqual({ resumo: [], dependentes: [] });
  });
});
