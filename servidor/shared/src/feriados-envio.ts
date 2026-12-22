import { z } from "zod";

// Feriados (migração para React, entrega 21, 21/12/2026): o que a tela manda ao servidor. Fica fora de feriados.ts para a cópia gerada do
// site antigo não levar o zod junto. A data e o nome são conferidos por Feriados.validar, com as mensagens de antes.
export const feriadoEnvioSchema = z.object({ date: z.string().trim().max(10), name: z.string().trim().max(120) });
export type FeriadoEnvio = z.infer<typeof feriadoEnvioSchema>;