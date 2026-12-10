CREATE TABLE "dp_carreira_degraus" (
	"empresa_id" uuid NOT NULL,
	"carreira_id" text NOT NULL,
	"ordem" smallint NOT NULL,
	"cargo_id" text NOT NULL,
	"faixa_minima_centavos" integer,
	"faixa_maxima_centavos" integer,
	"meses_minimos" smallint,
	"treinamentos_exigidos" text[] DEFAULT '{}'::text[] NOT NULL,
	"nota_minima" smallint,
	CONSTRAINT "dp_carreira_degraus_pk" PRIMARY KEY("empresa_id","carreira_id","ordem"),
	CONSTRAINT "dp_carreira_degraus_ordem_check" CHECK ("dp_carreira_degraus"."ordem" BETWEEN 1 AND 10),
	CONSTRAINT "dp_carreira_degraus_faixa_check" CHECK (("dp_carreira_degraus"."faixa_minima_centavos" IS NULL OR "dp_carreira_degraus"."faixa_minima_centavos" > 0) AND ("dp_carreira_degraus"."faixa_maxima_centavos" IS NULL OR "dp_carreira_degraus"."faixa_maxima_centavos" > 0) AND ("dp_carreira_degraus"."faixa_minima_centavos" IS NULL OR "dp_carreira_degraus"."faixa_maxima_centavos" IS NULL OR "dp_carreira_degraus"."faixa_maxima_centavos" >= "dp_carreira_degraus"."faixa_minima_centavos")),
	CONSTRAINT "dp_carreira_degraus_meses_check" CHECK ("dp_carreira_degraus"."meses_minimos" IS NULL OR "dp_carreira_degraus"."meses_minimos" BETWEEN 0 AND 600),
	CONSTRAINT "dp_carreira_degraus_nota_check" CHECK ("dp_carreira_degraus"."nota_minima" IS NULL OR "dp_carreira_degraus"."nota_minima" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE "dp_carreiras" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"observacao" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_carreiras_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "dp_carreiras_nome_check" CHECK (length(trim("dp_carreiras"."nome")) BETWEEN 2 AND 80),
	CONSTRAINT "dp_carreiras_observacao_check" CHECK ("dp_carreiras"."observacao" IS NULL OR length("dp_carreiras"."observacao") <= 500)
);
--> statement-breakpoint
ALTER TABLE "dp_carreira_degraus" ADD CONSTRAINT "dp_carreira_degraus_carreira_fk" FOREIGN KEY ("empresa_id","carreira_id") REFERENCES "public"."dp_carreiras"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_carreiras" ADD CONSTRAINT "dp_carreiras_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_carreiras" ADD CONSTRAINT "dp_carreiras_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_carreiras" ADD CONSTRAINT "dp_carreiras_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dp_carreira_degraus_cargo_idx" ON "dp_carreira_degraus" USING btree ("empresa_id","cargo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dp_carreiras_nome_uq" ON "dp_carreiras" USING btree ("empresa_id",lower(trim("nome"))) WHERE "dp_carreiras"."ativo";--> statement-breakpoint
