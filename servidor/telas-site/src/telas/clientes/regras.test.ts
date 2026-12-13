import { describe, expect, it } from "vitest";
import {
  comOcultos,
  daLista,
  etapaDoBloco,
  lerCliente,
  lerContrato,
  lerRepresentante,
  listaDaTela,
  OCULTO,
  secoesCliente,
  type Campos,
  type Cliente,
  type Formatos,
} from "./regras.ts";

// Só dados fictícios.
const f: Formatos = {
  data: (iso) => iso.split("-").reverse().join("/"),
  moeda: (v) => "R$ " + v.toFixed(2),
  aniversario: (v) => (v ? String(v) : ""),
  contratada: () => "Empresa Teste",
  enderecoTexto: () => "",
  CARGOS_EMPRESA: [["proprietario", "Proprietário"]],
  ESTADOS_CIVIS: [["solteiro", "Solteiro(a)"]],
};
const vazio: Campos = {
  nome: "",
  cpf: "",
  whatsapp: "",
  email: "",
  cnpj: "",
  razaoSocial: "",
  nomeFantasia: "",
  regimeTributario: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  contatoNome: "",
};

describe("lista", () => {
  it("a PJ do servidor mostra o nome fantasia; o que não veio fica Oculto", () => {
    const c = daLista({
      id: "c1",
      tipoPessoa: "juridica",
      cadastro: "completo",
      situacao: "ativo",
      nome: "Alfa Exemplo",
      email: null,
      emailOculto: true,
      whatsapp: null,
      whatsappOculto: true,
      temContrato: false,
      recebido: true,
      versao: 3,
    } as Parameters<typeof daLista>[0]);
    expect(c).toMatchObject({
      nomeFantasia: "Alfa Exemplo",
      email: "Oculto",
      whatsapp: "Oculto",
      doServidor: true,
      versao: 3,
      statusCadastro: "recebido",
    });
    expect(c.razaoSocial).toBeUndefined();
  });
  it("ativos primeiro, por nome, e a busca sem acento", () => {
    const todos: Cliente[] = [
      { id: "1", tipoPessoa: "fisica", nome: "Érica Exemplo", situacao: "inativo" },
      { id: "2", tipoPessoa: "fisica", nome: "Bruno Exemplo", situacao: "ativo" },
      { id: "3", tipoPessoa: "fisica", nome: "Ana Exemplo", situacao: "ativo" },
    ];
    expect(listaDaTela(todos, "").map((c) => c.id)).toEqual(["3", "2", "1"]);
    expect(listaDaTela(todos, "erica").map((c) => c.id)).toEqual(["1"]);
  });
  it("Oculto só na visualização: endereço e representante viram uma linha, representação e financeiro somem", () => {
    const x = comOcultos({ id: "1", tipoPessoa: "juridica" }, [
      "cpf",
      "endereco",
      "representante",
      "representacao",
      "financeiro",
    ]);
    expect(x["cpf"]).toBe(OCULTO);
    expect(x.endereco).toEqual({ logradouro: OCULTO });
    expect(x["representante"]).toEqual({ nome: OCULTO });
    expect("financeiro" in x).toBe(false);
  });
});

describe("revisão", () => {
  it("só os blocos com algo preenchido; Endereço da PJ volta à etapa 1", () => {
    const s = secoesCliente(
      { tipoPessoa: "juridica", cadastro: "simples", cnpj: "11.222.333/0001-81", situacao: "ativo" },
      f,
    );
    expect(s.map(([t]) => t)).toEqual(["Dados da empresa"]);
    expect(etapaDoBloco("juridica", "completo", false)["Endereço"]).toBe(0);
    expect(etapaDoBloco("fisica", "completo", false)["Endereço"]).toBe(1);
    expect(etapaDoBloco("fisica", "simples", true)["Contrato"]).toBe(1);
  });
  it("PJ em etapas: cobrança com cliente mensal e quem assina sem contrato", () => {
    const s = secoesCliente(
      {
        tipoPessoa: "juridica",
        cadastro: "completo",
        situacao: "ativo",
        contrato: { clienteMensal: true },
        representante: { nome: "Bia Exemplo", cargo: "financeiro" },
      },
      f,
    );
    const m = Object.fromEntries(s);
    expect(m["Informações de cobrança"]).toContainEqual(["Vencimento", "Todo dia 10"]);
    expect(m["Quem assina pela empresa"]).toEqual([
      ["Terá contrato", "Não"],
      ["Nome", "Bia Exemplo"],
      ["Cargo", "Financeiro"],
    ]);
  });
});

describe("o que se grava", () => {
  it("PF simples sem 'Preencher endereço' guarda o endereço que já estava", () => {
    const original: Cliente = {
      id: "1",
      tipoPessoa: "fisica",
      endereco: { cidade: "Cidade Exemplo" },
      nascimento: "1990-08-15",
    };
    const r = lerCliente({
      tipo: "fisica",
      cadastro: "simples",
      externo: false,
      situacaoAtiva: true,
      preencherEndereco: false,
      original,
      campos: { ...vazio, nome: "  Ana Exemplo ", whatsapp: "(31) 98888-0000" },
      aniversarioPF: "08-15",
      contatoAniversario: "",
      contratoPF: null,
      pj: null,
    });
    expect(r).toMatchObject({
      tipoPessoa: "fisica",
      cadastro: "simples",
      situacao: "ativo",
      nome: "Ana Exemplo",
      endereco: { cidade: "Cidade Exemplo" },
    });
    // Aniversário igual: a data de nascimento antiga continua (P-71, 15).
    expect(r.nascimento).toBe("1990-08-15");
    expect("cpf" in r).toBe(false);
  });
  it("link de cadastro não grava a situação", () => {
    const r = lerCliente({
      tipo: "juridica",
      cadastro: "simples",
      externo: true,
      situacaoAtiva: true,
      preencherEndereco: true,
      original: null,
      campos: { ...vazio, cnpj: "11.222.333/0001-81", uf: "MG" },
      aniversarioPF: "",
      contatoAniversario: "",
      contratoPF: null,
      pj: null,
    });
    expect("situacao" in r).toBe(false);
    expect(r.endereco).toMatchObject({ uf: "MG" });
  });
  it("cliente mensal: boleto e dia 10; deixou de ser mensal, o dia sai", () => {
    expect(lerContrato({}, {}, true)).toMatchObject({
      tem: true,
      clienteMensal: true,
      formaPagamento: "boleto",
      vencimentoDia: 10,
    });
    expect(lerContrato({ clienteMensal: true }, {}, false)).toMatchObject({
      clienteMensal: false,
      vencimentoDia: null,
    });
  });
  it("quem assina: sem contrato, o que estava guardado do completo fica", () => {
    const r = lerRepresentante({
      guardado: { cpf: "000.000.000-00", cargoEmpresa: "proprietario" },
      basico: { mesmo: false, nome: "Caio Exemplo", whatsapp: "", email: "" },
      completo: null,
      cargo: "outro",
      aniversario: "01-20",
    });
    expect(r).toMatchObject({
      cpf: "000.000.000-00",
      cargoEmpresa: "proprietario",
      nome: "Caio Exemplo",
      cargo: "outro",
      aniversario: "01-20",
    });
  });
});
