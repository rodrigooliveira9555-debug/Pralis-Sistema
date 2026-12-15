-- P-97, entrega 2 (SQL aprovado pelo Zé em 15/12/2026): a TBCA importada por arquivo e o código dela no ingrediente. Só acrescenta.
CREATE TABLE "producao_tbca_importada" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"colunas" jsonb NOT NULL,
	"linhas" jsonb NOT NULL,
	"importada_por" text,
	"importada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_tbca_importada_formato_check" CHECK (jsonb_typeof("producao_tbca_importada"."colunas") = 'array' and jsonb_typeof("producao_tbca_importada"."linhas") = 'array' and jsonb_array_length("producao_tbca_importada"."linhas") > 0)
);
--> statement-breakpoint
ALTER TABLE "producao_ingredientes" ADD COLUMN "tbca_codigo" text;--> statement-breakpoint
ALTER TABLE "producao_tbca_importada" ADD CONSTRAINT "producao_tbca_importada_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "producao_ingredientes_tbca_uq" ON "producao_ingredientes" USING btree ("empresa_id","tbca_codigo") WHERE "producao_ingredientes"."ativo" AND "producao_ingredientes"."tbca_codigo" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "producao_ingredientes" ADD CONSTRAINT "producao_ingredientes_tbca_check" CHECK ("producao_ingredientes"."tbca_codigo" is null or "producao_ingredientes"."tbca_codigo" ~ '^[A-Za-z0-9]{1,20}$');