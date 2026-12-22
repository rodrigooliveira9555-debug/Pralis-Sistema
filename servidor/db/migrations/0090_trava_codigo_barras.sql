-- 0090: P-72, resposta 6 (Rodrigo, 02/12/2026; aprovada pelo Zé em 21/12/2026). O código de barras não se repete na empresa.
-- Em 21/12/2026 não havia nenhum repetido (7.191 produtos com código). Se aparecer um repetido antes de rodar, o CREATE falha e a
-- migration inteira volta: nada muda. Para desfazer: servidor/db/rollback/0090_trava_codigo_barras.sql.
DROP INDEX IF EXISTS "produtos_barras_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "produtos_barras_unico" ON "produtos" USING btree ("empresa_id","codigo_barras") WHERE "produtos"."codigo_barras" is not null and "produtos"."codigo_barras" <> '';
