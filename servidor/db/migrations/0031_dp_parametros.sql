CREATE TABLE "dp_parametros" (
	"empresa_id" uuid NOT NULL,
	"chave" text NOT NULL,
	"valor" integer NOT NULL,
	"vigente_desde" date NOT NULL,
	"motivo" text NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_parametros_empresa_id_chave_vigente_desde_pk" PRIMARY KEY("empresa_id","chave","vigente_desde"),
	CONSTRAINT "dp_parametros_chave_check" CHECK ("dp_parametros"."chave" ~ '^[a-z][a-z0-9_]*$'),
	CONSTRAINT "dp_parametros_valor_check" CHECK ("dp_parametros"."valor" >= 0),
	CONSTRAINT "dp_parametros_motivo_check" CHECK (length(trim("dp_parametros"."motivo")) >= 3)
);
--> statement-breakpoint
ALTER TABLE "dp_parametros" ADD CONSTRAINT "dp_parametros_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_parametros" ADD CONSTRAINT "dp_parametros_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE FUNCTION "dp_parametros_protege_passado"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.vigente_desde > (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Vigência de parâmetro não muda; só a que ainda não começou pode ser cancelada (dp_parametros)';
END $$;--> statement-breakpoint
CREATE TRIGGER "dp_parametros_sem_alterar" BEFORE UPDATE OR DELETE ON "dp_parametros"
  FOR EACH ROW EXECUTE FUNCTION "dp_parametros_protege_passado"();
