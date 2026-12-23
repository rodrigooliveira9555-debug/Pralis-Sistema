import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Empresa as E, Paises, empresaEnvioSchema } from "@cicluz/shared";

// Dados da Empresa (migração para React, 22/12/2026): as regras de dist/acessos/empresa.js, com as mesmas mensagens; e a lista de países,
// fonte única da tela nova e do site antigo (cópia gerada dist/compras/paises.js). Dados fictícios.
const ENDERECO = { cep: "01001-000", logradouro: "Rua Teste", numero: "10", complemento: "Sala 1", bairro: "Centro", cidade: "São Paulo", uf: "SP" };
const base = (): ReturnType<typeof E.empresaDe> => ({
  ...E.empresaDe({ id: "emp-1", vinculo: "matriz", cnpj: "11.222.333/0001-81", razaoSocial: "Padaria Teste Ltda", nomeFantasia: "Padaria Teste", regimeTributario: "simples", endereco: ENDERECO }),
  responsaveis: []
});

describe("Dados da Empresa: as regras de antes", () => {
  it("empresa e endereço obrigatórios, com o complemento", () => {
    expect(E.validarEmpresa(base())).toBe("");
    expect(E.validarEmpresa({ ...base(), vinculo: "" })).toBe("Selecione o tipo de vínculo.");
    expect(E.validarEmpresa({ ...base(), cnpj: "11.222.333/0001-00" })).toBe("Informe um CNPJ válido (14 dígitos).");
    expect(E.validarEmpresa({ ...base(), regimeTributario: "" })).toBe("Selecione o regime tributário.");
    expect(E.validarEmpresa({ ...base(), endereco: { ...ENDERECO, complemento: " " } })).toBe("Informe o complemento.");
  });
  it("os assinantes: o que vier preenchido é conferido, por etapa", () => {
    const r = { ...E.responsavelVazio("r1"), nome: "Pessoa Teste", whatsapp: "(31) 9999", endereco: ENDERECO };
    expect(E.validarEmpresaEtapas({ ...base(), responsaveis: [r] })).toEqual(["", "WhatsApp do responsável 1 inválido: informe o DDD e o número.", ""]);
    expect(E.validarEmpresaEtapas({ ...base(), responsaveis: [{ ...r, whatsapp: "", endereco: E.enderecoVazio() }] })[1]).toBe(
      "Endereço do responsável 1: falta CEP, rua, número, complemento, bairro, cidade, UF."
    );
  });
  it("a ficha única de antes vira a Matriz; o responsável único vira a lista", () => {
    const lista = E.empresasDoDocumento({ empresa: { cnpj: "11.222.333/0001-81", responsavel: { nome: "Pessoa Teste", cargo: "x" } } });
    expect(lista[0]).toMatchObject({ id: "emp-matriz", vinculo: "matriz" });
    const x = E.empresaDe(lista[0]!);
    expect(x.responsaveis).toHaveLength(1);
    expect(x.responsaveis[0]).toMatchObject({ nome: "Pessoa Teste", cargo: "" }); // cargo fora da lista some, como antes
  });
  it("excluir: a Matriz por último; empresa em contrato não sai", () => {
    const m = { id: "a", vinculo: "matriz" };
    expect(E.impedimentoDeExcluir(m, [m, { id: "b" }], { fornecedores: 0, clientes: 0 })).toMatch(/A Matriz só pode ser excluída depois das outras/);
    expect(E.impedimentoDeExcluir({ id: "b", vinculo: "filial" }, [m], { fornecedores: 2, clientes: 1 })).toBe(
      "Esta empresa está em 2 contratos de fornecedor e 1 contrato de cliente. Troque a empresa nesses contratos antes de excluir, ou deixe-a inativa."
    );
    expect(E.contratosDeFornecedor({ fornecedores: [{ contrato: { tem: true, contratanteEmpresaId: "b" } }, { contrato: { tem: false, contratanteEmpresaId: "b" } }] }, "b")).toBe(1);
  });
  it("separar e juntar: o documento fica com id, cargo e nome; nada se perde", () => {
    const r = E.normalizarResponsavel({ id: "r1", cargo: "procurador", nome: "Pessoa Teste", cpf: "529.982.247-25", rg: "1", endereco: ENDERECO });
    const { aberto, pessoais } = E.separar(r);
    expect(aberto).toEqual({ id: "r1", cargo: "procurador", nome: "Pessoa Teste" });
    expect(E.juntar(aberto, pessoais)).toEqual(r);
    expect(E.temDadoPessoal(aberto)).toBe(false);
    expect(E.temDadoPessoal(r)).toBe(true);
  });
  it("idade no dia de São Paulo", () => {
    expect(E.idadeEm("2010-12-23", "2026-12-22")).toBe(15);
    expect(E.idadeEm("2010-12-22", "2026-12-22")).toBe(16);
  });
  it("o envio: limites e o padrão dos campos que não vieram", () => {
    const e = empresaEnvioSchema.parse({ cnpj: "11.222.333/0001-81", responsaveis: [{ id: "r1", nome: "Pessoa Teste" }] });
    expect(e.situacao).toBe("ativo");
    expect(e.responsaveis[0]!.representacao).toEqual({ precisa: false, motivo: "", representantes: [] });
    expect(() => empresaEnvioSchema.parse({ responsaveis: [{ id: "", nome: "x" }] })).toThrow();
  });
});

describe("Países: o gentílico no gênero da pessoa", () => {
  it("o Brasil primeiro, o feminino pela regra e a nacionalidade de antes reconhecida", () => {
    expect(Paises.paises()[0]).toEqual({ codigo: "br", nome: "Brasil" });
    expect(Paises.nacionalidade("pt", "feminino")).toBe("portuguesa");
    expect(Paises.nacionalidade("pt", "outros")).toBe("de nacionalidade portuguesa");
    expect(Paises.nacionalidade("pt", "")).toBe("");
    expect(Paises.paisDoTexto("Brasileira")).toBe("br");
    expect(Paises.paisDoTexto("marciano")).toBeNull();
  });
});

it("Países: arquivo gerado para o site igual à fonte", () => {
  const script = fileURLToPath(new URL("../../scripts/gerar-regras-paises.mjs", import.meta.url));
  expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
});
