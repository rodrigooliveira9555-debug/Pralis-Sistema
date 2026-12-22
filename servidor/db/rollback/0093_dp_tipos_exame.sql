-- Plano de reversão da migration 0093 (Tipos de Exame, 21/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer, e
-- volte a API e o site para a versão anterior junto. O cadastro (código do eSocial, preparatório e clínica) se perde: antes, exporte
--   \copy (select * from dp_tipos_exame) to 'dp_tipos_exame.csv' csv header
-- A lista antiga (documento cicluz-exames-complementares-v1) continua guardada em "documentos"; os exames por cargo e por vaga também.
DROP TABLE IF EXISTS "dp_tipos_exame";
