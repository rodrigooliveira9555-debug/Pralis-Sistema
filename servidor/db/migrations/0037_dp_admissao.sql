CREATE TABLE "colaborador_exames" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"colaborador_id" text NOT NULL,
	"tipo" text NOT NULL,
	"agenda" text DEFAULT 'pendente' NOT NULL,
	"data" date,
	"hora" text,
	"resultado" text DEFAULT 'aguardando' NOT NULL,
	"resultado_em" timestamp with time zone,
	"dados_cifrados" text NOT NULL,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaborador_exames_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "colaborador_exames_tipo_check" CHECK ("colaborador_exames"."tipo" IN ('admissional','periodico','retorno','mudanca_funcao','demissional')),
	CONSTRAINT "colaborador_exames_agenda_check" CHECK ("colaborador_exames"."agenda" IN ('pendente','agendado','realizado','cancelado')),
	CONSTRAINT "colaborador_exames_resultado_check" CHECK ("colaborador_exames"."resultado" IN ('aguardando','apto','nao_apto')),
	CONSTRAINT "colaborador_exames_hora_check" CHECK ("colaborador_exames"."hora" IS NULL OR "colaborador_exames"."hora" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
	CONSTRAINT "colaborador_exames_agendado_check" CHECK ("colaborador_exames"."agenda" <> 'agendado' OR ("colaborador_exames"."data" IS NOT NULL AND "colaborador_exames"."hora" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "colaborador_periodo_teste" (
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"inicio" date NOT NULL,
	"fim" date NOT NULL,
	"cancelado" boolean DEFAULT false NOT NULL,
	"observacoes" text,
	"decisao" text,
	"decidido_por" text,
	"decidido_em" timestamp with time zone,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaborador_periodo_teste_pk" PRIMARY KEY("empresa_id","colaborador_id"),
	CONSTRAINT "colaborador_periodo_teste_datas_check" CHECK ("colaborador_periodo_teste"."fim" >= "colaborador_periodo_teste"."inicio"),
	CONSTRAINT "colaborador_periodo_teste_decisao_check" CHECK ("colaborador_periodo_teste"."decisao" IS NULL OR "colaborador_periodo_teste"."decisao" IN ('aprovado','reprovado')),
	CONSTRAINT "colaborador_periodo_teste_decidido_check" CHECK (("colaborador_periodo_teste"."decisao" IS NULL) = ("colaborador_periodo_teste"."decidido_em" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "colaboradores" ADD COLUMN "ativado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "colaboradores" ADD COLUMN "ativado_por" text;--> statement-breakpoint
ALTER TABLE "colaborador_exames" ADD CONSTRAINT "colaborador_exames_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "colaborador_periodo_teste" ADD CONSTRAINT "colaborador_periodo_teste_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "colaborador_exames_um_apto" ON "colaborador_exames" USING btree ("empresa_id","colaborador_id") WHERE "colaborador_exames"."tipo" = 'admissional' AND "colaborador_exames"."resultado" = 'apto';