-- Desfaz a 0042 (DP bloco 07b). ATENÇÃO: apaga os motivos das entregas acima do máximo (continuam na auditoria) e as datas de
-- termo assinado. Os lançamentos continuam. Rodar só com ordem do Marco.
ALTER TABLE "uniforme_movimentos" DROP CONSTRAINT IF EXISTS "uniforme_movimentos_termo_check";
ALTER TABLE "uniforme_movimentos" DROP CONSTRAINT IF EXISTS "uniforme_movimentos_excecao_check";
ALTER TABLE "uniforme_movimentos" DROP COLUMN IF EXISTS "termo_assinado_em";
ALTER TABLE "uniforme_movimentos" DROP COLUMN IF EXISTS "excecao_por";
ALTER TABLE "uniforme_movimentos" DROP COLUMN IF EXISTS "excecao_motivo";
