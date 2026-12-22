-- Plano de reversão da migration 0090 (trava do código de barras, 21/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for
-- preciso desfazer, e volte a API para a versão anterior junto (a versão nova recusa o código repetido antes de chegar ao banco).
-- Nenhum dado se perde: só o índice volta a ser comum.
DROP INDEX IF EXISTS "produtos_barras_unico";
CREATE INDEX IF NOT EXISTS "produtos_barras_idx" ON "produtos" USING btree ("empresa_id","codigo_barras");
