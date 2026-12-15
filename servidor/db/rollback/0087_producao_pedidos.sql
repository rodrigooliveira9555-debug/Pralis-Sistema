-- Plano de reversão da migration 0087 (P-97, entrega 6: agendas, pedidos e ordens da Produção em tabelas; 15/12/2026). NÃO é executado
-- pelo drizzle: rode à mão, só se for preciso desfazer, e volte a API e o site para a versão anterior junto. O documento cicluz-producao-v1
-- nunca foi apagado: o site antigo volta a ler dele. O que foi criado depois da 0087 só existe nas tabelas: antes, exporte
--   \copy (select * from producao_pedidos) to 'pedidos.csv' csv header   (e o mesmo para as outras 5 tabelas)
DROP TABLE IF EXISTS "producao_ordem_etapas";
DROP TABLE IF EXISTS "producao_ordens";
DROP TABLE IF EXISTS "producao_pedido_itens";
DROP TABLE IF EXISTS "producao_pedidos";
DROP TABLE IF EXISTS "producao_agenda_ocorrencias";
DROP TABLE IF EXISTS "producao_agendas";
DELETE FROM "producao_copias_documento" WHERE "parte" IN ('agendas', 'pedidos');