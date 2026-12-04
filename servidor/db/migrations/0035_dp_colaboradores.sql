CREATE TABLE "colaborador_postos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"posto_id" text NOT NULL,
	"inicio" date NOT NULL,
	"fim" date,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaborador_postos_fim_check" CHECK ("colaborador_postos"."fim" IS NULL OR "colaborador_postos"."fim" >= "colaborador_postos"."inicio")
);
--> statement-breakpoint
CREATE TABLE "colaboradores" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"situacao" text DEFAULT 'candidato' NOT NULL,
	"nome" text NOT NULL,
	"cpf_cifrado" text NOT NULL,
	"cpf_hash" text NOT NULL,
	"whatsapp_cifrado" text,
	"email_cifrado" text,
	"nascimento" date,
	"turno" text,
	"versao" integer DEFAULT 1 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "colaboradores_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "colaboradores_situacao_check" CHECK ("colaboradores"."situacao" IN ('candidato','ativo','inativo','cancelado'))
);
--> statement-breakpoint
ALTER TABLE "colaborador_postos" ADD CONSTRAINT "colaborador_postos_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "colaboradores" ADD CONSTRAINT "colaboradores_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "colaborador_postos_um_aberto" ON "colaborador_postos" USING btree ("empresa_id","colaborador_id") WHERE "colaborador_postos"."fim" IS NULL;--> statement-breakpoint
CREATE INDEX "colaborador_postos_posto_idx" ON "colaborador_postos" USING btree ("empresa_id","posto_id") WHERE "colaborador_postos"."fim" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "colaboradores_cpf_uq" ON "colaboradores" USING btree ("empresa_id","cpf_hash");