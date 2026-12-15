-- Plano de reversão da migration 0083 (P-97, entrega 1: a ficha usa o nome comum; 15/12/2026). NÃO é executado pelo drizzle: rode à mão,
-- só se for preciso desfazer, e volte a API e o site para a versão anterior junto.
-- As linhas da ficha continuam com a marca em produto_id: tirar a coluna ingrediente_id não perde a marca.
-- Os ingredientes que a 0083 inativou por repetirem o item da TACO (atualizado_por = 'migracao-0083') ficam inativos e as marcas ficam no
-- ingrediente que ficou: para voltar, reative-os e religue as marcas pela tela MER - Ingredientes.
ALTER TABLE "producao_ficha_estrutura" DROP CONSTRAINT IF EXISTS "producao_ficha_estrutura_ingrediente_fk";
DROP INDEX IF EXISTS "producao_ficha_estrutura_ingrediente_idx";
ALTER TABLE "producao_ficha_estrutura" DROP COLUMN IF EXISTS "ingrediente_id";
DROP INDEX IF EXISTS "producao_ingredientes_taco_uq";
ALTER TABLE "producao_parametros_custo" DROP CONSTRAINT IF EXISTS "producao_parametros_custo_janela_check";
ALTER TABLE "producao_parametros_custo" DROP COLUMN IF EXISTS "janela_compra_dias";
-- Depois, tire a linha da 0083 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0083
-- (db/migrations/0083_ficha_nome_comum.sql, meta/0083_snapshot.json e a entrada do meta/_journal.json).
