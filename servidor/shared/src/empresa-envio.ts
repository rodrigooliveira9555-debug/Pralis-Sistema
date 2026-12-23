import { z } from "zod";

// Dados da Empresa (migração para React, 22/12/2026): o que a tela manda ao servidor. Fica fora de empresa.ts para a regra pura não levar o
// zod junto. O formato e os limites são conferidos aqui; as regras (CNPJ, endereço completo, assinantes) por Empresa.validarEmpresa, com
// as mensagens de antes.
const t = (max: number) => z.string().trim().max(max).default("");
const enderecoSchema = z
  .object({
    cep: t(9),
    logradouro: t(160),
    numero: t(20),
    complemento: t(80),
    bairro: t(80),
    cidade: t(80),
    uf: t(2),
  })
  .default({
    cep: "",
    logradouro: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    uf: "",
  });
const id = z.string().trim().min(1).max(80);
const representanteSchema = z.object({
  id,
  vinculo: t(20),
  nome: t(160),
  cpf: t(14),
  rg: t(20),
  rgOrgao: t(20),
  genero: t(20),
  nacionalidadePais: t(2),
  nacionalidade: t(60),
  estadoCivil: t(20),
  profissao: t(60),
  whatsapp: t(20),
  email: t(160),
  endereco: enderecoSchema,
  documento: t(30),
  processo: t(40),
  validade: t(10),
});
export const responsavelEnvioSchema = z.object({
  id,
  cargo: t(30),
  nome: t(160),
  cpf: t(14),
  rg: t(20),
  rgOrgao: t(20),
  genero: t(20),
  nacionalidadePais: t(2),
  nacionalidade: t(60),
  estadoCivil: t(20),
  profissao: t(60),
  whatsapp: t(20),
  email: t(160),
  nascimento: t(10),
  endereco: enderecoSchema,
  representacao: z
    .object({
      precisa: z.boolean().default(false),
      motivo: t(20),
      representantes: z.array(representanteSchema).max(10).default([]),
    })
    .default({ precisa: false, motivo: "", representantes: [] }),
});
export const empresaEnvioSchema = z.object({
  vinculo: t(20),
  situacao: z.enum(["ativo", "inativo"]).default("ativo"),
  cnpj: t(18),
  razaoSocial: t(160),
  nomeFantasia: t(120),
  regimeTributario: t(20),
  endereco: enderecoSchema,
  responsaveisDaMatriz: z.boolean().default(false),
  responsaveis: z.array(responsavelEnvioSchema).max(20).default([]),
  /** O "atualizadoEm" que a tela leu: se a empresa mudou depois disso noutro aparelho, o servidor recusa em vez de gravar por cima. */
  lidoEm: z.string().max(40).optional(),
});
export type EmpresaEnvio = z.infer<typeof empresaEnvioSchema>;
