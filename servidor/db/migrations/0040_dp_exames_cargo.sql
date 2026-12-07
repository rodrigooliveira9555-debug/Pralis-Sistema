CREATE TABLE "cargo_exames" (
	"empresa_id" uuid NOT NULL,
	"cargo_chave" text NOT NULL,
	"periodicidade_meses" integer,
	"complementares" text[] DEFAULT '{}' NOT NULL,
	"observacao" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cargo_exames_empresa_id_cargo_chave_pk" PRIMARY KEY("empresa_id","cargo_chave"),
	CONSTRAINT "cargo_exames_periodicidade_check" CHECK ("cargo_exames"."periodicidade_meses" IS NULL OR "cargo_exames"."periodicidade_meses" BETWEEN 1 AND 60),
	CONSTRAINT "cargo_exames_observacao_check" CHECK ("cargo_exames"."observacao" IS NULL OR length("cargo_exames"."observacao") <= 500)
);
--> statement-breakpoint
ALTER TABLE "colaborador_exames" ADD COLUMN "vence_em" date;--> statement-breakpoint
ALTER TABLE "cargo_exames" ADD CONSTRAINT "cargo_exames_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "colaborador_exames_vence_em_idx" ON "colaborador_exames" USING btree ("empresa_id","vence_em") WHERE "colaborador_exames"."vence_em" IS NOT NULL;