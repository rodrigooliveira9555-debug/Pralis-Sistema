CREATE TABLE "colaborador_devolucoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"tipo" text NOT NULL,
	"descricao" text NOT NULL,
	"identificacao" text,
	"situacao" text DEFAULT 'pendente' NOT NULL,
	"devolvido_em" date,
	"observacao" text,
	"removido_por" text,
	"removido_em" timestamp with time zone,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaborador_devolucoes_tipo_check" CHECK ("colaborador_devolucoes"."tipo" IN ('cracha','chave','epi','outro')),
	CONSTRAINT "colaborador_devolucoes_descricao_check" CHECK (length("colaborador_devolucoes"."descricao") BETWEEN 1 AND 120),
	CONSTRAINT "colaborador_devolucoes_identificacao_check" CHECK ("colaborador_devolucoes"."identificacao" IS NULL OR length("colaborador_devolucoes"."identificacao") <= 60),
	CONSTRAINT "colaborador_devolucoes_situacao_check" CHECK ("colaborador_devolucoes"."situacao" IN ('pendente','devolvido','nao_devolvido')),
	CONSTRAINT "colaborador_devolucoes_devolvido_check" CHECK (("colaborador_devolucoes"."situacao" = 'devolvido') = ("colaborador_devolucoes"."devolvido_em" IS NOT NULL)),
	CONSTRAINT "colaborador_devolucoes_motivo_check" CHECK ("colaborador_devolucoes"."situacao" <> 'nao_devolvido' OR "colaborador_devolucoes"."observacao" IS NOT NULL),
	CONSTRAINT "colaborador_devolucoes_observacao_check" CHECK ("colaborador_devolucoes"."observacao" IS NULL OR length("colaborador_devolucoes"."observacao") <= 500),
	CONSTRAINT "colaborador_devolucoes_removido_check" CHECK (("colaborador_devolucoes"."removido_em" IS NULL) = ("colaborador_devolucoes"."removido_por" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "colaborador_devolucoes" ADD CONSTRAINT "colaborador_devolucoes_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "colaborador_devolucoes_pessoa_idx" ON "colaborador_devolucoes" USING btree ("empresa_id","colaborador_id");