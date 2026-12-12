import { z } from "zod";
import { SITUACOES_MANUAIS, type ItemDefinido, type Processo, type SituacaoManual } from "./checklist-itens.ts";
import type { ItemDevolucao } from "./devolucoes-regras.ts";

// Lista de itens e processos: checklist-itens.ts (sem Zod, também usada pelas telas do site em React).
export * from "./checklist-itens.ts";

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");

export const gravacaoItemSchema = z
  .object({
    situacao: z.enum(SITUACOES_MANUAIS).nullable(),
    concluidoEm: dataIso.nullable(),
    responsavelId: z.string().trim().min(1).max(120).nullable(),
    prazo: dataIso.nullable(),
    observacao: z.string().trim().max(500),
    versao: z.number().int().min(1).nullable()
  })
  .superRefine((x, ctx) => {
    if (x.situacao === "entregue" && !x.concluidoEm) {
      ctx.addIssue({ code: "custom", path: ["concluidoEm"], message: "Informe a data em que foi feito." });
    }
    if (x.situacao !== "entregue" && x.concluidoEm) {
      ctx.addIssue({ code: "custom", path: ["concluidoEm"], message: "A data só vale para item feito." });
    }
    if (x.situacao === "nao_aplicavel" && !x.observacao) {
      ctx.addIssue({ code: "custom", path: ["observacao"], message: "Diga por que não se aplica." });
    }
  });
export type GravacaoItem = z.infer<typeof gravacaoItemSchema>;

// O que o item aceita, conferido na API junto com o esquema (o esquema não sabe qual item é).
export function erroDoItem(def: ItemDefinido, situacao: SituacaoManual | null): string | null {
  if (situacao && !def.situacoes.includes(situacao)) {
    return def.fonte === "manual"
      ? "Situação inválida para este item."
      : `${def.nome}: a situação vem da própria tela; aqui só responsável, prazo e observação.`;
  }
  return null;
}

export type ItemChecklist = {
  colaboradorId: string;
  processo: Processo;
  item: string;
  situacao: SituacaoManual | null;
  concluidoEm: string | null;
  responsavelId: string | null;
  prazo: string | null;
  observacao: string;
  versao: number;
  atualizadoEm: string;
};
export type Responsavel = { id: string; nome: string };
/** devolucoes: só na demissão (0076, P-91), os itens fora do Uniformes que cada pessoa tem a devolver (sem os retirados). */
export type ChecklistResposta = { itens: ItemChecklist[]; responsaveis: Responsavel[]; devolucoes?: ItemDevolucao[] };
