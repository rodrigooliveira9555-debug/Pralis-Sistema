-- Plano de reversão da migration 0038 (06/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o site para a versão anterior junto.
-- A 0038 criou o checklist de admissão/demissão do colaborador (DP bloco 05b): responsável, prazo, observação e situação manual.
-- ATENÇÃO: desfazer APAGA o que o DP marcou no checklist (os itens com fonte própria não se perdem: vêm das outras telas). Exporte antes.
DROP TABLE IF EXISTS "colaborador_checklist";
-- Depois, tire a linha da 0038 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0038.
