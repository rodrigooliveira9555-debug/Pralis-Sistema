-- Plano de reversão da migration 0037 (06/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o site para a versão anterior junto.
-- A 0037 levou a admissão ao servidor (DP bloco 05a): exames ocupacionais, Período de Teste e a data da ativação.
-- ATENÇÃO: desfazer APAGA os exames e os períodos de teste gravados (o aparelho não guarda cópia deles). Exporte antes.
DROP TABLE IF EXISTS "colaborador_exames";
DROP TABLE IF EXISTS "colaborador_periodo_teste";
ALTER TABLE "colaboradores" DROP COLUMN IF EXISTS "ativado_em";
ALTER TABLE "colaboradores" DROP COLUMN IF EXISTS "ativado_por";
-- Depois, tire a linha da 0037 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0037.
