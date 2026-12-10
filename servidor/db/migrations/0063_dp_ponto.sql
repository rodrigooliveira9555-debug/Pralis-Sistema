CREATE TABLE "dp_ponto_ajustes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"dia" date NOT NULL,
	"posicao" smallint NOT NULL,
	"tipo" text NOT NULL,
	"batida_id" uuid,
	"hora" time,
	"motivo" text NOT NULL,
	"origem" text NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_ponto_ajustes_posicao_check" CHECK ("dp_ponto_ajustes"."posicao" BETWEEN 1 AND 4),
	CONSTRAINT "dp_ponto_ajustes_tipo_check" CHECK ("dp_ponto_ajustes"."tipo" IN ('batida','sem_marcacao','horario_informado','automatico')),
	CONSTRAINT "dp_ponto_ajustes_batida_check" CHECK (("dp_ponto_ajustes"."tipo" = 'batida') = ("dp_ponto_ajustes"."batida_id" IS NOT NULL)),
	CONSTRAINT "dp_ponto_ajustes_hora_check" CHECK (("dp_ponto_ajustes"."tipo" = 'horario_informado') = ("dp_ponto_ajustes"."hora" IS NOT NULL)),
	CONSTRAINT "dp_ponto_ajustes_motivo_check" CHECK (length(trim("dp_ponto_ajustes"."motivo")) BETWEEN 3 AND 500),
	CONSTRAINT "dp_ponto_ajustes_origem_check" CHECK ("dp_ponto_ajustes"."origem" IN ('exemplo','relogio'))
);
--> statement-breakpoint
CREATE TABLE "dp_ponto_batidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"importacao_id" uuid NOT NULL,
	"origem" text NOT NULL,
	"rep_numero" text NOT NULL,
	"nsr" integer NOT NULL,
	"tipo_registro" smallint NOT NULL,
	"data" date NOT NULL,
	"hora" time NOT NULL,
	"fuso" text NOT NULL,
	"cpf_cifrado" text NOT NULL,
	"cpf_hash" text NOT NULL,
	"registro_hash" text NOT NULL,
	"rep_hash" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_ponto_batidas_origem_check" CHECK ("dp_ponto_batidas"."origem" IN ('exemplo','relogio')),
	CONSTRAINT "dp_ponto_batidas_nsr_check" CHECK ("dp_ponto_batidas"."nsr" BETWEEN 1 AND 999999999),
	CONSTRAINT "dp_ponto_batidas_tipo_check" CHECK ("dp_ponto_batidas"."tipo_registro" IN (3,7)),
	CONSTRAINT "dp_ponto_batidas_fuso_check" CHECK ("dp_ponto_batidas"."fuso" ~ '^[+-][0-9]{4}$')
);
--> statement-breakpoint
CREATE TABLE "dp_ponto_importacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"origem" text NOT NULL,
	"fonte" text NOT NULL,
	"arquivo_nome" text NOT NULL,
	"arquivo_hash" text NOT NULL,
	"leiaute" text NOT NULL,
	"rep_numero" text NOT NULL,
	"periodo_de" date,
	"periodo_ate" date,
	"linhas" integer NOT NULL,
	"batidas_lidas" integer NOT NULL,
	"batidas_novas" integer NOT NULL,
	"batidas_repetidas" integer NOT NULL,
	"batidas_divergentes" integer NOT NULL,
	"linhas_ignoradas" integer NOT NULL,
	"linhas_com_erro" integer NOT NULL,
	"avisos_crc" integer NOT NULL,
	"avisos_hash" integer NOT NULL,
	"importado_por" text NOT NULL,
	"importado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_ponto_importacoes_origem_check" CHECK ("dp_ponto_importacoes"."origem" IN ('exemplo','relogio')),
	CONSTRAINT "dp_ponto_importacoes_fonte_check" CHECK ("dp_ponto_importacoes"."fonte" IN ('arquivo','exemplo')),
	CONSTRAINT "dp_ponto_importacoes_leiaute_check" CHECK ("dp_ponto_importacoes"."leiaute" IN ('003','004')),
	CONSTRAINT "dp_ponto_importacoes_nome_check" CHECK (length("dp_ponto_importacoes"."arquivo_nome") BETWEEN 1 AND 200)
);
--> statement-breakpoint
ALTER TABLE "dp_ponto_ajustes" ADD CONSTRAINT "dp_ponto_ajustes_batida_id_dp_ponto_batidas_id_fk" FOREIGN KEY ("batida_id") REFERENCES "public"."dp_ponto_batidas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_ajustes" ADD CONSTRAINT "dp_ponto_ajustes_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_ajustes" ADD CONSTRAINT "dp_ponto_ajustes_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" ADD CONSTRAINT "dp_ponto_batidas_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" ADD CONSTRAINT "dp_ponto_batidas_importacao_id_dp_ponto_importacoes_id_fk" FOREIGN KEY ("importacao_id") REFERENCES "public"."dp_ponto_importacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD CONSTRAINT "dp_ponto_importacoes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD CONSTRAINT "dp_ponto_importacoes_importado_por_user_id_fk" FOREIGN KEY ("importado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dp_ponto_ajustes_dia_idx" ON "dp_ponto_ajustes" USING btree ("empresa_id","colaborador_id","dia");--> statement-breakpoint
CREATE UNIQUE INDEX "dp_ponto_batidas_rep_nsr_uq" ON "dp_ponto_batidas" USING btree ("empresa_id","rep_numero","nsr");--> statement-breakpoint
CREATE INDEX "dp_ponto_batidas_cpf_dia_idx" ON "dp_ponto_batidas" USING btree ("empresa_id","cpf_hash","data");--> statement-breakpoint
CREATE INDEX "dp_ponto_batidas_dia_idx" ON "dp_ponto_batidas" USING btree ("empresa_id","data");--> statement-breakpoint
CREATE INDEX "dp_ponto_importacoes_empresa_idx" ON "dp_ponto_importacoes" USING btree ("empresa_id","importado_em");
--> statement-breakpoint
CREATE FUNCTION "dp_ponto_imutavel"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.origem = 'exemplo' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Ponto registrado não muda nem é apagado; só o de exemplo pode ser apagado (%)', TG_TABLE_NAME;
END $$;--> statement-breakpoint
CREATE TRIGGER "dp_ponto_importacoes_sem_alterar" BEFORE UPDATE OR DELETE ON "dp_ponto_importacoes"
  FOR EACH ROW EXECUTE FUNCTION "dp_ponto_imutavel"();--> statement-breakpoint
CREATE TRIGGER "dp_ponto_batidas_sem_alterar" BEFORE UPDATE OR DELETE ON "dp_ponto_batidas"
  FOR EACH ROW EXECUTE FUNCTION "dp_ponto_imutavel"();--> statement-breakpoint
CREATE TRIGGER "dp_ponto_ajustes_sem_alterar" BEFORE UPDATE OR DELETE ON "dp_ponto_ajustes"
  FOR EACH ROW EXECUTE FUNCTION "dp_ponto_imutavel"();--> statement-breakpoint
CREATE FUNCTION "dp_ponto_sem_esvaziar"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Ponto registrado não muda nem é apagado; só o de exemplo pode ser apagado (%)', TG_TABLE_NAME;
END $$;--> statement-breakpoint
CREATE TRIGGER "dp_ponto_importacoes_sem_esvaziar" BEFORE TRUNCATE ON "dp_ponto_importacoes"
  FOR EACH STATEMENT EXECUTE FUNCTION "dp_ponto_sem_esvaziar"();--> statement-breakpoint
CREATE TRIGGER "dp_ponto_batidas_sem_esvaziar" BEFORE TRUNCATE ON "dp_ponto_batidas"
  FOR EACH STATEMENT EXECUTE FUNCTION "dp_ponto_sem_esvaziar"();--> statement-breakpoint
CREATE TRIGGER "dp_ponto_ajustes_sem_esvaziar" BEFORE TRUNCATE ON "dp_ponto_ajustes"
  FOR EACH STATEMENT EXECUTE FUNCTION "dp_ponto_sem_esvaziar"();