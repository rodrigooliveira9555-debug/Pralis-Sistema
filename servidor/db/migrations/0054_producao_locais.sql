CREATE TABLE "producao_copias_documento" (
	"empresa_id" uuid NOT NULL,
	"parte" text NOT NULL,
	"itens" integer NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_copias_documento_pk" PRIMARY KEY("empresa_id","parte")
);
--> statement-breakpoint
CREATE TABLE "producao_equipe" (
	"empresa_id" uuid NOT NULL,
	"cargo_nome" text NOT NULL,
	"pessoas" smallint NOT NULL,
	"atualizado_por" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_equipe_pk" PRIMARY KEY("empresa_id","cargo_nome"),
	CONSTRAINT "producao_equipe_pessoas_check" CHECK ("producao_equipe"."pessoas" between 1 and 200),
	CONSTRAINT "producao_equipe_cargo_check" CHECK ("producao_equipe"."cargo_nome" = upper(trim("producao_equipe"."cargo_nome")) and length("producao_equipe"."cargo_nome") >= 1)
);
--> statement-breakpoint
CREATE TABLE "producao_locais" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"nome_chave" text NOT NULL,
	"local_id" text NOT NULL,
	"unidade_id" text,
	"modelo" text NOT NULL,
	"atende" text[] DEFAULT '{}'::text[] NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_locais_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "producao_locais_nome_uq" UNIQUE("empresa_id","nome_chave"),
	CONSTRAINT "producao_locais_nome_check" CHECK (length(trim("producao_locais"."nome")) >= 2),
	CONSTRAINT "producao_locais_modelo_check" CHECK ("producao_locais"."modelo" in ('unificada', 'individual'))
);
--> statement-breakpoint
CREATE TABLE "producao_regras_vinculo" (
	"empresa_id" uuid NOT NULL,
	"vinculo" text NOT NULL,
	"tratamento" text,
	"atualizado_por" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_regras_vinculo_pk" PRIMARY KEY("empresa_id","vinculo"),
	CONSTRAINT "producao_regras_vinculo_vinculo_check" CHECK ("producao_regras_vinculo"."vinculo" in ('matriz', 'filial', 'grupo', 'franquia', 'parceira', 'associado')),
	CONSTRAINT "producao_regras_vinculo_tratamento_check" CHECK ("producao_regras_vinculo"."tratamento" is null or "producao_regras_vinculo"."tratamento" in ('transferencia', 'compra_venda'))
);
--> statement-breakpoint
ALTER TABLE "producao_copias_documento" ADD CONSTRAINT "producao_copias_documento_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_equipe" ADD CONSTRAINT "producao_equipe_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_locais" ADD CONSTRAINT "producao_locais_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_regras_vinculo" ADD CONSTRAINT "producao_regras_vinculo_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;