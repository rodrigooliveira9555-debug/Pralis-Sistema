-- Desfaz a 0058 (atestado pendente na ocorrência de falta, DP bloco 09b): tira os 5 CHECKs e as 4 colunas.
-- ATENÇÃO: apaga o que foi lançado nelas (ciência, canal, prazo e entrega do atestado). Exportar antes:
--   SELECT empresa_id, id, atestado_ciencia_em, atestado_ciencia_canal, atestado_prazo_em, atestado_entregue_em FROM ocorrencias
--   WHERE atestado_ciencia_em IS NOT NULL;
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_atestado_tipo_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_atestado_entregue_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_atestado_prazo_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_atestado_completo_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_atestado_canal_check";
ALTER TABLE "ocorrencias" DROP COLUMN "atestado_entregue_em";
ALTER TABLE "ocorrencias" DROP COLUMN "atestado_prazo_em";
ALTER TABLE "ocorrencias" DROP COLUMN "atestado_ciencia_canal";
ALTER TABLE "ocorrencias" DROP COLUMN "atestado_ciencia_em";
