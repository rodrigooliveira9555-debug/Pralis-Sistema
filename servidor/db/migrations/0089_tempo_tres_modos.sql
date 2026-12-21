-- Demanda de 21/12/2026, entrega 3 (SQL aprovado pelo Zé em 21/12/2026): o tempo em 3 modos (fixo, por unidade, por ciclo) e com segundos.
-- Nada muda nos números: "independente" vira "fixo" (a mesma conta), a etapa fica "por ciclo" (como hoje) e as colunas só ganham casas.
ALTER TABLE "producao_ficha_etapa_bens" DROP CONSTRAINT "producao_ficha_etapa_bens_tempo_check";--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ALTER COLUMN "tempo_min" SET DATA TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ALTER COLUMN "tempo_min" SET DATA TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ALTER COLUMN "minutos_presos" SET DATA TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ALTER COLUMN "tempo_min" SET DATA TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ALTER COLUMN "tempo_min" SET DEFAULT '0';--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ALTER COLUMN "minutos_presos" SET DATA TYPE numeric(12, 4);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD COLUMN "tempo_modo" text DEFAULT 'por_ciclo' NOT NULL;--> statement-breakpoint
UPDATE "producao_ficha_etapa_bens" SET "tempo_modo" = 'fixo' WHERE "tempo_modo" = 'independente';--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_bens" ADD CONSTRAINT "producao_ficha_etapa_bens_tempo_check" CHECK (("producao_ficha_etapa_bens"."tempo_min" is null and "producao_ficha_etapa_bens"."tempo_modo" is null and "producao_ficha_etapa_bens"."acompanhamento" is null and "producao_ficha_etapa_bens"."minutos_presos" is null) or ("producao_ficha_etapa_bens"."tempo_min" >= 0 and "producao_ficha_etapa_bens"."tempo_modo" in ('fixo', 'por_unidade', 'por_ciclo') and "producao_ficha_etapa_bens"."acompanhamento" in ('com', 'sem', 'parcial')));--> statement-breakpoint
ALTER TABLE "producao_ficha_etapas" ADD CONSTRAINT "producao_ficha_etapas_modo_check" CHECK ("producao_ficha_etapas"."tempo_modo" in ('fixo', 'por_unidade', 'por_ciclo'));
