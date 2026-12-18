-- Plano de reversão da migration 0086 (P-97, entrega 4: tempo e acompanhamento por equipamento; 15/12/2026). NÃO é executado pelo drizzle:
-- rode à mão, só se for preciso desfazer, e volte a API e o site para a versão anterior junto. O tempo do equipamento principal (ou do
-- primeiro com tempo) volta para a etapa; os tempos dos outros bens e o "junto com o anterior" se perdem: antes, exporte
--   \copy (select * from producao_ficha_etapa_bens where tempo_min is not null) to 'bens_tempo.csv' csv header
WITH alvo AS (
  SELECT DISTINCT ON (b.empresa_id, b.etapa_id) b.*
  FROM "producao_ficha_etapa_bens" b WHERE b.tempo_min IS NOT NULL
  ORDER BY b.empresa_id, b.etapa_id, b.principal DESC, b.ordem
)
UPDATE "producao_ficha_etapas" e SET "tempo_min" = a.tempo_min, "acompanhamento" = a.acompanhamento, "minutos_presos" = a.minutos_presos
FROM alvo a WHERE e.empresa_id = a.empresa_id AND e.id = a.etapa_id;
ALTER TABLE "producao_ficha_etapa_bens" DROP CONSTRAINT IF EXISTS "producao_ficha_etapa_bens_tempo_check";
ALTER TABLE "producao_ficha_etapa_bens" DROP CONSTRAINT IF EXISTS "producao_ficha_etapa_bens_presos_check";
ALTER TABLE "producao_ficha_etapa_bens" DROP COLUMN IF EXISTS "tempo_min";
ALTER TABLE "producao_ficha_etapa_bens" DROP COLUMN IF EXISTS "tempo_modo";
ALTER TABLE "producao_ficha_etapa_bens" DROP COLUMN IF EXISTS "acompanhamento";
ALTER TABLE "producao_ficha_etapa_bens" DROP COLUMN IF EXISTS "minutos_presos";
ALTER TABLE "producao_ficha_etapa_bens" DROP COLUMN IF EXISTS "junto_anterior";
-- Depois, tire a linha da 0086 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0086.