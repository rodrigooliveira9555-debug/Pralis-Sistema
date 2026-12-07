-- Plano de reversão da migration 0041 (07/12/2026). NÃO é executado pelo drizzle: rode à mão, só se for preciso desfazer,
-- e volte a API e o site para a versão anterior junto.
-- A 0041 levou os uniformes ao servidor (DP bloco 07a): peças (estoque inicial, custo, venda), vínculo cargo × peça, lançamentos e compras.
-- ATENÇÃO: desfazer APAGA todos os lançamentos, compras e o vínculo por cargo gravados no servidor; o site anterior volta a ler só o
-- navegador, que já não tem esses dados depois da transferência. Exporte antes.
DROP TABLE IF EXISTS "uniforme_compra_itens";
DROP TABLE IF EXISTS "uniforme_compras";
DROP TABLE IF EXISTS "uniforme_movimento_itens";
DROP TABLE IF EXISTS "uniforme_movimentos";
DROP TABLE IF EXISTS "uniforme_cargo_pecas";
DROP TABLE IF EXISTS "uniforme_cargos";
DROP TABLE IF EXISTS "uniforme_pecas";
-- Depois, tire a linha da 0041 do controle do drizzle (tabela drizzle."__drizzle_migrations", a última linha) e apague os arquivos da 0041.
