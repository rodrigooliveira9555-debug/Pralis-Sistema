-- Plano de reversão da migration 0030 (03/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0030 criou a trilha de auditoria genérica (tabela auditoria) e os gatilhos que impedem alterar ou apagar registros.
-- ATENÇÃO: desfazer APAGA o histórico de quem alterou o quê. Antes, exporte:
--   \copy (select * from auditoria) to 'auditoria.csv' csv header
DROP TABLE IF EXISTS "auditoria";
DROP FUNCTION IF EXISTS "auditoria_imutavel"();
-- Depois, tire a linha da 0030 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0030.
