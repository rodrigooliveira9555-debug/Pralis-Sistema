import {
  ESCOLARIDADES,
  ESTADOS_CIVIS,
  NACIONALIDADES,
  PARENTESCOS,
  RACAS,
  SEXOS,
  SIM_NAO,
  UFS,
} from "@cicluz/shared/dp/completo-opcoes.ts";

// DES - Completo Colaborador C/Dependente em etapas (Marco, 15/12/2026: "trabalhar por etapa", no molde dos Exames e das Ocorrências).
// Os campos, as opções e os obrigatórios são os de sempre (os do contrato, servidor/shared/src/dp/completo.ts); a etapa 1 antiga
// (16 campos) virou duas. Cada campo tem o nome do contrato (name="pessoais.cpf"): a tela lê e escreve por ele.

export type TipoDoCampo = "texto" | "data" | "lista" | "telefone" | "email";
export type DefCampo = {
  chave: string;
  rotulo: string;
  tipo?: TipoDoCampo;
  obrigatorio?: boolean;
  opcoes?: readonly string[];
};
export type Grupo = "pessoais" | "endereco";

export const ETAPAS = [
  "Identificação",
  "Origem e família",
  "Endereço e contato",
  "Outros documentos",
  "Dependentes",
  "Revisar e salvar",
] as const;
export const ETAPA_REVISAO = ETAPAS.length - 1;

/** Etapa 1: o documento e quem é a pessoa. */
export const IDENTIFICACAO: DefCampo[] = [
  { chave: "nomeCompleto", rotulo: "Nome completo", obrigatorio: true },
  { chave: "cpf", rotulo: "CPF", obrigatorio: true },
  { chave: "nascimento", rotulo: "Data de nascimento", tipo: "data", obrigatorio: true },
  { chave: "sexo", rotulo: "Sexo", tipo: "lista", obrigatorio: true, opcoes: SEXOS },
  { chave: "estadoCivil", rotulo: "Estado civil", tipo: "lista", obrigatorio: true, opcoes: ESTADOS_CIVIS },
  { chave: "racaCor", rotulo: "Raça/cor", tipo: "lista", obrigatorio: true, opcoes: RACAS },
];
/** Etapa 2: de onde vem, a família e o trabalho. */
export const ORIGEM: DefCampo[] = [
  { chave: "nacionalidade", rotulo: "Nacionalidade", tipo: "lista", obrigatorio: true, opcoes: NACIONALIDADES },
  { chave: "qualNacionalidade", rotulo: "Qual é sua nacionalidade?" },
  { chave: "naturalidade", rotulo: "Naturalidade", obrigatorio: true },
  { chave: "ufNascimento", rotulo: "UF onde nasceu", tipo: "lista", opcoes: UFS },
  { chave: "escolaridade", rotulo: "Escolaridade", tipo: "lista", opcoes: ESCOLARIDADES },
  { chave: "primeiroEmprego", rotulo: "Primeiro emprego com carteira assinada?", tipo: "lista", opcoes: SIM_NAO },
  { chave: "seguroDesemprego", rotulo: "Está recebendo seguro-desemprego?", tipo: "lista", opcoes: SIM_NAO },
  { chave: "nomeMae", rotulo: "Nome da mãe", obrigatorio: true },
  { chave: "nomePai", rotulo: "Nome do pai" },
  { chave: "nomeSocial", rotulo: "Nome social" },
];
export const ENDERECO: DefCampo[] = [
  { chave: "cep", rotulo: "CEP", obrigatorio: true },
  { chave: "logradouro", rotulo: "Logradouro", obrigatorio: true },
  { chave: "numero", rotulo: "Número", obrigatorio: true },
  { chave: "complemento", rotulo: "Complemento" },
  { chave: "bairro", rotulo: "Bairro", obrigatorio: true },
  { chave: "municipio", rotulo: "Município", obrigatorio: true },
  { chave: "uf", rotulo: "UF", tipo: "lista", obrigatorio: true, opcoes: UFS },
  { chave: "telefone", rotulo: "Telefone", tipo: "telefone", obrigatorio: true },
  { chave: "email", rotulo: "E-mail", tipo: "email" },
];
export const DEPENDENTE: DefCampo[] = [
  { chave: "nome", rotulo: "Nome completo", obrigatorio: true },
  { chave: "nascimento", rotulo: "Data de nascimento", tipo: "data", obrigatorio: true },
  { chave: "parentesco", rotulo: "Parentesco", tipo: "lista", obrigatorio: true, opcoes: PARENTESCOS },
  { chave: "sexo", rotulo: "Sexo", tipo: "lista", opcoes: SEXOS },
  { chave: "estadoCivil", rotulo: "Estado civil", tipo: "lista", opcoes: ESTADOS_CIVIS },
  { chave: "escolaridade", rotulo: "Escolaridade", tipo: "lista", opcoes: ESCOLARIDADES },
  { chave: "nacionalidade", rotulo: "Nacionalidade" },
  { chave: "cpf", rotulo: "CPF" },
];
/** "Informado para": as marcas de cada dependente. */
export const MARCAS = [
  ["impostoRenda", "Imposto de renda"],
  ["salarioFamilia", "Salário-família"],
  ["planoSaude", "Plano de saúde"],
  ["auxilioCreche", "Auxílio-creche"],
] as const;
export const TEM_DEPENDENTES: DefCampo = {
  chave: "temDependentes",
  rotulo: "Você tem dependentes?",
  tipo: "lista",
  obrigatorio: true,
  opcoes: SIM_NAO,
};
/** Os documentos opcionais da etapa 4 (o documento de origem os lista; a leitura e o envio ainda não estão ligados). */
export const OUTROS_DOCUMENTOS = [
  "RG",
  "Título de eleitor",
  "Certidão de nascimento ou casamento",
  "Foto 3x4",
  "CTPS digital",
  "PIS/PASEP/NIT",
  "Certificado reservista",
  "Comprovante de escolaridade",
  "Certificados profissionais",
  "ASO admissional",
] as const;
