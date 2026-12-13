CREATE TABLE "colaborador_contrato_experiencia" (
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"inicio" date NOT NULL,
	"primeira_etapa_dias" integer NOT NULL,
	"prorrogacao_dias" integer DEFAULT 0 NOT NULL,
	"observacoes" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaborador_contrato_experiencia_pk" PRIMARY KEY("empresa_id","colaborador_id"),
	CONSTRAINT "colaborador_contrato_experiencia_primeira_check" CHECK ("colaborador_contrato_experiencia"."primeira_etapa_dias" BETWEEN 1 AND 90),
	CONSTRAINT "colaborador_contrato_experiencia_prorrogacao_check" CHECK ("colaborador_contrato_experiencia"."prorrogacao_dias" BETWEEN 0 AND 89),
	CONSTRAINT "colaborador_contrato_experiencia_total_check" CHECK ("colaborador_contrato_experiencia"."primeira_etapa_dias" + "colaborador_contrato_experiencia"."prorrogacao_dias" <= 90),
	CONSTRAINT "colaborador_contrato_experiencia_observacoes_check" CHECK ("colaborador_contrato_experiencia"."observacoes" IS NULL OR length("colaborador_contrato_experiencia"."observacoes") <= 2000)
);
--> statement-breakpoint
ALTER TABLE "colaborador_contrato_experiencia" ADD CONSTRAINT "colaborador_contrato_experiencia_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;