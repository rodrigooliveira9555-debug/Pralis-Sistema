-- Plano de reversão da migration 0035 (03/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o app para a versão anterior junto.
-- A 0035 criou o cadastro de colaboradores no servidor (DP bloco 04a). ATENÇÃO: desfazer APAGA os colaboradores cadastrados
-- pela tela DES - Simples Colaborador (o aparelho só guarda uma cópia sem os dados de quem não edita pessoas). Exporte antes.
DROP INDEX IF EXISTS "colaborador_postos_posto_idx";
DROP INDEX IF EXISTS "colaborador_postos_um_aberto";
DROP TABLE IF EXISTS "colaborador_postos";
DROP INDEX IF EXISTS "colaboradores_cpf_uq";
DROP TABLE IF EXISTS "colaboradores";
-- Depois, tire a linha da 0035 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0035.
