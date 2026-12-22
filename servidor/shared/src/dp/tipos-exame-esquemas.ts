import { z } from "zod";

// Esquema zod dos tipos de exame (0093): o servidor valida toda entrada com ele. As regras ficam em tipos-exame.ts, sem zod.
export * from "./tipos-exame.ts";

export const tipoExameSchema = z.object({
  nome: z
    .string()
    .transform((v) => v.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(2, "Nome do exame com menos de 2 letras.").max(80, "Nome do exame com mais de 80 letras.")),
  codigoEsocial: z
    .string()
    .trim()
    .regex(/^([0-9]{4})?$/, "Código do eSocial: 4 números (Tabela 27).")
    .transform((v) => v || null),
  preparatorio: z
    .string()
    .trim()
    .max(1000, "Preparatório com mais de 1000 letras.")
    .transform((v) => v || null),
  prestadorId: z.string().trim().min(1).max(80).nullable(),
  ativo: z.boolean(),
  versao: z.number().int().min(1).nullable()
});
export type TipoExameEnvio = z.infer<typeof tipoExameSchema>;
/** O que a tela manda. */
export type TipoExameEntrada = z.input<typeof tipoExameSchema>;
