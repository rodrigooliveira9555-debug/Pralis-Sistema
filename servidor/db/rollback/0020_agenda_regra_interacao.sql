-- Plano de reversão da migration 0020 (30/11/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API para a versão anterior junto.
-- A 0020 só acrescentou a regra de interação do compromisso (só no expediente / também fora, por quanto tempo). Desfazer
-- apaga essas escolhas (o compromisso volta a seguir só a configuração da pessoa). Antes, se quiser guardar:
--   \copy (select empresa_id, id, interacao_fora, interacao_fora_minutos from agenda_compromissos where interacao_fora <> '') to 'agenda_interacao.csv' csv header
ALTER TABLE "agenda_compromissos" DROP CONSTRAINT IF EXISTS "agenda_compromissos_interacao_check";
ALTER TABLE "agenda_compromissos" DROP COLUMN IF EXISTS "interacao_fora_minutos";
ALTER TABLE "agenda_compromissos" DROP COLUMN IF EXISTS "interacao_fora";
UPDATE "agenda_estado" SET "versao" = "versao" + 1;
-- O jsonb subtarefas guarda "interacaoFora" nas atividades e subatividades: a API antiga ignora (pode ficar).
-- Depois, tire a linha da 0020 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0020.
