ALTER TABLE "cargos" ADD COLUMN "nivel" text;--> statement-breakpoint
ALTER TABLE "cargos" ADD COLUMN "cargo_id" text;--> statement-breakpoint
ALTER TABLE "cargos" ADD CONSTRAINT "cargos_nivel_check" CHECK ("cargos"."nivel" is null or "cargos"."nivel" in ('ajudante', 'iniciante', 'intermediario', 'avancado', 'especialista'));