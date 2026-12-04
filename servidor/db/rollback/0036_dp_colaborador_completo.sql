-- Plano de reversão da migration 0036 (04/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o app para a versão anterior junto.
-- A 0036 criou o Cadastro Completo no servidor (DP bloco 04b). ATENÇÃO: desfazer APAGA os cadastros completos gravados
-- (o aparelho não guarda cópia deles). Exporte antes.
DROP TABLE IF EXISTS "colaborador_completo";
-- Depois, tire a linha da 0036 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0036.
