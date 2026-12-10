CREATE TABLE "dp_cargo_riscos" (
	"empresa_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"cargo_chave" text NOT NULL,
	"tipo" text NOT NULL,
	"perigo" text NOT NULL,
	"nivel" text NOT NULL,
	"componente_id" uuid,
	"medidas" text,
	"epi_pecas" text[] DEFAULT '{}' NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_cargo_riscos_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "dp_cargo_riscos_tipo_check" CHECK ("dp_cargo_riscos"."tipo" IN ('fisico','quimico','biologico','ergonomico','acidente','psicossocial')),
	CONSTRAINT "dp_cargo_riscos_nivel_check" CHECK ("dp_cargo_riscos"."nivel" IN ('baixo','medio','alto','muito_alto')),
	CONSTRAINT "dp_cargo_riscos_perigo_check" CHECK (length(trim("dp_cargo_riscos"."perigo")) BETWEEN 2 AND 200),
	CONSTRAINT "dp_cargo_riscos_medidas_check" CHECK ("dp_cargo_riscos"."medidas" IS NULL OR length("dp_cargo_riscos"."medidas") <= 1000),
	CONSTRAINT "dp_cargo_riscos_componente_check" CHECK ("dp_cargo_riscos"."componente_id" IS NULL OR "dp_cargo_riscos"."tipo" = 'quimico')
);
--> statement-breakpoint
CREATE TABLE "dp_componentes_quimicos" (
	"empresa_id" uuid NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"nome_chave" text NOT NULL,
	"cas" text,
	"restrito" boolean DEFAULT false NOT NULL,
	"motivo" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_componentes_quimicos_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "dp_componentes_quimicos_nome_uq" UNIQUE("empresa_id","nome_chave"),
	CONSTRAINT "dp_componentes_quimicos_nome_check" CHECK (length(trim("dp_componentes_quimicos"."nome")) BETWEEN 2 AND 120),
	CONSTRAINT "dp_componentes_quimicos_cas_check" CHECK ("dp_componentes_quimicos"."cas" IS NULL OR "dp_componentes_quimicos"."cas" ~ '^[0-9]{2,7}-[0-9]{2}-[0-9]$'),
	CONSTRAINT "dp_componentes_quimicos_motivo_check" CHECK ("dp_componentes_quimicos"."motivo" IS NULL OR length("dp_componentes_quimicos"."motivo") <= 500),
	CONSTRAINT "dp_componentes_quimicos_restrito_check" CHECK (NOT "dp_componentes_quimicos"."restrito" OR length(trim(coalesce("dp_componentes_quimicos"."motivo", ''))) >= 3)
);
--> statement-breakpoint
CREATE TABLE "produtos_componentes" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"componente_id" uuid NOT NULL,
	CONSTRAINT "produtos_componentes_pk" PRIMARY KEY("empresa_id","produto_id","componente_id")
);
--> statement-breakpoint
CREATE TABLE "produtos_saneante" (
	"empresa_id" uuid NOT NULL,
	"produto_id" text NOT NULL,
	"registro_anvisa" text,
	"fds_referencia" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "produtos_saneante_pk" PRIMARY KEY("empresa_id","produto_id"),
	CONSTRAINT "produtos_saneante_anvisa_check" CHECK ("produtos_saneante"."registro_anvisa" IS NULL OR length("produtos_saneante"."registro_anvisa") <= 40),
	CONSTRAINT "produtos_saneante_fds_check" CHECK ("produtos_saneante"."fds_referencia" IS NULL OR length("produtos_saneante"."fds_referencia") <= 500)
);
--> statement-breakpoint
ALTER TABLE "dp_cargo_riscos" ADD CONSTRAINT "dp_cargo_riscos_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_cargo_riscos" ADD CONSTRAINT "dp_cargo_riscos_componente_fk" FOREIGN KEY ("empresa_id","componente_id") REFERENCES "public"."dp_componentes_quimicos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_componentes_quimicos" ADD CONSTRAINT "dp_componentes_quimicos_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_componentes" ADD CONSTRAINT "produtos_componentes_saneante_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos_saneante"("empresa_id","produto_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_componentes" ADD CONSTRAINT "produtos_componentes_componente_fk" FOREIGN KEY ("empresa_id","componente_id") REFERENCES "public"."dp_componentes_quimicos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos_saneante" ADD CONSTRAINT "produtos_saneante_produto_fk" FOREIGN KEY ("empresa_id","produto_id") REFERENCES "public"."produtos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dp_cargo_riscos_cargo_idx" ON "dp_cargo_riscos" USING btree ("empresa_id","cargo_chave");