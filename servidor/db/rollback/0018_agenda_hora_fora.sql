-- Plano de reversão da migration 0018 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0018 só acrescentou a remuneração da hora fora do expediente (configuração da Agenda, só registro) e as linhas de hora
-- fora das atividades. Desfazer APAGA as linhas das atividades (as dos compromissos ficam) e as escolhas. Antes, se quiser guardar:
--   \copy (select * from agenda_horas_fora where atividade_id <> '' or remuneracao <> '') to 'agenda_horas_fora_0018.csv' csv header
--   \copy (select empresa_id, id, hora_fora_tipo from agenda_compromissos where hora_fora_tipo <> '') to 'agenda_hora_fora_tipo.csv' csv header
DELETE FROM "agenda_horas_fora" WHERE "atividade_id" <> '';
ALTER TABLE "agenda_horas_fora" DROP CONSTRAINT IF EXISTS "agenda_horas_fora_remuneracao_check";
ALTER TABLE "agenda_compromissos" DROP CONSTRAINT IF EXISTS "agenda_compromissos_hora_fora_check";
DROP INDEX IF EXISTS "agenda_horas_fora_uq";
ALTER TABLE "agenda_horas_fora" DROP COLUMN IF EXISTS "remuneracao";
ALTER TABLE "agenda_horas_fora" DROP COLUMN IF EXISTS "atividade_id";
ALTER TABLE "agenda_compromissos" DROP COLUMN IF EXISTS "hora_fora_tipo";
CREATE UNIQUE INDEX "agenda_horas_fora_uq" ON "agenda_horas_fora" USING btree ("empresa_id","compromisso_id","usuario_id");
UPDATE "agenda_estado" SET "versao" = "versao" + 1;
-- O jsonb subtarefas guarda "horaForaTipo" nas atividades: a API antiga ignora o campo (pode ficar).
-- Depois, tire a linha da 0018 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0018.
