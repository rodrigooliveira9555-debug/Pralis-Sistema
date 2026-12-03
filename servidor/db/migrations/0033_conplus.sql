CREATE TABLE "conplus_codigos" (
	"empresa_id" uuid NOT NULL,
	"tabela" text NOT NULL,
	"cnpj" text DEFAULT '' NOT NULL,
	"codigo" text NOT NULL,
	"descricao" text NOT NULL,
	"dados" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"importado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"importado_por" text NOT NULL,
	CONSTRAINT "conplus_codigos_empresa_id_tabela_cnpj_codigo_pk" PRIMARY KEY("empresa_id","tabela","cnpj","codigo"),
	CONSTRAINT "conplus_codigos_tabela_check" CHECK ("conplus_codigos"."tabela" ~ '^[a-z][a-z_]*$'),
	CONSTRAINT "conplus_codigos_cnpj_check" CHECK ("conplus_codigos"."cnpj" = '' OR "conplus_codigos"."cnpj" ~ '^[0-9]{14}$')
);
--> statement-breakpoint
CREATE TABLE "conplus_contratos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cnpj" text NOT NULL,
	"contrato" integer NOT NULL,
	"nome_cifrado" text NOT NULL,
	"cpf_cifrado" text NOT NULL,
	"cpf_busca" text NOT NULL,
	"data_admissao" date,
	"data_demissao" date,
	"codigo_estab" text DEFAULT '' NOT NULL,
	"codigo_tipo_contrato" text DEFAULT '' NOT NULL,
	"descr_tipo_contrato" text DEFAULT '' NOT NULL,
	"origem" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	CONSTRAINT "conplus_contratos_empresa_cnpj_contrato_uq" UNIQUE("empresa_id","cnpj","contrato"),
	CONSTRAINT "conplus_contratos_cnpj_check" CHECK ("conplus_contratos"."cnpj" ~ '^[0-9]{14}$'),
	CONSTRAINT "conplus_contratos_contrato_check" CHECK ("conplus_contratos"."contrato" > 0),
	CONSTRAINT "conplus_contratos_origem_check" CHECK ("conplus_contratos"."origem" IN ('conplus', 'manual'))
);
--> statement-breakpoint
CREATE TABLE "conplus_eventos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cnpj" text NOT NULL,
	"periodo" integer NOT NULL,
	"contrato" integer NOT NULL,
	"seq" integer NOT NULL,
	"evento" integer NOT NULL,
	"referencia_centesimos" integer NOT NULL,
	"valor_centavos" integer NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conplus_eventos_chave_uq" UNIQUE("empresa_id","cnpj","periodo","contrato","seq"),
	CONSTRAINT "conplus_eventos_cnpj_check" CHECK ("conplus_eventos"."cnpj" ~ '^[0-9]{14}$'),
	CONSTRAINT "conplus_eventos_positivos_check" CHECK ("conplus_eventos"."periodo" > 0 AND "conplus_eventos"."contrato" > 0 AND "conplus_eventos"."seq" > 0 AND "conplus_eventos"."evento" > 0),
	CONSTRAINT "conplus_eventos_valores_check" CHECK ("conplus_eventos"."referencia_centesimos" >= 0 AND "conplus_eventos"."valor_centavos" >= 0)
);
--> statement-breakpoint
CREATE TABLE "conplus_eventos_seq" (
	"empresa_id" uuid NOT NULL,
	"cnpj" text NOT NULL,
	"periodo" integer NOT NULL,
	"contrato" integer NOT NULL,
	"ultimo" integer NOT NULL,
	CONSTRAINT "conplus_eventos_seq_empresa_id_cnpj_periodo_contrato_pk" PRIMARY KEY("empresa_id","cnpj","periodo","contrato"),
	CONSTRAINT "conplus_eventos_seq_ultimo_check" CHECK ("conplus_eventos_seq"."ultimo" > 0)
);
--> statement-breakpoint
ALTER TABLE "conplus_codigos" ADD CONSTRAINT "conplus_codigos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conplus_codigos" ADD CONSTRAINT "conplus_codigos_importado_por_user_id_fk" FOREIGN KEY ("importado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conplus_contratos" ADD CONSTRAINT "conplus_contratos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conplus_contratos" ADD CONSTRAINT "conplus_contratos_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conplus_eventos" ADD CONSTRAINT "conplus_eventos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conplus_eventos" ADD CONSTRAINT "conplus_eventos_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conplus_eventos_seq" ADD CONSTRAINT "conplus_eventos_seq_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conplus_contratos_cpf_busca_idx" ON "conplus_contratos" USING btree ("empresa_id","cpf_busca");