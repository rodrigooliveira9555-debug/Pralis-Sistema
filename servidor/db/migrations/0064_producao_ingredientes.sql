CREATE TABLE "producao_ingrediente_produtos" (
	"empresa_id" uuid NOT NULL,
	"ingrediente_id" text NOT NULL,
	"produto_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	CONSTRAINT "producao_ingrediente_produtos_pk" PRIMARY KEY("empresa_id","ingrediente_id","produto_id"),
	CONSTRAINT "producao_ingrediente_produtos_produto_uq" UNIQUE("empresa_id","produto_id"),
	CONSTRAINT "producao_ingrediente_produtos_ordem_check" CHECK ("producao_ingrediente_produtos"."ordem" >= 0)
);
--> statement-breakpoint
CREATE TABLE "producao_ingredientes" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"nome_chave" text NOT NULL,
	"taco_codigo" integer,
	"produto_principal_id" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_ingredientes_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_ingredientes_nome_uq" UNIQUE("empresa_id","nome_chave"),
	CONSTRAINT "producao_ingredientes_nome_check" CHECK (length(trim("producao_ingredientes"."nome")) between 1 and 80),
	CONSTRAINT "producao_ingredientes_taco_check" CHECK ("producao_ingredientes"."taco_codigo" is null or "producao_ingredientes"."taco_codigo" > 0)
);
--> statement-breakpoint
CREATE TABLE "producao_taco_importada" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"nome" text NOT NULL,
	"colunas" jsonb NOT NULL,
	"linhas" jsonb NOT NULL,
	"importada_por" text,
	"importada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_taco_importada_formato_check" CHECK (jsonb_typeof("producao_taco_importada"."colunas") = 'array' and jsonb_typeof("producao_taco_importada"."linhas") = 'array' and jsonb_array_length("producao_taco_importada"."linhas") > 0)
);
--> statement-breakpoint
ALTER TABLE "producao_ingrediente_produtos" ADD CONSTRAINT "producao_ingrediente_produtos_ingrediente_fk" FOREIGN KEY ("empresa_id","ingrediente_id") REFERENCES "public"."producao_ingredientes"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ingrediente_produtos" ADD CONSTRAINT "producao_ingrediente_produtos_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ingredientes" ADD CONSTRAINT "producao_ingredientes_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_taco_importada" ADD CONSTRAINT "producao_taco_importada_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;