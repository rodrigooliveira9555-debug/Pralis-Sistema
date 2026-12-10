-- 0068 (aprovada como 0065 e renumerada com o mesmo SQL: a main recebeu 0065–0067 das Fichas antes; revisão da #283; SQL aprovado pelo Marco em 10/12/2026: "Aprovo a 0065 (Recomendado)", inclusive apagar o exemplo).
-- Trava: ainda não há relógio de verdade; se já houver importação de relógio, para aqui sem mudar nada.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "dp_ponto_importacoes" WHERE "origem" = 'relogio') THEN
    RAISE EXCEPTION '0068: há ponto de relógio gravado; os hashes antigos pedem outra decisão. Nada foi alterado.';
  END IF;
END $$;--> statement-breakpoint
-- O exemplo sai (D1): as linhas simuladas levam o CPF real com hash SHA-256 sem chave. Ajuste de relógio sem batida fica.
DELETE FROM "dp_ponto_ajustes" WHERE "origem" = 'exemplo';--> statement-breakpoint
DELETE FROM "dp_ponto_batidas" WHERE "origem" = 'exemplo';--> statement-breakpoint
DELETE FROM "dp_ponto_importacoes" WHERE "origem" = 'exemplo';--> statement-breakpoint
CREATE TABLE "dp_ponto_relogios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"empregador_doc" text NOT NULL,
	"rep_numero" text NOT NULL,
	"local_id" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_ponto_relogios_nome_check" CHECK (length(trim("dp_ponto_relogios"."nome")) BETWEEN 1 AND 80),
	CONSTRAINT "dp_ponto_relogios_doc_check" CHECK ("dp_ponto_relogios"."empregador_doc" ~ '^([0-9]{11}|[0-9]{14})$'),
	CONSTRAINT "dp_ponto_relogios_rep_check" CHECK ("dp_ponto_relogios"."rep_numero" ~ '^[0-9]{17}$')
);
--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" DROP CONSTRAINT "dp_ponto_importacoes_fonte_check";--> statement-breakpoint
DROP INDEX "dp_ponto_batidas_rep_nsr_uq";--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" ADD COLUMN "relogio_id" uuid;--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" ADD COLUMN "empregador_doc" text NOT NULL;--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" ADD COLUMN "rep_hash_cifrado" text;--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD COLUMN "relogio_id" uuid;--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD COLUMN "empregador_doc" text NOT NULL;--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD COLUMN "gerado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "dp_ponto_relogios" ADD CONSTRAINT "dp_ponto_relogios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_relogios" ADD CONSTRAINT "dp_ponto_relogios_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dp_ponto_relogios_empresa_idx" ON "dp_ponto_relogios" USING btree ("empresa_id","empregador_doc","rep_numero");--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" ADD CONSTRAINT "dp_ponto_batidas_relogio_id_dp_ponto_relogios_id_fk" FOREIGN KEY ("relogio_id") REFERENCES "public"."dp_ponto_relogios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD CONSTRAINT "dp_ponto_importacoes_relogio_id_dp_ponto_relogios_id_fk" FOREIGN KEY ("relogio_id") REFERENCES "public"."dp_ponto_relogios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dp_ponto_batidas_relogio_nsr_uq" ON "dp_ponto_batidas" USING btree ("empresa_id","relogio_id","nsr") WHERE "dp_ponto_batidas"."relogio_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "dp_ponto_batidas_exemplo_nsr_uq" ON "dp_ponto_batidas" USING btree ("empresa_id","empregador_doc","rep_numero","nsr") WHERE "dp_ponto_batidas"."relogio_id" IS NULL;--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" ADD CONSTRAINT "dp_ponto_batidas_relogio_check" CHECK (("dp_ponto_batidas"."origem" = 'relogio') = ("dp_ponto_batidas"."relogio_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD CONSTRAINT "dp_ponto_importacoes_relogio_check" CHECK (("dp_ponto_importacoes"."origem" = 'relogio') = ("dp_ponto_importacoes"."relogio_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD CONSTRAINT "dp_ponto_importacoes_doc_check" CHECK ("dp_ponto_importacoes"."empregador_doc" ~ '^([0-9]{11}|[0-9]{14})$');--> statement-breakpoint
ALTER TABLE "dp_ponto_importacoes" ADD CONSTRAINT "dp_ponto_importacoes_fonte_check" CHECK ("dp_ponto_importacoes"."fonte" IN ('arquivo','exemplo','api'));--> statement-breakpoint
ALTER TABLE "dp_ponto_batidas" DROP COLUMN "rep_hash";
