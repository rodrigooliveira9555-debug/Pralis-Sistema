ALTER TABLE "produtos" ADD COLUMN "origem" text DEFAULT 'comprado' NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "papel_producao" text;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "situacao_ficha" text;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "setor_responsavel_id" text;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "cargo_responsavel_id" text;--> statement-breakpoint
CREATE INDEX "produtos_origem_idx" ON "produtos" USING btree ("empresa_id","origem","papel_producao");--> statement-breakpoint
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_origem_check" CHECK ("produtos"."origem" in ('comprado', 'fabricado'));--> statement-breakpoint
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_papel_check" CHECK (("produtos"."origem" = 'comprado' and "produtos"."papel_producao" is null and "produtos"."situacao_ficha" is null) or ("produtos"."origem" = 'fabricado' and "produtos"."papel_producao" in ('final', 'base') and "produtos"."situacao_ficha" in ('pendente', 'completa')));