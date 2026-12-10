ALTER TABLE "empresas" ADD COLUMN "arredondamento_preco" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "vendido" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "insumo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "material_uso" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "transferivel" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "empresas" ADD CONSTRAINT "empresas_arredondamento_preco_check" CHECK ("empresas"."arredondamento_preco" between 1 and 100);--> statement-breakpoint
-- P-76 (Zé, 07/12/2026: "pela origem e pelo uso"). Vendido: o fabricado final e o comprado com preço de venda. Insumo: o fabricado base.
-- (O comprado que é ingrediente de ficha técnica também seria insumo; hoje não há ficha técnica cadastrada.) Material de uso: ninguém,
-- até alguém marcar. O tipo antigo (revenda/transformação) fica como está.
UPDATE "produtos" SET "vendido" = true WHERE ("origem" = 'fabricado' AND "papel_producao" = 'final') OR ("origem" = 'comprado' AND coalesce("preco_venda", 0) > 0);--> statement-breakpoint
UPDATE "produtos" SET "insumo" = true WHERE "origem" = 'fabricado' AND "papel_producao" = 'base';--> statement-breakpoint
-- P-72 resposta 5 / P-76: só 3 unidades de estoque (UN, KG, LT). Quem estava com G ou ML como unidade de estoque é vendido por unidade
-- (ex.: BRAHMA LATA 350 ML): passa a UN. O conteúdo (350 ML) continua na quantidade individual e na descrição; o preço não muda.
UPDATE "produtos" SET "dados" = jsonb_set("dados", '{unidade}', '"UN"'), "versao" = "versao" + 1, "atualizado_em" = now() WHERE "dados"->>'unidade' IN ('G', 'ML');