CREATE TABLE "compras_unidades_medida" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"sigla" text NOT NULL,
	"nome" text NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "compras_unidades_medida_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "compras_unidades_medida_sigla_check" CHECK ("compras_unidades_medida"."sigla" ~ '^[A-Z0-9/]{1,6}$'),
	CONSTRAINT "compras_unidades_medida_nome_check" CHECK (char_length(btrim("compras_unidades_medida"."nome")) between 1 and 40)
);
--> statement-breakpoint
ALTER TABLE "compras_unidades_medida" ADD CONSTRAINT "compras_unidades_medida_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "compras_unidades_medida_sigla_uq" ON "compras_unidades_medida" USING btree ("empresa_id","sigla");