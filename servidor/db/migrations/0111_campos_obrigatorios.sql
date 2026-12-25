CREATE TABLE "campos_obrigatorios" (
	"empresa_id" uuid NOT NULL,
	"formulario" text NOT NULL,
	"campo" text NOT NULL,
	"obrigatorio" boolean NOT NULL,
	"anexo_obrigatorio" boolean,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campos_obrigatorios_empresa_id_formulario_campo_pk" PRIMARY KEY("empresa_id","formulario","campo"),
	CONSTRAINT "campos_obrigatorios_formulario_check" CHECK ("campos_obrigatorios"."formulario" ~ '^[a-z0-9-]{1,60}$'),
	CONSTRAINT "campos_obrigatorios_campo_check" CHECK ("campos_obrigatorios"."campo" ~ '^[a-z0-9-]{1,60}$')
);
--> statement-breakpoint
CREATE TABLE "campos_obrigatorios_historico" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"formulario" text NOT NULL,
	"campo" text NOT NULL,
	"obrigatorio_antes" boolean,
	"obrigatorio_depois" boolean NOT NULL,
	"anexo_antes" boolean,
	"anexo_depois" boolean,
	"alterado_por" text NOT NULL,
	"alterado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campos_obrigatorios" ADD CONSTRAINT "campos_obrigatorios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campos_obrigatorios" ADD CONSTRAINT "campos_obrigatorios_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campos_obrigatorios_historico" ADD CONSTRAINT "campos_obrigatorios_historico_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campos_obrigatorios_historico" ADD CONSTRAINT "campos_obrigatorios_historico_alterado_por_user_id_fk" FOREIGN KEY ("alterado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campos_obrigatorios_historico_empresa_idx" ON "campos_obrigatorios_historico" USING btree ("empresa_id","formulario","alterado_em");