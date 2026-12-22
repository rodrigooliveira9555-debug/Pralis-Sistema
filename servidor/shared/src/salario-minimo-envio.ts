import { z } from "zod";

// Salário Mínimo Vigente (migração para React, 22/12/2026): o que a tela manda ao servidor. Fica fora de salario-minimo.ts para a cópia
// gerada do site antigo não levar o zod junto. O valor, as datas e o ano são conferidos por SalarioMinimo.validar, com as mensagens de antes.
export const salarioMinimoEnvioSchema = z.object({
  valorCentavos: z.number().int().min(0).max(100_000_000),
  inicio: z.string().trim().max(10),
  fim: z.string().trim().max(10).default(""),
  ano: z.number().int().nullable().default(null)
});
export type SalarioMinimoEnvio = z.infer<typeof salarioMinimoEnvioSchema>;
