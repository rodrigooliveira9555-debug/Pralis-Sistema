CREATE TABLE "patrimonio_bem_processos" (
	"empresa_id" uuid NOT NULL,
	"bem_id" text NOT NULL,
	"tipo_processo_id" text NOT NULL,
	CONSTRAINT "patrimonio_bem_processos_empresa_id_bem_id_tipo_processo_id_pk" PRIMARY KEY("empresa_id","bem_id","tipo_processo_id")
);
--> statement-breakpoint
CREATE TABLE "patrimonio_bem_utensilios" (
	"empresa_id" uuid NOT NULL,
	"bem_id" text NOT NULL,
	"utensilio_id" text NOT NULL,
	CONSTRAINT "patrimonio_bem_utensilios_empresa_id_bem_id_utensilio_id_pk" PRIMARY KEY("empresa_id","bem_id","utensilio_id"),
	CONSTRAINT "patrimonio_bem_utensilios_diferentes" CHECK ("patrimonio_bem_utensilios"."bem_id" <> "patrimonio_bem_utensilios"."utensilio_id")
);
--> statement-breakpoint
CREATE TABLE "patrimonio_bens" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"numero" text,
	"nome" text NOT NULL,
	"categoria" text,
	"situacao" text DEFAULT 'ativo' NOT NULL,
	"local_id" text,
	"dados" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patrimonio_bens_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "patrimonio_bens_situacao_check" CHECK ("patrimonio_bens"."situacao" in ('ativo', 'inativo', 'manutencao', 'estoque', 'emprestado', 'baixado'))
);
--> statement-breakpoint
CREATE TABLE "tipos_processo" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tipos_processo_empresa_id_id_pk" PRIMARY KEY("empresa_id","id")
);
--> statement-breakpoint
ALTER TABLE "patrimonio_bem_processos" ADD CONSTRAINT "patrimonio_bem_processos_bem_fk" FOREIGN KEY ("empresa_id","bem_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patrimonio_bem_processos" ADD CONSTRAINT "patrimonio_bem_processos_tipo_fk" FOREIGN KEY ("empresa_id","tipo_processo_id") REFERENCES "public"."tipos_processo"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patrimonio_bem_utensilios" ADD CONSTRAINT "patrimonio_bem_utensilios_bem_fk" FOREIGN KEY ("empresa_id","bem_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patrimonio_bem_utensilios" ADD CONSTRAINT "patrimonio_bem_utensilios_utensilio_fk" FOREIGN KEY ("empresa_id","utensilio_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patrimonio_bens" ADD CONSTRAINT "patrimonio_bens_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tipos_processo" ADD CONSTRAINT "tipos_processo_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "patrimonio_bens_numero_uq" ON "patrimonio_bens" USING btree ("empresa_id","numero") WHERE "patrimonio_bens"."numero" is not null;--> statement-breakpoint
CREATE INDEX "patrimonio_bens_categoria_idx" ON "patrimonio_bens" USING btree ("empresa_id","categoria","situacao");--> statement-breakpoint
CREATE UNIQUE INDEX "tipos_processo_nome_uq" ON "tipos_processo" USING btree ("empresa_id",lower("nome"));