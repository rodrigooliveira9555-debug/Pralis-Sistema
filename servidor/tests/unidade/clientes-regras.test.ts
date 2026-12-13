import { describe, expect, it } from "vitest";
import {
  CARGOS_SUGERIDOS,
  Clientes as d,
  comPermissoesDeClientes,
  listaPermissoes,
  NUNCA_EM_POSTO,
  PERMISSOES_SEM_CARGO,
} from "@cicluz/shared";

// Regras do cliente portadas de dist/compras/dominio.js (gabarito: tests/compras-dominio.cjs :444-619), com as mudanças da
// P-71: CPF/CNPJ repetidos aceitos e nome + WhatsApp repetidos só avisam. Dados fictícios (CPF/CNPJ de exemplo, de ninguém).

const regras = {
  cpfValid: (v: string) =>
    /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(v) && v !== "111.111.111-11",
  cnpjValid: (v: string) =>
    v !== "11.222.333/0001-80" && /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(v),
};
const rg = { cpfValid: () => true, cnpjValid: () => true };

describe("clientes: listas, etapas e nome", () => {
  it("listas e etapas iguais ao JS", () => {
    expect(d.TIPOS_PESSOA_CLIENTE.map(([, n]) => n)).toEqual([
      "PF - Pessoa Física",
      "PJ - Pessoa Jurídica",
    ]);
    expect(d.TIPOS_CADASTRO_CLIENTE.map(([, n]) => n)).toEqual([
      "Simples",
      "Completo",
    ]);
    expect(d.etapasCliente("fisica", "simples")).toEqual([
      "Dados pessoais",
      "Revisão dos dados",
    ]);
    expect(d.etapasCliente("juridica", "simples")).toEqual([
      "Dados da empresa",
      "Revisão dos dados",
    ]);
    expect(d.etapasCliente("fisica", "simples", { semRevisao: true })).toEqual(
      [],
    );
    expect(d.etapasCliente("fisica", "completo")).toEqual([
      "Dados pessoais",
      "Endereço",
      "Informações complementares",
      "Revisão dos dados",
    ]);
    expect(d.etapasCliente("juridica", "completo")).toEqual([
      "Dados da empresa",
      "Dados do responsável financeiro",
      "Quem assina pela empresa",
      "Contrato",
      "Revisão dos dados",
    ]);
    expect(d.etapasCliente("fisica", "simples", { contratoPF: true })).toEqual([
      "Dados do cliente",
      "Contrato",
      "Revisão dos dados",
    ]);
    expect(
      d.etapasCliente("juridica", "completo", { semContrato: true }),
    ).toEqual([
      "Dados da empresa",
      "Dados do responsável financeiro",
      "Quem assina pela empresa",
      "Revisão dos dados",
    ]);
    expect(d.CLIENTE_MENSAL).toEqual({
      formaPagamento: "boleto",
      vencimentoDia: 10,
    });
    expect(
      d.RECORRENCIAS_CLIENTE.some(([x]) => x === "compra-mensal") &&
        !d.RECORRENCIAS_CONTRATO.some(
          ([x]) => (x as string) === "compra-mensal",
        ),
    ).toBe(true);
    expect(d.RECORRENCIAS_CLIENTE.at(-1)?.[0]).toBe("personalizado");
    expect(d.CHAVES_OBJETO_CONTRATO).toEqual([
      "produtoIds",
      "produtoGrupoIds",
      "despesaIds",
      "patrimonioIds",
      "patrimonioGrupoIds",
    ]);
    expect(d.REGIMES_TRIBUTARIOS.map(([x]) => x)).toEqual([
      "mei",
      "simples",
      "presumido",
      "real",
      "imune-isenta",
      "nao-informado",
    ]);
    expect(d.CARGOS_REPRESENTANTE).toHaveLength(13);
  });
  it("nome do cliente", () => {
    expect(d.nomeCliente({ tipoPessoa: "fisica", nome: " Ana Teste " })).toBe(
      "Ana Teste",
    );
    expect(
      d.nomeCliente({
        tipoPessoa: "juridica",
        razaoSocial: "Empresa Ltda",
        nomeFantasia: "Fantasia",
      }),
    ).toBe("Fantasia");
    expect(
      d.nomeCliente({ tipoPessoa: "juridica", razaoSocial: "Empresa Ltda" }),
    ).toBe("Empresa Ltda");
    expect(d.nomeCliente(null)).toBe("");
  });
  it("período mensal e término", () => {
    expect(d.periodoMensal(2026, 11)).toEqual({
      inicio: "2026-11-01",
      fim: "2026-11-30",
    });
    expect(d.periodoMensal(2026, 2)).toEqual({
      inicio: "2026-02-01",
      fim: "2026-02-28",
    });
    expect(d.periodoMensal(2028, 2)).toEqual({
      inicio: "2028-02-01",
      fim: "2028-02-29",
    });
    expect(d.periodoMensal(2026, 12)).toEqual({
      inicio: "2026-12-01",
      fim: "2026-12-31",
    });
    expect(d.resumoTermino({ tipo: "ocorrencias", ocorrencias: 3 })).toBe(
      "por 3 ocorrências",
    );
  });
});

