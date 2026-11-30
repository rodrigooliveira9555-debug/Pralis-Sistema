-- Plano de reversão da migration 0022 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0022 só acrescentou ao perfil de cada pessoa as respostas do questionário, a origem e a data. Desfazer apaga as respostas
-- (o nível de cada traço e as características ficam). Antes, se quiser guardar:
--   \copy (select empresa_id, usuario_id, respostas, origem, respondido_em from perfil_pessoas) to 'perfil_questionario.csv' csv header
ALTER TABLE "perfil_pessoas" DROP CONSTRAINT IF EXISTS "perfil_pessoas_origem_check";
ALTER TABLE "perfil_pessoas" DROP COLUMN IF EXISTS "respondido_em";
ALTER TABLE "perfil_pessoas" DROP COLUMN IF EXISTS "origem";
ALTER TABLE "perfil_pessoas" DROP COLUMN IF EXISTS "respostas";
-- Depois, tire a linha da 0022 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0022.
