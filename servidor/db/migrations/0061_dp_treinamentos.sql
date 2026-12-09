CREATE TABLE "dp_treinamento_registros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"treinamento_id" text NOT NULL,
	"treinamento_versao" integer NOT NULL,
	"data" date NOT NULL,
	"acertos" smallint NOT NULL,
	"total" smallint NOT NULL,
	"nota" smallint NOT NULL,
	"respostas" jsonb NOT NULL,
	"registrado_por" text NOT NULL,
	"registrado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_treinamento_registros_nota_check" CHECK ("dp_treinamento_registros"."total" >= 1 AND "dp_treinamento_registros"."acertos" BETWEEN 0 AND "dp_treinamento_registros"."total" AND "dp_treinamento_registros"."nota" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE "dp_treinamentos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"titulo" text NOT NULL,
	"descricao" text,
	"video_url" text NOT NULL,
	"cargos" text[] DEFAULT '{}' NOT NULL,
	"perguntas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_treinamentos_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "dp_treinamentos_titulo_check" CHECK (length(trim("dp_treinamentos"."titulo")) BETWEEN 3 AND 120),
	CONSTRAINT "dp_treinamentos_descricao_check" CHECK ("dp_treinamentos"."descricao" IS NULL OR length("dp_treinamentos"."descricao") <= 1000),
	CONSTRAINT "dp_treinamentos_video_check" CHECK ("dp_treinamentos"."video_url" ~ '^https://' AND length("dp_treinamentos"."video_url") <= 500),
	CONSTRAINT "dp_treinamentos_perguntas_check" CHECK (jsonb_typeof("dp_treinamentos"."perguntas") = 'array')
);
--> statement-breakpoint
ALTER TABLE "dp_treinamento_registros" ADD CONSTRAINT "dp_treinamento_registros_registrado_por_user_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_treinamento_registros" ADD CONSTRAINT "dp_treinamento_registros_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_treinamento_registros" ADD CONSTRAINT "dp_treinamento_registros_treinamento_fk" FOREIGN KEY ("empresa_id","treinamento_id") REFERENCES "public"."dp_treinamentos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_treinamentos" ADD CONSTRAINT "dp_treinamentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_treinamentos" ADD CONSTRAINT "dp_treinamentos_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_treinamentos" ADD CONSTRAINT "dp_treinamentos_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dp_treinamento_registros_colaborador_idx" ON "dp_treinamento_registros" USING btree ("empresa_id","colaborador_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "dp_treinamentos_titulo_uq" ON "dp_treinamentos" USING btree ("empresa_id",lower(trim("titulo"))) WHERE "dp_treinamentos"."ativo";