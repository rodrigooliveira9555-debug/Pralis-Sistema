-- Desfaz a 0061 (capacitação, DP bloco 15.1): apaga quem fez e os treinamentos, nesta ordem (o registro aponta para o treinamento).
-- ATENÇÃO: perde o cadastro e o histórico. Exportar antes: SELECT * FROM dp_treinamentos; SELECT * FROM dp_treinamento_registros;
DROP TABLE "dp_treinamento_registros";
DROP TABLE "dp_treinamentos";
