-- Plano de reversão da migration 0024 (01/12/2026, P-72). NÃO é executado pelo drizzle: rode à mão, só se for preciso
-- desfazer, e volte a API para a versão anterior junto (a de antes projeta no máximo 4 níveis e não conhece o tipo).
-- A tabela "locais" é derivada do documento cicluz-location-tree-v1 (a fonte da verdade continua no documento): desfazer
-- não perde dado da tela. Só que a volta do limite de 4 níveis falha se já houver local no 5º nível ou abaixo; nesse
-- caso esvazie a projeção antes (a API antiga reconstrói no boot, e o assunto "locais" fica "falha" até a árvore voltar
-- a caber em 4 níveis):
--   DELETE FROM "locais" WHERE "nivel" > 4;  -- um comando só: a FK do pai (NO ACTION) é conferida no fim do comando
ALTER TABLE "locais" DROP CONSTRAINT IF EXISTS "locais_raiz_area_check";
ALTER TABLE "locais" DROP CONSTRAINT IF EXISTS "locais_tipo_check";
ALTER TABLE "locais" DROP CONSTRAINT IF EXISTS "locais_nivel_check";
ALTER TABLE "locais" ADD CONSTRAINT "locais_nivel_check" CHECK ("locais"."nivel" between 1 and 4);
ALTER TABLE "locais" DROP COLUMN IF EXISTS "tipo";
-- Depois, tire a linha da 0024 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0024.
