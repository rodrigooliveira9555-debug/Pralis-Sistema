-- Plano de reversão da migration 0032 (03/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o app para a versão anterior junto.
-- A 0032 criou a cópia relacional dos modelos de Horário / Escala (horarios). Desfazer não perde dado: a fonte é o documento
-- cicluz-horarios-v1 (tabela documentos), que fica; a tabela é refeita pela projeção se a 0032 voltar.
DROP INDEX IF EXISTS "horarios_empresa_ativo_idx";
DROP TABLE IF EXISTS "horarios";
-- Depois, apague a linha do assunto "horarios" em projecoes (select * from projecoes where assunto = 'horarios'),
-- tire a linha da 0032 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0032.
