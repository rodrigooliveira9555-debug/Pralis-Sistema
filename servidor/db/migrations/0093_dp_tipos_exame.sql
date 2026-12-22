CREATE TABLE "dp_tipos_exame" (
	"empresa_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"nome_chave" text NOT NULL,
	"grupo" text NOT NULL,
	"codigo_esocial" text,
	"preparatorio" text,
	"prestador_id" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_tipos_exame_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "dp_tipos_exame_nome_uq" UNIQUE("empresa_id","nome_chave"),
	CONSTRAINT "dp_tipos_exame_nome_check" CHECK (length(trim("dp_tipos_exame"."nome")) BETWEEN 2 AND 80),
	CONSTRAINT "dp_tipos_exame_grupo_check" CHECK ("dp_tipos_exame"."grupo" IN ('clinico','complementar')),
	CONSTRAINT "dp_tipos_exame_esocial_check" CHECK ("dp_tipos_exame"."codigo_esocial" IS NULL OR "dp_tipos_exame"."codigo_esocial" ~ '^[0-9]{4}$'),
	CONSTRAINT "dp_tipos_exame_preparatorio_check" CHECK ("dp_tipos_exame"."preparatorio" IS NULL OR length("dp_tipos_exame"."preparatorio") <= 1000)
);
--> statement-breakpoint
ALTER TABLE "dp_tipos_exame" ADD CONSTRAINT "dp_tipos_exame_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;