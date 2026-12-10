ALTER TABLE "ocorrencias" ADD COLUMN "atestado_ciencia_em" timestamp;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "atestado_ciencia_canal" text;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "atestado_prazo_em" timestamp;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "atestado_entregue_em" timestamp;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_atestado_canal_check" CHECK ("ocorrencias"."atestado_ciencia_canal" IS NULL OR "ocorrencias"."atestado_ciencia_canal" IN ('whatsapp','ligacao','pessoalmente','outro'));--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_atestado_completo_check" CHECK (("ocorrencias"."atestado_ciencia_em" IS NULL) = ("ocorrencias"."atestado_ciencia_canal" IS NULL) AND ("ocorrencias"."atestado_ciencia_em" IS NULL) = ("ocorrencias"."atestado_prazo_em" IS NULL));--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_atestado_prazo_check" CHECK ("ocorrencias"."atestado_prazo_em" IS NULL OR "ocorrencias"."atestado_prazo_em" > "ocorrencias"."atestado_ciencia_em");--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_atestado_entregue_check" CHECK ("ocorrencias"."atestado_entregue_em" IS NULL OR "ocorrencias"."atestado_ciencia_em" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_atestado_tipo_check" CHECK ("ocorrencias"."atestado_ciencia_em" IS NULL OR "ocorrencias"."tipo" IN ('falta_injustificada','falta_justificada'));