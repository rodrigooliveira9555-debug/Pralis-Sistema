CREATE TABLE "postos" (
	"empresa_id" uuid NOT NULL,
	"id" text NOT NULL,
	"local_id" text NOT NULL,
	"cargo_id" text NOT NULL,
	"horario_id" text,
	"contratacao" text NOT NULL,
	"pagamento" text NOT NULL,
	"vagas_previstas" smallint DEFAULT 1 NOT NULL,
	CONSTRAINT "postos_empresa_id_id_pk" PRIMARY KEY("empresa_id","id"),
	CONSTRAINT "postos_vagas_previstas_check" CHECK ("postos"."vagas_previstas" between 0 and 99)
);
--> statement-breakpoint
ALTER TABLE "postos" ADD CONSTRAINT "postos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postos" ADD CONSTRAINT "postos_local_fk" FOREIGN KEY ("empresa_id","local_id") REFERENCES "public"."locais"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "postos_empresa_local_idx" ON "postos" USING btree ("empresa_id","local_id");