describe("clientes: aniversário", () => {
  it("dia e mês; 29/02 vale; legado AAAA-MM e nascimento antigo", () => {
    expect(d.aniversarioRuim("02-29")).toBe("");
    expect(d.aniversarioRuim("02-30")).toMatch(/não tem dia 30/);
    expect(d.aniversarioRuim("13-01")).toMatch(/escolha um mês/);
    expect(d.aniversarioRuim("08-")).toMatch(/incompleto/);
    expect(d.aniversarioRuim("")).toBe("");
    expect(d.aniversarioRuim("1990-08")).toBe(""); // formato antigo (mês e ano) continua aceito
    expect(d.aniversarioRuim("1800-08")).toMatch(/inválido/);
    expect(d.aniversarioCliente({ nascimento: "1990-08-15" })).toBe("08-15");
    expect(
      d.aniversarioCliente({ nascimento: "1990-08-15", aniversario: "09-01" }),
    ).toBe("09-01");
    expect(d.aniversarioCliente({ nascimento: "1990-02-31" })).toBe("");
    expect(d.aniversarioCliente({ nascimento: "1992-02-29" })).toBe("02-29");
    expect(d.aniversarioCliente({})).toBe("");
  });
});

describe("clientes: validação por etapa (gabarito do JS, com a P-71)", () => {
  const ctx = {
    clientes: [
      {
        id: "x1",
        tipoPessoa: "fisica",
        cadastro: "completo",
        nome: "Outro Cliente",
        cpf: "111.444.777-35",
        whatsapp: "(31) 90000-0000",
      },
      {
        id: "x2",
        tipoPessoa: "juridica",
        cadastro: "simples",
        cnpj: "45.723.174/0001-10",
        razaoSocial: "Existente",
      },
    ],
  };
  const e = (c: d.ClienteRegra) => d.validarClienteEtapas(c, regras);
  const pfs = {
    id: "n1",
    tipoPessoa: "fisica",
    cadastro: "simples",
    nome: "Ana Teste",
    whatsapp: "(31) 98888-0000",
    email: "ana@exemplo.test",
    nascimento: "1990-08-15",
  };

  it("PF simples: nome, WhatsApp, e-mail e aniversário obrigatórios; sem CPF nem endereço", () => {
    expect(e(pfs)).toEqual([""]);
    expect(e({ ...pfs, nome: " " })[0]).toMatch(/nome completo/);
    expect(e({ ...pfs, whatsapp: "" })[0]).toMatch(/WhatsApp/);
    expect(e({ ...pfs, whatsapp: "12" })[0]).toMatch(/WhatsApp inválido/);
    expect(e({ ...pfs, email: "" })[0]).toMatch(/Informe o e-mail/);
    expect(e({ ...pfs, email: "sem-arroba" })[0]).toMatch(/E-mail inválido/);
    expect(e({ ...pfs, nascimento: "" })[0]).toMatch(/data de aniversário/);
    expect(e({ ...pfs, nascimento: "1990-02-31" })[0]).toMatch(
      /data de aniversário/,
    );
    expect(e({ ...pfs, nascimento: undefined, aniversario: "08-15" })[0]).toBe(
      "",
    );
    expect(e({ ...pfs, nascimento: undefined, aniversario: "02-29" })[0]).toBe(
      "",
    );
    expect(
      e({ ...pfs, nascimento: undefined, aniversario: "02-30" })[0],
    ).toMatch(/aniversário inválida/);
    expect(e({ ...pfs, nascimento: undefined, aniversario: "08-" })[0]).toMatch(
      /aniversário inválida/,
    );
    expect(
      e({ ...pfs, nascimento: undefined, aniversario: "1990-08" })[0],
    ).toMatch(/aniversário inválida/); // AAAA-MM não serve como aniversário do cliente
  });

  it("P-71 (9): nome + WhatsApp repetidos na PF simples só avisam e a validação passa", () => {
    const repetido = {
      ...pfs,
      nome: "outro cliente",
      whatsapp: "(31) 90000-0000",
    };
    expect(e(repetido)).toEqual([""]);
    expect(d.avisosCliente(repetido, ctx)).toEqual([d.AVISO_NOME_WHATSAPP]);
    expect(
      d.avisosCliente({ ...repetido, nome: "Outro Clíente" }, ctx),
    ).toEqual([d.AVISO_NOME_WHATSAPP]); // sem acento, sem maiúsculas
    expect(
      d.avisosCliente(
        {
          ...pfs,
          id: "x1",
          nome: "Outro Cliente",
          whatsapp: "(31) 90000-0000",
        },
        ctx,
      ),
    ).toEqual([]); // o próprio registro não conta
    expect(d.avisosCliente({ ...repetido, cadastro: "completo" }, ctx)).toEqual(
      [],
    ); // como no JS, só na PF simples
    expect(
      d.avisosCliente({ ...repetido, whatsapp: "(31) 90000-0001" }, ctx),
    ).toEqual([]);
    expect(d.avisosCliente(pfs, ctx)).toEqual([]);
  });

  const pfc = {
    ...pfs,
    cadastro: "completo",
    cpf: "529.982.247-25",
    endereco: {
      cep: "30130-000",
      logradouro: "Rua A",
      numero: "1",
      complemento: "Casa",
      bairro: "Centro",
      cidade: "Cidade",
      uf: "MG",
    },
  };
  it("PF completo: CPF válido; endereço opcional, completo se informado", () => {
    expect(e(pfc)).toEqual(["", "", "", ""]);
    expect(e({ ...pfc, cpf: "" })[0]).toMatch(/CPF válido/);
    expect(e({ ...pfc, cpf: "111.111.111-11" })[0]).toMatch(/CPF válido/);
    expect(e({ ...pfc, endereco: undefined })).toEqual(["", "", "", ""]);
    expect(e({ ...pfc, endereco: { cep: "123" } })[1]).toMatch(/CEP/);
    expect(e({ ...pfc, endereco: { uf: "minas" } })[1]).toMatch(/UF/);
  });

  it("P-71 (2): aceita CPF repetido (outro cliente com o mesmo CPF)", () => {
    expect(e({ ...pfc, cpf: "111.444.777-35" })).toEqual(["", "", "", ""]);
    // Com o conferidor real de CPF, também.
    expect(d.validarClienteEtapas({ ...pfc, cpf: "111.444.777-35" })).toEqual([
      "",
      "",
      "",
      "",
    ]);
    expect(d.avisosCliente({ ...pfc, cpf: "111.444.777-35" }, ctx)).toEqual([]);
  });

  const pjs = {
    id: "n2",
    tipoPessoa: "juridica",
    cadastro: "simples",
    cnpj: "11.222.333/0001-81",
    razaoSocial: "Empresa Alfa Ltda",
    whatsapp: "(31) 3333-4444",
  };
  it("PJ simples: CNPJ válido, razão social e WhatsApp; fantasia e e-mail opcionais", () => {
    expect(e(pjs)).toEqual([""]);
    expect(e({ ...pjs, cnpj: "11.222.333/0001-80" })[0]).toMatch(/CNPJ válido/);
    expect(e({ ...pjs, razaoSocial: "" })[0]).toMatch(/razão social/);
    expect(e({ ...pjs, whatsapp: "" })[0]).toMatch(/WhatsApp/);
    expect(e({ ...pjs, email: "x@" })[0]).toMatch(/E-mail inválido/);
    expect(e({ ...pjs, nome: "", cpf: "" })).toEqual([""]);
    expect(d.validarCliente(pjs, regras)).toBe("");
    expect(d.validarCliente({ ...pjs, razaoSocial: "" }, regras)).toMatch(
      /razão social/,
    );
  });

  it("P-71 (2): aceita CNPJ repetido (outro cliente com o mesmo CNPJ)", () => {
    expect(e({ ...pjs, cnpj: "45.723.174/0001-10" })).toEqual([""]);
    expect(
      d.validarClienteEtapas({ ...pjs, cnpj: "45.723.174/0001-10" }),
    ).toEqual([""]);
  });

  it("endereço nos simples: completo se informado, vazio vale", () => {
    const pfS = {
      tipoPessoa: "fisica",
      cadastro: "simples",
      nome: "A",
      whatsapp: "(31) 98888-0000",
      email: "a@b.co",
      nascimento: "1990-01-01",
    };
    expect(
      d.validarCliente(
        { ...pfS, endereco: { cep: "30130-010", uf: "MG" } },
        rg,
      ),
    ).toMatch(
      /endereço completo .falta rua, número, complemento, bairro, cidade./,
    );
    expect(
      d.validarCliente(
        {
          ...pfS,
          endereco: {
            cep: "30130-010",
            logradouro: "Rua A",
            numero: "1",
            complemento: "Casa",
            bairro: "Centro",
            cidade: "Cidade",
            uf: "MG",
          },
        },
        rg,
      ),
    ).toBe("");
    expect(d.validarCliente({ ...pfS }, rg)).toBe("");
    expect(d.validarCliente({ ...pfS, endereco: { cep: "123" } }, rg)).toMatch(
      /CEP deve ter 8/,
    );
    expect(
      d.validarCliente({ ...pfS, endereco: { cep: "", uf: "mg" } }, rg),
    ).toMatch(/UF inválida/);
    const pjS = {
      tipoPessoa: "juridica",
      cadastro: "simples",
      cnpj: "11.222.333/0001-81",
      razaoSocial: "X",
      whatsapp: "(31) 98888-0000",
    };
    expect(
      d.validarCliente({ ...pjS, endereco: { cep: "30130010" } }, rg),
    ).toMatch(/endereço completo/);
    expect(d.validarCliente({ ...pjS, endereco: { cep: "1234" } }, rg)).toMatch(
      /CEP deve ter 8/,
    );
  });

  it("PJ completo: quatro etapas sem contrato, cinco com contrato", () => {
    const pjOk = {
      ...pjs,
      cadastro: "completo",
      regimeTributario: "simples",
      contatoAniversario: "02-29",
      financeiro: {
        nome: "Fin",
        whatsapp: "(31) 99999-0000",
        email: "fin@exemplo.test",
      },
      representante: { nome: "Rep", cargo: "diretor-geral" },
      contrato: {
        tem: true,
        formaPagamento: "boleto",
        recorrencia: "mes",
        valorCentavos: 250000,
        salarioMinimo: { ativo: true, percentual: 150 },
      },
      contatoNome: "Responsavel Teste",
      email: "financeiro@exemplo.test",
      nomeFantasia: "Fantasia Teste",
      endereco: {
        cep: "30130-000",
        logradouro: "Rua Teste",
        numero: "10",
        complemento: "Sala 1",
        bairro: "Centro",
        cidade: "Cidade Teste",
        uf: "MG",
      },
    };
    expect(e(pjOk)).toEqual(["", "", "", ""]);
    expect(e({ ...pjOk, nomeFantasia: "" })[0]).toMatch(/nome fantasia/);
    expect(e({ ...pjOk, contatoNome: "" })[1]).toMatch(/nome do responsável/);
    expect(e({ ...pjOk, email: "" })[1]).toMatch(/Informe o e-mail/);
    expect(e({ ...pjOk, whatsapp: "" })[1]).toMatch(/WhatsApp/);
    expect(e({ ...pjOk, contatoAniversario: "" })[1]).toMatch(
      /aniversário do responsável/,
    );
    expect(e({ ...pjOk, regimeTributario: "" })[0]).toMatch(
      /regime tributário/,
    );
    expect(
      e({ ...pjOk, endereco: { ...pjOk.endereco, numero: "" } })[0],
    ).toMatch(/número/);
    expect(e({ ...pjOk, endereco: { ...pjOk.endereco, uf: "" } })[0]).toMatch(
      /UF/,
    );
    expect(
      e({ ...pjOk, endereco: { ...pjOk.endereco, complemento: "" } })[0],
    ).toMatch(/complemento/);
    expect(e({ ...pjOk, regimeTributario: "xx" })[0]).toMatch(/Regime/);
    expect(e({ ...pjOk, contatoAniversario: "02-30" })[1]).toMatch(
      /Aniversário do responsável/,
    );
    expect(
      e({ ...pjOk, financeiro: { mesmo: false, whatsapp: "1" } })[1],
    ).toMatch(/WhatsApp do financeiro/);
    expect(
      e({
        ...pjOk,
        contrato: {
          tem: true,
          temDocumento: true,
          recorrencia: "personalizado",
        },
      })[3],
    ).toMatch(/recorrência personalizada/i);
    expect(
      e({
        ...pjOk,
        contrato: {
          tem: true,
          temDocumento: true,
          salarioMinimo: { ativo: true, percentual: 0 },
        },
      })[3],
    ).toMatch(/percentual do salário mínimo/);
    expect(e({ ...pjOk, contrato: { tem: false, valorCentavos: -1 } })).toEqual(
      ["", "", "", ""],
    );
    expect(
      e({ ...pjOk, contrato: { tem: true, recorrencia: "personalizado" } }),
    ).toEqual(["", "", "", ""]);
    expect(e({ ...pjOk, contrato: { tem: true, temDocumento: true } })).toEqual(
      ["", "", "", "", ""],
    );
    expect(e({ ...pjOk, representante: { cargo: "chefe" } })[2]).toMatch(
      /Cargo do representante/,
    );
    expect(e({ ...pjOk, representante: { whatsapp: "1" } })[2]).toMatch(
      /WhatsApp do representante/,
    );
  });
});

