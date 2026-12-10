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

/** Exames próprios de uma vaga (posto; ficha da vaga, 0071, P-81): cargoChave = o cargo do posto quando foi gravado. */
export type ExamesDaVaga = ExamesDoCargo & { postoId: string };

export type ExamesCargoResposta = {
  hoje: string;
  // Antecedência do aviso do periódico que vale hoje (parâmetro do DP aviso_periodico_dias).
  avisoDias: number;
  cargos: ExamesDoCargo[];
  /** As vagas com exame próprio (a guia sugere o da vaga de quem está nela). */
  postos: ExamesDaVaga[];
};

/** O exame da vaga substitui o do cargo, enquanto o posto for do cargo para o qual foi gravado (D3). */
export function examesQueValem<T extends { cargoChave: string }>(
  doCargo: T | null | undefined,
  daVaga: T | null | undefined,
  cargoDoPosto: string | null | undefined
): T | null {
  return daVaga && cargoDoPosto && daVaga.cargoChave === cargoDoPosto ? daVaga : (doCargo ?? null);
}

/** A ficha da vaga (GET/PUT/DELETE /api/dp/exames-vaga/:postoId). */
export type ExamesDaVagaResposta = {
  postoId: string;
  /** O cargo do posto hoje. */
  cargoChave: string;
  /** O exame próprio que vale (do mesmo cargo); null = vale o do cargo. */
  propria: ExamesDaVaga | null;
  /** Há um exame próprio guardado, feito quando o posto era de outro cargo (não vale; gravar substitui). */
  deOutroCargo: boolean;
  doCargo: ExamesDoCargo | null;
  /** Exames APTO de quem está no posto: mudar a periodicidade recalcula o vencimento deles. */
  aptos: number;
};

export const exclusaoSchema = z.object({ versao: z.coerce.number().int().min(1) });
