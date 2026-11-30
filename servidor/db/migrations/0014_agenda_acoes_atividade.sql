-- 0014 (P-58, aprovada pelo Zé em 30/11/2026): as ações programadas saem do compromisso e passam a morar nas atividades.
-- Ordem: (1) o progresso ganha atividade e ação na chave; (2) cada compromisso com ação ganha uma atividade com ela,
-- e o progresso já contado vai junto; (3) só então as colunas antigas saem; (4) a versão da Agenda sobe para os
-- aparelhos buscarem tudo de novo. Plano de reversão: servidor/db/rollback/0014_agenda_acoes_atividade.sql.
ALTER TABLE "agenda_acoes_progresso" ADD COLUMN "atividade_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "agenda_acoes_progresso" ADD COLUMN "acao_id" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "agenda_acoes_progresso" DROP CONSTRAINT "agenda_acoes_progresso_pk";--> statement-breakpoint
ALTER TABLE "agenda_acoes_progresso" ADD CONSTRAINT "agenda_acoes_progresso_pk" PRIMARY KEY("empresa_id","compromisso_id","ocorrencia","atividade_id","acao_id");--> statement-breakpoint
-- A atividade criada: título = o do compromisso; executor = o primeiro responsável (sem responsável, o gestor);
-- a ação e a quantidade de antes; concluída como o compromisso (as cópias de repetições já concluídas ficam concluídas).
UPDATE "agenda_compromissos" c SET "subtarefas" = c."subtarefas" || jsonb_build_array(jsonb_build_object(
  'id', 'sub-acao-' || substr(md5(c."empresa_id"::text || c."id"), 1, 20),
  'titulo', left(c."titulo", 200),
  'concluida', c."concluida",
  'concluidaEm', COALESCE(to_char(c."concluida_em" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), ''),
  'executorId', COALESCE((SELECT p."usuario_id" FROM "agenda_participantes" p WHERE p."empresa_id" = c."empresa_id" AND p."compromisso_id" = c."id" AND p."responsavel" ORDER BY p."ordem", p."usuario_id" LIMIT 1), c."gestor_id"),
  'supervisorIds', '[]'::jsonb, 'prazoDias', NULL, 'prazoHora', '',
  'concluidaPor', CASE WHEN c."concluida" THEN COALESCE(c."concluida_por", '') ELSE '' END,
  'provaArquivoId', '',
  'acoes', jsonb_build_array(jsonb_build_object('id', 'acao-1', 'acao', c."acao_tela", 'quantidade', c."acao_quantidade", 'grupo', ''))
)) WHERE c."acao_tela" IS NOT NULL;--> statement-breakpoint
UPDATE "agenda_acoes_progresso" pr SET "atividade_id" = 'sub-acao-' || substr(md5(pr."empresa_id"::text || pr."compromisso_id"), 1, 20), "acao_id" = 'acao-1'
WHERE EXISTS (SELECT 1 FROM "agenda_compromissos" c WHERE c."empresa_id" = pr."empresa_id" AND c."id" = pr."compromisso_id" AND c."acao_tela" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "agenda_compromissos" DROP CONSTRAINT "agenda_compromissos_acao_check";--> statement-breakpoint
ALTER TABLE "agenda_compromissos" DROP COLUMN "acao_tela";--> statement-breakpoint
ALTER TABLE "agenda_compromissos" DROP COLUMN "acao_quantidade";--> statement-breakpoint
UPDATE "agenda_estado" SET "versao" = "versao" + 1;
