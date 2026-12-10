// Ponto (DP bloco 10, migration 0063): os esquemas do servidor. Regras em ponto-afd.ts e ponto-encaixe.ts; tipos da API em
// ponto-respostas.ts (a tela importa de lá, sem zod).
import { z } from "zod";
import { cnpjValido } from "../convites.ts";
import { cpfValido } from "./ponto-afd.ts";
import { ARQUIVO_MAX_BYTES, EXEMPLO_MAX_DIAS, MOTIVO_MAX, MOTIVO_MIN, type AjusteEnvio, type RelogioEnvio } from "./ponto-respostas.ts";

export * from "./ponto-afd.ts";
export * from "./ponto-cobertura.ts";
export * from "./ponto-encaixe.ts";
export * from "./ponto-respostas.ts";

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const importacaoEnvioSchema = z.object({
  nome: z.string().trim().min(1).max(200),
  // Texto do arquivo (ISO-8859-1 lido pela tela). Um caractere por byte no AFD.
  conteudo: z.string().min(1).max(ARQUIVO_MAX_BYTES),
  // De qual relógio cadastrado é o arquivo (0065): o servidor confere CNPJ/CPF e número do REP do cabeçalho.
  relogioId: z.string().uuid()
});

const soDigitos = (v: string) => v.replace(/\D/g, "");

/** Relógio cadastrado (0065). Número do REP com 17 dígitos (o cabeçalho completa com zeros à esquerda). */
export const relogioEnvioSchema = z.object({
  nome: z.string().trim().min(1).max(80),
  empregadorDoc: z
    .string()
    .transform(soDigitos)
    .refine((d) => (d.length === 14 && cnpjValido(d)) || (d.length === 11 && cpfValido(d)), "Informe um CNPJ ou CPF válido."),
  repNumero: z
    .string()
    .transform(soDigitos)
    .refine((d) => d.length >= 1 && d.length <= 17, "O número do REP tem até 17 dígitos.")
    .transform((d) => d.padStart(17, "0")),
  localId: z.string().trim().min(1).max(120)
});

export const exemploEnvioSchema = z.object({ de: dia, ate: dia });

export const ajusteEnvioSchema = z.object({
  colaboradorId: z.string().trim().min(1).max(120),
  dia,
  posicao: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  tipo: z.enum(["batida", "sem_marcacao", "horario_informado", "automatico"]),
  batidaId: z.string().uuid().nullable(),
  hora: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  motivo: z.string().trim().min(MOTIVO_MIN).max(MOTIVO_MAX)
});

export const diaConsultaSchema = z.object({ data: dia });
export const mesConsultaSchema = z.object({ mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });

export { EXEMPLO_MAX_DIAS };

type Cabe<A extends B, B> = A;
export type AjusteConferido = Cabe<z.output<typeof ajusteEnvioSchema>, AjusteEnvio>;
export type RelogioConferido = Cabe<z.output<typeof relogioEnvioSchema>, RelogioEnvio>;
