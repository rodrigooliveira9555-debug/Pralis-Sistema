CREATE TABLE "produtos_locais_venda" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"bem_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	CONSTRAINT "produtos_locais_venda_pk" PRIMARY KEY("empresa_id","produto_id","bem_id"),
	CONSTRAINT "produtos_locais_venda_ordem_uq" UNIQUE("empresa_id","produto_id","ordem"),
	CONSTRAINT "produtos_locais_venda_ordem_check" CHECK ("produtos_locais_venda"."ordem" >= 1)
);
--> statement-breakpoint
ALTER TABLE "produtos_locais_venda" ADD CONSTRAINT "produtos_locais_venda_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_locais_venda" ADD CONSTRAINT "produtos_locais_venda_bem_fk" FOREIGN KEY ("empresa_id","bem_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "produtos_locais_venda_bem_idx" ON "produtos_locais_venda" USING btree ("empresa_id","bem_id");