CREATE TABLE "colaborador_checklist" (
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"processo" text NOT NULL,
	"item" text NOT NULL,
	"situacao" text,
	"concluido_em" date,
	"responsavel_id" text,
	"prazo" date,
	"observacao" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaborador_checklist_pk" PRIMARY KEY("empresa_id","colaborador_id","processo","item"),
	CONSTRAINT "colaborador_checklist_processo_check" CHECK ("colaborador_checklist"."processo" IN ('admissao','demissao')),
	CONSTRAINT "colaborador_checklist_item_check" CHECK ("colaborador_checklist"."item" ~ '^[a-z_]{2,30}$'),
	CONSTRAINT "colaborador_checklist_situacao_check" CHECK ("colaborador_checklist"."situacao" IS NULL OR "colaborador_checklist"."situacao" IN ('entregue','nao_aplicavel')),
	CONSTRAINT "colaborador_checklist_concluido_check" CHECK (("colaborador_checklist"."situacao" IS NOT DISTINCT FROM 'entregue') = ("colaborador_checklist"."concluido_em" IS NOT NULL)),
	CONSTRAINT "colaborador_checklist_motivo_check" CHECK ("colaborador_checklist"."situacao" IS DISTINCT FROM 'nao_aplicavel' OR "colaborador_checklist"."observacao" IS NOT NULL),
	CONSTRAINT "colaborador_checklist_observacao_check" CHECK ("colaborador_checklist"."observacao" IS NULL OR length("colaborador_checklist"."observacao") <= 500)
);
--> statement-breakpoint
ALTER TABLE "colaborador_checklist" ADD CONSTRAINT "colaborador_checklist_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;