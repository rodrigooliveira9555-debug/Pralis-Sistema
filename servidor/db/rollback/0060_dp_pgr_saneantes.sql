-- Desfaz a 0060 (PGR, riscos por cargo e saneantes, DP bloco 13): apaga as quatro tabelas.
-- ATENÇÃO: perde o que foi cadastrado. Exportar antes:
--   SELECT * FROM dp_componentes_quimicos; SELECT * FROM dp_cargo_riscos; SELECT * FROM produtos_saneante; SELECT * FROM produtos_componentes;
DROP TABLE "produtos_componentes";
DROP TABLE "produtos_saneante";
DROP TABLE "dp_cargo_riscos";
DROP TABLE "dp_componentes_quimicos";
