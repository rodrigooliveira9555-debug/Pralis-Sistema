-- Desfaz a 0057 (aviso de ausência na ocorrência de falta, DP bloco 09a): tira os 6 CHECKs e as 5 colunas.
-- ATENÇÃO: apaga o que foi lançado nelas (hora e canal do aviso, entrada prevista, exceção grave e a justificativa). Exportar antes:
--   SELECT empresa_id, id, aviso_em, aviso_canal, entrada_prevista, excecao_grave, excecao_justificativa FROM ocorrencias
--   WHERE aviso_em IS NOT NULL OR entrada_prevista IS NOT NULL OR excecao_grave;
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_excecao_tamanho_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_excecao_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_aviso_tipo_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_aviso_comunicado_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_aviso_completo_check";
ALTER TABLE "ocorrencias" DROP CONSTRAINT "ocorrencias_aviso_canal_check";
ALTER TABLE "ocorrencias" DROP COLUMN "excecao_justificativa";
ALTER TABLE "ocorrencias" DROP COLUMN "excecao_grave";
ALTER TABLE "ocorrencias" DROP COLUMN "entrada_prevista";
ALTER TABLE "ocorrencias" DROP COLUMN "aviso_canal";
ALTER TABLE "ocorrencias" DROP COLUMN "aviso_em";
