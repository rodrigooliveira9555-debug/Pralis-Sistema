-- Plano de reversão da migration 0016 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0016 só acrescentou a rotina por área (modelo e cópias). Desfazer esconde as cópias abertas (excluido_em) e tira as colunas;
-- as cópias concluídas e os retratos ficam como compromissos comuns. Antes, se quiser guardar:
--   \copy (select empresa_id, id, rotina_area, rotina_modelo_id from agenda_compromissos where rotina_area or rotina_modelo_id is not null) to 'agenda_rotinas.csv' csv header
UPDATE "agenda_compromissos" SET "excluido_em" = now(), "excluido_por" = "gestor_id" WHERE "rotina_modelo_id" IS NOT NULL AND NOT "concluida" AND "excluido_em" IS NULL;
ALTER TABLE "agenda_compromissos" DROP CONSTRAINT IF EXISTS "agenda_compromissos_rotina_check";
DROP INDEX IF EXISTS "agenda_compromissos_rotina_modelo_idx";
ALTER TABLE "agenda_compromissos" DROP CONSTRAINT IF EXISTS "agenda_compromissos_rotina_modelo_fk";
ALTER TABLE "agenda_compromissos" DROP COLUMN IF EXISTS "rotina_modelo_versao";
ALTER TABLE "agenda_compromissos" DROP COLUMN IF EXISTS "rotina_modelo_id";
ALTER TABLE "agenda_compromissos" DROP COLUMN IF EXISTS "rotina_area";
UPDATE "agenda_estado" SET "versao" = "versao" + 1;
-- Depois, tire a linha da 0016 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0016.
