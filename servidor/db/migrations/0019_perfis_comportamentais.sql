CREATE TABLE "perfil_caracteristicas" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"traco" text NOT NULL,
	"nome" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text,
	CONSTRAINT "perfil_caracteristicas_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "perfil_caracteristicas_id_check" CHECK ("perfil_caracteristicas"."id" ~ '^[A-Za-z0-9_.:-]{1,100}$'),
	CONSTRAINT "perfil_caracteristicas_traco_check" CHECK ("perfil_caracteristicas"."traco" in ('criatividade', 'comunicacao', 'conexao', 'influencia', 'planejamento', 'execucao')),
	CONSTRAINT "perfil_caracteristicas_nome_check" CHECK (char_length("perfil_caracteristicas"."nome") between 1 and 80 and char_length("perfil_caracteristicas"."descricao") <= 300)
);
--> statement-breakpoint
CREATE TABLE "perfil_pessoas" (
	"empresa_id" uuid NOT NULL,
	"usuario_id" text NOT NULL,
	"niveis" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"caracteristica_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text,
	CONSTRAINT "perfil_pessoas_empresa_id_usuario_id_pk" PRIMARY KEY("empresa_id","usuario_id"),
	CONSTRAINT "perfil_pessoas_niveis_check" CHECK (jsonb_typeof("perfil_pessoas"."niveis") = 'object')
);
--> statement-breakpoint
ALTER TABLE "perfil_caracteristicas" ADD CONSTRAINT "perfil_caracteristicas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perfil_pessoas" ADD CONSTRAINT "perfil_pessoas_usuario_fk" FOREIGN KEY ("empresa_id","usuario_id") REFERENCES "public"."perfis_usuarios"("empresa_id","usuario_id") ON DELETE no action ON UPDATE no action;