ALTER TABLE "produtos_utensilios" ADD COLUMN "unidade" text DEFAULT 'un' NOT NULL;--> statement-breakpoint
-- E1.13 por utensílio: o que já existe fica com a unidade que a ficha tinha (uma só para todos os utensílios dela).
UPDATE "produtos_utensilios" pu SET "unidade" = r."unidade" FROM "produtos_regra_pedido" r WHERE r."empresa_id" = pu."empresa_id" AND r."produto_id" = pu."produto_id" AND r."unidade" IN ('un', 'kg');--> statement-breakpoint
ALTER TABLE "produtos_utensilios" ADD CONSTRAINT "produtos_utensilios_unidade_check" CHECK ("produtos_utensilios"."unidade" IN ('un', 'kg'));