-- Plano de reversão da migration 0089 (demanda de 21/12/2026, entrega 3: tempo em 3 modos e com segundos). NÃO é executado pelo drizzle:
-- rode à mão, só se for preciso desfazer, e volte a API e o site para a versão anterior junto. O "fixo" do bem volta a "independente" (a
-- mesma conta). O que não existia antes se perde: o "por unidade" vira "por ciclo" e o modo da etapa some (volta a contar por ciclo); os
-- segundos voltam a 2 casas de minuto. Antes, exporte
--   \copy (select empresa_id, id, tempo_modo, tempo_min from producao_ficha_etapas) to 'etapas_tempo.csv' csv header
--   \copy (select empresa_id, etapa_id, bem_id, tempo_modo, tempo_min from producao_ficha_etapa_bens where tempo_min is not null) to 'bens_tempo.csv' csv header
ALTER TABLE "producao_ficha_etapas" DROP CONSTRAINT IF EXISTS "producao_ficha_etapas_modo_check";
ALTER TABLE "producao_ficha_etapas" DROP COLUMN IF EXISTS "tempo_modo";
ALTER TABLE "producao_ficha_etapa_bens" DROP CONSTRAINT IF EXISTS "producao_ficha_etapa_bens_tempo_check";
UPDATE "producao_ficha_etapa_bens" SET "tempo_modo" = 'independente' WHERE "tempo_modo" = 'fixo';
UPDATE "producao_ficha_etapa_bens" SET "tempo_modo" = 'por_ciclo' WHERE "tempo_modo" = 'por_unidade';
ALTER TABLE "producao_ficha_etapa_bens" ADD CONSTRAINT "producao_ficha_etapa_bens_tempo_check" CHECK (("producao_ficha_etapa_bens"."tempo_min" is null and "producao_ficha_etapa_bens"."tempo_modo" is null and "producao_ficha_etapa_bens"."acompanhamento" is null and "producao_ficha_etapa_bens"."minutos_presos" is null) or ("producao_ficha_etapa_bens"."tempo_min" >= 0 and "producao_ficha_etapa_bens"."tempo_modo" in ('por_ciclo', 'independente') and "producao_ficha_etapa_bens"."acompanhamento" in ('com', 'sem', 'parcial')));
ALTER TABLE "producao_ficha_etapas" ALTER COLUMN "tempo_min" SET DATA TYPE numeric(10, 2);
ALTER TABLE "producao_ficha_etapas" ALTER COLUMN "minutos_presos" SET DATA TYPE numeric(10, 2);
ALTER TABLE "producao_ficha_etapa_bens" ALTER COLUMN "tempo_min" SET DATA TYPE numeric(10, 2);
ALTER TABLE "producao_ficha_etapa_bens" ALTER COLUMN "minutos_presos" SET DATA TYPE numeric(10, 2);
ALTER TABLE "producao_ficha_etapa_apoio" ALTER COLUMN "tempo_min" SET DATA TYPE numeric(10, 2);
-- Depois, tire a linha da 0089 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0089.
