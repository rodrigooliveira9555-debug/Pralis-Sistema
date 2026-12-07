CREATE TABLE "colaborador_desligamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"situacao" text DEFAULT 'andamento' NOT NULL,
	"iniciado_por" text NOT NULL,
	"iniciado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"data_desligamento" date,
	"observacoes" text,
	"exame_id" text,
	"concluido_por" text,
	"concluido_em" timestamp with time zone,
	"cancelado_por" text,
	"cancelado_em" timestamp with time zone,
	"versao" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "colaborador_desligamentos_situacao_check" CHECK ("colaborador_desligamentos"."situacao" IN ('andamento','concluido','cancelado')),
	CONSTRAINT "colaborador_desligamentos_concluido_check" CHECK (("colaborador_desligamentos"."situacao" = 'concluido') = ("colaborador_desligamentos"."data_desligamento" IS NOT NULL AND "colaborador_desligamentos"."concluido_em" IS NOT NULL)),
	CONSTRAINT "colaborador_desligamentos_cancelado_check" CHECK (("colaborador_desligamentos"."situacao" = 'cancelado') = ("colaborador_desligamentos"."cancelado_em" IS NOT NULL)),
	CONSTRAINT "colaborador_desligamentos_observacoes_check" CHECK ("colaborador_desligamentos"."observacoes" IS NULL OR length("colaborador_desligamentos"."observacoes") <= 1000)
);
--> statement-breakpoint
ALTER TABLE "colaborador_desligamentos" ADD CONSTRAINT "colaborador_desligamentos_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "colaborador_desligamentos_um_andamento" ON "colaborador_desligamentos" USING btree ("empresa_id","colaborador_id") WHERE "colaborador_desligamentos"."situacao" = 'andamento';