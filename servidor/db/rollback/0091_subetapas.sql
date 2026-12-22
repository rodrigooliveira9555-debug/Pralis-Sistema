-- Plano de reversão da migration 0091 (sub-etapas da ficha técnica, 21/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for
-- preciso desfazer, e volte a API e as telas para a versão anterior junto. As tabelas de antes (bens, 5S e itens da etapa) não foram
-- mexidas pela 0091: as fichas que ninguém salvou depois dela voltam como estavam. A ficha salva depois da 0091 regrava as etapas, e as
-- linhas de antes dela saem em cascata: essa ficha volta sem bens, 5S e ingredientes nas etapas (refazer à mão, pelo export abaixo).
-- O que foi cadastrado nas sub-etapas depois da 0091 se perde: antes, exporte
--   \copy (select * from producao_ficha_subetapas) to 'subetapas.csv' csv header
--   \copy (select * from producao_ficha_subetapa_itens) to 'subetapa_itens.csv' csv header
DROP TABLE IF EXISTS "producao_ficha_subetapa_itens";
DROP TABLE IF EXISTS "producao_ficha_subetapas";
