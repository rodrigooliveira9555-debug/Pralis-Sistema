CREATE TABLE "agenda_avaliacoes_terceiros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"compromisso_id" text NOT NULL,
	"atividade_id" text NOT NULL,
	"terceiro_tipo" text NOT NULL,
	"terceiro_id" text NOT NULL,
	"por_id" text NOT NULL,
	"tipo" text NOT NULL,
	"valor" smallint NOT NULL,
	"comentario" text DEFAULT '' NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agenda_avaliacoes_terceiros_tipo_check" CHECK ("agenda_avaliacoes_terceiros"."terceiro_tipo" in ('fornecedor', 'prestador') and "agenda_avaliacoes_terceiros"."terceiro_id" ~ '^[A-Za-z0-9_.:-]{1,100}$'),
	CONSTRAINT "agenda_avaliacoes_terceiros_valor_check" CHECK (("agenda_avaliacoes_terceiros"."tipo" in ('estrelas', 'niveis') and "agenda_avaliacoes_terceiros"."valor" between 1 and 5) or ("agenda_avaliacoes_terceiros"."tipo" = 'nps' and "agenda_avaliacoes_terceiros"."valor" between 0 and 10) or ("agenda_avaliacoes_terceiros"."tipo" = 'feito' and "agenda_avaliacoes_terceiros"."valor" in (0, 1))),
	CONSTRAINT "agenda_avaliacoes_terceiros_comentario_check" CHECK (char_length("agenda_avaliacoes_terceiros"."comentario") <= 500)
);
--> statement-breakpoint
ALTER TABLE "agenda_compromissos" ADD COLUMN "rotina_cargo_ids" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "agenda_avaliacoes_terceiros" ADD CONSTRAINT "agenda_avaliacoes_terceiros_compromisso_fk" FOREIGN KEY ("empresa_id","compromisso_id") REFERENCES "public"."agenda_compromissos"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agenda_avaliacoes_terceiros" ADD CONSTRAINT "agenda_avaliacoes_terceiros_por_fk" FOREIGN KEY ("empresa_id","por_id") REFERENCES "public"."perfis_usuarios"("empresa_id","usuario_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agenda_avaliacoes_terceiros_uq" ON "agenda_avaliacoes_terceiros" USING btree ("empresa_id","compromisso_id","atividade_id");--> statement-breakpoint
CREATE INDEX "agenda_avaliacoes_terceiros_terceiro_idx" ON "agenda_avaliacoes_terceiros" USING btree ("empresa_id","terceiro_tipo","terceiro_id");--> statement-breakpoint
CREATE FUNCTION "agenda_avaliacoes_terceiros_imutavel"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Avaliação registrada não muda nem é apagada (agenda_avaliacoes_terceiros)';
END $$;--> statement-breakpoint
CREATE TRIGGER "agenda_avaliacoes_terceiros_sem_alterar" BEFORE UPDATE OR DELETE ON "agenda_avaliacoes_terceiros"
  FOR EACH ROW EXECUTE FUNCTION "agenda_avaliacoes_terceiros_imutavel"();
