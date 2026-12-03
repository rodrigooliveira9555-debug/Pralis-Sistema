-- Plano de reversão da migration 0034 (03/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o app para a versão anterior junto.
-- A 0034 criou a área ConPlus no servidor: tabelas de códigos, contratos (nome e CPF cifrados) e eventos do mês.
-- ATENÇÃO: desfazer apaga os códigos importados, os vínculos de contrato e os eventos lançados (com o último SEQ de cada
-- contrato). Antes, exporte:
--   \copy (select * from conplus_eventos) to 'conplus_eventos.csv' csv header
--   \copy (select * from conplus_eventos_seq) to 'conplus_eventos_seq.csv' csv header
--   \copy (select * from conplus_contratos) to 'conplus_contratos.csv' csv header
-- As tabelas de códigos se reimportam das planilhas da ConPlus.
DROP TABLE IF EXISTS "conplus_eventos_seq";
DROP TABLE IF EXISTS "conplus_eventos";
DROP TABLE IF EXISTS "conplus_contratos";
DROP TABLE IF EXISTS "conplus_codigos";
-- Depois, tire a linha da 0034 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0034.
