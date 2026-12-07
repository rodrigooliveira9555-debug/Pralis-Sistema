import { z } from "zod";

// Exames por cargo (DP bloco 06, migration 0040). Decisões do Marco (06/12/2026): o cargo guarda de quantos em quantos meses é o
// periódico e uma SUGESTÃO de exames complementares, que a guia já traz marcada e o DP pode mudar (o PCMSO e o médico decidem); a
// configuração fica numa seção de DES - Exames Ocupacionais; a antecedência do aviso é o parâmetro do DP aviso_periodico_dias.

export * from "./exames-vencimento.ts";

const complementar = z.string().trim().min(1, "Nome do exame vazio.").max(80, "Nome do exame com mais de 80 letras.");

export const gravacaoSchema = z
  .object({
    periodicidadeMeses: z.number().int().min(1, "Periodicidade de 1 a 60 meses.").max(60, "Periodicidade de 1 a 60 meses.").nullable(),
    complementares: z.array(complementar).max(30, "No máximo 30 exames sugeridos."),
    observacao: z.string().trim().max(500),
    versao: z.number().int().min(1).nullable()
  })
  .refine(
    (v) => new Set(v.complementares.map((c) => c.toLocaleUpperCase("pt-BR"))).size === v.complementares.length,
    "Exame sugerido repetido."
  );
export type Gravacao = z.infer<typeof gravacaoSchema>;

export type ExamesDoCargo = {
  cargoChave: string;
  periodicidadeMeses: number | null;
  complementares: string[];
  observacao: string;
  versao: number;
  atualizadoEm: string;
};

export type ExamesCargoResposta = {
  hoje: string;
  // Antecedência do aviso do periódico que vale hoje (parâmetro do DP aviso_periodico_dias).
  avisoDias: number;
  cargos: ExamesDoCargo[];
};
