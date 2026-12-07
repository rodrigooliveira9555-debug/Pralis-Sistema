import { describe, expect, it } from "vitest";
import { CadastroCompleto as C } from "@cicluz/shared";

// DES - Completo Colaborador C/Dependente (DP bloco 04b): o contrato do Cadastro Completo, com os obrigatórios da tela. Dados fictícios.

const base = () => ({
  pessoais: {
    nomeCompleto: "Bruna Teste Fictícia",
    cpf: "529.982.247-25",
    nascimento: "1996-08-20",
    sexo: "Feminino",
    estadoCivil: "Solteiro(a)",
    racaCor: "Parda",
    nacionalidade: "Brasileira",
    qualNacionalidade: "",
    naturalidade: "Cidade Fictícia",
    ufNascimento: "",
    escolaridade: "",
    primeiroEmprego: "",
    seguroDesemprego: "",
    nomeMae: "Maria Mãe Fictícia",
    nomePai: "",
    nomeSocial: ""
  },
  endereco: {
    cep: "36000-000",
    logradouro: "Rua Fictícia",
    numero: "10",
    complemento: "",
    bairro: "Centro",
    municipio: "Cidade Fictícia",
    uf: "MG",
    telefone: "(32) 98888-0002",
    email: ""
  },
  temDependentes: "Não",
  dependentes: [] as unknown[]
});

describe("contrato do Cadastro Completo", () => {
  it("aceita o mínimo da tela e guarda só os dígitos de CPF, CEP e telefone", () => {
    const r = C.cadastroCompletoSchema.parse(base());
    expect([r.pessoais.cpf, r.endereco.cep, r.endereco.telefone]).toEqual(["52998224725", "36000000", "32988880002"]);
  });

  it("recusa o que a tela exige: nome da mãe, UF, CPF válido, opção fora da lista", () => {
    const semMae = base();
    semMae.pessoais.nomeMae = "  ";
    const semUf = base();
    semUf.endereco.uf = "";
    const cpf = base();
    cpf.pessoais.cpf = "111.111.111-11";
    const sexo = base();
    sexo.pessoais.sexo = "Outro";
    for (const x of [semMae, semUf, cpf, sexo]) expect(C.cadastroCompletoSchema.safeParse(x).success).toBe(false);
  });

  it("dependente: nome, nascimento e parentesco obrigatórios; 'não tem dependentes' com dependente é recusado", () => {
    const dep = { nome: "Caio", nascimento: "2018-02-03", parentesco: "Filho(a)", sexo: "", estadoCivil: "", escolaridade: "", nacionalidade: "", cpf: "", impostoRenda: false, salarioFamilia: true, planoSaude: false, auxilioCreche: false };
    expect(C.cadastroCompletoSchema.safeParse({ ...base(), temDependentes: "Sim", dependentes: [dep] }).success).toBe(true);
    expect(C.cadastroCompletoSchema.safeParse({ ...base(), temDependentes: "Não", dependentes: [dep] }).success).toBe(false);
    expect(C.cadastroCompletoSchema.safeParse({ ...base(), temDependentes: "Sim", dependentes: [{ ...dep, parentesco: "" }] }).success).toBe(false);
  });
});
