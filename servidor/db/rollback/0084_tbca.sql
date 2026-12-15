-- Plano de reversão da migration 0084 (P-97, entrega 2: TBCA; 15/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso
-- desfazer, e volte a API e o site para a versão anterior junto. ATENÇÃO: apaga a TBCA importada e os códigos TBCA dos ingredientes; antes,
-- exporte: \copy (select * from producao_tbca_importada) to 'tbca.csv' csv header
--          \copy (select empresa_id, id, tbca_codigo from producao_ingredientes where tbca_codigo is not null) to 'ingredientes_tbca.csv' csv header
DROP INDEX IF EXISTS "producao_ingredientes_tbca_uq";
ALTER TABLE "producao_ingredientes" DROP CONSTRAINT IF EXISTS "producao_ingredientes_tbca_check";
ALTER TABLE "producao_ingredientes" DROP COLUMN IF EXISTS "tbca_codigo";
DROP TABLE IF EXISTS "producao_tbca_importada";
-- Depois, tire a linha da 0084 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0084.