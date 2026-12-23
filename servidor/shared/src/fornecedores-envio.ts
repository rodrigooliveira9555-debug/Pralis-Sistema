import { z } from "zod";
import { contratoClienteSchema } from "./clientes.ts";
import { empresaEnvioSchema, responsavelEnvioSchema } from "./empresa-envio.ts";
import { LIMITES_CONTRATO } from "./clientes-regras.ts";

// Fornecedores (migração para React, 22/12/2026): o que a tela manda ao servidor. O formato e os limites são conferidos aqui; as regras, por
// Fornecedores.validarFornecedorEtapas e validarModelo, com as mensagens de antes.
const t = (max: number) => z.string().trim().max(max).default("");
const id = z.string().trim().min(1).max(80);
const ids = z.array(id).max(2000).default([]);
const contato = z.object({ mesmo: z.boolean().default(false), nome: t(120), whatsapp: t(30), email: t(160) });
export const fornecedorEnvioSchema = z.object({
  /** A versão que a tela leu: se mudou depois disso noutro aparelho, o servidor recusa em vez de gravar por cima. */
  versao: z.number().int().min(0).default(0),
  nome: t(160),
  categorias: z.array(t(20)).max(5).default([]),
  situacao: z.enum(["ativo", "inativo"]).default("ativo"),
  tipoPessoa: z.enum(["fisica", "juridica"]),
  razaoSocial: t(160),
  documento: t(20),
  regimeTributario: t(20),
  endereco: empresaEnvioSchema.shape.endereco,
  contatoNome: t(160),
  whatsapp: t(30),
  email: t(160),
  vendedorAniversario: t(10),
  gruposDespesaIds: ids,
  prestadores: z.array(z.object({ id, nome: t(120), whatsapp: t(30), email: t(160), aniversario: t(10), funcoes: ids })).max(50).default([]),
  financeiro: contato,
  representante: responsavelEnvioSchema.omit({ id: true }).extend({ mesmo: z.boolean().default(false), cargoEmpresa: t(30) }),
  // Chave antiga que o cadastro não conhece sai daqui sem barrar: o servidor mantém no contrato o que já estava guardado.
  contrato: z.object(contratoClienteSchema.shape),
  /** Produtos marcados agora, na categoria Produto: viram vínculo no catálogo do Compras. */
  novosProdutos: ids
});
export type FornecedorEnvio = z.infer<typeof fornecedorEnvioSchema>;
export const funcaoEnvioSchema = z.object({ nome: z.string().trim().max(200), ativa: z.boolean().default(true) });
export type FuncaoEnvio = z.infer<typeof funcaoEnvioSchema>;
const atividades = z.array(z.object({ id, texto: t(LIMITES_CONTRATO.texto), ref: z.string().max(200).optional() })).max(LIMITES_CONTRATO.atividades).default([]);
export const modeloEnvioSchema = z.object({
  versao: z.number().int().min(1).default(1),
  nome: t(200),
  descricao: t(1000),
  clausulas: z.array(z.object({ titulo: t(200), texto: t(LIMITES_CONTRATO.clausulaTexto) })).max(LIMITES_CONTRATO.clausulas).default([]),
  incluidas: atividades,
  excluidas: atividades,
  valorCentavos: z.number().int().min(0).max(99_999_999_999).nullable().default(null),
  recorrencia: t(20),
  vigenciaMeses: z.number().int().nullable().default(null),
  renovacao: t(20),
  camposAdicionais: z.array(z.object({ id, rotulo: t(100), tipo: t(10), obrigatorio: z.boolean().default(false) })).max(LIMITES_CONTRATO.campos).default([]),
  ativo: z.boolean().default(true)
});
export type ModeloEnvio = z.infer<typeof modeloEnvioSchema>;
