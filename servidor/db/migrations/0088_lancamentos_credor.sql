-- P-98 item 5 + P-47 (c)(g), decisão do Marco em 15/12/2026 (SQL aprovado por ele no mesmo dia): o credor Colaborador da Despesa passa a ser gravado,
-- para a DES - Despesas Colaboradores (o cartão do DP lista as despesas de cada colaborador). Só ACRESCENTA três colunas vazias, um índice parcial
-- e uma regra: nenhum lançamento antigo muda. Por enquanto só 'colaborador' e só na Despesa; Fornecedor e Sócio continuam só na tela.
ALTER TABLE "lancamentos" ADD COLUMN "credor_tipo" text;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD COLUMN "credor_id" text;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD COLUMN "credor_nome" text;--> statement-breakpoint
CREATE INDEX "lancamentos_credor_idx" ON "lancamentos" USING btree ("empresa_id","credor_tipo","credor_id") WHERE "lancamentos"."credor_tipo" is not null;--> statement-breakpoint
ALTER TABLE "lancamentos" ADD CONSTRAINT "lancamentos_credor_check" CHECK (("lancamentos"."credor_tipo" is null and "lancamentos"."credor_id" is null and "lancamentos"."credor_nome" is null) or ("lancamentos"."credor_tipo" = 'colaborador' and "lancamentos"."categoria" = 'despesas' and length("lancamentos"."credor_id") between 1 and 80 and length("lancamentos"."credor_nome") between 1 and 200));
