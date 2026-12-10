-- Desfaz a 0063 (ponto). ATENÇÃO: perde todo o ponto importado e os ajustes; exportar antes as 3 tabelas.
DROP TABLE "dp_ponto_ajustes";
DROP TABLE "dp_ponto_batidas";
DROP TABLE "dp_ponto_importacoes";
DROP FUNCTION "dp_ponto_imutavel"();
DROP FUNCTION "dp_ponto_sem_esvaziar"();
