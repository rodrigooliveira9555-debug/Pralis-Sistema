CREATE TABLE "posto_exames" (
	"empresa_id" uuid NOT NULL,
	"posto_id" text NOT NULL,
	"cargo_chave" text NOT NULL,
	"periodicidade_meses" integer,
	"complementares" text[] DEFAULT '{}' NOT NULL,
	"observacao" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posto_exames_pk" PRIMARY KEY("empresa_id","posto_id"),
	CONSTRAINT "posto_exames_periodicidade_check" CHECK ("posto_exames"."periodicidade_meses" IS NULL OR "posto_exames"."periodicidade_meses" BETWEEN 1 AND 60),
	CONSTRAINT "posto_exames_observacao_check" CHECK ("posto_exames"."observacao" IS NULL OR length("posto_exames"."observacao") <= 500)
);
--> statement-breakpoint
CREATE TABLE "uniforme_posto_pecas" (
	"empresa_id" uuid NOT NULL,
	"posto_id" text NOT NULL,
	"peca_id" text NOT NULL,
	"quantidade" smallint NOT NULL,
	CONSTRAINT "uniforme_posto_pecas_pk" PRIMARY KEY("empresa_id","posto_id","peca_id"),
	CONSTRAINT "uniforme_posto_pecas_qtd_check" CHECK ("uniforme_posto_pecas"."quantidade" BETWEEN 1 AND 3)
);
--> statement-breakpoint
CREATE TABLE "uniforme_postos" (
	"empresa_id" uuid NOT NULL,
	"posto_id" text NOT NULL,
	"cargo_chave" text NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uniforme_postos_pk" PRIMARY KEY("empresa_id","posto_id")
);
--> statement-breakpoint
ALTER TABLE "agenda_compromissos" ADD COLUMN "rotina_posto_id" text;--> statement-breakpoint
ALTER TABLE "posto_exames" ADD CONSTRAINT "posto_exames_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_posto_pecas" ADD CONSTRAINT "uniforme_posto_pecas_posto_fk" FOREIGN KEY ("empresa_id","posto_id") REFERENCES "public"."uniforme_postos"("empresa_id","posto_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uniforme_postos" ADD CONSTRAINT "uniforme_postos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_compromissos" ADD CONSTRAINT "agenda_compromissos_rotina_posto_check" CHECK ("agenda_compromissos"."rotina_posto_id" IS NULL OR char_length("agenda_compromissos"."rotina_posto_id") BETWEEN 1 AND 80);