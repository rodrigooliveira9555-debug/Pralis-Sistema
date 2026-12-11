import { z } from "zod";
import { SITUACOES_DEVOLUCAO, TIPOS_DEVOLUCAO } from "./devolucoes-regras.ts";

// Devolução no desligamento (0076, P-91): contrato da API. POST /api/dp/colaboradores/:id/devolucoes lança um item, PUT .../:item
// registra a devolução (ou corrige o lançamento) e POST .../:item/retirar tira um item lançado por engano. Lido junto do checklist da
// demissão (GET /api/dp/checklist?processo=demissao). Regras puras em devolucoes-regras.ts.
export * from "./devolucoes-regras.ts";

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");

export const novoItemDevolucaoSchema = z.object({
  tipo: z.enum(TIPOS_DEVOLUCAO),
  descricao: z.string().trim().min(1, "Diga qual é o item.").max(120),
  identificacao: z.string().trim().max(60)
});
export type NovoItemDevolucao = z.infer<typeof novoItemDevolucaoSchema>;

export const gravacaoDevolucaoSchema = novoItemDevolucaoSchema
  .extend({
    situacao: z.enum(SITUACOES_DEVOLUCAO),
    devolvidoEm: dataIso.nullable(),
    observacao: z.string().trim().max(500),
    versao: z.number().int().min(1)
  })
  .superRefine((x, ctx) => {
    if ((x.situacao === "devolvido") !== !!x.devolvidoEm) {
      ctx.addIssue({
        code: "custom",
        path: ["devolvidoEm"],
        message: x.situacao === "devolvido" ? "Informe a data da devolução." : "A data só vale para item devolvido."
      });
    }
    if (x.situacao === "nao_devolvido" && !x.observacao) {
      ctx.addIssue({ code: "custom", path: ["observacao"], message: "Diga por que não foi devolvido." });
    }
  });
export type GravacaoDevolucao = z.infer<typeof gravacaoDevolucaoSchema>;

export const retiradaDevolucaoSchema = z.object({ versao: z.number().int().min(1) });
