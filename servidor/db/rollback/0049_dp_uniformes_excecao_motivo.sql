-- Desfaz a 0049: volta o CHECK da exceção ao texto da 0042 (que deixava passar autorizador sem motivo). Rodar só com ordem do Marco.
ALTER TABLE "uniforme_movimentos" DROP CONSTRAINT IF EXISTS "uniforme_movimentos_excecao_check";
ALTER TABLE "uniforme_movimentos" ADD CONSTRAINT "uniforme_movimentos_excecao_check" CHECK (("uniforme_movimentos"."excecao_motivo" IS NULL AND "uniforme_movimentos"."excecao_por" IS NULL) OR ("uniforme_movimentos"."tipo" = 'entregue' AND "uniforme_movimentos"."excecao_por" IS NOT NULL AND char_length("uniforme_movimentos"."excecao_motivo") BETWEEN 10 AND 500));
