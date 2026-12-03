CREATE TABLE "produtos_producao" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"local_producao_id" text,
	"local_estoque_id" text,
	"conferencia" text DEFAULT 'nenhuma' NOT NULL,
	"por_unidade" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "produtos_producao_pk" PRIMARY KEY("empresa_id","produto_id"),
	CONSTRAINT "produtos_producao_conferencia_check" CHECK ("produtos_producao"."conferencia" in ('nenhuma', '1', '2'))
);
--> statement-breakpoint
ALTER TABLE "produtos_producao" ADD CONSTRAINT "produtos_producao_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;