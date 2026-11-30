-- Plano de reversão da migration 0021 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0021 acrescentou os cargos da rotina da área e a nota do gestor ao fornecedor/prestador da atividade. Desfazer APAGA essas
-- notas e os cargos escolhidos (a rotina volta a valer para todos da área). Antes, se quiser guardar:
--   \copy agenda_avaliacoes_terceiros to 'agenda_avaliacoes_terceiros.csv' csv header
--   \copy (select empresa_id, id, rotina_cargo_ids from agenda_compromissos where rotina_cargo_ids <> '{}') to 'agenda_rotina_cargos.csv' csv header
DROP TRIGGER IF EXISTS "agenda_avaliacoes_terceiros_sem_alterar" ON "agenda_avaliacoes_terceiros";
DROP FUNCTION IF EXISTS "agenda_avaliacoes_terceiros_imutavel"();
DROP TABLE IF EXISTS "agenda_avaliacoes_terceiros";
ALTER TABLE "agenda_compromissos" DROP COLUMN IF EXISTS "rotina_cargo_ids";
UPDATE "agenda_estado" SET "versao" = "versao" + 1;
-- Depois, tire a linha da 0021 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0021.
