CREATE TABLE "convites_cadastro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"token_hash" text NOT NULL,
	"canal" text NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"situacao" text DEFAULT 'aberto' NOT NULL,
	"dados" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"recebido_em" timestamp with time zone,
	"decidido_por" text,
	"decidido_em" timestamp with time zone,
	CONSTRAINT "convites_cadastro_tipo_check" CHECK ("convites_cadastro"."tipo" in ('fornecedor')),
	CONSTRAINT "convites_cadastro_canal_check" CHECK ("convites_cadastro"."canal" in ('whatsapp', 'email', 'sms', 'link')),
	CONSTRAINT "convites_cadastro_situacao_check" CHECK ("convites_cadastro"."situacao" in ('aberto', 'recebido', 'aprovado', 'recusado', 'cancelado')),
	CONSTRAINT "convites_cadastro_hash_check" CHECK ("convites_cadastro"."token_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "convites_cadastro_dados_check" CHECK (jsonb_typeof("convites_cadastro"."dados") = 'object' and pg_column_size("convites_cadastro"."dados") < 32768)
);
--> statement-breakpoint
ALTER TABLE "convites_cadastro" ADD CONSTRAINT "convites_cadastro_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convites_cadastro" ADD CONSTRAINT "convites_cadastro_criado_por_fk" FOREIGN KEY ("empresa_id","criado_por") REFERENCES "public"."perfis_usuarios"("empresa_id","usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "convites_cadastro_token_uq" ON "convites_cadastro" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "convites_cadastro_empresa_idx" ON "convites_cadastro" USING btree ("empresa_id","situacao");