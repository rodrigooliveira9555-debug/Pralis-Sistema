-- Plano de reversão da migration 0017 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0017 só acrescentou a nota do supervisor sobre a execução de uma atividade. Desfazer APAGA essas notas (as do gestor e as
-- autoavaliações ficam). Antes, se quiser guardar:
--   \copy (select * from agenda_avaliacoes where papel = 'supervisor') to 'agenda_notas_supervisor.csv' csv header
DELETE FROM "agenda_avaliacoes" WHERE "papel" = 'supervisor';
ALTER TABLE "agenda_avaliacoes" DROP CONSTRAINT IF EXISTS "agenda_avaliacoes_papel_check";
DROP INDEX IF EXISTS "agenda_avaliacoes_uq";
ALTER TABLE "agenda_avaliacoes" DROP COLUMN IF EXISTS "atividade_id";
CREATE UNIQUE INDEX "agenda_avaliacoes_uq" ON "agenda_avaliacoes" USING btree ("empresa_id","compromisso_id","avaliado_id","papel");
ALTER TABLE "agenda_avaliacoes" ADD CONSTRAINT "agenda_avaliacoes_papel_check" CHECK ("agenda_avaliacoes"."papel" in ('gestor', 'auto') and ("agenda_avaliacoes"."papel" <> 'auto' or "agenda_avaliacoes"."avaliado_id" = "agenda_avaliacoes"."por_id"));
UPDATE "agenda_estado" SET "versao" = "versao" + 1;
-- Depois, tire a linha da 0017 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0017.
