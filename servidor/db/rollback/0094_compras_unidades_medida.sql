-- Plano de reversão da migration 0094 (Unidades de Medida em tabela, entrega 11 da migração para React, 21/12/2026). NÃO é executado pelo
-- drizzle: rode à mão, só se for preciso desfazer, e volte a API e o site para a versão anterior junto (a tela antiga volta a ler o documento
-- cicluz-compras-v1 › unidades, que a 0094 não mexe). O que foi cadastrado ou mudado só na tabela se perde: antes, exporte
--   \copy (select empresa_id, id, sigla, nome, ativa, atualizado_em from compras_unidades_medida) to 'compras_unidades_medida.csv' csv header
-- e, para não trazer de novo na próxima vez, apague também a marca da cópia:
DELETE FROM "producao_copias_documento" WHERE "parte" = 'compras-unidades';
DROP TABLE IF EXISTS "compras_unidades_medida";
