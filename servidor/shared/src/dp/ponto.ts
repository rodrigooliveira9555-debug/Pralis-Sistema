// Ponto (DP bloco 10, migration 0063): os esquemas do servidor. Regras em ponto-afd.ts e ponto-encaixe.ts; tipos da API em
// ponto-respostas.ts (a tela importa de lá, sem zod).
import { z } from "zod";
import { ARQUIVO_MAX_BYTES, EXEMPLO_MAX_DIAS, MOTIVO_MAX, MOTIVO_MIN, type AjusteEnvio } from "./ponto-respostas.ts";

export * from "./ponto-afd.ts";
export * from "./ponto-encaixe.ts";
export * from "./ponto-respostas.ts";

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const importacaoEnvioSchema = z.object({
  nome: z.string().trim().min(1).max(200),
  // Texto do arquivo (ISO-8859-1 lido pela tela). Um caractere por byte no AFD.
  conteudo: z.string().min(1).max(ARQUIVO_MAX_BYTES)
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
