-- 0015 (P-58): chat de cada atividade. Só ACRESCENTA: a mensagem e a leitura ganham a atividade ('' = o chat do
-- compromisso, como todas as que já existem). Nada é apagado nem mudado de lugar.
ALTER TABLE "agenda_mensagens" ADD COLUMN "atividade_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
DROP INDEX "agenda_mensagens_compromisso_idx";--> statement-breakpoint
CREATE INDEX "agenda_mensagens_compromisso_idx" ON "agenda_mensagens" USING btree ("empresa_id","compromisso_id","atividade_id","criado_em");--> statement-breakpoint
ALTER TABLE "agenda_chat_leituras" ADD COLUMN "atividade_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "agenda_chat_leituras" DROP CONSTRAINT "agenda_chat_leituras_empresa_id_compromisso_id_usuario_id_pk";--> statement-breakpoint
ALTER TABLE "agenda_chat_leituras" ADD CONSTRAINT "agenda_chat_leituras_pk" PRIMARY KEY("empresa_id","compromisso_id","atividade_id","usuario_id");
