// Casos do contrato (dados FICTÍCIOS), usados para gerar o gabarito no site antigo (contrato-gerar-antigo.mjs) e para conferir a versão nova
// (telas-site/src/telas/contrato/documento.test.ts, que os lê do JSON). Cada caso é o registro inteiro, como o cadastro grava.
const ENDERECO = {
  cep: "01001-000",
  logradouro: "Rua Teste",
  numero: "10",
  complemento: "Sala 1",
  bairro: "Centro",
  cidade: "São Paulo",
  uf: "SP",
};
const ASSINANTE = {
  cpf: "529.982.247-25",
  rg: "1.234",
  rgOrgao: "SSP",
  nacionalidade: "brasileira",
  estadoCivil: "casado",
  profissao: "Empresária",
  endereco: ENDERECO,
};

export const EMPRESAS = [
  {
    id: "emp-matriz",
    vinculo: "matriz",
    situacao: "ativo",
    cnpj: "11.222.333/0001-81",
    razaoSocial: "Padaria Teste Ltda",
    nomeFantasia: "Padaria Teste",
    regimeTributario: "simples",
    endereco: ENDERECO,
    responsaveis: [
      { id: "r0", cargo: "gerente", nome: "  " },
      {
        id: "r1",
        cargo: "socio-proprietario",
        nome: "Pessoa Assinante Teste",
        ...ASSINANTE,
      },
    ],
  },
  {
    id: "emp-filial",
    vinculo: "filial",
    situacao: "ativo",
    cnpj: "",
    razaoSocial: "",
    nomeFantasia: "Filial Teste",
    endereco: {},
    responsaveis: [],
  },
];
export const HIERARQUIA = {
  vendas: [],
  mercadorias: [
    {
      id: "mer-t",
      name: "FARINHAS TESTE",
      active: true,
      children: [{ id: "mer-t1", name: "TRIGO DE TESTE", active: true }],
    },
  ],
  despesas: [
    {
      id: "des-t",
      name: "Limpeza Teste",
      active: true,
      children: [{ id: "des-t1", name: "Vidros", active: true }],
    },
  ],
  retiradas: [
    {
      id: "ret-t",
      name: "INVESTIMENTO TESTE",
      active: true,
      children: [{ id: "ret-t1", name: "FORNOS", active: true }],
    },
  ],
};
export const PRODUTOS = [
  {
    id: "p1",
    descricao: "Pão de Teste",
    status: "ativo",
    grupoId: "mer-t",
    subgrupoId: "mer-t1",
  },
];
export const BENS = [{ id: "b1", nome: "Forno de Teste" }];

const cheio = {
  valorCentavos: 123456,
  recorrencia: "mes",
  formaPagamento: "boleto",
  vencimentoData: "2026-02-10",
  inicio: "2026-01-10",
  fim: "2026-12-31",
  renovacao: "automatica",
  reajuste: "percentual",
  reajustePercentual: 4.5,
  rescisao: "Aviso de 30 dias.\nPor escrito.",
  observacoes: " Entregar pela porta lateral. ",
  atividadesIncluidas: [
    { id: "a", texto: "Entrega diária" },
    { id: "b", texto: "Troca de avaria" },
  ],
  atividadesExcluidas: [{ id: "c", texto: "Descarga noturna" }],
  modeloId: "mc1",
  modeloNome: "Fornecimento",
  modeloVersao: 2,
  clausulas: [
    { titulo: "Prazo", texto: "Doze meses." },
    { titulo: "", texto: "Foro da cidade." },
  ],
  camposAdicionaisDef: [
    { id: "x", rotulo: "Multa", tipo: "moeda" },
    { id: "y", rotulo: "Revisão", tipo: "data" },
    { id: "z", rotulo: "Local", tipo: "texto" },
    { id: "n", rotulo: "Lojas", tipo: "numero", obrigatorio: true },
  ],
  camposAdicionais: { x: 5000, y: "2026-06-01", z: "Loja Centro", n: "3" },
  objeto: {
    produtoGrupoIds: ["mer-t", "mer-t|mer-t1", "sumiu"],
    produtoIds: ["p1", "p-sumiu"],
    despesaIds: ["des-t", "des-t|des-t1", "sumiu"],
    patrimonioGrupoIds: ["ret-t", "ret-t|ret-t1", "equipamentos", "sumiu"],
    patrimonioIds: ["b1", "b-sumiu"],
  },
};
const minimo = {
  atividadesIncluidas: [{ id: "a", texto: "Entrega diária" }],
  inicio: "2026-01-10",
};
const doCliente = (c) => ({
  tem: true,
  temDocumento: true,
  contratadaEmpresaId: "emp-matriz",
  ...c,
});
const doFornecedor = (c) => ({
  tem: true,
  contratanteEmpresaId: "emp-matriz",
  ...c,
});
const rep = {
  nome: "Pessoa Cliente Teste",
  cargo: "financeiro",
  cargoEmpresa: "socio-proprietario",
  ...ASSINANTE,
};
const pj = {
  tipoPessoa: "juridica",
  cadastro: "completo",
  situacao: "ativo",
  cnpj: "11.444.777/0001-61",
  razaoSocial: "Cliente Teste Ltda",
  nomeFantasia: "Cliente Teste",
  endereco: ENDERECO,
  representante: rep,
};
const pf = {
  tipoPessoa: "fisica",
  cadastro: "simples",
  situacao: "ativo",
  nome: "Pessoa Física Teste",
  ...ASSINANTE,
  cpf: "390.533.447-05",
};
const forn = {
  tipoPessoa: "juridica",
  situacao: "ativo",
  nome: "Moinho Teste",
  razaoSocial: "Moinho Teste Ltda",
  documento: "11.444.777/0001-61",
  categorias: ["produto"],
  endereco: ENDERECO,
  representante: { ...rep, nome: "Pessoa Moinho Teste" },
};

