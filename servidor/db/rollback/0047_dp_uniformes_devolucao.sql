-- Desfaz a 0046 (DP bloco 07c). ATENÇÃO: apaga o estado, o destino, o motivo, o valor sugerido e a contestação das devoluções
-- (continuam na auditoria). Os lançamentos continuam; as devoluções voltam a somar todas ao estoque. Rodar só com ordem do Marco.
ALTER TABLE "uniforme_movimento_itens" DROP CONSTRAINT IF EXISTS "uniforme_movimento_itens_sugerido_check";
ALTER TABLE "uniforme_movimento_itens" DROP CONSTRAINT IF EXISTS "uniforme_movimento_itens_motivo_check";
ALTER TABLE "uniforme_movimento_itens" DROP CONSTRAINT IF EXISTS "uniforme_movimento_itens_devolucao_check";
ALTER TABLE "uniforme_movimento_itens" DROP CONSTRAINT IF EXISTS "uniforme_movimento_itens_destino_check";
ALTER TABLE "uniforme_movimento_itens" DROP CONSTRAINT IF EXISTS "uniforme_movimento_itens_estado_check";
ALTER TABLE "uniforme_movimento_itens" DROP COLUMN IF EXISTS "contestacao";
ALTER TABLE "uniforme_movimento_itens" DROP COLUMN IF EXISTS "valor_sugerido_centavos";
ALTER TABLE "uniforme_movimento_itens" DROP COLUMN IF EXISTS "percentual_sugerido";
ALTER TABLE "uniforme_movimento_itens" DROP COLUMN IF EXISTS "motivo";
ALTER TABLE "uniforme_movimento_itens" DROP COLUMN IF EXISTS "destino";
ALTER TABLE "uniforme_movimento_itens" DROP COLUMN IF EXISTS "estado";
