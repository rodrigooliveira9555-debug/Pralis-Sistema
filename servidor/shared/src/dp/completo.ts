import { z } from "zod";
import { cpfValido } from "../convites.ts";
import { emailValido } from "./colaboradores.ts";

// DES - Completo Colaborador C/Dependente (DP bloco 04b): o Cadastro Completo no servidor, cifrado (D-02). A tela é a de sempre
// (dist/index.html, 4 etapas); os campos e as opções abaixo são os dela, com os mesmos obrigatórios. Gravado com nome de campo
// (antes era a posição do campo na tela). Um por colaborador; CPF igual ao do cadastro da pessoa (promoção pelo CPF, sem duplicar).

const soDigitos = (v: string) => v.replace(/\D/g, "");
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
const texto = (max = 120) => z.string().trim().max(max);
const obrigatorio = (rotulo: string, max = 120) => z.string().trim().min(1, `Informe ${rotulo}.`).max(max);
const opcao = <T extends readonly [string, ...string[]]>(lista: T, rotulo: string) =>
  z.enum(lista, { message: `Selecione ${rotulo}.` });
const opcaoOuVazio = <T extends readonly [string, ...string[]]>(lista: T) => z.union([z.enum(lista), z.literal("")]);

export const SEXOS = ["Masculino", "Feminino"] as const;
export const ESTADOS_CIVIS = ["Solteiro(a)", "Casado(a)", "Divorciado(a)", "Separado(a) judicialmente", "Viúvo(a)", "União estável"] as const;
export const RACAS = ["Branca", "Preta", "Parda", "Amarela", "Indígena", "Não declarado"] as const;
export const NACIONALIDADES = ["Brasileira", "Brasileira naturalizada", "Estrangeira"] as const;
export const ESCOLARIDADES = [
  "Analfabeto",
  "Até o 5º ano incompleto",
  "5º ano completo",
  "6º ao 9º ano incompleto",
  "Ensino fundamental completo",
  "Ensino médio incompleto",
  "Ensino médio completo",
  "Educação superior incompleta",
  "Educação superior completa",
  "Especialização",
  "Mestrado completo",
  "Doutorado completo",
  "Ph. D."
] as const;
export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"
] as const;
export const SIM_NAO = ["Sim", "Não"] as const;
export const PARENTESCOS = ["Filho(a)", "Enteado(a)", "Cônjuge", "Companheiro(a)", "Tutelado(a)", "Pai", "Mãe", "Outro"] as const;

const cpf = z
  .string()
  .transform(soDigitos)
  .refine(cpfValido, "CPF inválido.");
const cpfOpcional = z
  .string()
  .transform(soDigitos)
  .refine((v) => v === "" || cpfValido(v), "CPF do dependente inválido.");

export const dependenteSchema = z.object({
  nome: obrigatorio("o nome do dependente"),
  nascimento: dataIso,
  parentesco: opcao(PARENTESCOS, "o parentesco"),
  sexo: opcaoOuVazio(SEXOS),
  estadoCivil: opcaoOuVazio(ESTADOS_CIVIS),
  escolaridade: opcaoOuVazio(ESCOLARIDADES),
  nacionalidade: texto(),
  cpf: cpfOpcional,
  impostoRenda: z.boolean(),
  salarioFamilia: z.boolean(),
  planoSaude: z.boolean(),
  auxilioCreche: z.boolean()
});

export const cadastroCompletoSchema = z
  .object({
    pessoais: z.object({
      nomeCompleto: obrigatorio("o nome completo"),
      cpf,
      nascimento: dataIso,
      sexo: opcao(SEXOS, "o sexo"),
      estadoCivil: opcao(ESTADOS_CIVIS, "o estado civil"),
      racaCor: opcao(RACAS, "a raça/cor"),
      nacionalidade: opcao(NACIONALIDADES, "a nacionalidade"),
      qualNacionalidade: texto(),
      naturalidade: obrigatorio("a naturalidade"),
      ufNascimento: opcaoOuVazio(UFS),
      escolaridade: opcaoOuVazio(ESCOLARIDADES),
      primeiroEmprego: opcaoOuVazio(SIM_NAO),
      seguroDesemprego: opcaoOuVazio(SIM_NAO),
      nomeMae: obrigatorio("o nome da mãe"),
      nomePai: texto(),
      nomeSocial: texto()
    }),
    endereco: z.object({
      cep: z
        .string()
        .transform(soDigitos)
        .refine((v) => v.length === 8, "CEP inválido."),
      logradouro: obrigatorio("o logradouro", 160),
      numero: obrigatorio("o número", 20),
      complemento: texto(),
      bairro: obrigatorio("o bairro"),
      municipio: obrigatorio("o município"),
      uf: opcao(UFS, "a UF"),
      telefone: z
        .string()
        .transform(soDigitos)
        .refine((v) => /^\d{10,11}$/.test(v), "Telefone inválido. Use DDD + número."),
      email: texto().refine((v) => v === "" || emailValido(v), "E-mail em formato inválido.")
    }),
    temDependentes: opcao(SIM_NAO, "se tem dependentes"),
    dependentes: z.array(dependenteSchema).max(100)
  })
  .refine((c) => c.temDependentes === "Sim" || c.dependentes.length === 0, {
    message: "Marcou que não tem dependentes, mas há dependentes no cadastro.",
    path: ["dependentes"]
  });
export type CadastroCompleto = z.output<typeof cadastroCompletoSchema>;
export type CadastroCompletoEnvio = z.input<typeof cadastroCompletoSchema>;

// Gravar no colaborador que já existe: versão do Completo que a tela leu (null = primeiro).
export const gravacaoCompletoSchema = z.object({ dados: cadastroCompletoSchema, versao: z.number().int().min(1).nullable() });
// Sem colaborador escolhido: o CPF acha o cadastro (promoção) ou cria o candidato.
export const completoSemVinculoSchema = z.object({ dados: cadastroCompletoSchema });

export type CompletoGravado = {
  colaboradorId: string;
  dados: CadastroCompleto;
  dependentes: number;
  versao: number;
  concluidoEm: string;
  atualizadoEm: string;
};
export type CompletoResposta = { completo: CompletoGravado | null };
