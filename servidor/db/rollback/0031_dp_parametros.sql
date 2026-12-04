-- Plano de reversão da migration 0031 (03/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o app para a versão anterior junto.
-- A 0031 criou os parâmetros do DP com vigência (dp_parametros). ATENÇÃO: desfazer apaga as vigências gravadas e os
-- parâmetros voltam ao padrão do código. Antes, exporte:
--   \copy (select * from dp_parametros) to 'dp_parametros.csv' csv header
DROP TABLE IF EXISTS "dp_parametros";
DROP FUNCTION IF EXISTS "dp_parametros_protege_passado"();
-- Depois, tire a linha da 0031 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0031.
