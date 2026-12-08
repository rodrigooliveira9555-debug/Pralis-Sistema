-- Desfaz a 0048 (DP bloco 07d). ATENÇÃO: apaga o nº e a validade do CA das peças de EPI (continuam na auditoria). Rodar só com ordem do Marco.
ALTER TABLE "uniforme_pecas" DROP CONSTRAINT IF EXISTS "uniforme_pecas_ca_check";
ALTER TABLE "uniforme_pecas" DROP COLUMN IF EXISTS "ca_validade";
ALTER TABLE "uniforme_pecas" DROP COLUMN IF EXISTS "ca_numero";
