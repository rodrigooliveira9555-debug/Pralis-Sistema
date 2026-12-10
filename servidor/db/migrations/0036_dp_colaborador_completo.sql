CREATE TABLE "colaborador_completo" (
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"dados_cifrados" text NOT NULL,
	"dependentes" integer DEFAULT 0 NOT NULL,
	"concluido_por" text NOT NULL,
	"concluido_em" timestamp with time zone DEFAULT now() NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaborador_completo_pk" PRIMARY KEY("empresa_id","colaborador_id"),
	CONSTRAINT "colaborador_completo_dependentes_check" CHECK ("colaborador_completo"."dependentes" between 0 and 100)
);
--> statement-breakpoint
ALTER TABLE "colaborador_completo" ADD CONSTRAINT "colaborador_completo_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;