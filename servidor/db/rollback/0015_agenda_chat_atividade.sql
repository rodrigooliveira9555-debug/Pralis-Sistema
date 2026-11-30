-- Plano de reversão da migration 0015 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0015 só acrescentou a atividade nas mensagens e nas leituras do chat. Desfazer apaga as mensagens dos chats de
-- atividade (as do compromisso, atividade_id = '', ficam). Antes, se quiser guardar:
--   \copy (select * from agenda_mensagens where atividade_id <> '') to 'agenda_mensagens_atividade.csv' csv header
DELETE FROM "agenda_mensagens" WHERE "atividade_id" <> '';
DELETE FROM "agenda_chat_leituras" WHERE "atividade_id" <> '';
ALTER TABLE "agenda_chat_leituras" DROP CONSTRAINT "agenda_chat_leituras_pk";
ALTER TABLE "agenda_chat_leituras" DROP COLUMN "atividade_id";
ALTER TABLE "agenda_chat_leituras" ADD CONSTRAINT "agenda_chat_leituras_empresa_id_compromisso_id_usuario_id_pk" PRIMARY KEY("empresa_id","compromisso_id","usuario_id");
DROP INDEX "agenda_mensagens_compromisso_idx";
ALTER TABLE "agenda_mensagens" DROP COLUMN "atividade_id";
CREATE INDEX "agenda_mensagens_compromisso_idx" ON "agenda_mensagens" USING btree ("empresa_id","compromisso_id","criado_em");
-- Depois, tire a linha da 0015 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0015.
