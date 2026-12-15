-- P-97, entrega 4 (SQL aprovado pelo Zé em 15/12/2026): o tempo e o acompanhamento de cada equipamento ou utensílio da etapa. Nada muda nos números: o tempo de hoje da etapa
-- passa para o equipamento principal (ou o primeiro equipamento) com o mesmo acompanhamento, por ciclo; a etapa fica com tempo 0. A etapa
-- sem equipamento continua com o tempo dela.
ALTER TABLE "producao_ficha_etapa_bens" ADD COLUMN "tempo_min" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD COLUMN "tempo_modo" text;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD COLUMN "acompanhamento" text;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD COLUMN "minutos_presos" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD COLUMN "junto_anterior" boolean DEFAULT false NOT NULL;--> statement-breakpoint
WITH alvo AS (
  SELECT DISTINCT ON (b.empresa_id, b.etapa_id) b.empresa_id, b.etapa_id, b.bem_id
  FROM "producao_ficha_etapa_bens" b
  ORDER BY b.empresa_id, b.etapa_id, b.principal DESC, (b.papel = 'equipamento') DESC, b.ordem
)
UPDATE "producao_ficha_etapa_bens" b
   SET "tempo_min" = e."tempo_min", "tempo_modo" = 'por_ciclo', "acompanhamento" = e."acompanhamento",
       "minutos_presos" = CASE WHEN e."acompanhamento" = 'parcial' THEN e."minutos_presos" END
FROM alvo a, "producao_ficha_etapas" e
WHERE b.empresa_id = a.empresa_id AND b.etapa_id = a.etapa_id AND b.bem_id = a.bem_id
  AND e.empresa_id = a.empresa_id AND e.id = a.etapa_id;--> statement-breakpoint
UPDATE "producao_ficha_etapas" e SET "tempo_min" = 0, "minutos_presos" = NULL, "acompanhamento" = 'com'
WHERE EXISTS (SELECT 1 FROM "producao_ficha_etapa_bens" b WHERE b.empresa_id = e.empresa_id AND b.etapa_id = e.id AND b.tempo_min IS NOT NULL);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD CONSTRAINT "producao_ficha_etapa_bens_tempo_check" CHECK (("producao_ficha_etapa_bens"."tempo_min" is null and "producao_ficha_etapa_bens"."tempo_modo" is null and "producao_ficha_etapa_bens"."acompanhamento" is null and "producao_ficha_etapa_bens"."minutos_presos" is null) or ("producao_ficha_etapa_bens"."tempo_min" >= 0 and "producao_ficha_etapa_bens"."tempo_modo" in ('por_ciclo', 'independente') and "producao_ficha_etapa_bens"."acompanhamento" in ('com', 'sem', 'parcial')));--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD CONSTRAINT "producao_ficha_etapa_bens_presos_check" CHECK ("producao_ficha_etapa_bens"."minutos_presos" is null or ("producao_ficha_etapa_bens"."acompanhamento" = 'parcial' and "producao_ficha_etapa_bens"."minutos_presos" >= 0 and "producao_ficha_etapa_bens"."minutos_presos" <= "producao_ficha_etapa_bens"."tempo_min"));