describe("clientes: contrato", () => {
  it("financeiro do contrato", () => {
    expect(d.validarContratoFinanceiro(null)).toBe("");
    expect(d.validarContratoFinanceiro({ tem: false, valorCentavos: -9 })).toBe(
      "",
    );
    expect(
      d.validarContratoFinanceiro({ tem: true, formaPagamento: "cheque" }),
    ).toMatch(/Forma de pagamento/);
    expect(
      d.validarContratoFinanceiro({
        tem: true,
        recorrencia: "compra-mensal",
        terminoMensal: { tipo: "nunca" },
      }),
    ).toBe("");
    expect(
      d.validarContratoFinanceiro({
        tem: true,
        recorrencia: "compra-mensal",
        terminoMensal: { tipo: "data", data: "" },
      }),
    ).toMatch(/data de término/);
    expect(
      d.validarContratoFinanceiro({ tem: true, recorrencia: "compra-mensal" }),
    ).toMatch(/termina/);
    expect(
      d.validarContratoFinanceiro({
        tem: true,
        clienteMensal: true,
        formaPagamento: "boleto",
        vencimentoDia: 10,
      }),
    ).toBe("");
    expect(
      d.validarContratoFinanceiro({
        tem: true,
        clienteMensal: true,
        formaPagamento: "dinheiro",
      }),
    ).toMatch(/boleto/);
    expect(
      d.validarContratoFinanceiro({
        tem: true,
        inicio: "2026-12-01",
        fim: "2026-11-30",
      }),
    ).toMatch(/antes do início/);
    expect(
      d.validarContratoFinanceiro({
        tem: true,
        reajuste: "percentual",
        reajustePercentual: 0,
      }),
    ).toMatch(/percentual do reajuste/);
    expect(
      d.validarContratoFinanceiro({
        tem: true,
        reajuste: "percentual",
        reajustePercentual: 100,
      }),
    ).toBe("");
    expect(
      d.validarContratoFinanceiro({ tem: true, valorCentavos: 10.5 }),
    ).toMatch(/Valor do contrato inválido/);
  });
  it("documento do contrato: objeto e campos adicionais", () => {
    expect(
      d.validarContratoDocumento({
        objeto: {
          produtoIds: ["p1", "p2"],
          despesaIds: ["g1|s1"],
          patrimonioIds: [],
        },
      }),
    ).toBe("");
    expect(d.validarContratoDocumento({})).toBe("");
    expect(
      d.validarContratoDocumento({ objeto: { produtoIds: ["p1", "p1"] } }),
    ).toMatch(/Objeto do contrato inválido/);
    expect(
      d.validarContratoDocumento({ objeto: { patrimonioIds: [""] } }),
    ).toMatch(/Objeto do contrato inválido/);
    expect(d.validarContratoDocumento({ objeto: ["p1"] })).toMatch(
      /Objeto do contrato inválido/,
    );
    expect(
      d.validarContratoDocumento({
        objeto: {
          produtoGrupoIds: ["g1", "g1|s1"],
          patrimonioGrupoIds: ["maquina"],
        },
      }),
    ).toBe("");
    expect(
      d.validarContratoDocumento({ objeto: { produtoGrupoIds: ["g1", "g1"] } }),
    ).toMatch(/Objeto do contrato inválido/);
    expect(
      d.validarContratoDocumento({
        atividadesIncluidas: [{ id: "1", texto: "A" }],
        atividadesExcluidas: [{ id: "2", texto: "a" }],
      }),
    ).toMatch(/ao mesmo tempo/);
    expect(
      d.validarContratoDocumento({
        camposAdicionaisDef: [{ id: "c2", rotulo: "Quando", tipo: "data" }],
        camposAdicionais: { c2: "amanhã" },
      }),
    ).toMatch(/data/);
    expect(
      d.validarContratoDocumento({
        camposAdicionaisDef: [{ id: "c3", rotulo: "Taxa", tipo: "moeda" }],
        camposAdicionais: { c3: 12.5 },
      }),
    ).toMatch(/valor em reais/);
    expect(
      d.validarAtividadesContrato(
        [
          { id: "1", texto: "A" },
          { id: "2", texto: "a" },
        ],
        [],
      ),
    ).toMatch(/repetida/);
    expect(d.validarAtividadesContrato([{ id: "1", texto: "" }], [])).toMatch(
      /sem texto/,
    );
  });
  it("papel e faltas do contrato do cliente; a empresa contratada nunca é preenchida sozinha", () => {
    expect(d.papelContrato("cliente")).toEqual({
      tem: "temDocumento",
      empresa: "contratadaEmpresaId",
    });
    expect(d.papelContrato("fornecedor")).toEqual({
      tem: "tem",
      empresa: "contratanteEmpresaId",
    });
    const cliCt = {
      razaoSocial: "Empresa Teste Ltda",
      cnpj: "11.222.333/0001-81",
      contrato: {
        tem: true,
        temDocumento: true,
        contratadaEmpresaId: "e1",
        atividadesIncluidas: [{ id: "a1", texto: "Entrega diária" }],
        inicio: "2026-11-18",
      },
    };
    expect(d.faltasDoContrato(cliCt, "cliente")).toEqual([]);
    expect(
      d.faltasDoContrato({ ...cliCt, contrato: { tem: true } }, "cliente"),
    ).toHaveLength(1);
    expect(
      d.faltasDoContrato(
        { ...cliCt, contrato: { ...cliCt.contrato, contratadaEmpresaId: "" } },
        "cliente",
      ),
    ).toEqual(["empresa contratada"]);
    expect(
      d.faltasDoContrato({ ...cliCt, cnpj: "", razaoSocial: "" }, "cliente"),
    ).toEqual(["razão social do cliente", "CNPJ do cliente"]);
    expect(
      d.faltasDoContrato(
        {
          tipoPessoa: "fisica",
          nome: "",
          cpf: "",
          contrato: {
            temDocumento: true,
            contratadaEmpresaId: "e1",
            atividadesIncluidas: [{ id: "a", texto: "Entrega" }],
            inicio: "2026-11-18",
          },
        },
        "cliente",
      ),
    ).toEqual(["nome do cliente", "CPF do cliente"]);
    const obrig = {
      ...cliCt,
      contrato: {
        ...cliCt.contrato,
        camposAdicionaisDef: [
          { id: "c1", rotulo: "Local", tipo: "texto", obrigatorio: true },
        ],
        camposAdicionais: {},
      },
    };
    expect(d.faltasDoContrato(obrig, "cliente")).toEqual(['campo "Local"']);
  });
});

