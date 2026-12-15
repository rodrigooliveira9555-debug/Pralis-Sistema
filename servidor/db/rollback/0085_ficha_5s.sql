-- Plano de reversão da migration 0085 (P-97, entrega 3: o 5S da etapa; 15/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for
-- preciso desfazer, e volte a API e o site para a versão anterior junto. O senso volta a ser o tipo (Organizar, Higienizar, Separar) onde o
-- tipo ficou vazio; quais bens e o tempo por ciclo se perdem: antes, exporte
--   \copy (select * from producao_ficha_etapa_apoio_bens) to 'apoio_bens.csv' csv header
--   \copy (select empresa_id, id, senso, tempo_modo from producao_ficha_etapa_apoio) to 'apoio_5s.csv' csv header
UPDATE "producao_ficha_etapa_apoio" SET "tipo" = CASE "senso" WHEN 'higiene' THEN 'Higienizar' WHEN 'utilizacao' THEN 'Separar' ELSE 'Organizar' END WHERE "tipo" IS NULL;
UPDATE "producao_ficha_etapa_apoio" SET "escopo" = 'equipamento' WHERE "escopo" = 'ambiente';
DROP TABLE IF EXISTS "producao_ficha_etapa_apoio_bens";
ALTER TABLE "producao_ficha_etapa_apoio" DROP CONSTRAINT IF EXISTS "producao_ficha_etapa_apoio_senso_check";
ALTER TABLE "producao_ficha_etapa_apoio" DROP CONSTRAINT IF EXISTS "producao_ficha_etapa_apoio_modo_check";
ALTER TABLE "producao_ficha_etapa_apoio" DROP CONSTRAINT IF EXISTS "producao_ficha_etapa_apoio_tipo_check";
ALTER TABLE "producao_ficha_etapa_apoio" DROP CONSTRAINT IF EXISTS "producao_ficha_etapa_apoio_escopo_check";
ALTER TABLE "producao_ficha_etapa_apoio" DROP COLUMN IF EXISTS "senso";
ALTER TABLE "producao_ficha_etapa_apoio" DROP COLUMN IF EXISTS "tempo_modo";
ALTER TABLE "producao_ficha_etapa_apoio" ALTER COLUMN "tipo" SET NOT NULL;
ALTER TABLE "producao_ficha_etapa_apoio" ADD CONSTRAINT "producao_ficha_etapa_apoio_tipo_check" CHECK (length(trim("tipo")) between 1 and 40);
ALTER TABLE "producao_ficha_etapa_apoio" ADD CONSTRAINT "producao_ficha_etapa_apoio_escopo_check" CHECK ("escopo" in ('equipamento', 'utensilio', 'ingrediente'));
-- Depois, tire a linha da 0085 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0085.