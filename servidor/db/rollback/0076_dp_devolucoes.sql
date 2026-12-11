-- Desfaz a 0076 (devolução de crachá, chave e EPI no desligamento, P-91): apaga a tabela. ATENÇÃO: perde a lista de devolução.
-- Exportar antes: SELECT * FROM colaborador_devolucoes;
DROP TABLE "colaborador_devolucoes";
