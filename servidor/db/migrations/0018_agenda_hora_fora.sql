DROP INDEX "agenda_horas_fora_uq";--> statement-breakpoint
ALTER TABLE "agenda_compromissos" ADD COLUMN "hora_fora_tipo" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "agenda_horas_fora" ADD COLUMN "atividade_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "agenda_horas_fora" ADD COLUMN "remuneracao" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "agenda_horas_fora_uq" ON "agenda_horas_fora" USING btree ("empresa_id","compromisso_id","usuario_id","atividade_id");--> statement-breakpoint
ALTER TABLE "agenda_compromissos" ADD CONSTRAINT "agenda_compromissos_hora_fora_check" CHECK ("agenda_compromissos"."hora_fora_tipo" in ('', 'nao-remunerada', 'comum', 'extra-50', 'extra-100'));--> statement-breakpoint
ALTER TABLE "agenda_horas_fora" ADD CONSTRAINT "agenda_horas_fora_remuneracao_check" CHECK ("agenda_horas_fora"."remuneracao" in ('', 'nao-remunerada', 'comum', 'extra-50', 'extra-100'));