export const CASOS = {
  "cliente PJ, contrato cheio": [
    "cliente",
    { ...pj, contrato: doCliente(cheio) },
  ],
  "cliente PJ, só o mínimo": [
    "cliente",
    { ...pj, contrato: doCliente(minimo) },
  ],
  "cliente PJ mensal, compra mensal, vencimento por dia": [
    "cliente",
    {
      ...pj,
      contrato: doCliente({
        ...minimo,
        clienteMensal: true,
        formaPagamento: "boleto",
        vencimentoDia: 10,
        recorrencia: "compra-mensal",
      }),
    },
  ],
  "cliente PJ, assinante só com o cargo antigo e sem endereço": [
    "cliente",
    {
      ...pj,
      endereco: {},
      representante: { nome: "Pessoa Teste", cargo: "financeiro" },
      contrato: doCliente(minimo),
    },
  ],
  "cliente PJ, empresa contratada sem razão social nem assinante": [
    "cliente",
    {
      ...pj,
      nomeFantasia: "Cliente Teste Ltda",
      contrato: doCliente({ ...minimo, contratadaEmpresaId: "emp-filial" }),
    },
  ],
  "cliente PJ sem CNPJ e sem empresa": [
    "cliente",
    {
      ...pj,
      cnpj: "",
      razaoSocial: "",
      nomeFantasia: "",
      contrato: doCliente({
        contratadaEmpresaId: "sumiu-nao",
        atividadesIncluidas: [],
        inicio: "",
      }),
    },
  ],
  "cliente PF, contrato cheio": [
    "cliente",
    { ...pf, contrato: doCliente(cheio) },
  ],
  "cliente PF, só o mínimo": [
    "cliente",
    { ...pf, contrato: doCliente(minimo) },
  ],
  "cliente PF sem CPF": [
    "cliente",
    { ...pf, cpf: "", contrato: doCliente(minimo) },
  ],
  "cliente sem contrato": [
    "cliente",
    { ...pj, contrato: { tem: true, temDocumento: false } },
  ],
  "fornecedor PJ de produto, contrato cheio": [
    "fornecedor",
    { ...forn, contrato: doFornecedor(cheio) },
  ],
  "fornecedor PJ de serviço, dinheiro na sexta, personalizado": [
    "fornecedor",
    {
      ...forn,
      categorias: ["servico"],
      contrato: doFornecedor({
        ...cheio,
        formaPagamento: "dinheiro",
        vencimentoData: "",
        diaPagamento: "sexta",
        recorrencia: "personalizado",
        recorrenciaPersonalizada: {
          intervalo: 2,
          unidade: "semana",
          diasSemana: [1],
          termina: { tipo: "nunca" },
        },
      }),
    },
  ],
  "fornecedor PF, reajuste pelo salário mínimo": [
    "fornecedor",
    {
      ...forn,
      tipoPessoa: "fisica",
      nome: "Pessoa Autônoma Teste",
      razaoSocial: "",
      documento: "390.533.447-05",
      categorias: ["servico"],
      contrato: doFornecedor({
        ...minimo,
        valorCentavos: 81050,
        salarioMinimo: { ativo: true, percentual: 50 },
        reajuste: "salario-minimo",
      }),
    },
  ],
  "fornecedor com campo obrigatório vazio": [
    "fornecedor",
    {
      ...forn,
      contrato: doFornecedor({
        ...minimo,
        camposAdicionaisDef: cheio.camposAdicionaisDef,
        camposAdicionais: {},
      }),
    },
  ],
};
