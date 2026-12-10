-- Desfaz a 0068 (relógio cadastrado, hashes com chave). ATENÇÃO: só roda com as tabelas do ponto sem batida de relógio (o
-- rep_hash cifrado e o HMAC não voltam a ser SHA-256); o exemplo apagado pela 0068 não volta (gera-se de novo pela tela).
-- O trigger dp_ponto_imutavel não impede DDL.
ALTER TABLE "dp_ponto_batidas" ADD COLUMN "rep_hash" text;
ALTER TABLE "dp_ponto_importacoes" DROP CONSTRAINT "dp_ponto_importacoes_fonte_check";
ALTER TABLE "dp_ponto_importacoes" ADD CONSTRAINT "dp_ponto_importacoes_fonte_check" CHECK ("fonte" IN ('arquivo','exemplo'));
ALTER TABLE "dp_ponto_importacoes" DROP CONSTRAINT "dp_ponto_importacoes_doc_check";
ALTER TABLE "dp_ponto_importacoes" DROP CONSTRAINT "dp_ponto_importacoes_relogio_check";
ALTER TABLE "dp_ponto_batidas" DROP CONSTRAINT "dp_ponto_batidas_relogio_check";
DROP INDEX "dp_ponto_batidas_exemplo_nsr_uq";
DROP INDEX "dp_ponto_batidas_relogio_nsr_uq";
ALTER TABLE "dp_ponto_importacoes" DROP COLUMN "gerado_em";
ALTER TABLE "dp_ponto_importacoes" DROP COLUMN "empregador_doc";
ALTER TABLE "dp_ponto_importacoes" DROP COLUMN "relogio_id";
ALTER TABLE "dp_ponto_batidas" DROP COLUMN "rep_hash_cifrado";
ALTER TABLE "dp_ponto_batidas" DROP COLUMN "empregador_doc";
ALTER TABLE "dp_ponto_batidas" DROP COLUMN "relogio_id";
CREATE UNIQUE INDEX "dp_ponto_batidas_rep_nsr_uq" ON "dp_ponto_batidas" USING btree ("empresa_id","rep_numero","nsr");
DROP TABLE "dp_ponto_relogios";