describe("clientes: responsáveis (assinante e cliente PF com contrato)", () => {
  const end = {
    cep: "30130-000",
    logradouro: "Rua A",
    numero: "1",
    complemento: "Casa",
    bairro: "Centro",
    cidade: "Cidade",
    uf: "MG",
  };
  it("validarResponsaveis igual ao de Dados da Empresa", () => {
    expect(d.validarResponsaveis({ responsaveis: [] })).toBe("");
    expect(
      d.validarResponsaveis({
        responsaveisDaMatriz: true,
        responsaveis: [{ whatsapp: "1" }],
      }),
    ).toBe("");
    expect(
      d.validarResponsaveis({ responsaveis: [{ whatsapp: "(31) 9999" }] }),
    ).toMatch(/WhatsApp do responsável 1 inválido/);
    expect(
      d.validarResponsaveis({ responsaveis: [{ email: "a b@c.d" }] }),
    ).toMatch(/E-mail do responsável 1/);
    expect(
      d.validarResponsaveis({ responsaveis: [{ email: "a@cd" }] }),
    ).toMatch(/E-mail/);
    expect(
      d.validarResponsaveis({ responsaveis: [{ cargo: "chefe" }] }),
    ).toMatch(/Cargo do responsável 1/);
    expect(
      d.validarResponsaveis({ responsaveis: [{ cpf: "529.982.247-26" }] }),
    ).toMatch(/CPF do responsável 1/);
    expect(
      d.validarResponsaveis({ responsaveis: [{ cpf: "529.982.247-25" }] }),
    ).toBe("");
    expect(
      d.validarResponsaveis({ responsaveis: [{ estadoCivil: "noivo" }] }),
    ).toMatch(/Estado civil/);
    expect(
      d.validarResponsaveis({ responsaveis: [{ endereco: { cep: "123" } }] }),
    ).toMatch(/CEP do responsável 1/);
    expect(
      d.validarResponsaveis({ responsaveis: [{ nome: "Fulano Teste" }] }),
    ).toMatch(/Endereço do responsável 1: falta CEP, rua/);
    expect(
      d.validarResponsaveis({
        responsaveis: [{ nome: "Fulano Teste", endereco: end }],
      }),
    ).toBe("");
    const rep = {
      precisa: true,
      motivo: "menor-16",
      representantes: [{ nome: "Mae Teste", vinculo: "mae", endereco: end }],
    };
    expect(
      d.validarResponsaveis({
        responsaveis: [{ nome: "Fulano", endereco: end, representacao: rep }],
      }),
    ).toBe("");
    expect(
      d.validarResponsaveis({
        responsaveis: [{ representacao: { ...rep, motivo: "x" } }],
      }),
    ).toMatch(/motivo da representação/);
    expect(
      d.validarResponsaveis({
        responsaveis: [
          { representacao: { ...rep, representantes: [{ nome: " " }] } },
        ],
      }),
    ).toMatch(/nome do representante legal/);
    expect(
      d.validarResponsaveis({
        responsaveis: [
          {
            representacao: {
              ...rep,
              representantes: [{ nome: "M", vinculo: "avo", endereco: end }],
            },
          },
        ],
      }),
    ).toMatch(/Vínculo/);
    expect(
      d.validarResponsaveis({
        responsaveis: [
          {
            representacao: {
              ...rep,
              representantes: [{ nome: "M", endereco: { cep: "30130-000" } }],
            },
          },
        ],
      }),
    ).toMatch(/Endereço do representante do responsável 1: falta rua/);
    expect(
      d.validarResponsaveis({
        responsaveis: [
          {
            representacao: {
              ...rep,
              representantes: [
                { nome: "M", cpf: "111.111.111-11", endereco: end },
              ],
            },
          },
        ],
      }),
    ).toMatch(/CPF do representante/);
  });
  it("lerResponsavel apara, põe e-mail em minúsculas e tira representante vazio", () => {
    const r = d.lerResponsavel({
      nome: " Ana ",
      email: " ANA@Exemplo.TEST ",
      representacao: {
        precisa: true,
        motivo: "espolio",
        representantes: [{ nome: "" }, { nome: " Inv ", email: "X@Y.Z" }],
      },
    });
    expect(r.nome).toBe("Ana");
    expect(r.email).toBe("ana@exemplo.test");
    expect(r.representacao.representantes).toHaveLength(1);
    expect(r.representacao.representantes[0]?.email).toBe("x@y.z");
    expect(
      d.lerResponsavel({ representacao: { precisa: false, motivo: "espolio" } })
        .representacao,
    ).toEqual({ precisa: false, motivo: "", representantes: [] });
  });
  it("conferirClienteEtapas: com contrato, o assinante (PJ) e o próprio cliente (PF) passam pelas regras de Dados da Empresa", () => {
    const pj = {
      id: "n3",
      tipoPessoa: "juridica",
      cadastro: "completo",
      cnpj: "11.222.333/0001-81",
      razaoSocial: "Empresa Alfa Ltda",
      nomeFantasia: "Alfa",
      regimeTributario: "simples",
      whatsapp: "(31) 3333-4444",
      email: "fin@exemplo.test",
      contatoNome: "Resp",
      contatoAniversario: "05-10",
      endereco: end,
      representante: {
        nome: "Assinante Teste",
        cargoEmpresa: "proprietario",
        cpf: "529.982.247-26",
      },
      contrato: { temDocumento: true },
    };
    expect(d.conferirClienteEtapas(pj)[2]).toBe("CPF do assinante inválido.");
    expect(
      d.conferirClienteEtapas({
        ...pj,
        representante: { ...pj.representante, cpf: "529.982.247-25" },
      })[2],
    ).toMatch(/Endereço do assinante: falta CEP/);
    expect(
      d.conferirClienteEtapas({
        ...pj,
        representante: {
          ...pj.representante,
          cpf: "529.982.247-25",
          endereco: end,
        },
      }),
    ).toEqual(["", "", "", "", ""]);
    expect(
      d.conferirClienteEtapas({ ...pj, contrato: { temDocumento: false } }),
    ).toEqual(["", "", "", ""]); // sem contrato, o assinante curto não passa pelo bloco completo
    const pf = {
      id: "n4",
      tipoPessoa: "fisica",
      cadastro: "simples",
      nome: "Ana Teste",
      whatsapp: "(31) 98888-0000",
      email: "ana@exemplo.test",
      aniversario: "08-15",
      contrato: { temDocumento: true },
    };
    expect(d.conferirClienteEtapas(pf)[0]).toMatch(
      /Endereço do cliente: falta CEP/,
    );
    expect(
      d.conferirClienteEtapas({ ...pf, endereco: end, estadoCivil: "casado" }),
    ).toEqual(["", "", ""]);
    expect(
      d.conferirClienteEtapas({
        ...pf,
        endereco: end,
        cpf: "111.111.111-11",
      })[0],
    ).toBe("CPF do cliente inválido.");
    expect(d.conferirCliente({ ...pf, endereco: end })).toBe("");
  });
});

