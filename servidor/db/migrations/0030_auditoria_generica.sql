CREATE TABLE "auditoria" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ator_id" text NOT NULL,
	"entidade" text NOT NULL,
	"entidade_id" text NOT NULL,
	"acao" text NOT NULL,
	"antes" jsonb,
	"depois" jsonb,
	"motivo" text,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auditoria_acao_check" CHECK ("auditoria"."acao" in ('criou', 'alterou', 'desativou', 'reativou', 'visualizou')),
	CONSTRAINT "auditoria_entidade_check" CHECK ("auditoria"."entidade" ~ '^[a-z][a-z0-9_]*$')
);
--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_ator_id_user_id_fk" FOREIGN KEY ("ator_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auditoria_registro_idx" ON "auditoria" USING btree ("empresa_id","entidade","entidade_id","em");--> statement-breakpoint
CREATE INDEX "auditoria_empresa_idx" ON "auditoria" USING btree ("empresa_id","em");--> statement-breakpoint
CREATE FUNCTION "auditoria_imutavel"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Registro de auditoria não muda nem é apagado (auditoria)';
END $$;--> statement-breakpoint
CREATE TRIGGER "auditoria_sem_alterar" BEFORE UPDATE OR DELETE ON "auditoria"
  FOR EACH ROW EXECUTE FUNCTION "auditoria_imutavel"();--> statement-breakpoint
CREATE TRIGGER "auditoria_sem_esvaziar" BEFORE TRUNCATE ON "auditoria"
  FOR EACH STATEMENT EXECUTE FUNCTION "auditoria_imutavel"();
