-- Plano de reversão da migration 0086 (credor Colaborador da Despesa, 15/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso
-- desfazer, e volte a API e o site para a versão anterior junto. O credor gravado se perde: antes, exporte
--   \copy (select id, credor_tipo, credor_id, credor_nome from lancamentos where credor_tipo is not null) to 'lancamentos_credor.csv' csv header
ALTER TABLE "lancamentos" DROP CONSTRAINT IF EXISTS "lancamentos_credor_check";
DROP INDEX IF EXISTS "lancamentos_credor_idx";
ALTER TABLE "lancamentos" DROP COLUMN IF EXISTS "credor_nome";
ALTER TABLE "lancamentos" DROP COLUMN IF EXISTS "credor_id";
ALTER TABLE "lancamentos" DROP COLUMN IF EXISTS "credor_tipo";