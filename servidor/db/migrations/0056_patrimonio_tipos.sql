CREATE TABLE "patrimonio_tipos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"nome_chave" text NOT NULL,
	"grupo_id" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patrimonio_tipos_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "patrimonio_tipos_nome_check" CHECK (char_length(btrim("patrimonio_tipos"."nome")) between 1 and 60),
	CONSTRAINT "patrimonio_tipos_grupo_check" CHECK ("patrimonio_tipos"."grupo_id" is null or char_length("patrimonio_tipos"."grupo_id") between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "patrimonio_tipos" ADD CONSTRAINT "patrimonio_tipos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "patrimonio_tipos_nome_uq" ON "patrimonio_tipos" USING btree ("empresa_id","nome_chave");