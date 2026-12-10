CREATE TABLE "dp_setor_etapas" (
	"empresa_id" uuid NOT NULL,
	"local_id" text NOT NULL,
	"etapa" smallint NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_setor_etapas_pk" PRIMARY KEY("empresa_id","local_id","etapa"),
	CONSTRAINT "dp_setor_etapas_etapa_check" CHECK ("dp_setor_etapas"."etapa" BETWEEN 1 AND 11)
);
--> statement-breakpoint
ALTER TABLE "dp_setor_etapas" ADD CONSTRAINT "dp_setor_etapas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_setor_etapas" ADD CONSTRAINT "dp_setor_etapas_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;