describe("clientes: dinheiro e percentual na borda", () => {
  it("salário mínimo: percentual → valor com Math.round igual ao JS, valor → percentual com 2 casas", () => {
    expect(d.valorDoPercentualDoMinimo(151800, 150)).toBe(227700);
    expect(d.valorDoPercentualDoMinimo(151800, 33.33)).toBe(
      Math.round((151800 * 33.33) / 100),
    );
    expect(d.valorDoPercentualDoMinimo(101, 50)).toBe(51); // 50,5 centavos → 51 (Math.round, meio para cima)
    expect(d.valorDoPercentualDoMinimo(0, 10)).toBeNull();
    expect(d.valorDoPercentualDoMinimo(151800, 0)).toBeNull();
    expect(d.valorDoPercentualDoMinimo(1518.5, 10)).toBeNull();
    expect(d.percentualDoValorSobreMinimo(227700, 151800)).toBe(150);
    expect(d.percentualDoValorSobreMinimo(1, 3)).toBe(33.33);
    expect(d.percentualDoValorSobreMinimo(0, 151800)).toBeNull();
  });
  it("centavos: inteiro, ≥ 0 e com teto", () => {
    expect(d.centavosSchema.safeParse(0).success).toBe(true);
    expect(d.centavosSchema.safeParse(d.TETO_CENTAVOS).success).toBe(true);
    expect(d.centavosSchema.safeParse(d.TETO_CENTAVOS + 1).success).toBe(false);
    expect(d.centavosSchema.safeParse(-1).success).toBe(false);
    expect(d.centavosSchema.safeParse(10.5).success).toBe(false);
    expect(d.centavosSchema.safeParse("100").success).toBe(false);
  });
  it("percentual: no máximo 2 casas, recusado (nunca arredondado)", () => {
    expect(d.percentualSchema.safeParse(12.34).data).toBe(12.34);
    expect(d.percentualSchema.safeParse(0.29).success).toBe(true);
    expect(d.percentualSchema.safeParse(33.33).success).toBe(true);
    expect(d.percentualSchema.safeParse(12.345).success).toBe(false);
    expect(d.percentualSchema.safeParse(0.001).success).toBe(false);
    expect(d.percentualSchema.safeParse(-1).success).toBe(false);
    expect(d.percentualSchema.safeParse(d.TETO_PERCENTUAL).success).toBe(true);
    expect(d.percentualSchema.safeParse(d.TETO_PERCENTUAL + 0.01).success).toBe(
      false,
    );
    expect(d.percentualSchema.safeParse(Number.NaN).success).toBe(false);
  });
});

