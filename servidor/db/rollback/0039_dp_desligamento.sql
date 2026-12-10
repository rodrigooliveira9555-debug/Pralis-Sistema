-- Plano de reversão da migration 0039 (06/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o site para a versão anterior junto.
-- A 0039 criou o desligamento do colaborador no servidor (DP bloco 05c): início, conclusão (data, observações, exame) e cancelamento.
-- ATENÇÃO: desfazer APAGA o registro dos desligamentos. Quem foi inativado continua inativo (a situação fica em colaboradores) e a
-- auditoria continua com cada ato. Exporte antes.
DROP TABLE IF EXISTS "colaborador_desligamentos";
-- Depois, tire a linha da 0039 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0039.
