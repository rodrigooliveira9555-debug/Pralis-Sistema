-- Plano de reversão da migration 0040 (06/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o site para a versão anterior junto.
-- A 0040 criou os exames por cargo (periodicidade e sugestão de complementares) e o vencimento do exame (DP bloco 06).
-- ATENÇÃO: desfazer APAGA a periodicidade de cada cargo e as datas de vencimento já calculadas (o ASO cifrado guarda o "próximo
-- periódico" que o DP digitou; o calculado pelo cargo se perde). Exporte antes.
DROP INDEX IF EXISTS "colaborador_exames_vence_em_idx";
ALTER TABLE "colaborador_exames" DROP COLUMN IF EXISTS "vence_em";
DROP TABLE IF EXISTS "cargo_exames";
-- Depois, tire a linha da 0040 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0040.
