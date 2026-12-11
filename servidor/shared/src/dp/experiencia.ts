import { z } from "zod";
import { LIMITE_EXPERIENCIA_DIAS } from "./experiencia-regras.ts";

// Contrato de experiência (0073, 11/12/2026, P-85): contrato da API. Registrado em DES - Contrato de Trabalho (PUT
// /api/dp/colaboradores/:id/experiencia) e devolvido em GET /api/dp/colaboradores, junto da admissão de cada pessoa. As regras puras
// (prazos, situação, aviso) ficam em experiencia-regras.ts.

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");

export const gravacaoExperienciaSchema = z
  .object({
    inicio: dataIso,
    primeiraEtapaDias: z.number().int().min(1, "Informe a 1ª etapa em dias inteiros, a partir de 1.").max(LIMITE_EXPERIENCIA_DIAS),
    prorrogacaoDias: z.number().int().min(0).max(LIMITE_EXPERIENCIA_DIAS - 1),
    observacoes: z.string().trim().max(2000),
    versao: z.number().int().min(1).nullable()
  })
  .refine(
    (x) => x.primeiraEtapaDias + x.prorrogacaoDias <= LIMITE_EXPERIENCIA_DIAS,
    `A soma das etapas passa do limite legal de ${LIMITE_EXPERIENCIA_DIAS} dias.`
  );
export type GravacaoExperiencia = z.infer<typeof gravacaoExperienciaSchema>;

export type ContratoExperiencia = {
  inicio: string;
  primeiraEtapaDias: number;
  prorrogacaoDias: number;
  observacoes: string;
  versao: number;
  atualizadoEm: string;
};