describe("clientes: esquema do registro", () => {
  const pfLegado = {
    id: "cl-1",
    tipoPessoa: "fisica",
    cadastro: "simples",
    situacao: "ativo",
    nome: "Ana Teste",
    whatsapp: "(31) 98888-0000",
    email: "ana@exemplo.test",
    nascimento: "1990-08-15",
    criadoEm: "2026-11-17T10:00:00.000Z",
    atualizadoEm: "2026-11-17T10:00:00.000Z",
  };
  it("aceita o registro antigo (nascimento, contrato.tem, financeiro.mesmo, PJ simples) e guarda os campos dos dois tipos", () => {
    expect(d.clienteRegistroSchema.safeParse(pfLegado).success).toBe(true);
    const pjAntigo = {
      id: "cl-2",
      tipoPessoa: "juridica",
      cadastro: "simples",
      cnpj: "11.222.333/0001-81",
      razaoSocial: "Empresa Alfa Ltda",
      nomeFantasia: "",
      whatsapp: "(31) 3333-4444",
      email: "",
    };
    const r = d.clienteRegistroSchema.safeParse(pjAntigo);
    expect(r.success).toBe(true);
    expect(r.data?.situacao).toBe("ativo"); // como o JS ao criar
    const misto = {
      ...pfLegado,
      tipoPessoa: "juridica",
      cadastro: "completo",
      cnpj: "11.222.333/0001-81",
      razaoSocial: "Alfa",
      financeiro: { mesmo: false, nome: "Fin", whatsapp: "", email: "" },
      representante: {
        mesmo: true,
        nome: "Rep",
        cargo: "diretor-geral",
        cargoEmpresa: "",
        aniversario: "05-10",
      },
      contrato: {
        tem: true,
        temDocumento: false,
        valorCentavos: 250000,
        salarioMinimo: { ativo: true, percentual: 150 },
        vencimentoDia: null,
        reajustePercentual: null,
        terminoMensal: null,
        recorrenciaPersonalizada: null,
      },
      historico: [
        {
          em: "2026-11-18T10:00:00.000Z",
          de: "fisica/simples",
          para: "juridica/completo",
        },
      ],
      statusCadastro: "recebido",
      origem: "link-teste",
    };
    expect(d.clienteRegistroSchema.safeParse(misto).success).toBe(true);
  });
  it("recusa chave desconhecida, centavos quebrados, percentual com 3 casas e texto longo", () => {
    expect(
      d.clienteRegistroSchema.safeParse({ ...pfLegado, apelido: "x" }).success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({
        ...pfLegado,
        contrato: { valorCentavos: 10.5 },
      }).success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({
        ...pfLegado,
        contrato: { valorCentavos: -1 },
      }).success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({
        ...pfLegado,
        contrato: { reajustePercentual: 1.234 },
      }).success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({
        ...pfLegado,
        contrato: { salarioMinimo: { ativo: true, percentual: 10.555 } },
      }).success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({
        ...pfLegado,
        contrato: { segredo: 1 },
      }).success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({ ...pfLegado, nome: "a".repeat(161) })
        .success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({ ...pfLegado, situacao: "excluido" })
        .success,
    ).toBe(false);
    expect(
      d.clienteRegistroSchema.safeParse({
        ...pfLegado,
        representante: { cargoEmpresa: "chefe" },
      }).success,
    ).toBe(false);
  });
});

