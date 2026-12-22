-- Plano de reversão da migration 0110 (CNT - Transferências gravadas no servidor, migração para TypeScript, 22/12/2026). NÃO é executado pelo
-- drizzle: rode à mão, só se for preciso desfazer, e volte a API e o site para a versão anterior junto (a tela antiga era um esboço que não
-- gravava: não há dado antigo para devolver). As transferências gravadas se perdem: antes, exporte
--   \copy (select * from transferencias) to 'transferencias.csv' csv header
--   \copy (select * from transferencias_destinos) to 'transferencias_destinos.csv' csv header
--   \copy (select * from transferencias_retornos) to 'transferencias_retornos.csv' csv header
DROP TABLE IF EXISTS "transferencias_retornos";
DROP TABLE IF EXISTS "transferencias_destinos";
DROP TABLE IF EXISTS "transferencias";
