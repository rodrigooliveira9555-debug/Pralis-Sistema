import { z } from "zod";
import { DIAS } from "./horarios-empresa.ts";

// Horários Empresa (migração para React, entrega 20, 21/12/2026): a semana inteira que a tela manda ao servidor (Salvar grava a semana de
// uma vez, como antes). Fica fora de horarios-empresa.ts para a cópia gerada do site antigo não levar o zod junto. As horas são conferidas
// por HorariosEmpresa.validar, com as mensagens de antes.
const faixaSchema = z.object({ abre: z.string().trim().max(5).default(""), fecha: z.string().trim().max(5).default("") });
const diaSchema = z.object({ m: faixaSchema, t: faixaSchema, f: faixaSchema });
type ChaveDia = (typeof DIAS)[number][0];
export const horariosEmpresaSemanaSchema = z.object({
  dias: z.object(Object.fromEntries(DIAS.map(([k]) => [k, diaSchema])) as Record<ChaveDia, typeof diaSchema>)
});
export type HorariosEmpresaSemanaEnvio = z.infer<typeof horariosEmpresaSemanaSchema>;