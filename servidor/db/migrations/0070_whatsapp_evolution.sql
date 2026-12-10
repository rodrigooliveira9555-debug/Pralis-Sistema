CREATE TABLE "dp_cobertura_chamados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"posto_id" text NOT NULL,
	"vagas" smallint NOT NULL,
	"situacao" text DEFAULT 'aberto' NOT NULL,
	"criado_por" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dp_cobertura_chamados_uq" UNIQUE("empresa_id","dia","posto_id"),
	CONSTRAINT "dp_cobertura_chamados_vagas_check" CHECK ("dp_cobertura_chamados"."vagas" BETWEEN 1 AND 50),
	CONSTRAINT "dp_cobertura_chamados_situacao_check" CHECK ("dp_cobertura_chamados"."situacao" IN ('aberto','preenchido'))
);
--> statement-breakpoint
CREATE TABLE "dp_cobertura_convites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"chamado_id" uuid NOT NULL,
	"colaborador_id" text NOT NULL,
	"mensagem_id" uuid,
	"resposta_mensagem_id" uuid,
	"situacao" text DEFAULT 'enviado' NOT NULL,
	"enviado_por" text NOT NULL,
	"enviado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"respondido_em" timestamp with time zone,
	CONSTRAINT "dp_cobertura_convites_uq" UNIQUE("chamado_id","colaborador_id"),
	CONSTRAINT "dp_cobertura_convites_situacao_check" CHECK ("dp_cobertura_convites"."situacao" IN ('enviado','aceito','recusado','vaga_preenchida')),
	CONSTRAINT "dp_cobertura_convites_resposta_check" CHECK (("dp_cobertura_convites"."situacao" IN ('aceito','recusado')) = ("dp_cobertura_convites"."respondido_em" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "whatsapp_mensagens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"direcao" text NOT NULL,
	"provedor_id" text,
	"numero_hash" text NOT NULL,
	"numero_final" text NOT NULL,
	"colaborador_id" text,
	"finalidade" text,
	"referencia_id" text,
	"situacao" text NOT NULL,
	"texto_cifrado" text,
	"erro" text,
	"enviado_por" text,
	"whatsapp_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "whatsapp_mensagens_direcao_check" CHECK ("whatsapp_mensagens"."direcao" IN ('enviada','recebida')),
	CONSTRAINT "whatsapp_mensagens_situacao_check" CHECK ("whatsapp_mensagens"."situacao" IN ('enviada','bloqueada_teste','falhou','recebida')),
	CONSTRAINT "whatsapp_mensagens_coerencia_check" CHECK (("whatsapp_mensagens"."direcao" = 'recebida') = ("whatsapp_mensagens"."situacao" = 'recebida')),
	CONSTRAINT "whatsapp_mensagens_finalidade_check" CHECK ("whatsapp_mensagens"."finalidade" IS NULL OR "whatsapp_mensagens"."finalidade" IN ('aviso_confirmacao','atestado_lembrete','convite_reserva','resposta_convite')),
	CONSTRAINT "whatsapp_mensagens_final_check" CHECK ("whatsapp_mensagens"."numero_final" ~ '^[0-9]{4}$'),
	CONSTRAINT "whatsapp_mensagens_erro_check" CHECK ("whatsapp_mensagens"."erro" IS NULL OR length("whatsapp_mensagens"."erro") <= 500)
);
--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD COLUMN "aviso_mensagem_id" uuid;--> statement-breakpoint
ALTER TABLE "dp_cobertura_chamados" ADD CONSTRAINT "dp_cobertura_chamados_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_cobertura_chamados" ADD CONSTRAINT "dp_cobertura_chamados_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_cobertura_convites" ADD CONSTRAINT "dp_cobertura_convites_chamado_id_dp_cobertura_chamados_id_fk" FOREIGN KEY ("chamado_id") REFERENCES "public"."dp_cobertura_chamados"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_cobertura_convites" ADD CONSTRAINT "dp_cobertura_convites_mensagem_id_whatsapp_mensagens_id_fk" FOREIGN KEY ("mensagem_id") REFERENCES "public"."whatsapp_mensagens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_cobertura_convites" ADD CONSTRAINT "dp_cobertura_convites_resposta_mensagem_id_whatsapp_mensagens_id_fk" FOREIGN KEY ("resposta_mensagem_id") REFERENCES "public"."whatsapp_mensagens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_cobertura_convites" ADD CONSTRAINT "dp_cobertura_convites_enviado_por_user_id_fk" FOREIGN KEY ("enviado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dp_cobertura_convites" ADD CONSTRAINT "dp_cobertura_convites_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_mensagens" ADD CONSTRAINT "whatsapp_mensagens_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_mensagens" ADD CONSTRAINT "whatsapp_mensagens_enviado_por_user_id_fk" FOREIGN KEY ("enviado_por") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "whatsapp_mensagens" ADD CONSTRAINT "whatsapp_mensagens_colaborador_fk" FOREIGN KEY ("empresa_id","colaborador_id") REFERENCES "public"."colaboradores"("empresa_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_mensagens_provedor_uq" ON "whatsapp_mensagens" USING btree ("empresa_id","direcao","provedor_id") WHERE "whatsapp_mensagens"."provedor_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "whatsapp_mensagens_pessoa_idx" ON "whatsapp_mensagens" USING btree ("empresa_id","colaborador_id","criado_em");--> statement-breakpoint
CREATE INDEX "whatsapp_mensagens_numero_idx" ON "whatsapp_mensagens" USING btree ("empresa_id","numero_hash","criado_em");--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_aviso_mensagem_id_whatsapp_mensagens_id_fk" FOREIGN KEY ("aviso_mensagem_id") REFERENCES "public"."whatsapp_mensagens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ocorrencias" ADD CONSTRAINT "ocorrencias_aviso_mensagem_check" CHECK ("ocorrencias"."aviso_mensagem_id" IS NULL OR ("ocorrencias"."aviso_canal" = 'whatsapp' AND "ocorrencias"."aviso_em" IS NOT NULL));