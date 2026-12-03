CREATE TABLE "horarios" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"nome" text NOT NULL,
	"sigla" text,
	"escala" text,
	"dias_semana" smallint[] NOT NULL,
	"entrada" time,
	"saida" time,
	"intervalo_inicio" time,
	"intervalo_min" smallint,
	"carga_semanal_min" integer,
	"por_dia" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ativo" boolean NOT NULL,
	"modelo" jsonb NOT NULL,
	CONSTRAINT "horarios_empresa_id_id_pk" PRIMARY KEY("empresa_id","id")
);
--> statement-breakpoint
ALTER TABLE "horarios" ADD CONSTRAINT "horarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "horarios_empresa_ativo_idx" ON "horarios" USING btree ("empresa_id","ativo");