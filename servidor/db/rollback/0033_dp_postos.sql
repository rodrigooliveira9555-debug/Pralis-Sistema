-- Plano de reversão da migration 0033 (03/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o app para a versão anterior junto.
-- A 0033 criou a cópia relacional dos postos com as vagas previstas (postos). Desfazer não perde dado: a fonte é o documento
-- cicluz-location-tree-v1 (as vagas ficam nele, campo "vagas" de cada posto); a tabela é refeita pela projeção "locais".
DROP INDEX IF EXISTS "postos_empresa_local_idx";
DROP TABLE IF EXISTS "postos";
-- Depois, tire a linha da 0033 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0033.