describe("clientes: gravação por cima do registro (P-71, 15)", () => {
  it("a data de nascimento antiga nunca se perde quando o aniversário muda; trocar de tipo vai para o histórico", () => {
    const antigo = {
      id: "cl-1",
      tipoPessoa: "fisica",
      cadastro: "simples",
      nome: "Ana",
      nascimento: "1990-08-15",
      cnpj: "11.222.333/0001-81",
      criadoEm: "2026-11-17T10:00:00.000Z",
    };
    const novo = d.mesclarCliente(
      antigo,
      {
        tipoPessoa: "fisica",
        cadastro: "simples",
        nome: "Ana Teste",
        aniversario: "09-01",
        nascimento: undefined,
      },
      "2026-12-12T10:00:00.000Z",
    );
    expect(novo.nascimento).toBe("1990-08-15");
    expect(d.aniversarioCliente(novo)).toBe("09-01");
    expect(novo.cnpj).toBe("11.222.333/0001-81"); // campo do outro tipo fica guardado
    expect(novo.historico).toBeUndefined();
    expect(novo.atualizadoEm).toBe("2026-12-12T10:00:00.000Z");
    const virouPj = d.mesclarCliente(
      novo,
      { tipoPessoa: "juridica", cadastro: "completo" },
      "2026-12-12T11:00:00.000Z",
    );
    expect(virouPj.historico).toEqual([
      {
        em: "2026-12-12T11:00:00.000Z",
        de: "fisica/simples",
        para: "juridica/completo",
      },
    ]);
    expect(virouPj.nome).toBe("Ana Teste");
  });
});

