-- Plano de reversão da migration 0023 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o site para a versão anterior junto.
-- A 0023 só criou a tabela dos convites de cadastro do fornecedor (link externo, P-29). Desfazer apaga os convites abertos e
-- os cadastros recebidos que ainda não foram aprovados (os aprovados já estão no Compras). Antes, se quiser guardar:
--   \copy (select id, empresa_id, situacao, criado_em, expira_em, recebido_em, dados from convites_cadastro) to 'convites.csv' csv header
DROP TABLE IF EXISTS "convites_cadastro";
-- Depois, tire a linha da 0023 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0023.
