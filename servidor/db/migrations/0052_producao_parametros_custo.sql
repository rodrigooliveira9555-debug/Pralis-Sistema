CREATE TABLE "producao_parametros_custo" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"horas_mes" numeric(6, 2),
	"encargos_pct" numeric(6, 2),
	"preco_kwh" numeric(12, 4),
	"preco_gas_kg" numeric(12, 4),
	"versao" integer DEFAULT 1 NOT NULL,
	"atualizado_por" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "producao_parametros_custo_horas_check" CHECK ("producao_parametros_custo"."horas_mes" is null or "producao_parametros_custo"."horas_mes" > 0),
	CONSTRAINT "producao_parametros_custo_encargos_check" CHECK ("producao_parametros_custo"."encargos_pct" is null or "producao_parametros_custo"."encargos_pct" >= 0),
	CONSTRAINT "producao_parametros_custo_kwh_check" CHECK ("producao_parametros_custo"."preco_kwh" is null or "producao_parametros_custo"."preco_kwh" >= 0),
	CONSTRAINT "producao_parametros_custo_gas_check" CHECK ("producao_parametros_custo"."preco_gas_kg" is null or "producao_parametros_custo"."preco_gas_kg" >= 0)
);
--> statement-breakpoint
ALTER TABLE "producao_parametros_custo" ADD CONSTRAINT "producao_parametros_custo_empresa_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;