CREATE TABLE "transferencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"data" date NOT NULL,
	"valor_centavos" bigint NOT NULL,
	"notas_centavos" bigint NOT NULL,
	"moedas_centavos" bigint NOT NULL,
	"origem_conta" text NOT NULL,
	"lacre_com_lacre" boolean NOT NULL,
	"lacre_numero" text,
	"aceite_modo" text,
	"aceite_dias" integer,
	"aceite_horas" text,
	"observacao" text DEFAULT '' NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transferencias_valor_check" CHECK ("transferencias"."valor_centavos" > 0 and "transferencias"."valor_centavos" = "transferencias"."notas_centavos" + "transferencias"."moedas_centavos"),
	CONSTRAINT "transferencias_lacre_check" CHECK ("transferencias"."lacre_com_lacre" = ("transferencias"."lacre_numero" is not null and length("transferencias"."lacre_numero") between 1 and 100)),
	CONSTRAINT "transferencias_aceite_check" CHECK (("transferencias"."aceite_modo" is null and "transferencias"."aceite_dias" is null and "transferencias"."aceite_horas" is null) or ("transferencias"."aceite_modo" in ('dias', 'horas', 'ambos') and ("transferencias"."aceite_modo" = 'horas') = ("transferencias"."aceite_dias" is null) and ("transferencias"."aceite_modo" = 'dias') = ("transferencias"."aceite_horas" is null) and ("transferencias"."aceite_dias" is null or "transferencias"."aceite_dias" between 1 and 365) and ("transferencias"."aceite_horas" is null or "transferencias"."aceite_horas" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'))),
	CONSTRAINT "transferencias_observacao_check" CHECK (length("transferencias"."observacao") <= 500)
);
--> statement-breakpoint
CREATE TABLE "transferencias_destinos" (
	"transferencia_id" uuid NOT NULL,
	"posicao" integer NOT NULL,
	"conta_nome" text NOT NULL,
	CONSTRAINT "transferencias_destinos_transferencia_id_posicao_pk" PRIMARY KEY("transferencia_id","posicao")
);
--> statement-breakpoint
CREATE TABLE "transferencias_retornos" (
	"transferencia_id" uuid NOT NULL,
	"posicao" integer NOT NULL,
	"com_lacre" boolean NOT NULL,
	"lacre_numero" text,
	CONSTRAINT "transferencias_retornos_transferencia_id_posicao_pk" PRIMARY KEY("transferencia_id","posicao"),
	CONSTRAINT "transferencias_retornos_lacre_check" CHECK ("transferencias_retornos"."com_lacre" = ("transferencias_retornos"."lacre_numero" is not null and length("transferencias_retornos"."lacre_numero") between 1 and 100))
);
--> statement-breakpoint
ALTER TABLE "transferencias" ADD CONSTRAINT "transferencias_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transferencias" ADD CONSTRAINT "transferencias_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transferencias_destinos" ADD CONSTRAINT "transferencias_destinos_transferencia_id_transferencias_id_fk" FOREIGN KEY ("transferencia_id") REFERENCES "public"."transferencias"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transferencias_retornos" ADD CONSTRAINT "transferencias_retornos_transferencia_id_transferencias_id_fk" FOREIGN KEY ("transferencia_id") REFERENCES "public"."transferencias"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transferencias_empresa_data_idx" ON "transferencias" USING btree ("empresa_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "transferencias_destinos_conta_idx" ON "transferencias_destinos" USING btree ("transferencia_id",lower("conta_nome"));