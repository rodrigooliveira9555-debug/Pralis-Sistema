-- Desfaz a 0064 (avaliação do setor, DP bloco 14c: 14.6 e 14.7): apaga os itens e as avaliações, nesta ordem (o item aponta para a avaliação).
-- ATENÇÃO: perde o histórico das avaliações e das pendências. As manutenções já abertas no Patrimônio e os pedidos de Compras ficam.
-- Exportar antes: SELECT * FROM dp_avaliacoes_setor; SELECT * FROM dp_avaliacoes_setor_itens;
DROP TABLE "dp_avaliacoes_setor_itens";
DROP TABLE "dp_avaliacoes_setor";
