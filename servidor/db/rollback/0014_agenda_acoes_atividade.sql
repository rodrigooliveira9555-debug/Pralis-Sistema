-- Plano de reversão da migration 0014 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior (PR #117) junto.
-- A 0014 levou a ação única de cada compromisso para uma atividade ('sub-acao-…', ação 'acao-1') e mudou a chave do progresso.
-- Desfazer: a primeira ação de cada compromisso volta para as colunas antigas; o progresso fica só com a ação que voltou
-- (as ações criadas depois da 0014 em outras atividades são perdidas no progresso — guarde antes, se precisar):
--   \copy agenda_acoes_progresso to 'agenda_acoes_progresso.csv' csv header
--   \copy (select empresa_id, id, subtarefas from agenda_compromissos) to 'agenda_atividades.csv' csv header
ALTER TABLE "agenda_compromissos" ADD COLUMN "acao_tela" text;
ALTER TABLE "agenda_compromissos" ADD COLUMN "acao_quantidade" smallint;
UPDATE "agenda_compromissos" c SET "acao_tela" = a."acao", "acao_quantidade" = a."quantidade"
FROM (
  SELECT c2."empresa_id", c2."id", (x.acao ->> 'acao') AS acao, (x.acao ->> 'quantidade')::smallint AS quantidade, x.atividade_id, x.acao_id
  FROM "agenda_compromissos" c2
  CROSS JOIN LATERAL (
    SELECT s ->> 'id' AS atividade_id, ac ->> 'id' AS acao_id, ac AS acao
    FROM jsonb_array_elements(c2."subtarefas") s, jsonb_array_elements(COALESCE(s -> 'acoes', '[]'::jsonb)) ac
    LIMIT 1
  ) x
  WHERE c2."vinculo_tela" IS NOT NULL
) a WHERE c."empresa_id" = a."empresa_id" AND c."id" = a."id";
-- A atividade criada pela 0014 sai (as outras ficam, sem o campo acoes, que a API antiga ignora).
UPDATE "agenda_compromissos" SET "subtarefas" = COALESCE((SELECT jsonb_agg(s) FROM jsonb_array_elements("subtarefas") s WHERE s ->> 'id' NOT LIKE 'sub-acao-%'), '[]'::jsonb);
DELETE FROM "agenda_acoes_progresso" WHERE "acao_id" <> 'acao-1';
ALTER TABLE "agenda_acoes_progresso" DROP CONSTRAINT "agenda_acoes_progresso_pk";
ALTER TABLE "agenda_acoes_progresso" DROP COLUMN "atividade_id";
ALTER TABLE "agenda_acoes_progresso" DROP COLUMN "acao_id";
ALTER TABLE "agenda_acoes_progresso" ADD CONSTRAINT "agenda_acoes_progresso_pk" PRIMARY KEY("empresa_id","compromisso_id","ocorrencia");
ALTER TABLE "agenda_compromissos" ADD CONSTRAINT "agenda_compromissos_acao_check" CHECK (("acao_tela" is null) = ("acao_quantidade" is null) and ("acao_tela" is null or ("acao_tela" ~ '^[a-z]{1,30}:[a-z-]{1,30}$' and "acao_quantidade" between 1 and 365 and "vinculo_tela" is not null)));
UPDATE "agenda_estado" SET "versao" = "versao" + 1;
-- Depois, tire a linha da 0014 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0014.
