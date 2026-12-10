import { z } from "zod";

// Desligamento no servidor (DP bloco 05c, migration 0039). Decisões do Marco (06/12/2026): iniciar, concluir e cancelar ficam só no
// cartão DES - Demissão / Desligamento; concluir NÃO exige o checklist da demissão completo (a tela avisa o que está em aberto e o DP
// confirma que analisou). Concluir inativa a pessoa na mesma transação; o sistema nunca decide nada trabalhista.

export const SITUACOES_DESLIGAMENTO = ["andamento", "concluido", "cancelado"] as const;
export type SituacaoDesligamento = (typeof SITUACOES_DESLIGAMENTO)[number];

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
const versao = z.number().int().min(1);

export const conclusaoSchema = z.object({
  versao,
  dataDesligamento: dataIso,
  observacoes: z.string().trim().max(1000),
  // O DP marcou que analisou o que está em aberto (exame demissional sem APTO, itens do checklist). A tela só manda true quando havia aviso.
  ciente: z.boolean()
});
export const cancelamentoSchema = z.object({ versao });
export type Conclusao = z.infer<typeof conclusaoSchema>;

export type DesligamentoResumo = {
  id: string;
  situacao: SituacaoDesligamento;
  iniciadoEm: string;
  dataDesligamento: string | null;
  observacoes: string;
  exameId: string | null;
  concluidoEm: string | null;
  canceladoEm: string | null;
  versao: number;
};