describe("clientes: permissões (P-71, 10)", () => {
  it("regra de Compras para clientes, conta de antes sem acesso e posto sem CPF", () => {
    expect(comPermissoesDeClientes(["compras_visualizar"])).toEqual([
      "compras_visualizar",
      "clientes_visualizar",
    ]);
    expect(comPermissoesDeClientes(["compras_cotar"])).toEqual([
      "compras_cotar",
      "clientes_visualizar",
      "clientes_cadastrar",
    ]);
    expect(comPermissoesDeClientes(["caixa_operar"])).toEqual(["caixa_operar"]);
    expect(PERMISSOES_SEM_CARGO).not.toContain("clientes_visualizar");
    expect(PERMISSOES_SEM_CARGO).not.toContain("clientes_cadastrar");
    expect(NUNCA_EM_POSTO).toContain("clientes_cadastrar");
    const posto = listaPermissoes({
      papel: "usuario",
      legado: false,
      posto: true,
      cargos: [
        {
          nome: "Compras",
          permissoes: ["clientes_visualizar", "clientes_cadastrar"],
        },
      ],
      excecoes: {},
    });
    expect(posto).toEqual(["clientes_visualizar"]);
    const compras = CARGOS_SUGERIDOS.find(
      (c) => c.nome === "Compras",
    )!.permissoes;
    expect(compras).toEqual(
      expect.arrayContaining(["clientes_visualizar", "clientes_cadastrar"]),
    );
    expect(
      CARGOS_SUGERIDOS.find((c) => c.nome === "Caixa")!.permissoes,
    ).not.toContain("clientes_visualizar");
  });
});

describe("clientes: dados pessoais (Rodrigo, 13/12/2026)", () => {
  const pfc = {
    id: "p1",
    tipoPessoa: "fisica",
    cadastro: "completo",
    nome: "Ana Teste",
    cpf: "529.982.247-25",
    whatsapp: "(31) 98888-0000",
    email: "",
    endereco: { cep: "30130-000" },
    contrato: { tem: false },
  };
  const pj = {
    id: "j1",
    tipoPessoa: "juridica",
    cadastro: "simples",
    cnpj: "11.222.333/0001-81",
    razaoSocial: "Fulano 52998224725",
    nomeFantasia: "Alfa",
    endereco: { cep: "30130-000" },
  };
  it("tira os campos pessoais e lista só os que têm valor; endereço da PJ fica aberto", () => {
    const { cliente, ocultos } = d.ocultarDadosPessoais(pfc);
    expect(cliente).toEqual({
      id: "p1",
      tipoPessoa: "fisica",
      cadastro: "completo",
      nome: "Ana Teste",
      contrato: { tem: false },
    });
    expect(ocultos).toEqual(["cpf", "whatsapp", "endereco"]);
    const j = d.ocultarDadosPessoais(pj);
    expect(j.cliente).toEqual({
      id: "j1",
      tipoPessoa: "juridica",
      cadastro: "simples",
      cnpj: "11.222.333/0001-81",
      nomeFantasia: "Alfa",
      endereco: { cep: "30130-000" },
    });
    expect(j.ocultos).toEqual(["razaoSocial"]);
  });
  it("campo pessoal enviado conta mesmo vazio; os guardados voltam ao registro sem sobrescrever o enviado", () => {
    expect(
      d.camposPessoaisEnviados({ tipoPessoa: "fisica", nome: "A", cpf: "" }),
    ).toEqual(["cpf"]);
    expect(
      d.camposPessoaisEnviados({ tipoPessoa: "fisica", nome: "A" }),
    ).toEqual([]);
    expect(
      d.devolverDadosPessoais(
        { id: "p1", nome: "B", situacao: "inativo" },
        pfc,
      ),
    ).toEqual({
      id: "p1",
      nome: "B",
      situacao: "inativo",
      cpf: pfc.cpf,
      whatsapp: pfc.whatsapp,
      email: "",
      endereco: pfc.endereco,
    });
  });
  it("nome da lista nunca usa a razão social", () => {
    expect(d.nomeDeExibicao(pj)).toBe("Alfa");
    expect(d.nomeDeExibicao({ ...pj, nomeFantasia: "" })).toBe(
      "11.222.333/0001-81",
    );
    expect(d.nomeDeExibicao(pfc)).toBe("Ana Teste");
  });
});
