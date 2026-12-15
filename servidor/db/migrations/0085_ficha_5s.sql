-- P-97, entrega 3 (SQL aprovado pelo Zé em 15/12/2026): o 5S da etapa (UOHPD), antes "tarefas de apoio". Nada é apagado: o tipo de antes vira o senso e, quando não é uma das
-- três sugestões (Organizar, Higienizar, Separar), fica como descrição.
ALTER TABLE "producao_ficha_etapa_apoio" DROP CONSTRAINT "producao_ficha_etapa_apoio_tipo_check";--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" DROP CONSTRAINT "producao_ficha_etapa_apoio_escopo_check";--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ALTER COLUMN "tipo" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ADD COLUMN "senso" text DEFAULT 'organizacao' NOT NULL;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ADD COLUMN "tempo_modo" text DEFAULT 'fixo' NOT NULL;--> statement-breakpoint
UPDATE "producao_ficha_etapa_apoio" SET
  "senso" = CASE lower(trim("tipo")) WHEN 'higienizar' THEN 'higiene' WHEN 'separar' THEN 'utilizacao' ELSE 'organizacao' END,
  "tipo" = CASE WHEN lower(trim("tipo")) IN ('organizar', 'higienizar', 'separar') THEN NULL ELSE left(trim("tipo"), 80) END;--> statement-breakpoint
CREATE TABLE "producao_ficha_etapa_apoio_bens" (
	"empresa_id" uuid NOT NULL,
	"apoio_id" text NOT NULL,
	"bem_id" text NOT NULL,
	CONSTRAINT "producao_ficha_etapa_apoio_bens_pk" PRIMARY KEY("empresa_id","apoio_id","bem_id")
);
--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio_bens" ADD CONSTRAINT "producao_ficha_etapa_apoio_bens_apoio_fk" FOREIGN KEY ("empresa_id","apoio_id") REFERENCES "public"."producao_ficha_etapa_apoio"("empresa_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio_bens" ADD CONSTRAINT "producao_ficha_etapa_apoio_bens_bem_fk" FOREIGN KEY ("empresa_id","bem_id") REFERENCES "public"."patrimonio_bens"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ADD CONSTRAINT "producao_ficha_etapa_apoio_senso_check" CHECK ("producao_ficha_etapa_apoio"."senso" in ('utilizacao', 'organizacao', 'higiene', 'padronizacao', 'disciplina'));--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ADD CONSTRAINT "producao_ficha_etapa_apoio_modo_check" CHECK ("producao_ficha_etapa_apoio"."tempo_modo" in ('fixo', 'por_ciclo') and ("producao_ficha_etapa_apoio"."tempo_modo" = 'fixo' or "producao_ficha_etapa_apoio"."escopo" <> 'ambiente'));--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ADD CONSTRAINT "producao_ficha_etapa_apoio_tipo_check" CHECK ("producao_ficha_etapa_apoio"."tipo" is null or length(trim("producao_ficha_etapa_apoio"."tipo")) between 1 and 80);--> statement-breakpoint
ALTER TABLE "producao_ficha_etapa_apoio" ADD CONSTRAINT "producao_ficha_etapa_apoio_escopo_check" CHECK ("producao_ficha_etapa_apoio"."escopo" in ('ambiente', 'equipamento', 'utensilio', 'ingrediente'));