-- Plano de reversão da migration 0111 (P-108 - Campo obrigatório configurável em cada cadastro, 25/12/2026). NÃO é executado pelo drizzle:
-- rode à mão, só se for preciso desfazer, e volte a API para a versão anterior junto. Sem as tabelas, todo campo volta ao comportamento
-- de antes (o padrão do catálogo, que é o obrigatório de hoje). A configuração gravada e o histórico de quem mudou se perdem: antes, exporte
--   \copy (select * from campos_obrigatorios) to 'campos_obrigatorios.csv' csv header
--   \copy (select * from campos_obrigatorios_historico) to 'campos_obrigatorios_historico.csv' csv header
DROP TABLE IF EXISTS "campos_obrigatorios_historico";
DROP TABLE IF EXISTS "campos_obrigatorios";
