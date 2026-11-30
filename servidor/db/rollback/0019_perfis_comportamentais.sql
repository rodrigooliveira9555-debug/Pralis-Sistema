-- Plano de reversão da migration 0019 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0019 só criou as duas tabelas dos perfis comportamentais. Desfazer APAGA as características cadastradas e o perfil de
-- cada pessoa. Antes, se quiser guardar:
--   \copy perfil_caracteristicas to 'perfil_caracteristicas.csv' csv header
--   \copy perfil_pessoas to 'perfil_pessoas.csv' csv header
DROP TABLE IF EXISTS "perfil_pessoas";
DROP TABLE IF EXISTS "perfil_caracteristicas";
-- O jsonb subtarefas da Agenda guarda "perfilTracos" e "perfilCaracteristicas" nas atividades: a API antiga ignora (pode ficar).
-- Depois, tire a linha da 0019 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0019.
