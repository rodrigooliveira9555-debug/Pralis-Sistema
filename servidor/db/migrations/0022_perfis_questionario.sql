ALTER TABLE "perfil_pessoas" ADD COLUMN "respostas" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_pessoas" ADD COLUMN "origem" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_pessoas" ADD COLUMN "respondido_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "perfil_pessoas" ADD CONSTRAINT "perfil_pessoas_origem_check" CHECK ("perfil_pessoas"."origem" in ('', 'questionario', 'gestor') and jsonb_typeof("perfil_pessoas"."respostas") = 'object');