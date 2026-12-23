import { Fornecedores as F } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Regras do cadastro de fornecedor (servidor/shared/src/fornecedores.ts), as mesmas do site antigo. Dados fictícios.
const END = { cep: "30130-000", logradouro: "Rua Teste", numero: "10", complemento: "Casa", bairro: "Centro", cidade: "Cidade Teste", uf: "MG" };
const PJ = { id: "f1", nome: "Fornecedor Teste", tipoPessoa: "juridica", documento: "11.222.333/0001-81", categorias: ["produto"], whatsapp: "(31) 99999-0000" };
const PF = { ...PJ, tipoPessoa: "fisica", documento: "529.982.247-25", nome: "Pessoa Teste", endereco: END };
const FUNCOES = [{ id: "fp-pintor", nome: "Pintor", ativa: true }];
const etapas = (x: object) => F.validarFornecedorEtapas(F.fornecedorDe(x), { fornecedores: [{ id: "f9", nome: "Moinho Teste" }], funcoes: FUNCOES });
const v = (x: object, base: object = PJ) => etapas({ ...base, ...x }).find(Boolean) ?? "";

describe("Fornecedores: conferência", () => {
  it("pessoa jurídica", () => {
    expect(v({})).toBe("");
    expect(v({ categorias: [] })).toMatch(/categoria/);
    expect(v({ categorias: ["produto", "servico"] })).toMatch(/só uma categoria/);
    expect(v({ nome: " " })).toMatch(/nome fantasia ou a razão social/);
    expect(v({ nome: "MOINHO TESTE" })).toMatch(/Já existe/);
    for (const documento of ["", "11.222.333/0001-80"]) expect(v({ documento })).toMatch(/CNPJ válido/);
    // CPF guardado num cadastro de empresa antigo: vira pessoa física (e o CPF nunca fica na parte aberta).
    expect(F.fornecedorDe({ ...PJ, documento: "529.982.247-25" }).tipoPessoa).toBe("fisica");
    expect(v({ whatsapp: "" })).toBe("Informe o WhatsApp do vendedor ou prestador.");
    expect(v({ email: "sem-arroba" })).toMatch(/E-mail do vendedor/);
    expect(v({ financeiro: { nome: "Fin", whatsapp: "123" } })).toMatch(/WhatsApp do financeiro/);
    expect(v({ financeiro: { email: "x@" } })).toMatch(/E-mail do financeiro/);
    expect(v({ representante: { cargo: "chefe" } })).toMatch(/Cargo do representante/);
    expect(v({ representante: { whatsapp: "12" } })).toMatch(/WhatsApp do representante/);
    expect(v({ regimeTributario: "inexistente" })).toMatch(/Regime/);
    expect(v({ vendedorAniversario: "02-30" })).toMatch(/não tem dia 30/);
    expect(v({ endereco: { cep: "0100" } })).toMatch(/CEP/);
    expect(v({ endereco: { ...END, numero: "" } })).toMatch(/endereço completo \(falta número\)/);
    expect(v({ contrato: { tem: false, valorCentavos: -1 } })).toBe("");
    expect(v({ contrato: { tem: false }, categorias: ["servico"] })).toBe("");
  });
  it("pessoa física: CPF, endereço completo e o contato na primeira etapa", () => {
    expect(v({}, PF)).toBe("");
    expect(v({ documento: "111.111.111-11" }, PF)).toMatch(/CPF válido/);
    expect(v({ nome: " " }, PF)).toMatch(/nome completo/);
    expect(v({ endereco: { ...END, numero: "", cidade: "" } }, PF)).toMatch(/falta número, cidade/);
    expect(etapas({ ...PF, whatsapp: "" }).slice(0, 2)).toEqual(["Informe o WhatsApp.", ""]);
    expect(etapas({ ...PJ, whatsapp: "" })[0]).toBe("");
  });
  it("prestadores: do 2º em diante o nome é obrigatório; a função precisa existir", () => {
    const s = (dois: object, um: object = {}) => v({ categorias: ["servico"], prestadores: [{ id: "a", nome: "Um", ...um }, { id: "b", nome: "Dois", ...dois }] });
    expect(s({}, { funcoes: ["fp-pintor"] })).toBe("");
    expect(s({ nome: " " })).toMatch(/nome do prestador 2/);
    expect(s({ whatsapp: "12" })).toMatch(/WhatsApp do prestador 2/);
    expect(s({ email: "x@" })).toMatch(/E-mail do prestador 2/);
    expect(s({ aniversario: "1990-13" })).toMatch(/Aniversário do prestador 2/);
    expect(s({}, { funcoes: ["nao-existe"] })).toMatch(/Função do prestador 1/);
  });
  it("etapas por tipo de pessoa, categoria e contrato", () => {
    const ids = (tipoPessoa: "fisica" | "juridica", tem: boolean) => F.passosDoFornecedor({ tipoPessoa, categorias: ["servico"], contrato: { tem } });
    expect(ids("juridica", true).map((x) => x.id)).toEqual(["dados", "contato", "financeiro", "assina", "vinculos", "contrato", "revisao"]);
    expect(ids("fisica", false).map((x) => x.nome)).toEqual(["Dados do prestador de serviço", "Dados do responsável financeiro", "Quem assina", "Vínculos", "Revisão dos dados"]);
  });
  it("documento antigo e funções", () => {
    expect(F.documentoAntigo({ documento: "RG 12345" })).toBe("RG 12345");
    expect(F.documentoAntigo({ documento: "529.982.247-25" })).toBe("");
    expect(F.validarFuncao("Vidraceiro", FUNCOES)).toBe("");
    expect(F.validarFuncao("  ", FUNCOES)).toMatch(/nome da função/);
    expect(F.validarFuncao("PÍNTOR", FUNCOES)).toMatch(/Já existe/);
  });
  it("separar e juntar: nenhum dado pessoal fica na parte aberta e nada se perde", () => {
    const bruto = { ...PF, contatoNome: "Pessoa Teste", email: "a@exemplo.test", chaveAntiga: { x: 1 } };
    const { aberto, pessoais } = F.separar(bruto);
    expect(JSON.stringify(aberto)).not.toMatch(/529\.982|99999-0000|exemplo\.test|Rua Teste/);
    expect(F.juntar(aberto, pessoais)).toMatchObject(bruto);
  });
});
