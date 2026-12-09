ALTER TABLE "ocorrencias" ADD COLUMN "aviso_em" timestamp;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "aviso_canal" text;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "entrada_prevista" time;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "excecao_grave" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "excecao_justificativa" text;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_aviso_canal_check" CHECK ("ocorrencias"."aviso_canal" IS NULL OR "ocorrencias"."aviso_canal" IN ('whatsapp','ligacao','pessoalmente','outro'));--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_aviso_completo_check" CHECK (("ocorrencias"."aviso_em" IS NULL) = ("ocorrencias"."aviso_canal" IS NULL));--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_aviso_comunicado_check" CHECK ("ocorrencias"."aviso_em" IS NULL OR "ocorrencias"."comunicado");--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_aviso_tipo_check" CHECK (("ocorrencias"."aviso_em" IS NULL AND "ocorrencias"."entrada_prevista" IS NULL AND NOT "ocorrencias"."excecao_grave") OR "ocorrencias"."tipo" IN ('falta_injustificada','falta_justificada'));--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_excecao_check" CHECK (NOT "ocorrencias"."excecao_grave" OR ("ocorrencias"."excecao_justificativa" IS NOT NULL AND char_length(trim("ocorrencias"."excecao_justificativa")) > 0));--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_excecao_tamanho_check" CHECK ("ocorrencias"."excecao_justificativa" IS NULL OR char_length("ocorrencias"."excecao_justificativa") <= 1000);